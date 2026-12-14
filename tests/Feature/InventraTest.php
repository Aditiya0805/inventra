<?php

namespace Tests\Feature;

use App\Models\Asset;
use App\Models\AssetCategory;
use App\Models\AssetStock;
use App\Models\DamageTicket;
use App\Models\Loan;
use App\Models\Room;
use App\Models\RoomBooking;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Storage;
use Tests\TestCase;

class InventraTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        $this->seed();
    }

    public function test_login_screen_is_available(): void
    {
        $this->get('/login')
            ->assertOk()
            ->assertSee('Inventra');
    }

    public function test_demo_users_can_authenticate(): void
    {
        $user = User::where('email', 'admin@inventra.sch.id')->firstOrFail();

        $this->post('/login', [
            'email' => $user->email,
            'password' => 'password',
        ])->assertRedirect('/dashboard');

        $this->assertAuthenticatedAs($user);
    }

    public function test_role_based_access_is_enforced(): void
    {
        $viewer = User::where('role', 'viewer')->firstOrFail();
        $guru = User::where('email', 'guru@inventra.sch.id')->firstOrFail();
        $superAdmin = User::where('email', 'admin@inventra.sch.id')->firstOrFail();
        $sarpras = User::where('email', 'sarpras@inventra.sch.id')->firstOrFail();
        $teknisi = User::where('email', 'teknisi@inventra.sch.id')->firstOrFail();

        // Laporan & Log Aktivitas (khusus Super Admin; Viewer bisa Laporan saja)
        $this->actingAs($viewer)->get('/laporan')->assertOk();
        $this->actingAs($viewer)->get('/pengaturan')->assertForbidden();
        $this->actingAs($guru)->get('/laporan')->assertForbidden();
        $this->actingAs($sarpras)->get('/laporan')->assertForbidden();
        $this->actingAs($teknisi)->get('/laporan')->assertForbidden();
        $this->actingAs($superAdmin)->get('/laporan')->assertOk();

        $this->actingAs($superAdmin)->get('/log-aktivitas')->assertOk();
        $this->actingAs($sarpras)->get('/log-aktivitas')->assertForbidden();
        $this->actingAs($teknisi)->get('/log-aktivitas')->assertForbidden();
        $this->actingAs($guru)->get('/log-aktivitas')->assertForbidden();

        // Pengaturan
        $this->actingAs($superAdmin)->get('/pengaturan')->assertOk();
        $this->actingAs($sarpras)->get('/pengaturan')->assertOk();
        $this->actingAs($teknisi)->get('/pengaturan')->assertForbidden();

        // Super Admin tidak bisa mengelola aset/ruangan/mutasi langsung, tetap bisa lihat halaman list
        $this->actingAs($superAdmin)->get('/aset')->assertOk();
        $this->actingAs($superAdmin)->get('/aset/create')->assertForbidden();
        $this->actingAs($superAdmin)->get('/ruangan')->assertOk();
        $this->actingAs($superAdmin)->get('/ruangan/create')->assertForbidden();
        $this->actingAs($superAdmin)->get('/mutasi')->assertOk();

        // Super Admin maupun Admin Sarpras dapat mengelola data master Gedung & Kategori Aset; selain keduanya dilarang
        $this->actingAs($guru)->post('/pengaturan/gedung', ['code' => 'Z', 'name' => 'Gedung Z', 'floors_count' => 1])->assertForbidden();
        $this->actingAs($teknisi)->post('/pengaturan/kategori', ['name' => 'Uji', 'group' => 'perangkat', 'tracking_type' => 'individual'])->assertForbidden();

        $this->actingAs($superAdmin)->post('/pengaturan/gedung', ['code' => 'Z1', 'name' => 'Gedung Baru', 'floors_count' => 2])->assertRedirect()->assertSessionHasNoErrors();
        $building = \App\Models\Building::where('code', 'Z1')->firstOrFail();
        $this->actingAs($superAdmin)->put("/pengaturan/gedung/{$building->id}", ['code' => 'Z1', 'name' => 'Gedung Diubah', 'floors_count' => 3])->assertRedirect()->assertSessionHasNoErrors();
        $this->assertSame('Gedung Diubah', $building->fresh()->name);
        $this->actingAs($superAdmin)->delete("/pengaturan/gedung/{$building->id}")->assertRedirect();

        $this->actingAs($superAdmin)->post('/pengaturan/kategori', ['name' => 'Kategori Dinamis', 'group' => 'perangkat', 'tracking_type' => 'individual', 'min_stock' => 2])->assertRedirect()->assertSessionHasNoErrors();
        $newCat = AssetCategory::where('name', 'Kategori Dinamis')->firstOrFail();
        $this->actingAs($superAdmin)->put("/pengaturan/kategori/{$newCat->id}", ['name' => 'Kategori Diubah', 'group' => 'furniture', 'tracking_type' => 'bulk', 'min_stock' => 5])->assertRedirect()->assertSessionHasNoErrors();
        $this->assertSame('Kategori Diubah', $newCat->fresh()->name);
        $this->actingAs($superAdmin)->delete("/pengaturan/kategori/{$newCat->id}")->assertRedirect();

        // Admin Sarpras tidak bisa mengelola pengguna / profil sekolah
        $this->actingAs($sarpras)->put('/pengaturan/profil', [
            'school_name' => 'Uji',
            'school_address' => 'Uji',
            'academic_year' => '2026/2027',
        ])->assertForbidden();
    }

    public function test_admin_sarpras_can_create_asset_and_dispose_it(): void
    {
        $sarpras = User::where('email', 'sarpras@inventra.sch.id')->firstOrFail();
        $superAdmin = User::where('email', 'admin@inventra.sch.id')->firstOrFail();
        $category = AssetCategory::where('tracking_type', 'individual')->firstOrFail();
        $room = Room::firstOrFail();

        $payload = [
            'name' => 'Aset Uji Fitur',
            'code' => 'UJI-TEST-001',
            'category_id' => $category->id,
            'room_id' => $room->id,
            'acquisition_date' => now()->toDateString(),
            'value' => 125000,
            'funding_source' => 'BOS',
            'status' => 'tersedia',
        ];

        // Super Admin tidak berwenang menambah aset
        $this->actingAs($superAdmin)->post('/aset', $payload)->assertForbidden();

        $response = $this->actingAs($sarpras)->post('/aset', $payload);

        $asset = Asset::where('code', 'UJI-TEST-001')->firstOrFail();
        $response->assertRedirect(route('assets.show', $asset));
        $this->assertDatabaseHas('assets', ['id' => $asset->id, 'name' => 'Aset Uji Fitur']);

        $this->actingAs($sarpras)
            ->delete("/aset/{$asset->id}", ['reason' => 'Uji penghapusan aset'])
            ->assertRedirect(route('assets.index'));

        $this->assertDatabaseHas('assets', [
            'id' => $asset->id,
            'status' => 'dihapuskan',
            'disposal_reason' => 'Uji penghapusan aset',
        ]);

        $this->actingAs($sarpras)
            ->post("/aset/{$asset->id}/restore")
            ->assertRedirect();

        $this->assertDatabaseHas('assets', ['id' => $asset->id, 'status' => 'tersedia']);
    }

    public function test_guru_booking_request_approval_is_split_by_room_type(): void
    {
        $guru = User::where('email', 'guru@inventra.sch.id')->firstOrFail();
        $superAdmin = User::where('email', 'admin@inventra.sch.id')->firstOrFail();
        $sarpras = User::where('email', 'sarpras@inventra.sch.id')->firstOrFail();

        $classRoom = Room::where('type', 'kelas')->firstOrFail();
        $nonClassRoom = Room::where('type', '!=', 'kelas')->firstOrFail();
        $date = now()->addDays(20)->toDateString();

        $this->actingAs($guru)->post('/pemesanan', [
            'room_id' => $classRoom->id,
            'title' => 'Rapat Kelas Uji Fitur',
            'purpose' => 'Menguji alur pemesanan kelas',
            'date' => $date,
            'start_time' => '09:00',
            'end_time' => '10:00',
        ])->assertRedirect();

        $classBooking = RoomBooking::where('title', 'Rapat Kelas Uji Fitur')->firstOrFail();
        $this->assertSame('menunggu', $classBooking->status);

        // Admin Sarpras tidak boleh menyetujui pemesanan kelas
        $this->actingAs($sarpras)
            ->put("/pemesanan/{$classBooking->id}/status", ['status' => 'disetujui'])
            ->assertForbidden();

        // Super Admin menyetujui pemesanan kelas
        $this->actingAs($superAdmin)
            ->put("/pemesanan/{$classBooking->id}/status", ['status' => 'disetujui'])
            ->assertRedirect();
        $this->assertSame('disetujui', $classBooking->fresh()->status);

        // Pemesanan non-kelas
        $this->actingAs($guru)->post('/pemesanan', [
            'room_id' => $nonClassRoom->id,
            'title' => 'Rapat Aula Uji Fitur',
            'purpose' => 'Menguji alur pemesanan ruangan non-kelas',
            'date' => $date,
            'start_time' => '11:00',
            'end_time' => '12:00',
        ])->assertRedirect();

        $facilityBooking = RoomBooking::where('title', 'Rapat Aula Uji Fitur')->firstOrFail();

        // Super Admin tidak boleh menyetujui pemesanan non-kelas
        $this->actingAs($superAdmin)
            ->put("/pemesanan/{$facilityBooking->id}/status", ['status' => 'disetujui'])
            ->assertForbidden();

        // Admin Sarpras menyetujui pemesanan non-kelas
        $this->actingAs($sarpras)
            ->put("/pemesanan/{$facilityBooking->id}/status", ['status' => 'disetujui'])
            ->assertRedirect();
        $this->assertSame('disetujui', $facilityBooking->fresh()->status);
    }

    public function test_bulk_asset_loan_updates_and_restores_stock(): void
    {
        $guru = User::where('email', 'guru@inventra.sch.id')->firstOrFail();
        $sarpras = User::where('email', 'sarpras@inventra.sch.id')->firstOrFail();

        $asset = Asset::query()
            ->whereHas('category', fn ($query) => $query->where('tracking_type', 'bulk'))
            ->whereHas('stock', fn ($query) => $query->where('qty_available', '>=', 2))
            ->firstOrFail();
        $stock = AssetStock::where('asset_id', $asset->id)->firstOrFail();
        $before = $stock->qty_available;

        $this->actingAs($guru)->post('/peminjaman', [
            'asset_id' => $asset->id,
            'quantity' => 2,
            'purpose' => 'Uji peminjaman fitur',
            'start_date' => now()->toDateString(),
            'due_date' => now()->addDays(2)->toDateString(),
        ])->assertRedirect();

        $loan = Loan::where('purpose', 'Uji peminjaman fitur')->firstOrFail();
        $this->assertSame('menunggu', $loan->status);

        $this->actingAs($sarpras)
            ->post("/peminjaman/{$loan->id}/approve")
            ->assertRedirect();

        $this->assertSame('dipinjam', $loan->fresh()->status);
        $this->assertSame($before - 2, $stock->fresh()->qty_available);

        $this->actingAs($sarpras)
            ->post("/peminjaman/{$loan->id}/return")
            ->assertRedirect();

        $this->assertSame('dikembalikan', $loan->fresh()->status);
        $this->assertSame($before, $stock->fresh()->qty_available);
    }

    public function test_individual_asset_cannot_be_loaned_twice(): void
    {
        $guru = User::where('email', 'guru@inventra.sch.id')->firstOrFail();
        $sarpras = User::where('email', 'sarpras@inventra.sch.id')->firstOrFail();

        $asset = Asset::query()
            ->whereHas('category', fn ($query) => $query->where('tracking_type', 'individual'))
            ->where('status', 'tersedia')
            ->whereDoesntHave('loans', fn ($query) => $query->whereIn('status', ['menunggu', 'disetujui', 'dipinjam']))
            ->firstOrFail();

        $payload = [
            'asset_id' => $asset->id,
            'quantity' => 1,
            'purpose' => 'Uji peminjaman individual',
            'start_date' => now()->toDateString(),
            'due_date' => now()->addDays(2)->toDateString(),
        ];

        $this->actingAs($guru)->post('/peminjaman', $payload)->assertRedirect();
        $loan = Loan::where('asset_id', $asset->id)->latest('id')->firstOrFail();

        $this->actingAs($guru)
            ->post('/peminjaman', [...$payload, 'purpose' => 'Uji duplikat individual'])
            ->assertSessionHasErrors('asset_id');
        $this->assertSame(1, Loan::where('asset_id', $asset->id)->count());

        $this->actingAs($guru)
            ->post('/peminjaman', [...$payload, 'quantity' => 2, 'purpose' => 'Uji jumlah individual'])
            ->assertSessionHasErrors('quantity');

        $this->actingAs($sarpras)
            ->post("/peminjaman/{$loan->id}/approve")
            ->assertRedirect();

        $this->assertSame('dipinjam', $loan->fresh()->status);
    }

    public function test_facility_loan_approval_is_split_between_super_admin_and_sarpras(): void
    {
        $guru = User::where('email', 'guru@inventra.sch.id')->firstOrFail();
        $superAdmin = User::where('email', 'admin@inventra.sch.id')->firstOrFail();
        $sarpras = User::where('email', 'sarpras@inventra.sch.id')->firstOrFail();
        $classRoom = Room::where('type', 'kelas')->firstOrFail();
        $specialRoom = Room::where('type', '!=', 'kelas')->firstOrFail();

        // 1. Peminjaman Kelas -> wajib oleh Super Admin
        $this->actingAs($guru)->post('/peminjaman', [
            'facility_id' => "room_{$classRoom->id}",
            'purpose' => 'Uji peminjaman ruang kelas',
            'start_date' => now()->addDays(5)->toDateString(),
            'due_date' => now()->addDays(7)->toDateString(),
        ])->assertRedirect();

        $classLoan = Loan::where('purpose', 'Uji peminjaman ruang kelas')->firstOrFail();
        $this->assertSame('menunggu', $classLoan->status);
        $this->assertSame('kelas', $classLoan->borrowable_type);

        // Admin Sarpras ditolak saat mencoba approve kelas
        $this->actingAs($sarpras)->post("/peminjaman/{$classLoan->id}/approve")->assertForbidden();

        $this->actingAs($superAdmin)->post("/peminjaman/{$classLoan->id}/approve")->assertRedirect();
        $this->assertSame('dipinjam', $classLoan->fresh()->status);

        $this->actingAs($superAdmin)->post("/peminjaman/{$classLoan->id}/return")->assertRedirect();
        $this->assertSame('dikembalikan', $classLoan->fresh()->status);

        // 2. Peminjaman Ruangan Non-Kelas -> wajib oleh Admin Sarpras
        $this->actingAs($guru)->post('/peminjaman', [
            'facility_id' => "room_{$specialRoom->id}",
            'purpose' => 'Uji peminjaman ruangan lab/aula',
            'start_date' => now()->addDays(10)->toDateString(),
            'due_date' => now()->addDays(11)->toDateString(),
        ])->assertRedirect();

        $roomLoan = Loan::where('purpose', 'Uji peminjaman ruangan lab/aula')->firstOrFail();
        $this->assertSame('ruangan', $roomLoan->borrowable_type);

        // Super Admin ditolak saat mencoba approve ruangan/gedung
        $this->actingAs($superAdmin)->post("/peminjaman/{$roomLoan->id}/approve")->assertForbidden();

        $this->actingAs($sarpras)->post("/peminjaman/{$roomLoan->id}/approve")->assertRedirect();
        $this->assertSame('dipinjam', $roomLoan->fresh()->status);
    }

    public function test_only_technician_can_handle_damage_tickets(): void
    {
        $superAdmin = User::where('role', 'super_admin')->firstOrFail();
        $sarpras = User::where('role', 'admin_sarpras')->firstOrFail();
        $teknisi = User::where('role', 'teknisi')->firstOrFail();
        $ticket = DamageTicket::firstOrFail();

        $updatePayload = [
            'status' => 'dalam_perbaikan',
            'technician_id' => $teknisi->id,
            'repair_notes' => 'Sedang dicek teknisi',
        ];

        $this->actingAs($superAdmin)->put("/tiket/{$ticket->id}", $updatePayload)->assertForbidden();
        $this->actingAs($sarpras)->put("/tiket/{$ticket->id}", $updatePayload)->assertForbidden();

        $this->actingAs($teknisi)->put("/tiket/{$ticket->id}", $updatePayload)->assertRedirect();
        $this->assertSame('dalam_perbaikan', $ticket->fresh()->status);
    }

    public function test_audit_log_records_actions_with_labels(): void
    {
        $admin = User::where('email', 'admin@inventra.sch.id')->firstOrFail();

        $this->actingAs($admin)
            ->get('/log-aktivitas?action=created&entity=aset')
            ->assertOk()
            ->assertInertia(fn ($page) => $page
                ->component('AuditLogs/Index')
                ->where('logs.data.0.action_label', fn ($label) => is_string($label) && $label !== ''));
    }

    public function test_user_can_submit_damage_ticket_with_photo(): void
    {
        Storage::fake('public');
        $guru = User::where('email', 'guru@inventra.sch.id')->firstOrFail();
        $asset = Asset::firstOrFail();
        $file = UploadedFile::fake()->image('bukti_rusak.jpg', 640, 480);

        $this->actingAs($guru)->post('/tiket', [
            'asset_id' => $asset->id,
            'title' => 'Uji Tiket Foto',
            'description' => 'Layar proyektor bergaris dan berkedip',
            'urgency' => 'sedang',
            'photo' => $file,
        ])->assertRedirect();

        $ticket = DamageTicket::where('title', 'Uji Tiket Foto')->firstOrFail();
        $this->assertNotNull($ticket->photo);
        Storage::disk('public')->assertExists($ticket->photo);
        $this->assertNotNull($ticket->photo_url);

        $superAdmin = User::where('role', 'super_admin')->firstOrFail();
        $teknisi = User::where('role', 'teknisi')->firstOrFail();
        $sarpras = User::where('role', 'admin_sarpras')->firstOrFail();

        $this->assertDatabaseHas('app_notifications', [
            'user_id' => $superAdmin->id,
            'title' => 'Laporan kerusakan baru',
        ]);
        $this->assertDatabaseHas('app_notifications', [
            'user_id' => $teknisi->id,
            'title' => 'Laporan kerusakan baru',
        ]);
        $this->assertDatabaseMissing('app_notifications', [
            'user_id' => $sarpras->id,
            'title' => 'Laporan kerusakan baru',
        ]);
    }

    public function test_dashboard_damage_notifications_visible_only_for_super_admin_and_technician(): void
    {
        $superAdmin = User::where('role', 'super_admin')->firstOrFail();
        $teknisi = User::where('role', 'teknisi')->firstOrFail();
        $guru = User::where('role', 'guru')->firstOrFail();

        $this->actingAs($superAdmin)->get('/dashboard')
            ->assertOk()
            ->assertInertia(fn ($page) => $page
                ->component('Dashboard')
                ->where('canViewDamageAlerts', true));

        $this->actingAs($teknisi)->get('/dashboard')
            ->assertOk()
            ->assertInertia(fn ($page) => $page
                ->component('Dashboard')
                ->where('canViewDamageAlerts', true));

        $this->actingAs($guru)->get('/dashboard')
            ->assertOk()
            ->assertInertia(fn ($page) => $page
                ->component('Dashboard')
                ->where('canViewDamageAlerts', false)
                ->has('pendingDamageReports', 0));
    }

    public function test_resolved_ticket_shows_completed_status_and_notification_for_reporter(): void
    {
        $guru = User::where('email', 'guru@inventra.sch.id')->firstOrFail();
        $teknisi = User::where('role', 'teknisi')->firstOrFail();
        $room = Room::firstOrFail();

        $this->actingAs($guru)->post('/tiket', [
            'room_id' => $room->id,
            'title' => 'Uji Selesai Oleh Teknisi',
            'description' => 'Lampu ruang kelas berkedip',
            'urgency' => 'tinggi',
        ])->assertRedirect();

        $ticket = DamageTicket::where('title', 'Uji Selesai Oleh Teknisi')->firstOrFail();

        // Teknisi menandai selesai tanpa mengisi technician_id manual
        $this->actingAs($teknisi)->put("/tiket/{$ticket->id}", [
            'status' => 'selesai',
            'repair_notes' => 'Lampu sudah diganti dan menyala normal',
        ])->assertRedirect();

        $ticket->refresh();
        $this->assertSame('selesai', $ticket->status);
        $this->assertSame($teknisi->id, $ticket->technician_id);
        $this->assertNotNull($ticket->resolved_at);

        $this->assertDatabaseHas('app_notifications', [
            'user_id' => $guru->id,
            'type' => 'success',
            'title' => 'Laporan kerusakan selesai diperbaiki',
        ]);

        // Pelapor melihat daftar tiket dan dashboard menampilkan laporan selesai
        $this->actingAs($guru)->get('/tiket')
            ->assertOk()
            ->assertInertia(fn ($page) => $page
                ->component('Tickets/Index')
                ->where('myResolvedCount', fn ($count) => $count >= 1)
                ->has('myResolvedTickets'));

        $this->actingAs($guru)->get('/dashboard')
            ->assertOk()
            ->assertInertia(fn ($page) => $page
                ->component('Dashboard')
                ->has('resolvedMyReports'));
    }

    public function test_authenticated_user_visiting_login_must_reselect_account(): void
    {
        $admin = User::where('email', 'admin@inventra.sch.id')->firstOrFail();

        $this->actingAs($admin)
            ->get('/login')
            ->assertOk()
            ->assertInertia(fn ($page) => $page->component('Auth/Login'));

        $this->assertGuest();
    }

    public function test_gemini_vision_endpoint_analyzes_photo_and_persists_ai_evaluation_workflow(): void
    {
        Storage::fake('public');

        config([
            'services.gemini.key' => 'test-gemini-api-key',
            'services.gemini.model' => 'gemini-2.5-flash',
        ]);

        Http::fake([
            'https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent' => Http::response([
                'candidates' => [
                    [
                        'content' => [
                            'parts' => [
                                [
                                    'text' => json_encode([
                                        'judul_laporan' => 'Proyektor LCD Ruang Kelas Mati Total',
                                        'nama_objek' => 'Proyektor LCD',
                                        'tingkat_urgensi' => 'kritis',
                                        'rekomendasi_tindakan' => 'Cabut kabel daya proyektor, periksa MCB ruangan, dan jadwalkan pengecekan modul power supply.',
                                    ], JSON_THROW_ON_ERROR),
                                ],
                            ],
                        ],
                    ],
                ],
            ], 200),
        ]);

        $viewer = User::where('role', 'viewer')->firstOrFail();
        $guru = User::where('email', 'guru@inventra.sch.id')->firstOrFail();
        $superAdmin = User::where('email', 'admin@inventra.sch.id')->firstOrFail();
        $teknisi = User::where('email', 'teknisi@inventra.sch.id')->firstOrFail();
        $room = Room::firstOrFail();

        $pngBytes = base64_decode('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==');
        $validPhoto = UploadedFile::fake()->createWithContent('kerusakan.png', $pngBytes);

        // Viewer tidak diizinkan menganalisis foto kerusakan
        $this->actingAs($viewer)
            ->postJson('/tiket/analyze-photo', ['photo' => $validPhoto])
            ->assertForbidden();

        // Guru mengunggah foto > 4 MB ditolak validasi
        $oversizedPhoto = UploadedFile::fake()->createWithContent('terlalu-besar.png', $pngBytes.str_repeat("\0", 4300 * 1024));
        $this->actingAs($guru)
            ->postJson('/tiket/analyze-photo', ['photo' => $oversizedPhoto])
            ->assertStatus(422)
            ->assertJsonValidationErrors('photo');

        // Guru mengunggah foto valid dan menerima JSON terstruktur dari GeminiVisionService
        $analysisResponse = $this->actingAs($guru)
            ->postJson('/tiket/analyze-photo', ['photo' => $validPhoto]);

        $analysisResponse
            ->assertOk()
            ->assertJson([
                'judul_laporan' => 'Proyektor LCD Ruang Kelas Mati Total',
                'nama_objek' => 'Proyektor LCD',
                'tingkat_urgensi' => 'kritis',
                'rekomendasi_tindakan' => 'Cabut kabel daya proyektor, periksa MCB ruangan, dan jadwalkan pengecekan modul power supply.',
                'model' => 'gemini-2.5-flash',
            ]);

        Http::assertSent(function ($request) {
            $body = $request->data();
            $promptText = $body['contents'][0]['parts'][0]['text'] ?? '';

            return $request->url() === 'https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent'
                && $request->hasHeader('x-goog-api-key', 'test-gemini-api-key')
                && ($body['generationConfig']['temperature'] ?? null) === 0.2
                && ($body['generationConfig']['responseMimeType'] ?? null) === 'application/json'
                && isset($body['contents'][0]['parts'][1]['inlineData']['data'])
                && str_contains($promptText, 'Kategori aset:');
        });

        // Guru menyunting sebagian saran AI lalu mengirim tiket beserta snapshot prediksi asli AI
        $storePhoto = UploadedFile::fake()->createWithContent('bukti-akhir.png', $pngBytes);
        $this->actingAs($guru)
            ->post('/tiket', [
                'room_id' => $room->id,
                'title' => 'Proyektor Ruang Kelas X Mati Total Setelah Hujan',
                'description' => 'User menyunting deskripsi berdasarkan hasil AI: kabel daya tampak panas.',
                'urgency' => 'tinggi',
                'photo' => $storePhoto,
                'ai_suggested_title' => 'Proyektor LCD Ruang Kelas Mati Total',
                'ai_detected_object' => 'Proyektor LCD',
                'ai_urgency_level' => 'kritis',
                'ai_initial_action' => 'Cabut kabel daya proyektor, periksa MCB ruangan, dan jadwalkan pengecekan modul power supply.',
            ])
            ->assertRedirect();

        $ticket = DamageTicket::where('title', 'Proyektor Ruang Kelas X Mati Total Setelah Hujan')->firstOrFail();
        $this->assertSame('tinggi', $ticket->urgency);
        $this->assertSame('Proyektor LCD Ruang Kelas Mati Total', $ticket->ai_suggested_title);
        $this->assertSame('Proyektor LCD', $ticket->ai_detected_object);
        $this->assertSame('kritis', $ticket->ai_urgency_level);
        $this->assertNull($ticket->is_ai_accurate);

        // Selain Teknisi dilarang menilai akurasi AI
        $this->actingAs($guru)
            ->post("/tiket/{$ticket->id}/ai-evaluation", ['is_ai_accurate' => true])
            ->assertForbidden();
        $this->actingAs($superAdmin)
            ->post("/tiket/{$ticket->id}/ai-evaluation", ['is_ai_accurate' => true])
            ->assertForbidden();

        // Teknisi mengonfirmasi bahwa prediksi AI akurat
        $this->actingAs($teknisi)
            ->post("/tiket/{$ticket->id}/ai-evaluation", ['is_ai_accurate' => true])
            ->assertRedirect();

        $this->assertTrue($ticket->fresh()->is_ai_accurate);

        $metrics = DamageTicket::aiMetrics();
        $this->assertGreaterThanOrEqual(1, $metrics['total_analyzed']);
        $this->assertGreaterThanOrEqual(1, $metrics['accurate_count']);
        $this->assertSame(100.0, $metrics['accuracy_rate']);
    }

    public function test_dashboard_ai_assistant_responds_with_database_context(): void
    {
        config([
            'services.gemini.key' => 'test-gemini-api-key',
            'services.gemini.model' => 'gemini-3.5-flash-lite',
        ]);

        Http::fake([
            'https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent' => Http::response([
                'candidates' => [
                    [
                        'content' => [
                            'parts' => [
                                [
                                    'thought' => true,
                                    'text' => 'Internal reasoning that must be filtered out.',
                                ],
                                [
                                    'text' => 'Saat ini prioritas utama adalah menindaklanjuti tiket kerusakan terbuka pada fasilitas sekolah.',
                                ],
                            ],
                        ],
                    ],
                ],
            ], 200),
        ]);

        // Tamu harus dialihkan saat mengakses AI Assistant
        $this->postJson('/dashboard/ai-assistant', ['question' => 'Apa kondisi aset?'])
            ->assertUnauthorized();

        $superAdmin = User::where('email', 'admin@inventra.sch.id')->firstOrFail();

        $this->actingAs($superAdmin)
            ->postJson('/dashboard/ai-assistant', [
                'question' => 'Aset apa yang paling mendesak diperbaiki saat ini?',
                'history' => [
                    ['role' => 'user', 'text' => 'Halo AI'],
                    ['role' => 'model', 'text' => 'Halo! Ada yang bisa dibantu?'],
                ],
            ])
            ->assertOk()
            ->assertJson([
                'reply' => 'Saat ini prioritas utama adalah menindaklanjuti tiket kerusakan terbuka pada fasilitas sekolah.',
                'model' => 'gemini-3.5-flash-lite',
            ]);

        Http::assertSent(function ($request) {
            $body = $request->data();
            $systemInstruction = $body['systemInstruction']['parts'][0]['text'] ?? '';

            return $request->url() === 'https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent'
                && str_contains($systemInstruction, 'DATA SISTEM REAL-TIME')
                && count($body['contents']) === 3;
        });

        $this->actingAs($superAdmin)
            ->get('/dashboard')
            ->assertOk()
            ->assertInertia(fn ($page) => $page
                ->component('Dashboard')
                ->has('aiMetrics')
                ->where('aiConfigured', true));
    }

    public function test_gemini_client_falls_back_automatically_when_model_returns_404(): void
    {
        config([
            'services.gemini.key' => 'test-gemini-api-key',
            'services.gemini.model' => 'gemini-2.5-flash',
        ]);

        Http::fake([
            'https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent' => Http::response([
                'error' => ['message' => 'This model models/gemini-2.5-flash is no longer available to new users.'],
            ], 404),
            'https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent' => Http::response([
                'candidates' => [
                    [
                        'content' => [
                            'parts' => [
                                ['text' => 'Respons berhasil melalui model fallback gemini-3.5-flash-lite.'],
                            ],
                        ],
                    ],
                ],
            ], 200),
        ]);

        $superAdmin = User::where('email', 'admin@inventra.sch.id')->firstOrFail();

        $this->actingAs($superAdmin)
            ->postJson('/dashboard/ai-assistant', ['question' => 'Ringkas kondisi inventaris.'])
            ->assertOk()
            ->assertJson([
                'reply' => 'Respons berhasil melalui model fallback gemini-3.5-flash-lite.',
                'model' => 'gemini-3.5-flash-lite',
            ]);
    }

    public function test_qr_endpoints_and_lookup_resolve_asset_and_room_urls(): void
    {
        $guru = User::where('email', 'guru@inventra.sch.id')->firstOrFail();
        $asset = Asset::firstOrFail();
        $room = Room::firstOrFail();

        $this->actingAs($guru)
            ->get("/aset/{$asset->id}/qr")
            ->assertOk()
            ->assertHeader('Content-Type', 'image/svg+xml');

        $this->actingAs($guru)
            ->get("/ruangan/{$room->id}/qr")
            ->assertOk()
            ->assertHeader('Content-Type', 'image/svg+xml');

        // Lookup by asset code
        $this->actingAs($guru)
            ->getJson('/aset/lookup?code='.urlencode($asset->code))
            ->assertOk()
            ->assertJsonPath('matches.0.id', $asset->id)
            ->assertJsonPath('matches.0.url', route('assets.show', $asset));

        // Lookup by full QR URL of asset
        $this->actingAs($guru)
            ->getJson('/aset/lookup?code='.urlencode(route('assets.show', $asset)))
            ->assertOk()
            ->assertJsonCount(1, 'matches')
            ->assertJsonPath('matches.0.id', $asset->id)
            ->assertJsonPath('matches.0.url', route('assets.show', $asset));

        // Lookup by full QR URL of room
        $this->actingAs($guru)
            ->getJson('/aset/lookup?code='.urlencode(route('rooms.show', $room)))
            ->assertOk()
            ->assertJsonCount(1, 'matches')
            ->assertJsonPath('matches.0.id', $room->id)
            ->assertJsonPath('matches.0.url', route('rooms.show', $room));
    }

    public function test_public_storage_fallback_route_serves_files_and_blocks_traversal(): void
    {
        Storage::fake('public');
        Storage::disk('public')->put('tickets/contoh-bukti.txt', 'bukti-kerusakan');

        $this->get('/storage/tickets/contoh-bukti.txt')
            ->assertOk();

        $this->get('/storage/tickets/tidak-ada.txt')
            ->assertNotFound();

        $this->get('/storage/../../.env')
            ->assertNotFound();
    }

    public function test_security_headers_csv_sanitization_and_rate_limiting(): void
    {
        // 1. Security Headers pada response web
        $this->get('/login')
            ->assertOk()
            ->assertHeader('X-Frame-Options', 'SAMEORIGIN')
            ->assertHeader('X-Content-Type-Options', 'nosniff')
            ->assertHeader('Referrer-Policy', 'strict-origin-when-cross-origin')
            ->assertHeader('Permissions-Policy', 'camera=(self), microphone=(), geolocation=()');

        // 2. Sanitasi Formula Injection pada export CSV & tanggal laporan tidak valid
        $sarpras = User::where('email', 'sarpras@inventra.sch.id')->firstOrFail();
        $superAdmin = User::where('email', 'admin@inventra.sch.id')->firstOrFail();
        $category = AssetCategory::where('tracking_type', 'individual')->firstOrFail();
        $room = Room::firstOrFail();

        Asset::create([
            'code' => 'SEC-0001',
            'name' => '=cmd|"/C calc"!A0',
            'category_id' => $category->id,
            'room_id' => $room->id,
            'status' => 'tersedia',
            'value' => 100000,
            'notes' => '@SUM(1+1)',
        ]);

        $csvResponse = $this->actingAs($sarpras)->get('/aset/export?format=csv')->assertOk();
        $csvContent = $csvResponse->streamedContent();
        $this->assertStringContainsString("'=cmd|", $csvContent);
        $this->assertStringContainsString("'@SUM(1+1)", $csvContent);

        $this->actingAs($superAdmin)
            ->get('/laporan?from=bukan-tanggal&to=invalid')
            ->assertOk();

        // 3. Rate limit endpoint Gemini AI Assistant (maks 15/menit)
        config([
            'services.gemini.key' => 'test-gemini-api-key',
            'services.gemini.model' => 'gemini-3.5-flash-lite',
        ]);
        Http::fake([
            'https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent' => Http::response([
                'candidates' => [['content' => ['parts' => [['text' => 'OK']]]]],
            ], 200),
        ]);

        for ($i = 0; $i < 15; $i++) {
            $this->actingAs($superAdmin)
                ->postJson('/dashboard/ai-assistant', ['question' => "Ping {$i}"])
                ->assertOk();
        }

        $this->actingAs($superAdmin)
            ->postJson('/dashboard/ai-assistant', ['question' => 'Ping overflow'])
            ->assertTooManyRequests();
    }

    public function test_category_with_assets_like_kertas_hvs_can_be_deleted_safely_and_crud_reflects_live_db(): void
    {
        $superAdmin = User::where('email', 'admin@inventra.sch.id')->firstOrFail();
        $sarpras = User::where('email', 'sarpras@inventra.sch.id')->firstOrFail();
        $guru = User::where('email', 'guru@inventra.sch.id')->firstOrFail();

        $kertas = AssetCategory::where('name', 'like', '%Kertas HVS%')->firstOrFail();
        $fallbackCat = AssetCategory::where('id', '!=', $kertas->id)->firstOrFail();
        $kertasAssetCount = Asset::withTrashed()->where('category_id', $kertas->id)->count();
        $this->assertGreaterThan(0, $kertasAssetCount);

        // Tanpa mode saat aset aktif masih ada -> flash error aman (bukan crash SQL)
        $this->actingAs($superAdmin)
            ->delete("/pengaturan/kategori/{$kertas->id}")
            ->assertRedirect()
            ->assertSessionHas('error');
        $this->assertDatabaseHas('asset_categories', ['id' => $kertas->id]);

        // Hapus Kertas HVS dengan memindahkan aset ke kategori tujuan
        $this->actingAs($superAdmin)
            ->delete("/pengaturan/kategori/{$kertas->id}", [
                'mode' => 'reassign',
                'target_category_id' => $fallbackCat->id,
            ])
            ->assertRedirect()
            ->assertSessionHas('success');
        $this->assertDatabaseMissing('asset_categories', ['id' => $kertas->id]);

        // Buat kategori sementara dengan 1 aset aktif dan 1 aset soft-deleted lalu hapus kategori beserta asetnya
        $tempCat = AssetCategory::create([
            'name' => 'Kategori Sementara Uji',
            'slug' => 'kategori-sementara-uji',
            'group' => 'consumable',
            'tracking_type' => 'individual',
            'min_stock' => 0,
        ]);
        $room = Room::firstOrFail();
        $activeAsset = Asset::create([
            'code' => 'TMP-0001',
            'name' => 'Barang Uji Aktif',
            'category_id' => $tempCat->id,
            'room_id' => $room->id,
            'status' => 'tersedia',
        ]);
        $trashedAsset = Asset::create([
            'code' => 'TMP-0002',
            'name' => 'Barang Uji Soft Delete',
            'category_id' => $tempCat->id,
            'room_id' => $room->id,
            'status' => 'dihapuskan',
        ]);
        $trashedAsset->delete();

        $this->actingAs($superAdmin)
            ->delete("/pengaturan/kategori/{$tempCat->id}", ['mode' => 'delete_assets'])
            ->assertRedirect()
            ->assertSessionHas('success');

        $this->assertDatabaseMissing('asset_categories', ['id' => $tempCat->id]);
        $this->assertDatabaseMissing('assets', ['id' => $activeAsset->id]);
        $this->assertDatabaseMissing('assets', ['id' => $trashedAsset->id]);

        // User dengan tiket/peminjaman tidak menimbulkan SQL error 500 saat dihapus
        DamageTicket::create([
            'code' => 'TKT-SAFE-001',
            'room_id' => $room->id,
            'reporter_id' => $guru->id,
            'title' => 'Uji relasi FK hapus user',
            'description' => 'Memastikan user dengan tiket tidak error FK 500.',
            'urgency' => 'rendah',
            'status' => 'dilaporkan',
        ]);

        $this->actingAs($superAdmin)
            ->delete("/pengaturan/pengguna/{$guru->id}")
            ->assertRedirect()
            ->assertSessionHas('error');
        $this->assertDatabaseHas('users', ['id' => $guru->id]);

        // Setting::put langsung terbaca dari DB tanpa cache usang
        \App\Models\Setting::put('academic_year', '2027/2028', 'sekolah');
        $this->assertSame('2027/2028', \App\Models\Setting::get('academic_year'));
        $this->assertSame('2027/2028', $sarpras ? \App\Models\Setting::get('academic_year') : null);
    }
}
