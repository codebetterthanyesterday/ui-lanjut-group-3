<?php

namespace App\Http\Controllers\Api\Admin;

use App\Http\Controllers\Controller;
use App\Http\Requests\Admin\UpdatePageContentRequest;
use App\Http\Resources\PageContentResource;
use App\Models\PageContent;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;
use Illuminate\Http\Response;

/**
 * CMS Tampilan: kelola draf dan versi terbit tiap halaman pengunjung.
 */
class PageContentController extends Controller
{
    /** GET /api/admin/pages — semua halaman, termasuk yang belum pernah diubah. */
    public function index(): AnonymousResourceCollection
    {
        $saved = PageContent::with('editor')->get()->keyBy('key');
        $pages = collect(PageContent::KEYS)->map(
            fn (string $key) => $saved->get($key) ?? new PageContent(['key' => $key])
        );

        return PageContentResource::collection($pages);
    }

    /** GET /api/admin/pages/{key} */
    public function show(string $key): PageContentResource
    {
        return new PageContentResource(PageContent::forKey($key)->load('editor'));
    }

    /** PUT /api/admin/pages/{key} — simpan draf; situs publik tidak berubah. */
    public function update(UpdatePageContentRequest $request, string $key): JsonResponse
    {
        $page = PageContent::forKey($key);
        $page->draft = $request->validated('content');
        $page->updated_by = $request->user()->id;
        $page->save();

        // Halaman sudah ada secara konsep (sembilan kunci tetap), jadi simpan draf
        // pertama tetap 200, bukan 201 Created.
        return (new PageContentResource($page->load('editor')))->response()->setStatusCode(200);
    }

    /** POST /api/admin/pages/{key}/publish — draf menjadi versi yang dilihat pengunjung. */
    public function publish(Request $request, string $key): PageContentResource|JsonResponse
    {
        $page = PageContent::forKey($key);

        if (! $page->hasDraft()) {
            return response()->json([
                'message' => 'Tidak ada draf untuk diterbitkan.',
            ], Response::HTTP_UNPROCESSABLE_ENTITY);
        }

        $page->publish($request->user());

        return new PageContentResource($page->load('editor'));
    }

    /** DELETE /api/admin/pages/{key}/draft — buang draf, kembali ke versi terbit. */
    public function discardDraft(string $key): Response
    {
        PageContent::where('key', $key)->update(['draft' => null]);

        return response()->noContent();
    }
}
