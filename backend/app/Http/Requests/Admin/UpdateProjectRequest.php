<?php

namespace App\Http\Requests\Admin;

class UpdateProjectRequest extends ProjectRequest
{
    /** PUT/PATCH boleh mengirim sebagian kolom, mis. hanya status atau is_featured dari CMS. */
    protected function partial(): bool
    {
        return true;
    }
}
