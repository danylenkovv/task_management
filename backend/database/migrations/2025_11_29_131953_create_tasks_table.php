<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Run the migrations.
     */
    public function up(): void
    {
        $pendingStatus = DB::table('statuses')->where('slug', 'pending')->first();
        $mediumPriority = DB::table('priorities')->where('slug', 'medium')->first();

        $defaultStatusId = $pendingStatus ? $pendingStatus->id : null;
        $defaultPriorityId = $mediumPriority ? $mediumPriority->id : null;

        Schema::create('tasks', function (Blueprint $table) use ($defaultStatusId, $defaultPriorityId) {
            $table->id();
            $table->string('title');
            $table->text('description')->nullable();
            $table->unsignedBigInteger('status_id')->default($defaultStatusId);
            $table->unsignedBigInteger('priority_id')->default($defaultPriorityId);
            $table->foreignId('project_id')->constrained()->onDelete('cascade');
            $table->foreignId('user_id')->nullable()->constrained()->onDelete('set null');
            $table->timestamps();

            $table->foreign('status_id')->references('id')->on('statuses')->onDelete('restrict');
            $table->foreign('priority_id')->references('id')->on('priorities')->onDelete('restrict');
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::dropIfExists('tasks');
    }
};
