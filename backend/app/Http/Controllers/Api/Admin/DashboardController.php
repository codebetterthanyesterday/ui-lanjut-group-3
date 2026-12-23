<?php

namespace App\Http\Controllers\Api\Admin;

use App\Http\Controllers\Controller;
use App\Http\Resources\MessageResource;
use App\Models\Category;
use App\Models\Member;
use App\Models\Message;
use App\Models\Project;
use App\Models\ProjectReview;
use Illuminate\Http\JsonResponse;

/**
 * Ringkasan metrik, komposisi proyek, hal yang perlu perhatian, pesan terbaru,
 * ketersediaan anggota, dan aktivitas terbaru untuk halaman Ikhtisar dashboard.
 */
class DashboardController extends Controller
{
    /** GET /api/admin/dashboard */
    public function show(): JsonResponse
    {
        $members = Member::ordered()->get(['id', 'slug', 'name', 'role', 'tone', 'is_available']);
        $memberItems = $members->map(fn (Member $member) => [
            'id' => $member->id,
            'slug' => $member->slug,
            'name' => $member->name,
            'role' => $member->role,
            'tone' => $member->tone,
            'available' => $member->is_available,
        ])->values();

        $availableMembers = $members->where('is_available', true)->count();

        $totalProjects = Project::count();
        $publishedProjects = Project::where('status', Project::STATUS_PUBLISHED)->count();
        $draftProjects = Project::where('status', Project::STATUS_DRAFT)->count();
        $archivedProjects = Project::where('status', Project::STATUS_ARCHIVED)->count();
        $featuredProjects = Project::where('is_featured', true)
            ->where('status', Project::STATUS_PUBLISHED)
            ->count();

        $byCategory = Category::query()
            ->withCount('projects')
            ->orderByDesc('projects_count')
            ->orderBy('name')
            ->get()
            ->map(fn (Category $category) => [
                'name' => $category->name,
                'slug' => $category->slug,
                'count' => $category->projects_count,
            ])
            ->values();

        $totalMessages = Message::count();
        $unreadMessages = Message::where('status', Message::STATUS_SENT)->count();
        $readMessages = Message::where('status', Message::STATUS_READ)->count();
        $repliedMessages = Message::where('status', Message::STATUS_REPLIED)->count();

        $recentMessages = Message::query()
            ->with('toMember')
            ->latest('created_at')
            ->latest('id')
            ->limit(4)
            ->get();

        $recentProjects = Project::query()
            ->with('category')
            ->latest('updated_at')
            ->latest('id')
            ->limit(4)
            ->get();

        $activity = $recentMessages->map(fn (Message $message) => [
            'id' => "message-{$message->id}",
            'type' => 'message',
            'title' => "Pesan dari {$message->name}",
            'subtitle' => "{$message->need} · {$message->reference}",
            'status' => $message->status,
            'at' => $message->created_at?->toIso8601String(),
        ])->concat($recentProjects->map(fn (Project $project) => [
            'id' => "project-{$project->id}",
            'type' => 'project',
            'title' => $project->title,
            'subtitle' => $project->category?->name ?? 'Proyek',
            'status' => $project->status,
            'at' => $project->updated_at?->toIso8601String(),
        ]))
            ->sortByDesc('at')
            ->take(6)
            ->values();

        return response()->json([
            'data' => [
                'members' => [
                    'total' => $members->count(),
                    'available' => $availableMembers,
                    'busy' => $members->count() - $availableMembers,
                    'items' => $memberItems,
                ],
                'projects' => [
                    'total' => $totalProjects,
                    'published' => $publishedProjects,
                    'draft' => $draftProjects,
                    'archived' => $archivedProjects,
                    'featured' => $featuredProjects,
                    'by_category' => $byCategory,
                ],
                'messages' => [
                    'total' => $totalMessages,
                    'unread' => $unreadMessages,
                    'read' => $readMessages,
                    'replied' => $repliedMessages,
                    'recent' => MessageResource::collection($recentMessages)->resolve(),
                ],
                'attention' => [
                    'unread_messages' => $unreadMessages,
                    'unreplied_messages' => $unreadMessages + $readMessages,
                    'draft_projects' => $draftProjects,
                    'pending_reviews' => ProjectReview::where('status', ProjectReview::STATUS_PENDING)->whereHas('project')->count(),
                    'busy_members' => $members->count() - $availableMembers,
                ],
                'activity' => $activity,
            ],
        ]);
    }
}
