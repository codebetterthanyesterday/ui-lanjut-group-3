<?php

namespace App\Http\Requests\Admin;

class StoreProjectRequest extends ProjectRequest
{
    protected function partial(): bool
    {
        return false;
    }
}
