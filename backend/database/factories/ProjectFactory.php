<?php

namespace Database\Factories;

use App\Models\Project;
use Illuminate\Database\Eloquent\Factories\Factory;

/**
 * @extends Factory<Project>
 */
class ProjectFactory extends Factory
{
    public function definition(): array
    {
        return [
            'title' => fake()->unique()->words(2, true),
            'summary' => fake()->sentence(),
            'body' => fake()->paragraph(),
            'year' => 2026,
            'client' => fake()->company(),
            'status' => Project::STATUS_PUBLISHED,
            'is_featured' => false,
            'tone' => fake()->randomElement(Project::TONES),
            'highlights' => [fake()->sentence(4)],
            'stack' => ['Vue 3', 'Laravel'],
        ];
    }

    public function draft(): static
    {
        return $this->state(['status' => Project::STATUS_DRAFT]);
    }

    public function archived(): static
    {
        return $this->state(['status' => Project::STATUS_ARCHIVED]);
    }

    public function featured(): static
    {
        return $this->state(['is_featured' => true]);
    }
}
