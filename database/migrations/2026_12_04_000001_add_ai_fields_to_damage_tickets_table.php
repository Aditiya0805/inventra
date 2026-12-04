<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('damage_tickets', function (Blueprint $table) {
            $table->string('ai_suggested_title')->nullable()->after('photo');
            $table->string('ai_detected_object')->nullable()->after('ai_suggested_title');
            $table->string('ai_urgency_level', 20)->nullable()->after('ai_detected_object');
            $table->text('ai_initial_action')->nullable()->after('ai_urgency_level');
            $table->boolean('is_ai_accurate')->nullable()->after('ai_initial_action');
        });
    }

    public function down(): void
    {
        Schema::table('damage_tickets', function (Blueprint $table) {
            $table->dropColumn([
                'ai_suggested_title',
                'ai_detected_object',
                'ai_urgency_level',
                'ai_initial_action',
                'is_ai_accurate',
            ]);
        });
    }
};
