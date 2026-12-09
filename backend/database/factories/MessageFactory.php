<?php

namespace Database\Factories;

use App\Models\Message;
use Illuminate\Database\Eloquent\Factories\Factory;

/**
 * @extends Factory<Message>
 */
class MessageFactory extends Factory
{
    public function definition(): array
    {
        return [
            'reference' => 'MSG-26-'.str_pad((string) fake()->unique()->numberBetween(1, 9999), 4, '0', STR_PAD_LEFT),
            'to_member_id' => null,
            'name' => fake()->name(),
            'email' => fake()->safeEmail(),
            'phone' => '08'.fake()->numerify('##########'),
            'need' => fake()->randomElement(Message::NEEDS),
            'body' => fake()->sentence(8),
            'status' => Message::STATUS_SENT,
            'reply' => null,
            'read_at' => null,
            'replied_at' => null,
        ];
    }

    public function read(): static
    {
        return $this->state([
            'status' => Message::STATUS_READ,
            'read_at' => now(),
        ]);
    }

    public function replied(string $reply = 'Terima kasih sudah menghubungi kami.'): static
    {
        return $this->state([
            'status' => Message::STATUS_REPLIED,
            'reply' => $reply,
            'read_at' => now()->subHour(),
            'replied_at' => now(),
        ]);
    }
}
