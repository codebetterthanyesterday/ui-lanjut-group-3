<?php

namespace App\Support;

use App\Http\Resources\MediaResource;
use App\Models\Media;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;
use Illuminate\Http\Response;
use Illuminate\Support\Facades\Storage;
use Symfony\Component\HttpFoundation\StreamedResponse;

/**
 * Perilaku pustaka media yang sama untuk panel Admin dan Anggota. Controller masing-masing
 * hanya menentukan pustaka milik siapa ($scope) dan aturan unggahannya.
 */
class MediaLibrary
{
    public const PER_PAGE = 24;

    /** Pustaka CMS bersama (tanpa pemilik), atau pustaka pribadi satu akun. */
    public static function scope(?int $userId): Builder
    {
        return Media::query()->where('user_id', $userId);
    }

    public static function index(Request $request, Builder $scope): AnonymousResourceCollection
    {
        $input = $request->validate([
            'search' => ['nullable', 'string', 'max:255'],
            'type' => ['nullable', 'in:image,pdf'],
            'usage' => ['nullable', 'in:used,unused'],
            'alt' => ['nullable', 'in:missing'],
            'sort' => ['nullable', 'in:newest,oldest,name,size'],
            'trashed' => ['nullable', 'boolean'],
            'page' => ['nullable', 'integer', 'min:1'],
            'per_page' => ['nullable', 'integer', 'between:1,100'],
        ]);

        if ($request->boolean('trashed')) {
            MediaFiles::purgeExpired();
            $scope->onlyTrashed();
        }
        if (filled($input['search'] ?? null)) {
            $like = '%'.str_replace(['!', '%', '_'], ['!!', '!%', '!_'], $input['search']).'%';
            $scope->where(fn (Builder $query) => $query
                ->whereRaw("original_name like ? escape '!'", [$like])
                ->orWhereRaw("alt_text like ? escape '!'", [$like])
                ->orWhereRaw("path like ? escape '!'", [$like]));
        }
        if ($type = $input['type'] ?? null) {
            $scope->where('mime_type', $type === 'pdf' ? '=' : '!=', 'application/pdf');
        }
        if (($input['alt'] ?? null) === 'missing') {
            $scope->where('mime_type', '!=', 'application/pdf')
                ->where(fn (Builder $query) => $query->whereNull('alt_text')->orWhere('alt_text', ''));
        }
        if ($usage = $input['usage'] ?? null) {
            $used = array_keys(array_filter(MediaUsage::map((clone $scope)->get(['id', 'path', 'user_id']))));
            $usage === 'used' ? $scope->whereIn('id', $used) : $scope->whereNotIn('id', $used);
        }
        match ($input['sort'] ?? 'newest') {
            'oldest' => $scope->oldest('id'),
            'name' => $scope->orderBy('original_name')->orderBy('id'),
            'size' => $scope->orderByDesc('size')->orderBy('id'),
            default => $scope->latest('id'),
        };

        $page = $scope->paginate((int) ($input['per_page'] ?? self::PER_PAGE))->withQueryString();
        $usages = MediaUsage::map($page->getCollection());
        $page->getCollection()->each(fn (Media $media) => $media->usages = $usages[$media->id]);

        return MediaResource::collection($page);
    }

    public static function show(Media $media): MediaResource
    {
        $media->usages = MediaUsage::for($media);

        return new MediaResource($media);
    }

    /** Isi berkas lewat API (ber-CORS dan ber-token), dipakai editor gambar dan tombol unduh. */
    public static function file(Media $media): StreamedResponse
    {
        return Storage::disk($media->disk)->response($media->path, null, [
            'Cache-Control' => 'private, no-store',
            'X-Content-Type-Options' => 'nosniff',
        ]);
    }

    public static function restore(Media $media): MediaResource
    {
        $media->restore();

        return self::show($media);
    }

    /** DELETE pertama memindahkan ke Tempat Sampah, DELETE berikutnya menghapus permanen. */
    public static function destroy(Request $request, Media $media): Response
    {
        $media->trashed()
            ? MediaFiles::purge($media)
            : MediaFiles::trash($media, $request->boolean('force'));

        return response()->noContent();
    }
}
