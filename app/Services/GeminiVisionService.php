<?php

namespace App\Services;

use App\Models\Asset;
use App\Models\AssetCategory;
use App\Models\Room;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Str;
use RuntimeException;

class GeminiVisionService
{
    public function __construct(
        private readonly GeminiClient $client,
    ) {}

    /**
     * Analyze a damage proof photo using Google Gemini Multimodal API with Structured Output.
     *
     * @return array{
     *     judul_laporan: string,
     *     nama_objek: string,
     *     tingkat_urgensi: string,
     *     rekomendasi_tindakan: string,
     *     suggested_asset_id: int|null,
     *     model: string,
     *     latency_ms: int
     * }
     */
    public function analyzeDamagePhoto(UploadedFile|string $photo, ?string $mimeType = null): array
    {
        if ($photo instanceof UploadedFile) {
            $rawBytes = file_get_contents($photo->getRealPath());
            $mimeType = $mimeType ?: ($photo->getMimeType() ?: 'image/jpeg');
        } else {
            if (! is_file($photo)) {
                throw new RuntimeException('File foto kerusakan tidak ditemukan untuk dianalisis.');
            }
            $rawBytes = file_get_contents($photo);
            $mimeType = $mimeType ?: (mime_content_type($photo) ?: 'image/jpeg');
        }

        if ($rawBytes === false || $rawBytes === '') {
            throw new RuntimeException('Gagal membaca data biner foto yang diunggah.');
        }

        $grounding = $this->buildInventoryGrounding();

        $prompt = <<<PROMPT
Anda adalah asisten analisis pemeliharaan sarana prasarana sekolah (Inventra — MA Muhammadiyah Bandar Lampung).
Analisis foto kerusakan aset/fasilitas sekolah ini secara objektif dalam bahasa Indonesia.

Konteks inventaris yang terdaftar di database sekolah saat ini:
- Kategori aset: {$grounding['categories']}
- Contoh nama aset: {$grounding['assets']}
- Contoh ruangan/fasilitas: {$grounding['rooms']}

Aturan klasifikasi:
1. `judul_laporan`: ringkas, spesifik, dan jelas (maksimal 80 karakter), misalnya "Layar Proyektor Bergaris" atau "Kaki Meja Siswa Patah".
2. `nama_objek`: identifikasi objek kerusakan dengan mencocokkan nama kategori atau aset sekolah di atas jika sesuai.
3. `tingkat_urgensi`: pilih HANYA satu nilai dari enum:
   - `rendah`: kerusakan kosmetik / ringan, fungsi utama tetap berjalan.
   - `sedang`: mengganggu kenyamanan atau sebagian fungsi, perlu jadwal perbaikan.
   - `tinggi`: perangkat/fasilitas tidak dapat dipakai untuk KBM/operasional.
   - `kritis`: berisiko keselamatan (listrik, kebocoran parah, struktur roboh, kaca pecah, korsleting) dan butuh tindakan darurat segera.
4. `rekomendasi_tindakan`: tulis 1–3 kalimat ringkas berisi dugaan penyebab awal dan langkah penanganan/pencegahan awal untuk pelapor dan teknisi.
PROMPT;

        $response = $this->client->generateContent([
            'contents' => [
                [
                    'role' => 'user',
                    'parts' => [
                        ['text' => $prompt],
                        [
                            'inlineData' => [
                                'mimeType' => $mimeType,
                                'data' => base64_encode($rawBytes),
                            ],
                        ],
                    ],
                ],
            ],
            'generationConfig' => [
                'temperature' => 0.2,
                'responseMimeType' => 'application/json',
                'responseSchema' => [
                    'type' => 'OBJECT',
                    'properties' => [
                        'judul_laporan' => [
                            'type' => 'STRING',
                            'description' => 'Judul singkat laporan kerusakan aset atau ruangan dalam bahasa Indonesia.',
                        ],
                        'nama_objek' => [
                            'type' => 'STRING',
                            'description' => 'Nama objek atau kategori aset sekolah yang terdeteksi pada gambar.',
                        ],
                        'tingkat_urgensi' => [
                            'type' => 'STRING',
                            'enum' => ['rendah', 'sedang', 'tinggi', 'kritis'],
                            'description' => 'Tingkat urgensi penanganan kerusakan.',
                        ],
                        'rekomendasi_tindakan' => [
                            'type' => 'STRING',
                            'description' => 'Rekomendasi tindakan awal bagi pelapor dan teknisi.',
                        ],
                    ],
                    'required' => [
                        'judul_laporan',
                        'nama_objek',
                        'tingkat_urgensi',
                        'rekomendasi_tindakan',
                    ],
                ],
            ],
        ]);

        $decoded = json_decode($this->stripCodeFence($response['text']), true);
        if (! is_array($decoded)) {
            throw new RuntimeException('Respons JSON dari Gemini Vision tidak valid.');
        }

        $urgency = Str::lower((string) ($decoded['tingkat_urgensi'] ?? 'sedang'));
        if (! in_array($urgency, ['rendah', 'sedang', 'tinggi', 'kritis'], true)) {
            $urgency = 'sedang';
        }

        $detectedObject = Str::limit(trim((string) ($decoded['nama_objek'] ?? 'Aset / Fasilitas Sekolah')), 150, '');
        $title = Str::limit(trim((string) ($decoded['judul_laporan'] ?? "Kerusakan {$detectedObject}")), 150, '');
        $action = trim((string) ($decoded['rekomendasi_tindakan'] ?? 'Perlu pemeriksaan lebih lanjut oleh teknisi sarana prasarana.'));

        return [
            'judul_laporan' => $title,
            'nama_objek' => $detectedObject,
            'tingkat_urgensi' => $urgency,
            'rekomendasi_tindakan' => $action,
            'suggested_asset_id' => $this->matchAssetId($detectedObject),
            'model' => $response['model'],
            'latency_ms' => $response['latency_ms'],
        ];
    }

