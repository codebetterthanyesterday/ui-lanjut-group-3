<?php

namespace App\Http\Controllers\Api;

use App\Http\Requests\Admin\UpdateSiteSettingsRequest;
use App\Models\PageContent;
use Illuminate\Http\JsonResponse;
use Illuminate\Support\Facades\DB;

/**
 * Pengaturan situs (E2-08). Sejak E9-01 datanya disimpan di page_contents (halaman global, home, about);
 * bentuk respons dan perilaku "ganti seluruhnya" dipertahankan agar SettingsView tetap berjalan.
 */
class SiteSettingsController
{
    public function show(): JsonResponse
    {
        PageContent::publishDue();
        $pages = PageContent::whereIn('key', $this->pageKeys())->get()->keyBy('key');
        $settings = [];

        foreach (PageContent::LEGACY_SETTINGS as $group => [$key, $section]) {
            $published = $pages->get($key)?->published ?? [];
            if (array_key_exists($section, $published)) {
                $settings[$group] = $published[$section];
            }
        }

        return response()->json(['data' => (object) $settings]);
    }

    public function update(UpdateSiteSettingsRequest $request): JsonResponse
    {
        $validated = $request->validated();

        DB::transaction(function () use ($validated, $request): void {
            $pages = [];
            foreach ($this->pageKeys() as $key) {
                $pages[$key] = PageContent::forKey($key);
            }

            foreach (PageContent::LEGACY_SETTINGS as $group => [$key, $section]) {
                $page = $pages[$key];
                $page->published = $this->put($page->published ?? [], $section, $validated, $group);
                if ($page->hasDraft()) {
                    $page->draft = $this->put($page->draft, $section, $validated, $group);
                }
            }

            foreach ($pages as $page) {
                // Halaman yang belum pernah diisi ([] dan null sama-sama kosong) tidak dicatat.
                $changed = ($page->published ?? []) != ($page->getOriginal('published') ?? []);
                $page->published_at = now();
                $page->updated_by = $request->user()->id;
                $page->save();

                // Pengaturan situs langsung terbit, jadi ikut tercatat di riwayat revisi.
                if ($changed) {
                    $page->recordRevision($request->user());
                }
            }
        });

        return response()->json(['data' => (object) $validated]);
    }

    /** @return list<string> */
    private function pageKeys(): array
    {
        return array_values(array_unique(array_column(PageContent::LEGACY_SETTINGS, 0)));
    }

    private function put(array $content, string $section, array $validated, string $group): array
    {
        if (array_key_exists($group, $validated)) {
            // Gambar berbagi (E10-04) tidak dikenal Pengaturan situs lama: jangan ikut terhapus.
            $keep = $group === 'seo' && isset($content[$section]['image'])
                ? ['image' => $content[$section]['image']]
                : [];
            $content[$section] = [...$validated[$group], ...$keep];
        } else {
            unset($content[$section]);
        }

        return $content;
    }
}
