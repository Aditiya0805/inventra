# Panduan Deploy Inventra ke Shared Hosting (Domain `.my.id` Tanpa VPS)

Proyek **Inventra** sudah disiapkan agar dapat dijalankan di **Shared Hosting / Cloud Hosting (cPanel / CyberPanel / LiteSpeed / Apache)** tanpa VPS:
- Root [`.htaccess`](.htaccess) meneruskan permintaan ke `public/` dan memblokir akses ke `.env`, `vendor/`, `storage/`, dan file internal Laravel jika *Document Root* mengarah ke `public_html/`.
- Rute fallback `/storage/{path}` di [`routes/web.php`](routes/web.php) otomatis menyajikan foto aset dan bukti kerusakan jika `php artisan storage:link` tidak dapat dijalankan karena tidak ada akses SSH.
- `trustProxies(at: '*')` di [`bootstrap/app.php`](bootstrap/app.php) dan paksa skema HTTPS di [`app/Providers/AppServiceProvider.php`](app/Providers/AppServiceProvider.php) menjaga aset, CSRF, dan URL QR tetap aman di balik SSL/Cloudflare.

---

## 1. Persiapan Sebelum Upload (Di Laptop)

1. **Build aset frontend produksi & hapus file `public/hot` (jika ada):**
   ```sh
   rm -f public/hot
   npm run build
   ```
   > **Penting:** Pastikan `public/hot` **tidak** ikut terunggah ke hosting. Jika file `public/hot` ada, browser akan mencoba memuat Vite dari `localhost:5173`.
2. **Pastikan `vendor/` terpasang dengan dependensi produksi:**
   ```sh
   composer install --no-dev --optimize-autoloader
   ```
   *(Jika ingin tetap menjalankan `php artisan test` di lokal, jalankan `composer install` biasa lagi setelah selesai zip.)*
3. **Export database lokal (`.sql`)** melalui **phpMyAdmin** (`http://localhost/phpmyadmin`) atau `mysqldump` agar siap diimpor ke database hosting jika hosting tidak memiliki Terminal/SSH.
4. **Buat arsip `.zip` proyek** (sertakan `app/`, `bootstrap/`, `config/`, `database/`, `public/`, `resources/`, `routes/`, `storage/`, `vendor/`, `.htaccess`, `artisan`, `composer.json`, `composer.lock`, **tanpa** `node_modules/` dan `.git/`).

---

## 2. Pengaturan di cPanel / Panel Shared Hosting

1. **Pilih Versi & Ekstensi PHP:**
   - Masuk ke **Select PHP Version** / **MultiPHP Manager** → pilih **PHP 8.3** atau **8.4**.
   - Pastikan ekstensi berikut aktif: `curl`, `fileinfo`, `gd` (atau `imagick`), `mbstring`, `openssl`, `pdo_mysql`, `tokenizer`, `xml`, `zip`.
2. **Aktifkan SSL / HTTPS:**
   - Masuk ke **SSL/TLS Status** / **Let's Encrypt** dan aktifkan sertifikat SSL untuk domain `.my.id` Anda (`https://domainkamu.my.id`).
   - **Wajib untuk Scan QR:** Kamera browser hanya aktif pada URL `https://`.
3. **Buat Database MySQL & Import Data:**
   - Buat database + user MySQL baru lewat **MySQL Databases** (berikan *All Privileges*).
   - Buka **phpMyAdmin**, pilih database tersebut, lalu **Import** file `.sql` yang sudah diexport.
4. **Upload & Ekstrak File:**
   - Upload file `.zip` ke folder `public_html/` (atau folder domain addon Anda) lalu **Extract**.
   - *(Opsional jika cPanel mengizinkan)* Arahkan *Document Root* domain ke `.../public`; jika tidak bisa, root `.htaccess` sudah otomatis meneruskan ke `public/`.
5. **Konfigurasi File `.env`:**
   - Salin `.env.example` menjadi `.env`, lalu sesuaikan nilai produksi:
     ```env
     APP_NAME=Inventra
     APP_ENV=production
     APP_KEY=base64:...   # gunakan APP_KEY dari lokal atau generate baru
     APP_DEBUG=false
     APP_URL=https://domainkamu.my.id
     ASSET_URL=https://domainkamu.my.id
     SESSION_SECURE_COOKIE=true
     SESSION_HTTP_ONLY=true

     DB_CONNECTION=mysql
     DB_HOST=127.0.0.1
     DB_PORT=3306
     DB_DATABASE=nama_db_cpanel
     DB_USERNAME=user_db_cpanel
     DB_PASSWORD=password_db_cpanel

     GEMINI_API_KEY=isi_api_key_gemini_anda
     GEMINI_MODEL=gemini-3.5-flash-lite
     ```
6. **Ganti Kata Sandi Akun Bawaan:**
   - Setelah berhasil login sebagai Super Admin di domain produksi, segera ubah kata sandi seluruh akun bawaan di menu **Pengaturan → Pengguna** agar tidak menggunakan password default (`password`).
7. **Izin Folder (*Permissions*):**
   - Pastikan folder `storage/` dan `bootstrap/cache/` memiliki izin `755` (atau `775`).
8. **Jika Hosting Memiliki Terminal/SSH (Opsional):**
   ```sh
   php artisan storage:link
   php artisan optimize
   ```
   *(Jika tidak ada SSH, foto tetap tampil otomatis lewat rute fallback `/storage/{path}`.)*

---

## 3. Verifikasi Setelah Online

1. Buka `https://domainkamu.my.id` → pastikan halaman tampil dengan CSS/JS lengkap.
2. Login dan uji **Scan QR Aset** → pastikan izin kamera muncul (tanda HTTPS aktif).
3. Uji **Tiket Kerusakan** (upload foto untuk analisis Gemini Vision) dan **Inventra AI Assistant** di Dashboard.
