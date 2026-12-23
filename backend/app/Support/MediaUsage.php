<?php

namespace App\Support;

use App\Models\Media;
use App\Models\PageContent;
use App\Models\PageRevision;
use Closure;
use Illuminate\Support\Arr;
use Illuminate\Support\Collection;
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
        return self::map(collect([$media]))[$media->id];
    }

    /**
     * Pemakaian banyak media sekaligus: tiap tabel hanya dibaca satu kali.
     *
     * @param  Collection<int, Media>  $media
     * @return array<int, list<array{type: string, id: int|string, label: string, scope: string}>>
     */
    public static function map(Collection $media): array
    {
        $usages = array_fill_keys($media->pluck('id')->all(), []);
        $add = function (int|string|null $mediaId, string $type, int|string $id, string $label, string $scope = self::ACTIVE) use (&$usages): void {
            if ($mediaId !== null && isset($usages[$mediaId])) {
                $usages[$mediaId][$scope.$type.$id.$label] = compact('type', 'id', 'label', 'scope');
            }
        };

        if ($usages) {
            self::projects($add);
            self::members($add);
            self::others($add);
            self::pages($media, $add);
        }

        return array_map('array_values', $usages);
    }

    private static function projects(Closure $add): void
    {
        foreach (DB::table('projects')->whereNotNull('cover_media_id')->get(['id', 'title', 'deleted_at', 'cover_media_id']) as $row) {
            $add($row->cover_media_id, 'project', $row->id, "Sampul proyek \"{$row->title}\"".self::trashed($row));
        }
        foreach (DB::table('projects')->whereNotNull('draft')->get(['id', 'title', 'deleted_at', 'draft']) as $row) {
            foreach (self::projectMedia($row->draft) as $id) {
                $add($id, 'project', $row->id, "Perubahan proyek \"{$row->title}\"".self::trashed($row));
            }
        }
        $revisions = DB::table('project_revisions')
            ->join('projects', 'projects.id', '=', 'project_revisions.project_id')
            ->get(['projects.id', 'projects.title', 'project_revisions.content']);
        foreach ($revisions as $row) {
            foreach (self::projectMedia($row->content) as $id) {
                $add($id, 'project', $row->id, "Riwayat proyek \"{$row->title}\"", self::HISTORY);
            }
        }
        $gallery = DB::table('project_media')
            ->join('projects', 'projects.id', '=', 'project_media.project_id')
            ->get(['projects.id', 'projects.title', 'projects.deleted_at', 'project_media.media_id']);
        foreach ($gallery as $row) {
            $add($row->media_id, 'project', $row->id, "Galeri proyek \"{$row->title}\"".self::trashed($row));
        }
    }

    private static function members(Closure $add): void
    {
        $members = DB::table('members')->get(['id', 'name', 'photo_media_id', 'cv_media_id', 'draft', 'deleted_at'])->keyBy('id');
        foreach ($members as $row) {
            $suffix = " {$row->name}".self::trashed($row);
            $add($row->photo_media_id, 'member', $row->id, "Foto{$suffix}");
            $add($row->cv_media_id, 'member', $row->id, "CV{$suffix}");
            foreach (self::profileMedia($row->draft) as $id) {
                $add($id, 'member', $row->id, "Draf profil{$suffix}");
            }
        }
        foreach (DB::table('member_experiences')->whereNotNull('logo_media_id')->get(['member_id', 'org', 'logo_media_id']) as $row) {
            $add($row->logo_media_id, 'member', $row->member_id, "Logo {$row->org} di profil {$members[$row->member_id]->name}");
        }
        foreach (DB::table('member_revisions')->get(['member_id', 'profile']) as $row) {
            foreach (self::profileMedia($row->profile) as $id) {
                $add($id, 'member', $row->member_id, "Riwayat profil {$members[$row->member_id]->name}", self::HISTORY);
            }
        }
    }

    private static function others(Closure $add): void
    {
        foreach (DB::table('categories')->whereNotNull('icon_media_id')->get(['id', 'name', 'icon_media_id']) as $row) {
            $add($row->icon_media_id, 'category', $row->id, "Ikon kategori {$row->name}");
        }
        foreach (DB::table('users')->whereNotNull('avatar_media_id')->get(['id', 'name', 'avatar_media_id']) as $row) {
            $add($row->avatar_media_id, 'user', $row->id, "Avatar akun {$row->name}");
        }
    }

    /** Konten halaman menyimpan URL, bukan id media, jadi dicari lewat jalurnya. */
    private static function pages(Collection $media, Closure $add): void
    {
        $scan = function (?array $content, string $key, string $label, string $scope = self::ACTIVE) use ($media, $add): void {
            $urls = array_filter(Arr::flatten($content ?? []), fn ($value) => is_string($value) && str_contains($value, '/'));
            if (! $urls) {
                return;
            }
            $text = implode("\n", $urls);
            foreach ($media as $item) {
                if (preg_match(self::urlPattern($item), $text)) {
                    $add($item->id, 'page', $key, $label, $scope);
                }
            }
        };

        foreach (PageContent::all() as $page) {
            $label = 'Halaman '.(self::PAGE_LABELS[$page->key] ?? $page->key);
            $scan($page->published, $page->key, $label);
            $scan($page->draft, $page->key, "Draf {$label}");
        }
        foreach (PageRevision::all() as $revision) {
            $scan($revision->content, $revision->page_key, 'Riwayat halaman '.(self::PAGE_LABELS[$revision->page_key] ?? $revision->page_key), self::HISTORY);
        }
    }

    private static function urlPattern(Media $media): string
    {
        return $media->user_id
            ? '#/portfolio/files/'.$media->id.'(?!\d)#'
            : '#/'.preg_quote($media->path, '#').'(?![\w.])#';
    }

    /** @return list<int> */
    private static function profileMedia(?string $json): array
    {
        $data = json_decode($json ?? '', true) ?? [];

        return array_values(array_filter([
            $data['photo_media_id'] ?? null,
            $data['cv_media_id'] ?? null,
            ...array_column($data['experiences'] ?? [], 'logo_media_id'),
        ]));
    }

    /** @return list<int> */
    private static function projectMedia(?string $json): array
    {
        $data = json_decode($json ?? '', true) ?? [];

        return array_values(array_filter([$data['cover_media_id'] ?? null, ...array_column($data['gallery'] ?? [], 'media_id')]));
    }

    private static function trashed(object $row): string
    {
        return $row->deleted_at ? ' (di Tempat Sampah)' : '';
    }
}
