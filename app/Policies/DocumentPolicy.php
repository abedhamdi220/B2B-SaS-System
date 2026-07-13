<?php

namespace App\Policies;

use App\Models\Document;
use App\Models\User;
use Illuminate\Auth\Access\HandlesAuthorization;

class DocumentPolicy
{
    use HandlesAuthorization;


    private function isSameVendor(User $user, Document $document): bool
    {
        return $user->vendor_id === $document->vendor_id;
    }


    public function view(User $user, Document $document): bool
    {
        return $this->isSameVendor($user, $document);
    }

    public function createOrExport(User $user, Document $document): bool
    {
        
        return $this->isSameVendor($user, $document) && in_array($user->role, ['admin', 'manager']);
    }


    public function cleanse(User $user, Document $document): bool
    {

        return $this->isSameVendor($user, $document) && $user->role === 'admin';
    }
}
