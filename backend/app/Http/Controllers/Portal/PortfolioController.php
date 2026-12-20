<?php

namespace App\Http\Controllers\Portal;

use App\Http\Resources\MediaResource;
use App\Models\Media;
use App\Models\Member;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Gate;
use Illuminate\Support\Facades\Storage;

class PortfolioController
{
    public function projects(Request $request)
    {
        $member = $request->user()->member;

        return ['projects' => $member->projects()->published()->get()->map(fn ($p) => ['id' => $p->id, 'title' => $p->title, 'contribution' => $p->pivot->contribution, 'visible' => (bool) $p->pivot->visible, 'personal_featured' => (bool) $p->pivot->personal_featured, 'personal_order' => $p->pivot->personal_order]),
            'proposals' => DB::table('project_proposals')->where('member_id', $member->id)->latest('id')->get()];
    }

    public function update(Request $request, int $id)
    {
        $member = $request->user()->member;
        $project = $member->projects()->published()->findOrFail($id);
        $changes = $request->validate(['contribution' => 'nullable|string|max:255', 'visible' => 'boolean', 'personal_featured' => 'boolean', 'personal_order' => 'integer|min:0|max:9999']);
        $member->projects()->updateExistingPivot($project->id, $changes);
        $member->record("Kontribusi proyek $id diperbarui");

        return response()->noContent();
    }

    public function propose(Request $request)
    {
        $data = $request->validate(['title' => 'required|string|max:120', 'summary' => 'required|string|max:2000']);
        DB::table('project_proposals')->insert($data + ['user_id' => $request->user()->id, 'member_id' => $request->user()->member->id]);
        $request->user()->member->record('Proyek diajukan');

        return response()->noContent();
    }

    public function review(Request $request, Member $member, int $id)
    {
        $data = $request->validate(['status' => 'required|in:accepted,rejected']);
        abort_unless(DB::table('project_proposals')->where('member_id', $member->id)->where('status', 'pending')->where('id', $id)->update($data), 404);
        $member->record("Pengajuan $id ditinjau");

        return response()->noContent();
    }

    public function index(Request $request)
    {
        return MediaResource::collection(Media::whereUserId($request->user()->id)->latest('id')->get());
    }

    public function upload(Request $request)
    {
        $data = $request->validate(['file' => 'required|file|mimes:jpeg,jpg,png,webp,pdf|max:2048', 'alt_text' => 'nullable|string|max:255']);
        $file = $data['file'];
        $dim = @getimagesize($file->getRealPath());
        abort_unless($file->getMimeType() === 'application/pdf' || $dim, 422, 'Berkas rusak.');
        $path = $file->store('portfolio', 'local');
        abort_unless($path, 500);
        $media = new Media(['disk' => 'local', 'path' => $path, 'original_name' => $file->getClientOriginalName(), 'mime_type' => $file->getMimeType(), 'size' => $file->getSize(), 'width' => $dim[0] ?? null, 'height' => $dim[1] ?? null, 'alt_text' => $data['alt_text'] ?? null]);
        $media->user_id = $request->user()->id;
        $media->save();

        return new MediaResource($media);
    }

    public function destroy(Media $media)
    {
        Gate::authorize('delete', $media);
        $id = $media->id;
        $used = DB::table('members')->where('photo_media_id', $id)->orWhere('cv_media_id', $id)->exists() || DB::table('member_experiences')->where('logo_media_id', $id)->exists();
        foreach (DB::table('members')->whereNotNull('draft')->pluck('draft')->merge(DB::table('member_revisions')->pluck('profile')) as $json) {
            $data = json_decode($json, true);
            if (in_array($id, [$data['photo_media_id'] ?? null, $data['cv_media_id'] ?? null, ...array_column($data['experiences'] ?? [], 'logo_media_id')])) {
                $used = true;
            }
        }
        abort_if($used, 409, 'Media masih digunakan profil, draf atau revisi.');
        $media->delete();
        Storage::disk($media->disk)->delete($media->path);

        return response()->noContent();
    }

    public function cv(Member $member)
    {
        $media = Media::whereMimeType('application/pdf')->findOrFail($member->cv_media_id);

        return Storage::disk($media->disk)->download($media->path, 'CV-'.$member->slug.'.pdf');
    }

    public function file(Request $request, Media $media)
    {
        abort_unless($media->user_id, 404);
        if (! $request->hasValidSignature()) {
            abort_if($media->mime_type === 'application/pdf', 404);
            abort_unless(Member::where('photo_media_id', $media->id)->orWhereHas('experiences', fn ($q) => $q->where('logo_media_id', $media->id))->exists(), 404);
        }

        return Storage::disk($media->disk)->response($media->path,null,['Cache-Control' => 'private, no-store', 'X-Content-Type-Options' => 'nosniff']);
    }
}
