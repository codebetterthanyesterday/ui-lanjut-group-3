<?php

namespace App\Http\Controllers\Api\Admin;

use App\Http\Controllers\Controller;
use App\Http\Requests\Admin\CategoryRequest;
use App\Http\Resources\CategoryResource;
use App\Models\Category;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;
use Illuminate\Http\Response;

/**
 * Kelola kategori proyek di CMS (E10-07).
 * Menghapus kategori tidak menghapus proyeknya: category_id proyek menjadi null (FK nullOnDelete).
 */
class CategoryController extends Controller
{
    /** GET /api/admin/categories — semua kategori, berurutan, dengan jumlah proyek. */
    public function index(): AnonymousResourceCollection
    {
        return CategoryResource::collection(
            Category::ordered()->with('icon')->withCount('projects')->get()
        );
    }

    /** POST /api/admin/categories */
    public function store(CategoryRequest $request): JsonResponse
    {
        $category = Category::create([
            ...$request->validated(),
            'sort_order' => $request->validated('sort_order') ?? ((int) Category::max('sort_order') + 1),
        ]);

        return $this->detail($category)->response()->setStatusCode(Response::HTTP_CREATED);
    }

    /** PUT/PATCH /api/admin/categories/{category} */
    public function update(CategoryRequest $request, int $category): CategoryResource
    {
        $category = $this->find($category);
        $category->update($request->validated());

        return $this->detail($category);
    }

    /** DELETE /api/admin/categories/{category} — proyek terkait menjadi tanpa kategori. */
    public function destroy(int $category): Response
    {
        $this->find($category)->delete();

        return response()->noContent();
    }

    /** Cari kategori dengan pesan 404 berbahasa Indonesia (tanpa route model binding). */
    private function find(int $id): Category
    {
        $category = Category::find($id);
        abort_if($category === null, Response::HTTP_NOT_FOUND, 'Kategori tidak ditemukan.');

        return $category;
    }

    private function detail(Category $category): CategoryResource
    {
        return new CategoryResource($category->fresh()->load('icon')->loadCount('projects'));
    }
}
