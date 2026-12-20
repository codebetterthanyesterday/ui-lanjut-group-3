<?php

namespace Database\Seeders;

use App\Models\User;
use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\Hash;

class AdminSeeder extends Seeder
{
    /**
     * Buat (atau perbarui) satu akun admin untuk masuk ke dashboard CMS.
     * Kredensial diambil dari .env: ADMIN_NAME, ADMIN_EMAIL, ADMIN_PASSWORD.
     */
    public function run(): void
    {
        $email = env('ADMIN_EMAIL', 'admin@portofolio.test');
        if (User::whereEmail($email)->where('role', '!=', 'admin')->exists()) {
            throw new \LogicException('Email admin sudah digunakan anggota.');
        }
        User::unguarded(fn () => User::updateOrCreate(
            ['email' => env('ADMIN_EMAIL', 'admin@portofolio.test')],
            [
                'role' => 'admin', 'name' => env('ADMIN_NAME', 'Admin Portofolio'),
                'password' => Hash::make(env('ADMIN_PASSWORD', 'password')),
                'email_verified_at' => now(),
            ],
        ));
    }
}
