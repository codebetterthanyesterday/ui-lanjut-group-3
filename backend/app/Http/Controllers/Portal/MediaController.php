<?php

namespace App\Http\Controllers\Portal;

use App\Models\Media;
use App\Support\MediaFiles;
use App\Support\MediaLibrary;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Gate;

/** Pustaka media pribadi anggota: gambar dan PDF milik sendiri. */
class MediaController
{
    private const FILE_RULES = 'required|file|mimes:jpeg,jpg,png,webp,pdf|max:2048';

    public function index(Request $request)
    {
        return MediaLibrary::index($request, MediaLibrary::scope($request->user()->id));
    }

    public function show(int $media)
    {
        return MediaLibrary::show($this->mine($media));
    }

    public function file(int $media)
    {
        return MediaLibrary::file($this->mine($media));
    }

    public function store(Request $request)
    {
        $data = $request->validate(['file' => self::FILE_RULES, 'alt_text' => 'nullable|string|max:255']);

        return MediaLibrary::show(MediaFiles::store($data['file'], 'local', 'portfolio', $data['alt_text'] ?? null, $request->user()->id));
    }

    public function update(Request $request, int $media)
    {
        $media = $this->mine($media);
        $media->update($request->validate(['alt_text' => 'present|nullable|string|max:255']));

        return MediaLibrary::show($media);
    }

    public function replace(Request $request, int $media)
    {
        $media = $this->mine($media);

        return MediaLibrary::show(MediaFiles::replace($media, $request->validate(['file' => self::FILE_RULES])['file']));
    }

    public function restore(int $media)
    {
        return MediaLibrary::restore($this->mine($media, true));
    }

    public function destroy(Request $request, int $media)
    {
        return MediaLibrary::destroy($request, $this->mine($media, true));
    }

    private function mine(int $id, bool $withTrashed = false): Media
    {
        $media = Media::withTrashed($withTrashed)->findOrFail($id);
        Gate::authorize('manage', $media);

        return $media;
    }
}
