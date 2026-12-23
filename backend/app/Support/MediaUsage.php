<?php

namespace App\Support;

use App\Models\Media;
use App\Models\PageContent;
use App\Models\PageRevision;
use Illuminate\Support\Facades\DB;

/**
 * Di mana sebuah media dipakai. Dipakai sebelum menghapus, supaya gambar yang masih tampil
 * di situs tidak hilang diam-diam.
 */
class MediaUsage
{
    /** Tampil di situs, ada di draf, atau akan kembali bila isi Tempat Sampah dipulihkan. */
    public const ACTIVE = 'active';

    /** Hanya tersisa di versi lama. */
    public const HISTORY = 'history';

    private const PAGE_LABELS = [
        'global' => 'Pengaturan situs',
        'home' => 'Beranda',
        'about' => 'Tentang',
        'team' => 'Tim',
        'member-detail' => 'Detail anggota',
        'projects' => 'Proyek',
        'project-detail' => 'Detail proyek',
        'contact' => 'Kontak',
        'not-found' => 'Halaman tidak ditemukan',
    ];

    /**
     * @return list<array{type: string, id: int|string, label: string, scope: string}>
     */
    public static function for(Media $media): array
    {
        return array_values(array_unique([
            ...self::projects($media->id),
            ...self::members($media->id),
            ...self::others($media->id),
            ...self::pages($media),
        ], SORT_REGULAR));
    }

    private static function projects(int $id): array
    {
        $usages = [];
        $label = fn (object $row, string $part) => "{$part} proyek \"{$row->title}\"".self::trashed($row);
        foreach (DB::table('projects')->where('cover_media_id', $id)->get(['id', 'title', 'deleted_at']) as $row) {
            $usages[] = self::usage('project', $row->id, $label($row, 'Sampul'));
        }
        $gallery = DB::table('project_media')
            ->join('projects', 'projects.id', '=', 'project_media.project_id')
            ->where('project_media.media_id', $id)
            ->get(['projects.id', 'projects.title', 'projects.deleted_at']);
        foreach ($gallery as $row) {
            $usages[] = self::usage('project', $row->id, $label($row, 'Galeri'));
        }

        return $usages;
    }

    private static function members(int $id): array
    {
        $usages = [];
        $members = DB::table('members')->get(['id', 'name', 'photo_media_id', 'cv_media_id', 'draft', 'deleted_at'])->keyBy('id');
        foreach ($members as $row) {
            $suffix = " {$row->name}".self::trashed($row);
            if ((int) $row->photo_media_id === $id) {
                $usages[] = self::usage('member', $row->id, "Foto{$suffix}");
            }
            if ((int) $row->cv_media_id === $id) {
                $usages[] = self::usage('member', $row->id, "CV{$suffix}");
            }
            if ($row->draft && self::profileUses($row->draft, $id)) {
                $usages[] = self::usage('member', $row->id, "Draf profil{$suffix}");
            }
        }
        foreach (DB::table('member_experiences')->where('logo_media_id', $id)->get(['member_id', 'org']) as $row) {
            $usages[] = self::usage('member', $row->member_id, "Logo {$row->org} di profil {$members[$row->member_id]->name}");
        }
        foreach (DB::table('member_revisions')->get(['member_id', 'profile']) as $row) {
            if (self::profileUses($row->profile, $id)) {
                $usages[] = self::usage('member', $row->member_id, "Riwayat profil {$members[$row->member_id]->name}", self::HISTORY);
            }
        }

        return $usages;
    }

    private static function others(int $id): array
    {
        $usages = [];
        foreach (DB::table('categories')->where('icon_media_id', $id)->get(['id', 'name']) as $row) {
            $usages[] = self::usage('category', $row->id, "Ikon kategori {$row->name}");
        }
        foreach (DB::table('users')->where('avatar_media_id', $id)->get(['id', 'name']) as $row) {
            $usages[] = self::usage('user', $row->id, "Avatar akun {$row->name}");
        }

        return $usages;
    }

    /** Konten halaman menyimpan URL, bukan id media, jadi dicari lewat jalurnya. */
    private static function pages(Media $media): array
    {
        $usages = [];
        foreach (PageContent::all() as $page) {
            $label = 'Halaman '.(self::PAGE_LABELS[$page->key] ?? $page->key);
            if (self::contentUses($page->published, $media)) {
                $usages[] = self::usage('page', $page->key, $label);
            }
            if (self::contentUses($page->draft, $media)) {
                $usages[] = self::usage('page', $page->key, "Draf {$label}");
            }
        }
        foreach (PageRevision::all() as $revision) {
            if (self::contentUses($revision->content, $media)) {
                $label = self::PAGE_LABELS[$revision->page_key] ?? $revision->page_key;
                $usages[] = self::usage('page', $revision->page_key, "Riwayat halaman {$label}", self::HISTORY);
            }
        }

        return $usages;
    }

    private static function contentUses(?array $content, Media $media): bool
    {
        $pattern = $media->user_id
            ? '#/portfolio/files/'.$media->id.'(?!\d)#'
            : '#/'.preg_quote($media->path, '#').'(?![\w.])#';
        $found = false;
        if ($content) {
            array_walk_recursive($content, function ($value) use ($pattern, &$found): void {
                $found = $found || (is_string($value) && preg_match($pattern, $value) === 1);
            });
        }

        return $found;
    }

    private static function profileUses(string $json, int $id): bool
    {
        $data = json_decode($json, true) ?? [];

        return in_array($id, [
            $data['photo_media_id'] ?? null,
            $data['cv_media_id'] ?? null,
            ...array_column($data['experiences'] ?? [], 'logo_media_id'),
        ]);
    }

    private static function trashed(object $row): string
    {
        return $row->deleted_at ? ' (di Tempat Sampah)' : '';
    }

    private static function usage(string $type, int|string $id, string $label, string $scope = self::ACTIVE): array
    {
        return compact('type', 'id', 'label', 'scope');
    }
}
