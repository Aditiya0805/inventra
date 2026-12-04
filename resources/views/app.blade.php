<!DOCTYPE html>
<html lang="id" class="h-full">
<head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <meta name="csrf-token" content="{{ csrf_token() }}">
    <title inertia>Inventra</title>
    <meta name="description" content="Inventra — Sistem Monitoring Aset & Fasilitas MA Muhammadiyah Bandar Lampung.">
    <link rel="icon" type="image/png" href="/images/logo-mambalam.png">
    @viteReactRefresh
    @vite(['resources/css/app.css', 'resources/js/app.jsx'])
    @inertiaHead
</head>
<body class="h-full bg-slate-50 font-sans antialiased">
    @inertia
</body>
</html>
