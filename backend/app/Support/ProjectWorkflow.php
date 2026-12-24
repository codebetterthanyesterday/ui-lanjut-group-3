<?php

namespace App\Support;

use App\Models\Category;
use App\Models\Media;
use App\Models\Member;
use App\Models\Project;
use App\Models\ProjectReview;
use Illuminate\Support\Arr;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

/**
 * Aturan isi dan penerbitan proyek yang dipakai bersama oleh panel ketua dan admin.
 * Proyek terbit tidak pernah diubah langsung oleh ketua: perubahannya menunggu di kolom draft.
 */
class ProjectWorkflow
{
    /** Isi yang boleh diubah ketua. Alamat, SEO, unggulan, dan urutan situs milik admin. */
    public const LEAD_FIELDS = ['title', 'summary', 'body', 'category_id', 'year', 'client', 'tone', 'cover_media_id', 'highlights', 'stack'];

    private const ADMIN_FIELDS = ['slug', 'seo_title', 'seo_description'];

    public static function find(int $id): Project
    {
        return Project::lockForUpdate()->findOrFail($id);
    }

    /** @return array<string, mixed> */
    public static function gallery(Project $project): array
    {
        return $project->gallery()->get()->map(fn (Media $m) => ['media_id' => $m->id, 'caption' => $m->pivot->caption])->all();
    }

    /** Isi yang sedang dikerjakan ketua: perubahan tertunda bila ada, selain itu isi proyek. */
    public static function working(Project $project): array
    {
        return $project->draft ?? $project->only(self::LEAD_FIELDS) + ['gallery' => self::gallery($project)];
    }

    /** Isi lengkap untuk riwayat dan untuk mendeteksi perubahan. */
    public static function snapshot(Project $project): array
    {
        return $project->only([...self::LEAD_FIELDS, ...self::ADMIN_FIELDS]) + ['gallery' => self::gallery($project)];
    }

    public static function check(Project $project, array $data): void
    {
        abort_if(
            (int) $data['version'] !== $project->version || (int) $data['draft_version'] !== $project->draft_version,
            409,
            'Proyek berubah. Muat ulang sebelum melanjutkan.',
        );
    }

    public static function ensureUnlocked(Project $project): void
    {
        abort_if($project->pendingReview()->exists(), 409, 'Proyek sedang ditinjau admin. Tarik pengajuan untuk mengubahnya.');
    }

    public static function save(Project $project, array $data): void
    {
        if ($project->status !== Project::STATUS_PUBLISHED && $project->draft === null) {
            self::write($project, $data);

            return;
        }
        $project->draft = self::normalize($data + self::working($project));
        $project->draft_base = $project->version;
        $project->draft_version++;
        $project->save();
    }

    /** Samakan tipe data dengan isi proyek supaya perbedaannya bisa dibandingkan tepat. */
    private static function normalize(array $content): array
    {
        $gallery = array_map(fn ($item) => ['media_id' => (int) $item['media_id'], 'caption' => $item['caption'] ?? null], $content['gallery'] ?? []);

        return (new Project(Arr::only($content, self::LEAD_FIELDS)))->only(self::LEAD_FIELDS) + ['gallery' => $gallery];
    }

    /** Kolom perubahan tertunda yang berbeda dari versi terbit. */
    public static function changes(Project $project): array
    {
        $live = self::snapshot($project);

        return array_filter($project->draft ?? [], fn ($value, $key) => $value !== ($live[$key] ?? null), ARRAY_FILTER_USE_BOTH);
    }

    /** Jalankan perubahan isi, naikkan versi, dan simpan versi terbit sebelumnya ke riwayat. */
    public static function change(Project $project, callable $change): void
    {
        $before = self::snapshot($project);
        $status = $project->status;
        $change();
        $project->refresh();
        $edited = $before !== self::snapshot($project);
        if ($edited && $status === Project::STATUS_PUBLISHED) {
            DB::table('project_revisions')->insert([
                'project_id' => $project->id,
                'user_id' => auth()->id(),
                'content' => json_encode($before, JSON_THROW_ON_ERROR),
            ]);
        }
        if ($edited || $status !== $project->status) {
            $project->version++;
            $project->save();
        }
    }

    private static function write(Project $project, array $data, ?string $status = null): void
    {
        self::change($project, function () use ($project, $data, $status) {
            $project->fill(Arr::only($data, self::LEAD_FIELDS));
            if ($status) {
                $project->status = $status;
            }
            $project->save();
            if (array_key_exists('gallery', $data)) {
                self::syncGallery($project, $data['gallery']);
            }
        });
    }

    /** Urutan galeri mengikuti array, dengan keterangan. */
    public static function syncGallery(Project $project, ?array $gallery): void
    {
        $pivot = [];
        foreach ($gallery ?? [] as $i => $item) {
            $pivot[$item['media_id']] = [
                'caption' => filled($item['caption'] ?? null) ? $item['caption'] : null,
                'sort_order' => $i,
            ];
        }
        $project->gallery()->sync($pivot);
    }

