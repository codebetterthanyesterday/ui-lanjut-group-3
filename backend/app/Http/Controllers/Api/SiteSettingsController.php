<?php

namespace App\Http\Controllers\Api;

use App\Http\Requests\Admin\UpdateSiteSettingsRequest;
use App\Models\SiteSetting;
use Illuminate\Http\JsonResponse;

class SiteSettingsController
{
    public function show(): JsonResponse
    {
        $settings = SiteSetting::find(SiteSetting::SITE_ID);

        return response()->json(['data' => (object) ($settings?->content ?? [])]);
    }

    public function update(UpdateSiteSettingsRequest $request): JsonResponse
    {
        $content = (object) $request->validated();

        SiteSetting::upsert([
            ['id' => SiteSetting::SITE_ID, 'content' => json_encode($content, JSON_THROW_ON_ERROR)],
        ], ['id'], ['content']);

        return response()->json(['data' => $content]);
    }
}
