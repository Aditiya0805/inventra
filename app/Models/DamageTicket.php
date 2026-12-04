<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class DamageTicket extends Model
{
    public const STATUSES = [
        'dilaporkan' => 'Dilaporkan',
        'diverifikasi' => 'Diverifikasi',
        'dalam_perbaikan' => 'Dalam Perbaikan',
        'selesai' => 'Selesai',
        'tidak_dapat_diperbaiki' => 'Tidak Dapat Diperbaiki',
    ];

    public const URGENCIES = [
        'rendah' => 'Rendah',
        'sedang' => 'Sedang',
        'tinggi' => 'Tinggi',
        'kritis' => 'Kritis',
    ];

    protected $fillable = [
        'code',
        'asset_id',
        'room_id',
        'reporter_id',
        'title',
        'description',
        'photo',
        'ai_suggested_title',
        'ai_detected_object',
        'ai_urgency_level',
        'ai_initial_action',
        'is_ai_accurate',
        'urgency',
        'status',
        'technician_id',
        'cost',
        'repair_notes',
        'verified_at',
        'resolved_at',
    ];

    protected $appends = ['photo_url'];

    public function getPhotoUrlAttribute(): ?string
    {
        return $this->photo ? \Illuminate\Support\Facades\Storage::disk('public')->url($this->photo) : null;
    }

    protected function casts(): array
    {
        return [
            'verified_at' => 'datetime',
            'resolved_at' => 'datetime',
            'cost' => 'decimal:2',
            'is_ai_accurate' => 'boolean',
        ];
    }

    public function asset(): BelongsTo
    {
        return $this->belongsTo(Asset::class);
    }

    public function room(): BelongsTo
    {
        return $this->belongsTo(Room::class);
    }

    public function reporter(): BelongsTo
    {
        return $this->belongsTo(User::class, 'reporter_id');
    }

    public function technician(): BelongsTo
    {
        return $this->belongsTo(User::class, 'technician_id');
    }

    public function statusLabel(): string
    {
        return self::STATUSES[$this->status] ?? $this->status;
    }

    public function hasAiAnalysis(): bool
    {
        return filled($this->ai_suggested_title)
            || filled($this->ai_detected_object)
            || filled($this->ai_urgency_level)
            || filled($this->ai_initial_action);
    }

    /**
     * Ringkasan metrik evaluasi akurasi Gemini AI untuk pemantauan & Tugas Akhir.
     *
     * @return array{total_analyzed: int, verified_count: int, accurate_count: int, inaccurate_count: int, accuracy_rate: float|null, model: string}
     */
    public static function aiMetrics(): array
    {
        $totalAnalyzed = static::query()
            ->where(function ($q) {
                $q->whereNotNull('ai_suggested_title')
                    ->orWhereNotNull('ai_detected_object')
                    ->orWhereNotNull('ai_initial_action');
            })
            ->count();

        $verifiedCount = static::query()->whereNotNull('is_ai_accurate')->count();
        $accurateCount = static::query()->where('is_ai_accurate', true)->count();
        $inaccurateCount = static::query()->where('is_ai_accurate', false)->count();

        return [
            'total_analyzed' => $totalAnalyzed,
            'verified_count' => $verifiedCount,
            'accurate_count' => $accurateCount,
            'inaccurate_count' => $inaccurateCount,
            'accuracy_rate' => $verifiedCount > 0 ? round(($accurateCount / $verifiedCount) * 100, 1) : null,
            'model' => (string) (config('services.gemini.model') ?: 'gemini-2.5-flash'),
        ];
    }

    public static function generateCode(): string
    {
        $last = static::query()->orderByDesc('id')->first();
        $number = $last && preg_match('/-(\d+)$/', $last->code, $matches) ? ((int) $matches[1]) + 1 : 1;

        return 'TKT-'.now()->format('Ym').'-'.str_pad((string) $number, 3, '0', STR_PAD_LEFT);
    }
}
