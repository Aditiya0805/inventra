# Pembagian Tugas Setiap Admin & Peran Pengguna di Inventra

Dokumen ini menjelaskan hak akses, tugas operasional, notifikasi, serta batasan tiap peran pengguna (khususnya **Super Admin** dan **Admin Sarpras**, berikut peran pendukung lainnya) sesuai implementasi kode pada [`app/Models/User.php`](app/Models/User.php), [`routes/web.php`](routes/web.php), [`app/Http/Controllers/DashboardController.php`](app/Http/Controllers/DashboardController.php), dan [`resources/js/Components/AppLayout.jsx`](resources/js/Components/AppLayout.jsx).

---

## 1. Perbandingan Tugas Utama Pengelola (Admin)

### A. Super Admin (`super_admin`)
*Contoh akun: `admin@inventra.sch.id` (Kepala Sekolah)*

- **Fokus Tugas:** Persetujuan peminjaman/pemesanan **ruang kelas**, pemantauan laporan dan jejak aktivitas, pengelolaan akun pengguna, profil sekolah, gedung, serta kategori aset.
- **Menu Sidebar yang Ditampilkan:** `Dashboard`, `Pemesanan Ruangan`, `Peminjaman`, `Laporan`, `Log Aktivitas`, dan `Pengaturan`.
- **Wewenang & Fitur yang Dapat Dijalankan:**
  1. **Persetujuan Kelas (`approve_class_loans`):** Menyetujui, menolak, menyelesaikan pengembalian, atau menghapus pengajuan peminjaman/pemesanan bertipe **ruang kelas** ([`LoanController`](app/Http/Controllers/LoanController.php), [`RoomBookingController`](app/Http/Controllers/RoomBookingController.php)). Pengajuan kelas oleh Super Admin otomatis disetujui.
  2. **Pelaporan & Audit (`view_reports`, `view_audit_logs`):** Mengakses dan mengekspor **Laporan** (PDF, Excel `.xlsx`, CSV) melalui [`ReportController`](app/Http/Controllers/ReportController.php) serta memantau **Log Aktivitas** di [`AuditLogController`](app/Http/Controllers/AuditLogController.php).
  3. **Pengaturan Sekolah & Pengguna (`manage_school_settings`, `manage_users`):** Memperbarui Profil Sekolah & Ambang Peringatan ([`SettingController`](app/Http/Controllers/SettingController.php)), serta menambah, mengubah, mengaktifkan/menonaktifkan, dan menghapus pengguna ([`UserController`](app/Http/Controllers/UserController.php)).
  4. **Data Master Gedung & Kategori Aset (`manage_master_data`):** Menambah, mengubah, dan menghapus data **Gedung** ([`BuildingController`](app/Http/Controllers/BuildingController.php)) serta **Kategori Aset** ([`AssetCategoryController`](app/Http/Controllers/AssetCategoryController.php)), termasuk memindahkan aset atau menghapus kategori beserta asetnya.
  5. **Notifikasi & Pemantauan Kerusakan:** Menerima notifikasi dan panel peringatan tiket kerusakan baru di Dashboard ([`DashboardController`](app/Http/Controllers/DashboardController.php), [`DamageTicketController`](app/Http/Controllers/DamageTicketController.php)).
  6. **Pengajuan & AI Assistant:** Dapat mengajukan peminjaman/pemesanan ruangan, melaporkan kerusakan (`report_damage`, `request_loans`), serta menggunakan **Inventra AI Assistant** di Dashboard.
- **Batasan (Ditolak `403` oleh Backend):**
  - Tidak dapat menambah, mengedit, menghapus, atau memutasi data aset dan ruangan secara langsung (`/aset/create`, `/ruangan/create`, `/mutasi`).
  - Tidak dapat menyetujui peminjaman/pemesanan **gedung** atau **ruangan non-kelas**.
  - Tidak dapat memproses perbaikan tiket kerusakan ataupun memverifikasi evaluasi akurasi AI pada tiket.

---

### B. Admin Sarpras (`admin_sarpras`)
*Contoh akun: `sarpras@inventra.sch.id` (Wakil Kepala Sarana Prasarana)*

- **Fokus Tugas:** Pengelolaan harian inventaris aset, mutasi antar ruangan, ruangan, gedung, kategori aset, serta persetujuan peminjaman/pemesanan gedung dan ruangan non-kelas.
- **Menu Sidebar yang Ditampilkan:** `Dashboard`, `Ruangan`, `Pemesanan Ruangan`, `Data Aset`, `Mutasi Aset`, `Peminjaman`, dan `Pengaturan`.
- **Wewenang & Fitur yang Dapat Dijalankan:**
  1. **Manajemen Aset & Stok (`manage_assets`, `update_asset_condition`):** Menambah, mengubah, menghapuskan/memulihkan aset, memperbarui status fisik maupun rincian stok massal, mencetak label QR ([`AssetController`](app/Http/Controllers/AssetController.php)), serta impor/ekspor Excel & CSV ([`AssetImportExportController`](app/Http/Controllers/AssetImportExportController.php)).
  2. **Manajemen Ruangan & Mutasi (`manage_rooms`, `manage_mutations`):** Menambah, mengubah, dan menghapus data ruangan ([`RoomController`](app/Http/Controllers/RoomController.php)) serta mencatat mutasi perpindahan aset antar ruangan ([`MutationController`](app/Http/Controllers/MutationController.php)).
  3. **Data Master Gedung & Kategori Aset (`manage_master_data`):** Menambah, mengubah, dan menghapus data **Gedung** serta **Kategori Aset** melalui menu Pengaturan.
  4. **Persetujuan Gedung & Ruangan Non-Kelas (`approve_facility_loans`):** Menyetujui, menolak, menyelesaikan pengembalian, atau menghapus peminjaman/pemesanan untuk **gedung** dan **ruangan non-kelas** (Laboratorium, Perpustakaan, Aula, Kantor, dll.).
  5. **Pengajuan & AI Assistant:** Dapat melaporkan kerusakan (dengan analisis foto Gemini Vision), mengajukan peminjaman/pemesanan fasilitas, serta menggunakan **Inventra AI Assistant**.
