<?php

namespace App\Http\Requests\Admin;

use Illuminate\Foundation\Http\FormRequest;

class ReplyMessageRequest extends FormRequest
{
    public function authorize(): bool
    {
        return $this->user() !== null;
    }

    protected function prepareForValidation(): void
    {
        if ($this->has('reply') && is_string($this->input('reply'))) {
            $this->merge(['reply' => trim($this->input('reply'))]);
        }
    }

    /**
     * @return array<string, mixed>
     */
    public function rules(): array
    {
        return [
            'reply' => ['required', 'string', 'min:5', 'max:2000'],
        ];
    }

    /**
     * @return array<string, string>
     */
    public function messages(): array
    {
        return [
            'reply.required' => 'Balasan wajib diisi.',
            'reply.min' => 'Balasan minimal 5 karakter.',
            'reply.max' => 'Balasan maksimal 2000 karakter.',
        ];
    }
}
