<?php

namespace App\Http\Requests;

use App\Models\Member;
use App\Models\Message;
use Closure;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class StoreMessageRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    protected function prepareForValidation(): void
    {
        $updates = [];

        if ($this->has('phone') && is_string($this->input('phone'))) {
            $updates['phone'] = preg_replace('/[\s-]+/', '', trim($this->input('phone')));
        }

        if ($this->has('name') && is_string($this->input('name'))) {
            $updates['name'] = trim($this->input('name'));
        }

        if ($this->has('email') && is_string($this->input('email'))) {
            $updates['email'] = trim($this->input('email'));
        }

        if ($this->has('body') && is_string($this->input('body'))) {
            $updates['body'] = trim($this->input('body'));
        }

        // Izinkan slug anggota dikirim lewat kolom `to` (selain `to_member_id`).
        if (! $this->filled('to_member_id') && $this->filled('to')) {
            $to = trim((string) $this->input('to'));
            if ($to === '' || $to === 'tim') {
                $updates['to_member_id'] = null;
            } else {
                $memberId = Member::where('slug', $to)->value('id');
                $updates['to_member_id'] = $memberId ?? -1;
            }
        }

        if ($updates !== []) {
            $this->merge($updates);
        }
    }

    /**
     * @return array<string, mixed>
     */
    public function rules(): array
    {
        return [
            'to_member_id' => [
                'nullable',
                'integer',
                Rule::exists('members', 'id')->whereNull('deleted_at'),
                // Pilihan yang penuh sudah nonaktif di form; permintaan langsung ke API tetap ditolak.
                function (string $attribute, mixed $value, Closure $fail): void {
                    if (Member::whereKey($value)->where('is_available', false)->exists()) {
                        $fail('Anggota ini sedang tidak menerima proyek. Pilih anggota lain atau kirim ke tim.');
                    }
                },
            ],
            'name' => ['required', 'string', 'min:3', 'max:120'],
            'email' => ['required', 'string', 'email', 'max:160'],
            'phone' => ['required', 'string', 'max:30', 'regex:/^(\+62|62|0)8\d{7,11}$/'],
            'need' => ['required', 'string', Rule::in(Message::NEEDS)],
            'body' => ['required', 'string', 'min:20', 'max:500'],
        ];
    }

    /**
     * @return array<string, string>
     */
    public function messages(): array
    {
        return [
            'to_member_id.integer' => 'Tujuan anggota tidak valid.',
            'to_member_id.exists' => 'Anggota tujuan tidak ditemukan.',
            'name.required' => 'Nama wajib diisi.',
            'name.min' => 'Nama minimal 3 huruf.',
            'name.max' => 'Nama maksimal 120 karakter.',
            'email.required' => 'Email wajib diisi.',
            'email.email' => 'Format email tidak valid (contoh: nama@domain.com).',
            'email.max' => 'Email maksimal 160 karakter.',
            'phone.required' => 'Nomor HP wajib diisi.',
            'phone.max' => 'Nomor HP maksimal 30 karakter.',
            'phone.regex' => 'Format nomor HP harus 08xx atau +628xx.',
            'need.required' => 'Pilih salah satu kebutuhan.',
            'need.in' => 'Pilihan kebutuhan tidak valid.',
            'body.required' => 'Ceritakan sedikit kebutuhanmu.',
            'body.min' => 'Pesan minimal 20 karakter.',
            'body.max' => 'Pesan maksimal 500 karakter.',
        ];
    }
}
