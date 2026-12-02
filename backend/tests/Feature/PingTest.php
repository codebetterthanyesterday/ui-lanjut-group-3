<?php

namespace Tests\Feature;

use Tests\TestCase;

class PingTest extends TestCase
{
    public function test_ping_returns_ok(): void
    {
        $this->getJson('/api/ping')
            ->assertOk()
            ->assertJsonPath('status', 'ok')
            ->assertJsonStructure(['status', 'app', 'time']);
    }

    public function test_vite_origin_is_allowed_by_cors(): void
    {
        $this->withHeaders(['Origin' => 'http://localhost:5173'])
            ->getJson('/api/ping')
            ->assertOk()
            ->assertHeader('Access-Control-Allow-Origin', 'http://localhost:5173');
    }

    public function test_unknown_origin_is_not_allowed(): void
    {
        $this->withHeaders(['Origin' => 'http://evil.test'])
            ->getJson('/api/ping')
            ->assertHeaderMissing('Access-Control-Allow-Origin');
    }

    public function test_preflight_from_vite_succeeds(): void
    {
        $this->withHeaders([
            'Origin' => 'http://localhost:5173',
            'Access-Control-Request-Method' => 'POST',
            'Access-Control-Request-Headers' => 'authorization, content-type',
        ])->options('/api/ping')
            ->assertNoContent()
            ->assertHeader('Access-Control-Allow-Origin', 'http://localhost:5173');
    }

    public function test_unknown_api_route_returns_json_404(): void
    {
        $this->get('/api/tidak-ada')
            ->assertNotFound()
            ->assertJsonStructure(['message']);
    }
}
