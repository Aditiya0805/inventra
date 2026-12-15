# Fitur Unggulan Aplikasi Inventra

**Inventra** adalah sistem informasi manajemen inventaris dan pemeliharaan sarana prasarana sekolah (studi kasus **MA Muhammadiyah Bandar Lampung**) berbasis **Laravel 13**, **Inertia.js**, **React**, **Tailwind CSS**, dan **MySQL**, yang terintegrasi dengan **Google Gemini Multimodal API**.

---

## 1. AI Multimodal: Diagnosis Foto Kerusakan Otomatis (Gemini Vision)

- **Analisis Citra & Auto-Fill Laporan:** Saat pengguna mengunggah foto bukti kerusakan di [`resources/js/Pages/Tickets/Index.jsx`](resources/js/Pages/Tickets/Index.jsx), gambar dikompresi terlebih dahulu di browser melalui HTML5 Canvas ([`resources/js/lib/utils.js`](resources/js/lib/utils.js)) lalu dikirim ke endpoint `/tiket/analyze-photo` ([`app/Http/Controllers/DamageTicketController.php`](app/Http/Controllers/DamageTicketController.php)).
- **In-Context Grounding:** [`app/Services/GeminiVisionService.php`](app/Services/GeminiVisionService.php) menyisipkan daftar kategori aset, nama aset, dan ruangan yang ada di database ke dalam prompt agar pengenalan objek selaras dengan data inventaris sekolah.
- **Structured Output JSON (`temperature: 0.2`):** Respons API dipaksa mengikuti skema JSON terstruktur untuk mengisi otomatis:
  - `judul_laporan`
  - `nama_objek` (disertai pencocokan otomatis ke `suggested_asset_id`)
  - `tingkat_urgensi` (`rendah`, `sedang`, `tinggi`, `kritis`)
  - `rekomendasi_tindakan`
- **Editable Before Submit & Snapshot Prediksi:** Pelapor tetap dapat menyunting hasil saran AI sebelum mengirim laporan, sementara prediksi asli AI (`ai_suggested_title`, `ai_detected_object`, `ai_urgency_level`, `ai_initial_action`) tetap tersimpan di database untuk keperluan evaluasi.
- **Evaluasi Akurasi oleh Teknisi (Metrik Tugas Akhir):** Pada halaman detail tiket ([`resources/js/Pages/Tickets/Show.jsx`](resources/js/Pages/Tickets/Show.jsx)), teknisi memverifikasi kesesuaian saran AI terhadap kondisi lapangan (*Prediksi AI Akurat* / *Kurang Akurat* pada kolom `is_ai_accurate`). Sistem otomatis menghitung jumlah tiket teranalisis, jumlah terverifikasi, dan **tingkat akurasi (%)** ([`app/Models/DamageTicket.php`](app/Models/DamageTicket.php)).

---

## 2. Inventra AI Assistant di Dashboard

- **Asisten Percakapan Real-Time:** Widget chat interaktif ([`resources/js/Components/AiAssistantWidget.jsx`](resources/js/Components/AiAssistantWidget.jsx)) di Dashboard terhubung ke [`app/Http/Controllers/AiAssistantController.php`](app/Http/Controllers/AiAssistantController.php) dan [`app/Services/GeminiAssistantService.php`](app/Services/GeminiAssistantService.php).
- **Konteks Data Aktual:** Setiap pertanyaan dijawab berdasarkan *snapshot* kondisi terkini dari database: ringkasan unit aset, stok menipis, daftar tiket kerusakan terbuka, peminjaman aktif/menunggu, serta metrik evaluasi akurasi AI.
- **Ketahanan API & Proteksi Kuota:** [`app/Services/GeminiClient.php`](app/Services/GeminiClient.php) mendukung *auto-fallback* model jika endpoint utama mengembalikan HTTP `404`, penyaringan part penalaran internal (`thought`), penanganan *timeout*, serta pembatasan akses (`throttle:15,1`) di [`routes/web.php`](routes/web.php).

---

## 3. Manajemen Aset Hibrida (Per Unit & Massal) + QR Code Scanner

- **Dua Metode Pelacakan ([`app/Models/AssetCategory.php`](app/Models/AssetCategory.php)):**
  - **Per Unit (`individual`):** Mencatat setiap perangkat/barang secara individual dengan kode unik, nomor seri, kondisi fisik, dan riwayat pergerakan.
  - **Massal / Jumlah (`bulk`):** Memantau stok agregat beserta rincian jumlah *tersedia*, *dipakai*, *rusak*, *dalam perbaikan*, dan *hilang*, serta peringatan stok minimum.
- **Generator QR SVG & Cetak Label Massal:** [`app/Http/Controllers/AssetController.php`](app/Http/Controllers/AssetController.php) dan [`app/Http/Controllers/RoomController.php`](app/Http/Controllers/RoomController.php) menghasilkan QR Code SVG dengan *quiet zone* (`margin: 12`), dilengkapi halaman cetak label di [`resources/views/assets/labels.blade.php`](resources/views/assets/labels.blade.php).
- **Pemindai QR Kamera & Gambar ([`resources/js/Pages/Assets/Scan.jsx`](resources/js/Pages/Assets/Scan.jsx)):** Mendukung pemindaian kamera *real-time* (pemilihan kamera belakang/depan dengan `html5-qrcode`) maupun unggah foto/screenshot QR (**Scan dari Gambar**), serta resolusi URL `/aset/{id}`, `/ruangan/{id}`, kode aset, nama, dan nomor seri melalui `/aset/lookup`.

