<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('messages', function (Blueprint $table) {
            $table->id();
            $table->string('reference', 24)->unique();
            $table->foreignId('to_member_id')->nullable()->constrained('members')->nullOnDelete();
            $table->string('name', 120);
            $table->string('email', 160);
            $table->string('phone', 30);
            $table->string('need', 60);
            $table->text('body');
            $table->string('status', 20)->default('sent')->index();
            $table->text('reply')->nullable();
            $table->timestamp('read_at')->nullable();
            $table->timestamp('replied_at')->nullable();
            $table->timestamps();
            $table->softDeletes();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('messages');
    }
};
