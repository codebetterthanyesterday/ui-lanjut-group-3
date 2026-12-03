<?php

namespace App\Http\Requests\Admin;

class UpdateMemberRequest extends MemberRequest
{
    /** PUT/PATCH boleh mengirim sebagian kolom, mis. hanya is_available dari daftar CMS. */
    protected function partial(): bool
    {
        return true;
    }
}
