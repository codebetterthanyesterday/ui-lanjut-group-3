<?php

namespace App\Http\Resources;

use App\Models\Category;
use App\Models\Media;
use App\Models\Project;
use App\Support\ProjectWorkflow;
use App\Support\RichText;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/** Proyek dari sudut pandang timnya: isi yang sedang dikerjakan, tinjauan, dan keanggotaan. */
class TeamProjectResource extends JsonResource
{
    /** Daftar tidak memerlukan HTML cerita; pratinjau di detail memakainya. */
    private bool $detail = false;

    /**
     * @return array<string, mixed>
     */
    public function toArray(Request $request): array
    {
        $content = ProjectWorkflow::working($this->resource);
        $me = $request->user()->member->id;
        $gallery = $content['gallery'] ?? [];
        $images = Media::findMany(array_filter([$content['cover_media_id'] ?? null, ...array_column($gallery, 'media_id')]))->keyBy('id');
        $review = $this->latestReview;
        $category = Category::with('icon')->find($content['category_id'] ?? null);

        return [
            'id' => $this->id,
            'slug' => $this->slug,
            'status' => $this->status,
            ...$content,
            'body_html' => $this->when($this->detail, fn () => RichText::toHtml($content['body'] ?? null)),
            'category' => $category?->name,
            'category_slug' => $category?->slug,
            'category_icon' => $category?->icon?->toImage($category->name),
            'cover' => $images->get($content['cover_media_id'] ?? null)?->toImage($content['title']),
            'gallery' => array_values(array_filter(array_map(fn ($item) => ($image = $images->get($item['media_id']))
                ? [...$image->toImage($content['title']), 'media_id' => $image->id, 'caption' => $item['caption'] ?? null]
                : null, $gallery))),
            'published' => $this->published_at !== null,
            'version' => $this->version,
            'draft_version' => $this->draft_version,
            'has_changes' => $this->draft !== null,
            'conflict' => $this->draft_base !== null && $this->draft_base !== $this->version,
            'is_lead' => $this->lead_member_id === $me,
            'my_status' => $this->members->find($me)?->pivot->status,
            'lead' => $this->lead?->only(['id', 'slug', 'name']),
            'is_next_lead' => $this->next_lead_member_id === $me,
            'next_lead' => $this->nextLead?->only(['id', 'slug', 'name']),
            'review' => $review ? [
                'kind' => $review->kind,
                'status' => $review->status,
                'note' => $review->note,
                'submitted_at' => $review->created_at?->toIso8601String(),
                'reviewed_at' => $review->reviewed_at?->toIso8601String(),
            ] : null,
            'members' => $this->members->map(fn ($member) => [
                'id' => $member->id,
                'slug' => $member->slug,
                'name' => $member->name,
                'role' => $member->role,
                'tone' => $member->tone,
                'photo' => $member->photo?->toImage($member->name),
                'contribution' => $member->pivot->contribution,
                'status' => $member->pivot->status,
            ])->values(),
            'updated_at' => $this->updated_at?->toIso8601String(),
        ];
    }

    public static function relations(): array
    {
        return ['members.photo', 'lead', 'nextLead', 'latestReview'];
    }

    public static function fresh(Project $project): self
    {
        $resource = new self(Project::with(self::relations())->findOrFail($project->id));
        $resource->detail = true;

        return $resource;
    }
}
