<?php

namespace App\Http\Controllers\Api;

use App\Http\Requests\Admin\UpdateFeaturesRequest;
use App\Models\Feature;
use Illuminate\Http\JsonResponse;
use Illuminate\Support\Facades\DB;

/**
 * Sakelar fitur aplikasi. Dibaca semua halaman, diubah admin dari halaman Pengaturan.
 */
class FeatureController
{
    /** GET /api/features */
    public function show(): JsonResponse
    {
        return response()->json(['data' => Feature::states()]);
    }

    /** PUT /api/admin/features */
    public function update(UpdateFeaturesRequest $request): JsonResponse
    {
        DB::transaction(function () use ($request): void {
            foreach ($request->validated() as $key => $enabled) {
                Feature::updateOrCreate(
                    ['key' => $key],
                    ['enabled' => $enabled, 'updated_by' => $request->user()->id],
                );
            }
        });

        return $this->show();
    }
}
