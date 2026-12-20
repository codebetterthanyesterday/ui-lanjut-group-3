<?php

namespace App\Http\Controllers\Portal;

use App\Models\Member;
use App\Models\User;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Mail;
use Illuminate\Support\Facades\Password;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;

class AccountController
{
    private function send(string $email, string $subject, string $path): void
    {
        $url = rtrim(config('app.frontend_url'), '/').'/'.$path;
        Mail::raw("$subject\n\n$url\n\nAbaikan jika Anda tidak meminta tautan ini.", fn ($mail) => $mail->to($email)->subject($subject));
    }

    public function show(Member $member)
    {
        $account = $member->account;

        return ['account' => $account?->only(['email', 'active', 'role', 'last_login_at']),
            'invitation' => DB::table('member_invitations')->where('member_id', $member->id)->first(['email', 'expires_at']),
            'activity' => DB::table('member_activity')->where('member_id', $member->id)->latest('id')->limit(20)->get(),
            'proposals' => DB::table('project_proposals')->where('member_id', $member->id)->latest('id')->get(),
            'history' => DB::table('member_revisions')->where('member_id', $member->id)->latest('id')->get(['id', 'created_at'])];
    }

    public function invite(Request $request, Member $member)
    {
        $email = Str::lower($request->validate(['email' => 'required|email|max:255'])['email']);
        abort_if($member->user_id, 409);
        $existing = User::whereRaw('lower(email) = ?', [$email])->first();
        if ($existing) {
            abort_unless($existing->is($request->user()) && ! $existing->member()->withTrashed()->exists(), 409, 'Email sudah terhubung.');
            DB::transaction(function () use ($member, $existing) {
                $member->user_id = $existing->id;
                $member->save();
                DB::table('member_invitations')->where('member_id', $member->id)->delete();
                $member->record('Profil dihubungkan ke admin');
            });

            return response()->noContent();
        }
        $token = Str::random(64);
        $table = DB::table('member_invitations');
        $table->where('expires_at', '<=', now())->delete();
        abort_if(DB::table('member_invitations')->where('email', $email)->where('member_id', '!=', $member->id)->exists(), 409, 'Email sudah diundang.');
        DB::table('member_invitations')->updateOrInsert(['member_id' => $member->id], ['email' => $email, 'token' => hash('sha256', $token), 'expires_at' => now()->addDay()]);
        $this->send($email, 'Aktivasi akun 3’s Studio dalam 24 jam', "activate/$token");
        $member->record('Undangan dikirim');

        return response()->noContent();
    }

    public function activate(Request $request)
    {
        $data = $request->validate(['token' => 'required|string|size:64', 'password' => 'required|string|min:8|max:72|confirmed']);
        DB::transaction(function () use ($data) {
            $invite = DB::table('member_invitations')->where('token', hash('sha256', $data['token']))->where('expires_at', '>', now())->lockForUpdate()->first();
            abort_unless($invite, 410, 'Undangan tidak berlaku.');
            $member = Member::lockForUpdate()->findOrFail($invite->member_id);
            abort_if($member->user_id || User::whereEmail($invite->email)->exists(), 409);
            $user = new User(['name' => $member->name, 'email' => $invite->email, 'password' => $data['password']]);
            $user->email_verified_at = now();
            $user->save();
            $member->user_id = $user->id;
            $member->save();
            DB::table('member_invitations')->where('member_id', $member->id)->delete();
            $member->record('Akun diaktifkan');
        });

        return response()->noContent();
    }

    public function manage(Request $request, Member $member)
    {
        $action = $request->validate(['action' => 'required|in:enable,disable,revoke,reset'])['action'];
        $user = $member->account()->whereRole('member')->firstOrFail();
        if ($action === 'reset') {
            return $this->sendReset($user->email);
        }
        if ($action !== 'revoke') {
            $user->active = $action === 'enable';
            $user->save();
        }
        $user->tokens()->delete();
        Password::deleteToken($user);
        $member->record(['enable' => 'Akun diaktifkan kembali', 'disable' => 'Akun dinonaktifkan', 'revoke' => 'Semua sesi dicabut'][$action]);

        return response()->noContent();
    }

    public function forgot(Request $request)
    {
        return $this->sendReset(strtolower($request->validate(['email' => 'required|email'])['email']));
    }

    private function sendReset(string $email)
    {
        Password::sendResetLink(['email' => $email, 'active' => true], function (User $user, string $token) {
            $this->send($user->email, 'Atur ulang kata sandi 3’s Studio dalam 60 menit', "reset-password/$token?email=".rawurlencode($user->email));
        });

        return response()->noContent();
    }

    public function reset(Request $request)
    {
        $data = $request->validate(['email' => 'required|email', 'token' => 'required|string', 'password' => 'required|string|min:8|max:72|confirmed']);
        $result = Password::reset($data + ['active' => true], function (User $user, $password) {
            $user->password = $password;
            $user->save();
            $user->tokens()->delete();
            $user->member?->record('Kata sandi diatur ulang');
        });
        if ($result !== Password::PASSWORD_RESET) {
            throw ValidationException::withMessages(['email' => 'Tautan tidak berlaku. Minta tautan baru.']);
        }

        return response()->noContent();
    }

    public function sessions(Request $request)
    {
        return ['current' => $request->user()->currentAccessToken()->id, 'sessions' => $request->user()->tokens()
            ->when(config('sanctum.expiration'), fn ($q, $minutes) => $q->where('created_at', '>', now()->subMinutes($minutes)))
            ->where(fn ($q) => $q->whereNull('expires_at')->orWhere('expires_at', '>', now()))
            ->latest()->get(['id', 'created_at', 'last_used_at', 'name'])];
    }

    public function revoke(Request $request, int $id)
    {
        $request->user()->tokens()->findOrFail($id)->delete();

        return response()->noContent();
    }
}
