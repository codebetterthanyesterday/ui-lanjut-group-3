<?php

namespace App\Http\Controllers\Api\Admin;

use App\Http\Controllers\Controller;
use App\Http\Requests\Admin\StoreMediaRequest;
use App\Http\Resources\MediaResource;
use App\Models\Media;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;
use Illuminate\Http\Response;
use Illuminate\Support\Facades\Storage;

/**
 * Unggah, daftar, dan hapus berkas media untuk CMS (di balik auth:sanctum).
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
        $file = $request->file('file');
        $disk = 'public';
        $path = $file->store('media/'.now()->format('Y/m'), $disk);
        $dimensions = @getimagesize($file->getRealPath());

        $media = Media::create([
            'disk' => $disk,
            'path' => $path,
            'original_name' => $file->getClientOriginalName(),
            'mime_type' => $file->getMimeType() ?: 'application/octet-stream',
            'size' => $file->getSize() ?: 0,
            'alt_text' => $request->validated('alt_text'),
            'width' => $dimensions ? $dimensions[0] : null,
            'height' => $dimensions ? $dimensions[1] : null,
        ]);

        return (new MediaResource($media))
            ->response()
            ->setStatusCode(Response::HTTP_CREATED);
    }

    /** DELETE /api/admin/media/{media} */
    public function destroy(Media $media): Response
    {
        abort_if($media->user_id, 403);
        if (Storage::disk($media->disk)->exists($media->path)) {
            Storage::disk($media->disk)->delete($media->path);
        }

        $media->delete();

        return response()->noContent();
    }
}
