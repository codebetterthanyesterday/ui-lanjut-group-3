<?php

namespace App\Http\Controllers\Api\Admin;

use App\Http\Controllers\Controller;
use App\Http\Requests\Admin\StoreMediaRequest;
use App\Http\Resources\MediaResource;
use App\Models\Media;
use App\Support\MediaFiles;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;
use Illuminate\Http\Response;

/**
 * Unggah, daftar, ubah, dan hapus berkas media untuk CMS (di balik auth:sanctum).
 */
class MediaController extends Controller
{
    /** GET /api/admin/media */
    public function index(): AnonymousResourceCollection
    {
        return MediaResource::collection(Media::query()->whereNull('user_id')->latest()->get());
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
    public function update(Request $request, Media $media): MediaResource
    {
        abort_if($media->user_id, 403);
        $media->update($request->validate(
            ['alt_text' => ['present', 'nullable', 'string', 'max:255']],
            ['alt_text.max' => 'Teks alternatif maksimal 255 karakter.'],
        ));

        return new MediaResource($media);
    }

    /** DELETE /api/admin/media/{media}: 409 beserta daftar pemakaian bila masih dipakai. */
    public function destroy(Request $request, Media $media): Response
    {
        abort_if($media->user_id, 403);
        MediaFiles::delete($media, $request->boolean('force'));

        return response()->noContent();
    }
}
