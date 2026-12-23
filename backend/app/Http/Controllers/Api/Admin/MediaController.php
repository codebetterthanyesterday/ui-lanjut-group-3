<?php

namespace App\Http\Controllers\Api\Admin;

use App\Http\Controllers\Controller;
use App\Http\Requests\Admin\StoreMediaRequest;
use App\Http\Resources\MediaResource;
use App\Models\Media;
use App\Support\MediaFiles;
use App\Support\MediaLibrary;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;
use Illuminate\Http\Response;
use Symfony\Component\HttpFoundation\StreamedResponse;

/**
 * Pustaka media CMS bersama (di balik auth:sanctum). Berkas pribadi anggota selalu ditolak 403.
 */
class MediaController extends Controller
{
    /** GET /api/admin/media: cari, saring, urutkan, dan halaman bertahap. */
    public function index(Request $request): AnonymousResourceCollection
    {
        return MediaLibrary::index($request, MediaLibrary::scope(null));
    }

    /** GET /api/admin/media/{media}: detail beserta tempat pemakaiannya. */
    public function show(int $media): MediaResource
    {
        return MediaLibrary::show($this->shared($media));
    }

    /** GET /api/admin/media/{media}/file */
    public function file(int $media): StreamedResponse
    {
        return MediaLibrary::file($this->shared($media));
    }

    /** POST /api/admin/media */
    public function store(StoreMediaRequest $request): JsonResponse
    {
        $media = MediaFiles::store(
            $request->file('file'),
            'public',
            'media/'.now()->format('Y/m'),
            $request->validated('alt_text'),
        );

        return (new MediaResource($media))
            ->response()
            ->setStatusCode(Response::HTTP_CREATED);
    }

    /** PATCH /api/admin/media/{media}: ubah teks alternatif. */
    public function update(Request $request, int $media): MediaResource
    {
        $media = $this->shared($media);
        $media->update($request->validate(
            ['alt_text' => ['present', 'nullable', 'string', 'max:255']],
            ['alt_text.max' => 'Teks alternatif maksimal 255 karakter.'],
        ));

        return MediaLibrary::show($media);
    }

    /** POST /api/admin/media/{media}/replace: ganti isi berkas, id tetap. */
    public function replace(StoreMediaRequest $request, int $media): MediaResource
    {
        return MediaLibrary::show(MediaFiles::replace($this->shared($media), $request->file('file')));
    }

    /** POST /api/admin/media/{media}/restore: pulihkan dari Tempat Sampah. */
    public function restore(int $media): MediaResource
    {
        return MediaLibrary::restore($this->shared($media, true));
    }

    /** DELETE /api/admin/media/{media}: ke Tempat Sampah; yang sudah di sana dihapus permanen. */
    public function destroy(Request $request, int $media): Response
    {
        return MediaLibrary::destroy($request, $this->shared($media, true));
    }

    private function shared(int $id, bool $withTrashed = false): Media
    {
        $media = Media::withTrashed($withTrashed)->findOrFail($id);
        abort_if($media->user_id, 403);

        return $media;
    }
}
