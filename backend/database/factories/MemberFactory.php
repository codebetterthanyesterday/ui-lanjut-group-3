<?php

namespace Database\Factories;

use App\Models\Member;
use Illuminate\Database\Eloquent\Factories\Factory;

/**
 * @extends Factory<Member>
 */
class MemberFactory extends Factory
{
    public function definition(): array
    {
        return [
            'name' => fake()->name(),
            'role' => 'Frontend Developer',
            'role_key' => fake()->randomElement(Member::ROLE_KEYS),
            'bio' => fake()->sentence(),
            'about' => fake()->paragraph(),
            'city' => fake()->city(),
            'email' => fake()->unique()->safeEmail(),
            'tone' => fake()->randomElement(Member::TONES),
            'is_available' => true,
            'sort_order' => 0,
            'skills' => [['name' => 'Vue.js', 'level' => 80]],
            'socials' => ['github' => fake()->userName()],
        ];
    }

    public function unavailable(): static
    {
        return $this->state(['is_available' => false]);
    }
}
