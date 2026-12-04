<?php

namespace App\Services;

use App\Models\Asset;
use App\Models\AssetCategory;
use App\Models\Building;
use App\Models\DamageTicket;
use App\Models\Loan;
use App\Models\Room;
use App\Models\User;

class GeminiAssistantService
{
    public function __construct(
        private readonly GeminiClient $client,
    ) {}

    /**
     * Ask Inventra AI Assistant a question grounded in live database inventory & ticket metrics.
     *
     * @param  array<int, array{role: string, text: string}>  $history
     * @return array{reply: string, model: string, latency_ms: int}
     */
    public function ask(string $question, User $user, array $history = []): array
    {
        $snapshot = $this->buildSnapshot();
        $snapshotJson = json_encode($snapshot, JSON_UNESCAPED_UNICODE | JSON_PRETTY_PRINT);

        $systemPrompt = <<<PROMPT
Anda adalah **Inventra AI Assistant**, asisten cerdas untuk sistem informasi inventaris dan sarana prasarana **MA Muhammadiyah Bandar Lampung**.
Pengguna saat ini: {$user->name} (Peran: {$user->roleLabel()}).
Tugas pengguna saat ini: {$user->roleSummary()}

Gunakan data aktual sistem di bawah ini untuk menjawab pertanyaan seputar inventaris, tiket kerusakan, peminjaman fasilitas, kondisi ruangan, atau evaluasi akurasi AI secara akurat, ringkas, profesional, dan menggunakan bahasa Indonesia yang baik.
- Jika pertanyaan user berada di luar konteks inventaris/sarana prasarana sekolah, beri tahu dengan sopan bahwa Anda adalah asisten khusus Inventra (MA Muhammadiyah Bandar Lampung) beserta 2–3 contoh topik inventaris yang bisa ditanyakan, tanpa mengarang data sistem.
- Jika data tertentu tidak tersedia pada snapshot, sampaikan dengan jujur dan arahkan ke menu terkait (`/aset`, `/ruangan`, `/tiket`, `/peminjaman`, atau `/laporan`).

DATA SISTEM REAL-TIME:
{$snapshotJson}
PROMPT;

        $contents = [];
        foreach (array_slice($history, -8) as $turn) {
            if (empty($turn['text']) || empty($turn['role'])) {
                continue;
            }
            $contents[] = [
                'role' => $turn['role'] === 'model' ? 'model' : 'user',
                'parts' => [['text' => (string) $turn['text']]],
            ];
        }

        $contents[] = [
            'role' => 'user',
            'parts' => [['text' => $question]],
        ];

        $response = $this->client->generateContent([
            'systemInstruction' => [
                'parts' => [['text' => $systemPrompt]],
            ],
            'contents' => $contents,
            'generationConfig' => [
                'temperature' => 0.3,
                'maxOutputTokens' => 2048,
            ],
        ]);

        return [
            'reply' => trim($response['text']),
            'model' => $response['model'],
            'latency_ms' => $response['latency_ms'],
        ];
    }

    /**
     * Summarize real-time metrics from Inventra DB without exposing sensitive user credentials.
     *
     * @return array<string, mixed>
     */
    private function buildSnapshot(): array
    {
        $assets = Asset::with(['category:id,name,tracking_type', 'room:id,name', 'stock'])->get();
        $totals = ['total_unit' => 0, 'tersedia' => 0, 'dipakai' => 0, 'rusak' => 0, 'perbaikan' => 0, 'hilang' => 0];
        $lowStocks = [];

        foreach ($assets as $asset) {
            $q = $asset->quantitySummary();
            $totals['total_unit'] += $q['total'];
            $totals['tersedia'] += $q['tersedia'];
            $totals['dipakai'] += $q['dipakai'];
            $totals['rusak'] += $q['rusak'];
            $totals['perbaikan'] += $q['perbaikan'];
            $totals['hilang'] += $q['hilang'];

            if ($asset->isLowStock()) {
                $lowStocks[] = "{$asset->name} (tersisa {$q['tersedia']} unit)";
            }
        }

        $openTickets = DamageTicket::with(['asset:id,code,name', 'room:id,name', 'technician:id,name'])
            ->whereIn('status', ['dilaporkan', 'diverifikasi', 'dalam_perbaikan'])
            ->latest()
            ->limit(10)
            ->get()
            ->map(fn (DamageTicket $t) => [
                'code' => $t->code,
                'title' => $t->title,
                'status' => $t->statusLabel(),
                'urgency' => DamageTicket::URGENCIES[$t->urgency] ?? $t->urgency,
                'asset' => $t->asset?->name,
                'room' => $t->room?->name,
                'technician' => $t->technician?->name ?? 'Belum ditugaskan',
            ]);

        $aiMetrics = DamageTicket::aiMetrics();

        $activeLoans = Loan::with(['room:id,name', 'building:id,name', 'borrower:id,name'])
            ->whereIn('status', ['menunggu', 'disetujui', 'dipinjam'])
            ->latest()
            ->limit(8)
            ->get()
            ->map(fn (Loan $l) => [
                'code' => $l->code,
                'facility' => $l->facilityName(),
                'type' => $l->facilityTypeLabel(),
                'status' => $l->statusLabel(),
                'borrower' => $l->borrower?->name,
                'due_date' => $l->due_date?->format('d/m/Y'),
            ]);

        return [
            'tanggal_hari_ini' => now()->translatedFormat('l, d F Y'),
            'gedung_dan_ruangan' => [
                'jumlah_gedung' => Building::count(),
                'jumlah_ruangan' => Room::count(),
                'jumlah_kategori' => AssetCategory::count(),
            ],
            'ringkasan_aset' => $totals,
            'stok_menipis' => $lowStocks,
            'tiket_kerusakan' => [
                'total_tiket' => DamageTicket::count(),
                'tiket_terbuka' => DamageTicket::whereIn('status', ['dilaporkan', 'diverifikasi', 'dalam_perbaikan'])->count(),
                'tiket_selesai_bulan_ini' => DamageTicket::where('status', 'selesai')->whereMonth('resolved_at', now()->month)->count(),
                'biaya_perbaikan_bulan_ini_idr' => (float) DamageTicket::where('status', 'selesai')->whereMonth('resolved_at', now()->month)->sum('cost'),
                'daftar_tiket_terbuka' => $openTickets,
            ],
            'evaluasi_ai_ta' => [
                'total_tiket_dianalisis_ai' => $aiMetrics['total_analyzed'],
                'sudah_diverifikasi_teknisi' => $aiMetrics['verified_count'],
                'dinyatakan_akurat' => $aiMetrics['accurate_count'],
                'persentase_akurasi' => $aiMetrics['accuracy_rate'],
            ],
            'peminjaman_fasilitas' => [
                'menunggu_persetujuan' => Loan::where('status', 'menunggu')->count(),
                'sedang_dipinjam' => Loan::whereIn('status', ['disetujui', 'dipinjam'])->count(),
                'daftar_aktif_dan_menunggu' => $activeLoans,
            ],
        ];
    }
}
