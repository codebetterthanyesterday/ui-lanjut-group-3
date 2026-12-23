<?php

namespace App\Http\Controllers\Portal;

use App\Models\Media;
use App\Models\Member;
use App\Models\Project;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;

class PortfolioController
{
    public function projects(Request $request)
    {
        $member = $request->user()->member;

        return ['projects' => $member->acceptedProjects()->published()->get()->map(fn ($p) => ['id' => $p->id, 'title' => $p->title, 'contribution' => $p->pivot->contribution, 'visible' => (bool) $p->pivot->visible, 'personal_featured' => (bool) $p->pivot->personal_featured, 'personal_order' => $p->pivot->personal_order]),
            'proposals' => DB::table('project_proposals')->where('member_id', $member->id)->latest('id')->get()];
    }

    public function update(Request $request, int $id)
    {
        $member = $request->user()->member;
        $project = $member->acceptedProjects()->findOrFail($id);
        $changes = $request->validate(['contribution' => 'nullable|string|max:100', 'visible' => 'boolean', 'personal_featured' => 'boolean', 'personal_order' => 'integer|min:0|max:9999']);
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
            abort_unless(Member::where('photo_media_id', $media->id)->orWhereHas('experiences', fn ($q) => $q->where('logo_media_id', $media->id))->exists()
                || Project::published()->where(fn ($q) => $q->where('cover_media_id', $media->id)->orWhereHas('gallery', fn ($g) => $g->whereKey($media->id)))->exists(), 404);
        }

        return Storage::disk($media->disk)->response($media->path, null, ['Cache-Control' => 'private, no-store', 'X-Content-Type-Options' => 'nosniff']);
    }
}
