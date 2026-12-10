<?php

namespace App\Http\Requests\Admin;

use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Support\Carbon;

/**
 * Jadwalkan draf terbit otomatis (E9-21). publish_at berupa waktu ISO 8601 (boleh dengan zona waktu).
 */
class SchedulePageRequest extends FormRequest
{
    public function rules(): array
    {
        return [
            'publish_at' => ['required', 'date', 'after:now'],
        ];
    }

    /**
     * @return array<string, string>
     */
    public function messages(): array
    {
        return [
            'publish_at.required' => 'Waktu terbit wajib diisi.',
            'publish_at.date' => 'Waktu terbit tidak valid.',
            'publish_at.after' => 'Waktu terbit harus setelah sekarang.',
        ];
    }

    /** Waktu terbit dalam zona waktu aplikasi, karena kolom timestamp disimpan tanpa zona. */
    public function publishAt(): Carbon
    {
        return Carbon::parse($this->validated('publish_at'))->setTimezone(config('app.timezone'));
    }
}
