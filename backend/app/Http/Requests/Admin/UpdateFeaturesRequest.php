<?php

namespace App\Http\Requests\Admin;

use App\Models\Feature;
use Illuminate\Foundation\Http\FormRequest;

class UpdateFeaturesRequest extends FormRequest
{
    /** Semua fitur dikirim sekaligus, jadi keadaannya selalu utuh. */
    public function rules(): array
    {
        return array_map(fn () => ['required', 'boolean'], Feature::DEFAULTS);
    }
}
