<?php

namespace App\Http\Controllers\Api\Admin;

use App\Http\Controllers\Controller;
use App\Http\Requests\Admin\ReplyMessageRequest;
use App\Http\Requests\Admin\UpdateMessageStatusRequest;
use App\Http\Resources\MessageResource;
use App\Models\Message;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;
use Illuminate\Http\Response;
use Illuminate\Validation\Rule;

/**
 * Kotak pesan admin untuk memantau, menandai dibaca, membalas, dan menghapus pesan.
 */
class MessageController extends Controller
{
    private const ALREADY_REPLIED = 'Pesan ini sudah dibalas. Muat ulang untuk melihat balasannya.';

    /** GET /api/admin/messages */
    public function index(Request $request): AnonymousResourceCollection
    {
        $request->validate([
            'status' => ['nullable', Rule::in(Message::STATUSES)],
            'search' => ['nullable', 'string', 'max:100'],
            'to_member_id' => ['nullable', 'string', 'max:20'],
            'per_page' => ['nullable', 'integer', 'between:1,100'],
        ]);

        $query = Message::query()->with('toMember');

        if ($request->filled('status')) {
            $query->where('status', $request->query('status'));
        }

        if ($request->filled('to_member_id')) {
            $target = (string) $request->query('to_member_id');
            if ($target === 'tim') {
                $query->whereNull('to_member_id');
            } elseif (ctype_digit($target)) {
                $query->where('to_member_id', (int) $target);
            }
        }

        if ($request->filled('search')) {
            $term = '%'.addcslashes((string) $request->query('search'), '%_\\').'%';
            $query->where(function ($sub) use ($term) {
                $sub->where('name', 'like', $term)
                    ->orWhere('email', 'like', $term)
                    ->orWhere('reference', 'like', $term)
                    ->orWhere('need', 'like', $term)
                    ->orWhere('body', 'like', $term);
            });
        }

        $counts = [
            'all' => Message::count(),
            'sent' => Message::where('status', Message::STATUS_SENT)->count(),
            'read' => Message::where('status', Message::STATUS_READ)->count(),
            'replied' => Message::where('status', Message::STATUS_REPLIED)->count(),
        ];

        $messages = $query
            ->latest('created_at')
            ->latest('id')
            ->paginate($request->integer('per_page', 30))
            ->withQueryString();

        return MessageResource::collection($messages)->additional([
            'counts' => $counts,
        ]);
    }

    /** GET /api/admin/messages/{message} */
    public function show(Message $message): MessageResource
    {
        return new MessageResource($message->load('toMember'));
    }

    /** POST /api/admin/messages/{message}/reply: hanya sekali, balasan yang sudah terkirim tidak ditimpa. */
    public function reply(ReplyMessageRequest $request, Message $message): MessageResource
    {
        $now = now();
        // Syaratnya ikut di kueri supaya dua balasan yang datang bersamaan tidak saling menimpa.
        $saved = Message::whereKey($message->id)->whereNull('reply')->update([
            'reply' => $request->validated('reply'),
            'status' => Message::STATUS_REPLIED,
            'read_at' => $message->read_at ?? $now,
            'replied_at' => $now,
        ]);
        abort_if($saved === 0, 409, self::ALREADY_REPLIED);

        return new MessageResource($message->fresh()->load('toMember'));
    }

    /** PATCH /api/admin/messages/{message}/status */
    public function updateStatus(UpdateMessageStatusRequest $request, Message $message): MessageResource
    {
        $status = $request->validated('status');
        abort_if($message->reply !== null && $status !== Message::STATUS_REPLIED, 409, self::ALREADY_REPLIED);

        $payload = ['status' => $status];
        if ($status === Message::STATUS_READ) {
            $payload['read_at'] = $message->read_at ?? now();
        } elseif ($status === Message::STATUS_SENT) {
            $payload['read_at'] = null;
        } elseif ($status === Message::STATUS_REPLIED) {
            $payload['read_at'] = $message->read_at ?? now();
            $payload['replied_at'] = $message->replied_at ?? now();
        }

        $message->update($payload);

        return new MessageResource($message->fresh()->load('toMember'));
    }

    /** DELETE /api/admin/messages/{message}: soft delete ke tempat sampah. */
    public function destroy(Message $message): Response
    {
        $message->delete();

        return response()->noContent();
    }
}