- **Batasan (Ditolak `403` oleh Backend):**
  - Tidak dapat mengubah Profil Sekolah, Ambang Peringatan, maupun data Pengguna (tab tersebut bersifat lihat-saja/terbatas di [`Settings/Index.jsx`](resources/js/Pages/Settings/Index.jsx)).
  - Tidak dapat mengakses halaman **Laporan** (`/laporan`) dan **Log Aktivitas** (`/log-aktivitas`).
  - Tidak dapat menyetujui peminjaman/pemesanan **ruang kelas**.
  - Tidak dapat memperbarui status pengerjaan tiket kerusakan maupun memverifikasi evaluasi akurasi AI.

---

## 2. Peran Operasional & Pengawas Terkait

| Peran | Menu Sidebar | Tugas & Wewenang Utama | Batasan |
| :--- | :--- | :--- | :--- |
| **Teknisi** (`teknisi`, `teknisi@inventra.sch.id`) | Dashboard, Ruangan, Data Aset, Tiket Kerusakan | Menerima notifikasi & panel alert kerusakan di Dashboard; memverifikasi, menangani perbaikan, mencatat biaya/catatan pada tiket (`handle_tickets`); memverifikasi **Evaluasi Akurasi Gemini AI** (`/tiket/{ticket}/ai-evaluation`); memperbarui kondisi fisik aset (`update_asset_condition`); serta dapat mengajukan peminjaman/laporan. | Tidak dapat menambah/mengubah master aset, ruangan, mutasi, persetujuan peminjaman, laporan, log aktivitas, maupun pengaturan. |
| **Guru / Staf** (`guru`, `guru@inventra.sch.id`) | Dashboard, Ruangan, Pemesanan Ruangan, Data Aset, Peminjaman, Tiket Kerusakan | Mengajukan peminjaman fasilitas, memesan ruangan, memindai QR, dan melaporkan kerusakan dengan auto-fill Gemini AI Vision (`report_damage`, `request_loans`), serta memantau laporan miliknya (berwarna hijau saat selesai). | Tidak dapat menyetujui peminjaman, mengelola aset/ruangan/mutasi, memproses tiket perbaikan, mengakses laporan/log, maupun membuka pengaturan. |
| **Viewer / Pengawas** (`viewer`, `dikdasmen@mambalam.sch.id`) | Dashboard, Ruangan, Data Aset, Laporan | Akses **baca-saja** (*monitoring*) untuk melihat dashboard, daftar ruangan, daftar aset, serta melihat & mengekspor **Laporan** (`view_reports`), plus menggunakan AI Assistant di Dashboard. | Tidak memiliki akses tulis/ubah pada seluruh modul (termasuk tidak dapat membuat tiket kerusakan atau pengajuan peminjaman). |

---

## 3. Matriks Ringkasan Hak Akses

| Fitur / Modul | Super Admin | Admin Sarpras | Teknisi | Guru / Staf | Viewer |
| :--- | :---: | :---: | :---: | :---: | :---: |
| Dashboard & AI Assistant | ✅ | ✅ | ✅ | ✅ | ✅ |
| Lihat Aset & Ruangan / Scan QR | ✅ | ✅ | ✅ | ✅ | ✅ |
| Kelola Aset, Stok, Mutasi, Ruangan, Impor/Ekspor | ❌ | ✅ | Kondisi aset saja | ❌ | ❌ |
| Kelola Gedung & Kategori Aset | ✅ | ✅ | ❌ | ❌ | ❌ |
| Kelola Profil Sekolah, Peringatan, & Pengguna | ✅ | ❌ | ❌ | ❌ | ❌ |
| Ajukan Peminjaman & Pemesanan Ruangan | ✅ | ✅ | ✅ | ✅ | ❌ |
| Setujui Peminjaman/Pemesanan **Kelas** | ✅ | ❌ | ❌ | ❌ | ❌ |
| Setujui Peminjaman/Pemesanan **Gedung & Non-Kelas** | ❌ | ✅ | ❌ | ❌ | ❌ |
| Buat Laporan Kerusakan (+ Gemini Vision) | ✅ | ✅ | ✅ | ✅ | ❌ |
| Terima Notifikasi & Alert Kerusakan di Dashboard | ✅ | ❌ | ✅ | ❌ | ❌ |
| Proses Tiket Kerusakan & Evaluasi Akurasi AI | ❌ | ❌ | ✅ | ❌ | ❌ |
| Laporan (Lihat & Ekspor PDF/XLSX/CSV) | ✅ | ❌ | ❌ | ❌ | ✅ |
| Log Aktivitas | ✅ | ❌ | ❌ | ❌ | ❌ |
