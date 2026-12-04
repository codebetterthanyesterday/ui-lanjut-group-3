<?php

namespace App\Http\Requests\Admin;

class StoreMemberRequest extends MemberRequest
{
    protected function partial(): bool
    {
        return false;
    }
}