    /**
     * Build concise inventory context for In-Context Grounding.
     *
     * @return array{categories: string, assets: string, rooms: string}
     */
    private function buildInventoryGrounding(): array
    {
        $categories = AssetCategory::query()->orderBy('name')->pluck('name')->implode(', ');
        $assets = Asset::query()
            ->where('status', '!=', 'dihapuskan')
            ->select('name')
            ->distinct()
            ->orderBy('name')
            ->limit(40)
            ->pluck('name')
            ->implode(', ');
        $rooms = Room::query()->orderBy('name')->pluck('name')->implode(', ');

        return [
            'categories' => $categories ?: 'Kursi, Meja, Papan Tulis, Proyektor, AC, Komputer, Printer',
            'assets' => $assets ?: 'Kursi Siswa, Meja Siswa, Proyektor Kelas, AC Split, Laptop, Komputer Desktop',
            'rooms' => $rooms ?: 'Ruang Kelas, Lab Komputer, Lab IPA, Perpustakaan, Aula Serbaguna, Mushola',
        ];
    }

    private function matchAssetId(string $detectedObject): ?int
    {
        $keyword = Str::lower(trim($detectedObject));
        if ($keyword === '') {
            return null;
        }

        $exact = Asset::query()
            ->where('status', '!=', 'dihapuskan')
            ->whereRaw('LOWER(name) = ?', [$keyword])
            ->value('id');
        if ($exact) {
            return (int) $exact;
        }

        $terms = collect(preg_split('/[\s,\/-]+/', $keyword))
            ->filter(fn ($term) => mb_strlen($term) >= 3)
            ->take(3);

        foreach ($terms as $term) {
            $match = Asset::query()
                ->where('status', '!=', 'dihapuskan')
                ->where(function ($q) use ($term) {
                    $q->where('name', 'like', "%{$term}%")
                        ->orWhereHas('category', fn ($cat) => $cat->where('name', 'like', "%{$term}%"));
                })
                ->value('id');

            if ($match) {
                return (int) $match;
            }
        }

        return null;
    }

    private function stripCodeFence(string $raw): string
    {
        $trimmed = trim($raw);
        if (str_starts_with($trimmed, '```')) {
            $trimmed = preg_replace('/^```(?:json)?\s*|\s*```$/', '', $trimmed) ?? $trimmed;
        }

        return trim($trimmed);
    }
}
