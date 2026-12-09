<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Requests\StoreMessageRequest;
use App\Http\Resources\MessageResource;
use App\Models\Message;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Response;

/**
 * Endpoint publik untuk mengirim pesan kontak dan memantau tiket lewat nomor referensi.
 */
class MessageController extends Controller
{
    /** POST /api/messages */
    public function store(StoreMessageRequest $request): JsonResponse
    {
        $data = $request->validated();

        $message = Message::create([
            'reference' => Message::generateReference(),
            'to_member_id' => $data['to_member_id'] ?? null,
            'name' => $data['name'],
            'email' => $data['email'],
            'phone' => $data['phone'],
            'need' => $data['need'],
            'body' => $data['body'],
            'status' => Message::STATUS_SENT,
        ]);

        return (new MessageResource($message->load('toMember')))
            ->response()
            ->setStatusCode(Response::HTTP_CREATED);
    }

    /** GET /api/messages/{reference} */
    public function show(string $reference): MessageResource
    {
        $message = Message::with('toMember')
            ->where('reference', strtoupper($reference))
            ->firstOrFail();

        return new MessageResource($message);
    }
}
