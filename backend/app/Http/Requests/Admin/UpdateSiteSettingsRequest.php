<?php

namespace App\Http\Requests\Admin;

use Illuminate\Foundation\Http\FormRequest;

class UpdateSiteSettingsRequest extends FormRequest
{
    public function rules(): array
    {
        return [
            'hero' => ['sometimes', 'array:lede'],
            'hero.lede' => ['nullable', 'string', 'max:400'],
            'about' => ['sometimes', 'array:manifesto'],
            'about.manifesto' => ['nullable', 'string', 'max:500'],
            'contact' => ['sometimes', 'array:email'],
            'contact.email' => ['nullable', 'email:rfc', 'max:254'],
            'social' => ['sometimes', 'array:github,instagram,linkedin'],
            'social.github' => ['nullable', 'url:http,https', 'max:500'],
            'social.instagram' => ['nullable', 'url:http,https', 'max:500'],
            'social.linkedin' => ['nullable', 'url:http,https', 'max:500'],
            'seo' => ['sometimes', 'array:title,description'],
            'seo.title' => ['nullable', 'string', 'max:120'],
            'seo.description' => ['nullable', 'string', 'max:320'],
        ];
    }
}
