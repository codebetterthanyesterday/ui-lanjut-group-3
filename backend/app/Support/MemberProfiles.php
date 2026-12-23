<?php

namespace App\Support;

use App\Models\Media;
use App\Models\Member;
use Illuminate\Support\Arr;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

class MemberProfiles
{
    public static function snapshot(Member $member): array
    {
        $data = $member->only(array_diff($member->getFillable(), ['sort_order']));
        $data['cv_media_id'] = $member->cv_media_id;
        $data['experiences'] = $member->experiences()->get()->map(fn ($e) => $e->only(['period', 'title', 'org', 'description', 'logo_media_id']))->all();

        return $data;
    }

    public static function check(Member $member, ?array $data = null): void
    {
        $data ??= request()->all();
        foreach (['version', 'draft_version'] as $field) {
            if (! isset($data[$field]) || (string) $data[$field] !== (string) $member->$field) {
                abort(409, 'Profil atau draf berubah. Muat ulang sebelum melanjutkan.');
            }
        }
    }

    public static function validateMedia(Member $member, array $data): void
    {
        $current = self::snapshot($member);
        $allowed = array_filter([$current['photo_media_id'], $current['cv_media_id'], ...array_column($current['experiences'], 'logo_media_id')]);
        foreach (DB::table('member_revisions')->where('member_id', $member->id)->pluck('profile') as $json) {
            $old = json_decode($json, true);
            $allowed = array_merge($allowed, [$old['photo_media_id'], $old['cv_media_id'], ...array_column($old['experiences'], 'logo_media_id')]);
        }
        $fields = ['photo_media_id' => $data['photo_media_id'] ?? null, 'cv_media_id' => $data['cv_media_id'] ?? null];
        foreach ($data['experiences'] ?? [] as $i => $item) {
            $fields["experiences.$i.logo_media_id"] = $item['logo_media_id'] ?? null;
        }
        foreach (array_filter($fields) as $key => $id) {
            $media = Media::find($id);
            if (! $media || ($media->user_id !== $member->user_id && ! in_array($media->id, $allowed, true)) || (($key === 'cv_media_id') !== ($media->mime_type === 'application/pdf'))) {
                throw ValidationException::withMessages([$key => 'Media tidak tersedia untuk profil ini.']);
            }
        }
    }

    /** Kosongkan media yang berkasnya sudah dihapus, supaya revisi lama tetap bisa dipulihkan. */
    public static function withoutMissingMedia(array $data): array
    {
        $keep = fn ($id) => $id && Media::whereKey($id)->exists() ? $id : null;
        $data['photo_media_id'] = $keep($data['photo_media_id'] ?? null);
        $data['cv_media_id'] = $keep($data['cv_media_id'] ?? null);
        foreach ($data['experiences'] ?? [] as $i => $row) {
            $data['experiences'][$i]['logo_media_id'] = $keep($row['logo_media_id'] ?? null);
        }

        return $data;
    }

    public static function apply(Member $member, array $data): void
    {
        DB::table('member_revisions')->insert(['member_id' => $member->id, 'user_id' => auth()->id(), 'profile' => json_encode(self::snapshot($member), JSON_THROW_ON_ERROR)]);
        $member->fill(Arr::except($data, ['experiences']));
        if (array_key_exists('cv_media_id', $data)) {
            $member->cv_media_id = $data['cv_media_id'];
        }
        $member->version++;
        $member->save();
        if (array_key_exists('experiences', $data)) {
            $member->experiences()->delete();
            foreach ($data['experiences'] ?? [] as $i => $row) {
                $member->experiences()->create(['sort_order' => $i] + $row);
            }
        }
        $member->record('Profil diterbitkan');
    }
}
