<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\PageContent;
use Illuminate\Http\JsonResponse;

/**
 * API publik konten halaman: pengunjung hanya menerima versi Terbit, tidak pernah draf.
 */
class PageContentController extends Controller
{
    /** GET /api/pages/{key} */
    public function show(string $key): JsonResponse
    {
        $page = PageContent::where('key', $key)->first();

        return response()->json(['data' => [
            'key' => $key,
            'content' => (object) ($page?->published ?? []),
            'published_at' => $page?->published_at?->toIso8601String(),
        ]]);
    }
}
