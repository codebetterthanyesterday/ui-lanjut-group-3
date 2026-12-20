<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('users', function (Blueprint $t) {
            $t->string('role')->default('member');
            $t->boolean('active')->default(true);
            $t->timestamp('last_login_at')->nullable();
        });
        // Sebelum portal, semua akun adalah pengelola CMS.
        DB::table('users')->update(['role' => 'admin']);
        Schema::table('media', fn (Blueprint $t) => $t->foreignId('user_id')->nullable()->constrained()->nullOnDelete());
        Schema::table('members', function (Blueprint $t) {
            $t->foreignId('user_id')->nullable()->unique()->constrained()->nullOnDelete();
            $t->foreignId('cv_media_id')->nullable()->constrained('media')->nullOnDelete();
            $t->unsignedInteger('version')->default(1);
            $t->json('draft')->nullable();
            $t->unsignedInteger('draft_version')->default(0);
            $t->unsignedInteger('draft_base')->nullable();
        });
        Schema::table('project_member', function (Blueprint $t) {
            $t->boolean('visible')->default(true);
            $t->boolean('personal_featured')->default(false);
            $t->unsignedInteger('personal_order')->default(0);
        });
        Schema::create('member_invitations', function (Blueprint $t) {
            $t->foreignId('member_id')->primary()->constrained()->cascadeOnDelete();
            $t->string('email')->unique();
            $t->string('token')->unique();
            $t->timestamp('expires_at');
        });
        foreach (['member_revisions', 'member_activity', 'project_proposals'] as $name) {
            Schema::create($name, function (Blueprint $t) use ($name) {
                $t->id();
                $t->foreignId('member_id')->constrained()->cascadeOnDelete();
                $t->foreignId('user_id')->nullable()->constrained()->nullOnDelete();
                $t->timestamp('created_at')->useCurrent();
                if ($name === 'member_revisions') {
                    $t->json('profile');
                }
                if ($name === 'member_activity') {
                    $t->string('action');
                }
                if ($name === 'project_proposals') {
                    $t->string('title');
                    $t->text('summary');
                    $t->string('status')->default('pending');
                }
            });
        }
    }

    public function down(): void
    {
        foreach (['member_revisions', 'member_activity', 'project_proposals', 'member_invitations'] as $name) {
            Schema::dropIfExists($name);
        }
        Schema::table('project_member', fn (Blueprint $t) => $t->dropColumn(['visible', 'personal_featured', 'personal_order']));
        Schema::table('members', function (Blueprint $t) {
            $t->dropUnique(['user_id']);
            $t->dropConstrainedForeignId('user_id');
            $t->dropConstrainedForeignId('cv_media_id');
            $t->dropColumn(['version', 'draft', 'draft_version', 'draft_base']);
        });
        Schema::table('media', fn (Blueprint $t) => $t->dropConstrainedForeignId('user_id'));
        Schema::table('users', fn (Blueprint $t) => $t->dropColumn(['role', 'active', 'last_login_at']));
    }
};