    /** Ketua hanya memakai gambar miliknya atau yang sudah terpasang di proyek ini. */
    public static function validateMedia(Project $project, Member $member, array $data): void
    {
        $current = [self::snapshot($project), self::working($project)];
        $allowed = array_merge(...array_map(fn ($c) => [$c['cover_media_id'], ...array_column($c['gallery'] ?? [], 'media_id')], $current));
        $fields = ['cover_media_id' => $data['cover_media_id'] ?? null];
        foreach ($data['gallery'] ?? [] as $i => $item) {
            $fields["gallery.$i.media_id"] = $item['media_id'];
        }
        foreach (array_filter($fields) as $key => $id) {
            $media = Media::find($id);
            if (! $media || $media->mime_type === 'application/pdf' || ($media->user_id !== $member->user_id && ! in_array($media->id, $allowed, true))) {
                throw ValidationException::withMessages([$key => 'Gambar tidak tersedia untuk proyek ini.']);
            }
        }
    }

    public static function ensureComplete(Project $project): void
    {
        $content = self::working($project);
        $labels = ['title' => 'Judul', 'summary' => 'Ringkasan', 'body' => 'Cerita proyek', 'category_id' => 'Kategori', 'year' => 'Tahun'];
        $errors = [];
        foreach ($labels as $field => $label) {
            if (blank($content[$field] ?? null)) {
                $errors[$field] = "$label wajib diisi sebelum diajukan.";
            }
        }
        if (! isset($errors['body']) && ! RichText::hasContent($content['body'])) {
            $errors['body'] = 'Cerita proyek baru berisi judul. Lengkapi isinya sebelum diajukan.';
        }
        if (blank($project->members()->find($project->lead_member_id)?->pivot->contribution)) {
            $errors['contribution'] = 'Kontribusi ketua wajib diisi sebelum diajukan.';
        }
        if ($errors) {
            throw ValidationException::withMessages($errors);
        }
    }

    public static function approve(Project $project, ProjectReview $review, bool $rebase): void
    {
        if ($review->kind === ProjectReview::KIND_ARCHIVE) {
            self::write($project, [], Project::STATUS_ARCHIVED);
        } else {
            abort_if($project->draft !== null && $project->draft_base !== $project->version && ! $rebase, 409, 'Versi terbit berubah sejak perubahan ini dibuat. Periksa lagi sebelum menyetujui.');
            self::ensureComplete($project);
            $data = $project->draft ?? [];
            // Kategori bisa saja dihapus admin selama perubahan menunggu.
            if (isset($data['category_id']) && ! Category::whereKey($data['category_id'])->exists()) {
                $data['category_id'] = null;
            }
            self::clearDraft($project);
            self::write($project, $data, Project::STATUS_PUBLISHED);
        }
        $review->close(ProjectReview::STATUS_APPROVED);
    }

    public static function clearDraft(Project $project): void
    {
        $project->draft = $project->draft_base = null;
        $project->draft_version++;
        $project->save();
    }

    /** Admin yang langsung menerbitkan atau mengarsipkan sekaligus menyelesaikan pengajuannya. */
    public static function settle(Project $project): void
    {
        $review = $project->pendingReview()->first();
        $done = $review && ($review->kind === ProjectReview::KIND_ARCHIVE
            ? $project->status === Project::STATUS_ARCHIVED
            : $project->status === Project::STATUS_PUBLISHED && $project->draft === null);
        if ($done) {
            $review->close(ProjectReview::STATUS_APPROVED);
        }
    }

    /** Jadikan anggota ini ketua. Ketua selalu tercatat sebagai kontributor yang menerima. */
    public static function appoint(Project $project, ?int $memberId): void
    {
        $project->lead_member_id = $memberId;
        $project->next_lead_member_id = null;
        $project->save();
        if (! $memberId) {
            return;
        }
        $project->members()->whereKey($memberId)->exists()
            ? $project->members()->updateExistingPivot($memberId, ['status' => Project::MEMBER_ACCEPTED])
            : $project->members()->attach($memberId, ['status' => Project::MEMBER_ACCEPTED, 'sort_order' => self::nextOrder($project)]);
        Member::find($memberId)?->record("Menjadi ketua proyek \"{$project->title}\"");
    }

    /** Penanda susunan tim. Jawaban undangan tidak mengubahnya, kecuali anggotanya menolak. */
    public static function teamVersion(Project $project): string
    {
        $team = $project->members()->wherePivot('status', '!=', Project::MEMBER_DECLINED)->get()
            ->map(fn (Member $member) => [$member->id, $member->pivot->contribution]);

        return md5(json_encode([$project->lead_member_id, $team]));
    }

    public static function nextOrder(Project $project): int
    {
        return (int) DB::table('project_member')->where('project_id', $project->id)->max('sort_order') + 1;
    }
}
