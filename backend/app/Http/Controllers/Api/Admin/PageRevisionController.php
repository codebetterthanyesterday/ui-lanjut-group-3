<?php

namespace App\Http\Controllers\Api\Admin;

use App\Http\Controllers\Controller;
use App\Http\Resources\PageContentResource;
use App\Http\Resources\PageRevisionResource;
use App\Models\PageContent;
use App\Models\PageRevision;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;
use Symfony\Component\HttpFoundation\Response;

/**
 * Riwayat revisi konten halaman (E9-03): daftar versi terbit dan pulihkan ke draf.
 */
class PageRevisionController extends Controller
{
    /** GET /api/admin/pages/{key}/revisions — terbaru dulu, paling banyak 20. */
    public function index(string $key): AnonymousResourceCollection
    {
        $revisions = PageRevision::with('publisher')
            ->where('page_key', $key)
            ->latest('id')
            ->limit(PageRevision::LIMIT)
            ->get();

        return PageRevisionResource::collection($revisions);
    }

    /**
     * POST /api/admin/pages/{key}/revisions/{revision}/restore
     * Memulihkan ke draf, bukan langsung terbit, supaya bisa dipratinjau dulu.
     */
    public function restore(Request $request, string $key, int $revision): PageContentResource|JsonResponse
    {
        $found = PageRevision::where('page_key', $key)->find($revision);
        if (! $found) {
            return response()->json(['message' => 'Revisi tidak ditemukan.'], Response::HTTP_NOT_FOUND);
        }

        $page = PageContent::forKey($key);
        $page->restore($found, $request->user());

        return new PageContentResource($page->load(['editor', 'scheduler']));
    }
}