---

## 4. Kontrol Akses Berbasis 5 Peran (*Role-Based Access Control*)

Pembagian hak akses ditegakkan pada sisi backend ([`app/Models/User.php`](app/Models/User.php), [`routes/web.php`](routes/web.php)) dan antarmuka:

| Peran | Wewenang Utama |
| :--- | :--- |
| **Super Admin** | Persetujuan peminjaman & pemesanan **ruang kelas**, pemantauan laporan & log aktivitas, pengelolaan pengguna, profil sekolah, ambang peringatan, gedung, dan kategori aset. |
| **Admin Sarpras** | Pengelolaan penuh data aset, mutasi antar ruangan, ruangan, gedung, kategori aset, impor/ekspor Excel/CSV, serta persetujuan peminjaman **ruangan non-kelas & gedung**. |
| **Teknisi** | Penanganan tiket kerusakan, pembaruan status perbaikan, pencatatan biaya & catatan teknis, sinkronisasi status fisik aset, dan verifikasi akurasi Gemini AI. |
| **Guru / Staf** | Pengajuan peminjaman fasilitas, pemesanan jadwal ruangan, dan pelaporan kerusakan (dengan penandaan hijau otomatis saat laporan dinyatakan selesai). |
| **Viewer / Pengawas** | Akses baca-saja (*monitoring*) untuk melihat data aset, ruangan, dan laporan pengawasan. |

---

## 5. Peminjaman Fasilitas, Pemesanan Ruangan Anti-Bentrok, & Notifikasi Terarah

- **Validasi Konflik Jadwal Otomatis:**
  - Peminjaman fasilitas kelas, ruangan, dan gedung ([`app/Http/Controllers/LoanController.php`](app/Http/Controllers/LoanController.php)) mengecek tumpang tindih periode tanggal sebelum pengajuan disimpan.
  - Pemesanan ruangan berbasis jam ([`app/Http/Controllers/RoomBookingController.php`](app/Http/Controllers/RoomBookingController.php)) mendeteksi bentrok rentang waktu `starts_at`–`ends_at` pada ruangan yang sama.
- **Notifikasi Terarah:** Laporan kerusakan baru otomatis dikirimkan hanya ke **Super Admin** dan **Teknisi**, sedangkan pembaruan status perbaikan/selesai dikirim kembali ke pelapor ([`app/Http/Controllers/NotificationController.php`](app/Http/Controllers/NotificationController.php)).

---

## 6. Pelaporan Multi-Format, Impor Data Massal, & Jejak Audit

- **Ekspor PDF, Excel (`.xlsx`), dan CSV:** [`app/Http/Controllers/ReportController.php`](app/Http/Controllers/ReportController.php) menyediakan laporan inventaris aset, kerusakan & biaya perbaikan, serta pemanfaatan ruangan berdasarkan rentang tanggal, gedung, ruangan, dan kategori.
- **Impor & Ekspor Aset Massal:** [`app/Http/Controllers/AssetImportExportController.php`](app/Http/Controllers/AssetImportExportController.php) mendukung unggah data aset dari Excel/CSV beserta template unduhan dan pelaporan baris sukses/gagal.
- **Proteksi Formula Injection:** Seluruh ekspor CSV/XLSX disanitasi oleh [`app/Support/SpreadsheetSanitizer.php`](app/Support/SpreadsheetSanitizer.php) untuk mencegah eksekusi formula Excel berbahaya.
- **Audit Log Lengkap:** [`app/Http/Controllers/AuditLogController.php`](app/Http/Controllers/AuditLogController.php) merekam seluruh aktivitas penting pengguna (login/logout, CRUD aset, mutasi, persetujuan peminjaman, pembaruan tiket, dan evaluasi AI).

---

## 7. Pengelolaan Master Dinamis & Kesiapan Shared Hosting Non-VPS

- **Penghapusan Kategori Aman & Fleksibel:** [`app/Http/Controllers/AssetCategoryController.php`](app/Http/Controllers/AssetCategoryController.php) dan [`resources/js/Pages/Settings/Index.jsx`](resources/js/Pages/Settings/Index.jsx) memungkinkan pemindahan aset ke kategori lain maupun penghapusan kategori beserta aset terkait secara transaksional (termasuk pembersihan aset *soft-deleted*).
- **Keamanan & Kompatibilitas Hosting `.my.id`:**
  - Header keamanan HTTP ([`app/Http/Middleware/SecurityHeaders.php`](app/Http/Middleware/SecurityHeaders.php)), *rate limiting* endpoint AI/auth, serta sanitasi XSS.
  - Root [`.htaccess`](.htaccess) untuk *Document Root* `public_html`, dukungan proxy HTTPS ([`bootstrap/app.php`](bootstrap/app.php), [`app/Providers/AppServiceProvider.php`](app/Providers/AppServiceProvider.php)), dan rute fallback `/storage/{path}` tanpa memerlukan SSH/VPS (lihat [`HOSTING.md`](HOSTING.md)).
