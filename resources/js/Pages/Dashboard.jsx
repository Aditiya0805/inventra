import { Head, Link, router, usePage } from '@inertiajs/react';
import {
    AlertTriangle,
    ArrowRight,
    ArrowUpRight,
    Bot,
    Boxes,
    CalendarClock,
    CheckCircle2,
    ClipboardList,
    Clock,
    DoorOpen,
    PackageOpen,
    Plus,
    QrCode,
    RotateCcw,
    Sparkles,
    Ticket,
    TrendingUp,
    Wrench,
} from 'lucide-react';
import { useState } from 'react';
import AiAssistantWidget from '../Components/AiAssistantWidget';
import AppLayout from '../Components/AppLayout';
import Badge from '../Components/Badge';
import Button, { buttonClass } from '../Components/Button';
import { Card, CardHeader, StatCard } from '../Components/Card';
import { CategoryBar, RoomStatusDonut, SeatDonut } from '../Components/Charts';
import PageHeader from '../Components/PageHeader';
import { cn, formatDateTime, formatNumber, formatTime, percentage } from '../lib/utils';

const SEAT_ROWS = [
    { key: 'dipakai', label: 'Dipakai', color: 'bg-blue-500' },
    { key: 'tersedia', label: 'Tidak dipakai', color: 'bg-emerald-500' },
    { key: 'rusak', label: 'Rusak', color: 'bg-rose-500' },
    { key: 'perbaikan', label: 'Perbaikan', color: 'bg-amber-500' },
];

function FilterBar({ filters, options }) {
    const update = (key, value) => {
        router.get('/dashboard', { ...filters, [key]: value || undefined, room_id: key === 'building_id' || key === 'floor' ? undefined : filters.room_id }, {
            preserveState: true,
            preserveScroll: true,
            replace: true,
        });
    };

    const hasFilter = filters.building_id || filters.floor || filters.room_id || filters.category_id;

    return (
        <Card className="mb-5 p-3">
            <div className="flex flex-wrap items-center gap-2">
                <span className="ml-1 hidden text-[11px] font-semibold text-slate-400 uppercase sm:block">Filter</span>
                <select
                    value={filters.building_id ?? ''}
                    onChange={(event) => update('building_id', event.target.value)}
                    className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-medium text-slate-600 focus:border-brand-400 focus:outline-none"
                >
                    <option value="">Semua gedung</option>
                    {options.buildings.map((building) => (
                        <option key={building.id} value={building.id}>{building.name}</option>
                    ))}
                </select>
                <select
                    value={filters.floor ?? ''}
                    onChange={(event) => update('floor', event.target.value)}
                    className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-medium text-slate-600 focus:border-brand-400 focus:outline-none"
                >
                    <option value="">Semua lantai</option>
                    {options.floors.map((floor) => (
                        <option key={floor} value={floor}>Lantai {floor}</option>
                    ))}
                </select>
                <select
                    value={filters.room_id ?? ''}
                    onChange={(event) => update('room_id', event.target.value)}
                    className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-medium text-slate-600 focus:border-brand-400 focus:outline-none"
                >
                    <option value="">Semua ruangan</option>
                    {options.rooms.map((room) => (
                        <option key={room.id} value={room.id}>{room.name}</option>
                    ))}
                </select>
                <select
                    value={filters.category_id ?? ''}
                    onChange={(event) => update('category_id', event.target.value)}
                    className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-medium text-slate-600 focus:border-brand-400 focus:outline-none"
                >
                    <option value="">Semua kategori</option>
                    {options.categories.map((category) => (
                        <option key={category.id} value={category.id}>{category.name}</option>
                    ))}
                </select>
                {hasFilter ? (
                    <Link href="/dashboard" className="ml-auto inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-[11px] font-semibold text-slate-500 hover:bg-slate-100">
                        <RotateCcw className="size-3" /> Reset filter
                    </Link>
                ) : (
                    <span className="ml-auto hidden items-center gap-1 text-[10px] text-slate-400 sm:flex">
                        <CheckCircle2 className="size-3 text-emerald-500" /> Data real-time
                    </span>
                )}
            </div>
        </Card>
    );
}

export default function Dashboard({
    kpi,
    seats,
    devices,
    roomStatus,
    rooms,
    categoryChart,
    alerts,
    recentTickets,
    dueLoans,
    lowStocks,
    todayBookings,
    pendingDamageReports = [],
    resolvedMyReports = [],
    canViewDamageAlerts = false,
    aiMetrics = {},
    aiConfigured = false,
    filters,
    filterOptions,
    threshold,
    today,
}) {
    const [aiOpen, setAiOpen] = useState(false);
    const { auth } = usePage().props;
    const can = auth?.user?.can ?? {};
    const user = auth?.user;
    const seatPercent = percentage(seats.dipakai, seats.total);
    const damagedPercent = percentage(kpi.damaged, kpi.total_assets);

    return (
        <AppLayout title="Dashboard" subtitle={`Ringkasan aset · ${today}`}>
            <Head title="Dashboard" />

            <PageHeader
                title="Dashboard Monitoring"
                description={`Pantau kondisi aset dan fasilitas sekolah secara menyeluruh. Hari ini ${today}.`}
                actions={
                    <>
                        {can.manage_assets && (
                            <Link href="/aset/create" className={buttonClass('secondary', 'md')}>
                                <Plus className="size-4" /> Tambah Aset
                            </Link>
                        )}
                        {can.report_damage && (
                            <Link href="/tiket?create=1" className={buttonClass('primary', 'md')}>
                                <AlertTriangle className="size-4" /> Laporkan Kerusakan
                            </Link>
                        )}
                    </>
                }
            />

            {user?.role_summary && (
                <div className="mb-5 flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-brand-100 bg-brand-50/70 px-4 py-2.5 text-xs text-brand-900">
                    <div className="flex flex-wrap items-center gap-2">
                        <Badge color="brand">{user.role_label}</Badge>
                        <span className="font-medium text-slate-700">{user.role_summary}</span>
                    </div>
                </div>
            )}

            {canViewDamageAlerts && pendingDamageReports.length > 0 && (
                <div className="mb-5 overflow-hidden rounded-2xl border border-rose-200 bg-gradient-to-r from-rose-50/90 via-amber-50/60 to-rose-50/90 p-4 shadow-xs">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                        <div className="flex items-center gap-3">
                            <div className="relative grid size-10 shrink-0 place-items-center rounded-xl bg-rose-600 text-white shadow-md shadow-rose-600/20">
                                <Wrench className="size-5" />
                                <span className="absolute -top-1 -right-1 flex size-3">
                                    <span className="absolute inline-flex size-full animate-ping rounded-full bg-rose-400 opacity-75" />
                                    <span className="relative inline-flex size-3 rounded-full bg-rose-600 ring-2 ring-white" />
                                </span>
                            </div>
                            <div>
                                <div className="flex flex-wrap items-center gap-2">
                                    <h3 className="text-sm font-bold text-slate-900">
                                        Notifikasi Laporan Kerusakan Baru
                                    </h3>
                                    <span className="rounded-full bg-rose-600 px-2.5 py-0.5 text-[10px] font-bold text-white shadow-xs">
                                        {pendingDamageReports.length} tiket menunggu
                                    </span>
                                    <span className="text-[10px] font-medium text-slate-500">
                                        (Khusus Teknisi &amp; Super Admin)
                                    </span>
                                </div>
                                <p className="mt-0.5 text-xs text-slate-600">
                                    Laporan kerusakan berikut baru saja dikirim oleh pengguna dan memerlukan verifikasi serta tindak lanjut teknisi.
                                </p>
                            </div>
                        </div>

                        <Link
                            href="/tiket?status=dilaporkan"
                            className="inline-flex items-center gap-1.5 rounded-xl bg-rose-600 px-3.5 py-2 text-xs font-semibold text-white shadow-sm transition hover:bg-rose-700 hover:shadow"
                        >
                            Buka Semua Laporan <ArrowRight className="size-3.5" />
                        </Link>
                    </div>

                    <div className="mt-3.5 grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
                        {pendingDamageReports.slice(0, 3).map((report) => (
                            <Link
                                key={report.id}
                                href={`/tiket/${report.id}`}
                                className="group relative rounded-xl border border-rose-100 bg-white/95 p-3 shadow-xs transition hover:border-rose-300 hover:shadow-sm"
                            >
                                <div className="flex items-center justify-between gap-2">
                                    <span className="font-mono text-[10px] font-bold text-rose-600">
                                        {report.code}
                                    </span>
                                    <Badge status={report.urgency} />
                                </div>
                                <p className="mt-1 line-clamp-1 text-xs font-semibold text-slate-800 group-hover:text-rose-700">
                                    {report.title}
                                </p>
                                <p className="mt-0.5 line-clamp-1 text-[11px] text-slate-500">
                                    {report.asset_name ? report.asset_name : report.room_name ?? 'Fasilitas madrasah'}
                                    {report.room_name && report.asset_name ? ` · ${report.room_name}` : ''}
                                </p>
                                <div className="mt-2 flex items-center justify-between border-t border-slate-100 pt-2 text-[10px] text-slate-400">
                                    <span>Pelapor: {report.reporter_name}</span>
                                    <span>{report.created_at_human}</span>
                                </div>
                            </Link>
                        ))}
                    </div>
                </div>
            )}

            {resolvedMyReports.length > 0 && (
                <div className="mb-5 overflow-hidden rounded-2xl border border-emerald-200 bg-gradient-to-r from-emerald-50/90 via-teal-50/50 to-emerald-50/90 p-4 shadow-xs">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                        <div className="flex items-center gap-3">
                            <div className="grid size-10 shrink-0 place-items-center rounded-xl bg-emerald-600 text-white shadow-md shadow-emerald-600/20">
                                <CheckCircle2 className="size-5" />
                            </div>
                            <div>
                                <div className="flex flex-wrap items-center gap-2">
                                    <h3 className="text-sm font-bold text-slate-900">
                                        Laporan Kerusakan Anda Sudah Selesai
                                    </h3>
                                    <span className="rounded-full bg-emerald-600 px-2.5 py-0.5 text-[10px] font-bold text-white shadow-xs">
                                        {resolvedMyReports.length} selesai diperiksa
                                    </span>
                                </div>
                                <p className="mt-0.5 text-xs text-emerald-900/75">
                                    Laporan yang Anda ajukan telah diperiksa dan dinyatakan selesai oleh teknisi.
                                </p>
                            </div>
                        </div>

                        <Link
                            href="/tiket?mine=1&status=selesai"
                            className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-3.5 py-2 text-xs font-semibold text-white shadow-sm transition hover:bg-emerald-700 hover:shadow"
                        >
                            Lihat Laporan Saya <ArrowRight className="size-3.5" />
                        </Link>
                    </div>

                    <div className="mt-3.5 grid gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
                        {resolvedMyReports.map((report) => (
                            <Link
                                key={report.id}
                                href={`/tiket/${report.id}`}
                                className="group relative rounded-xl border border-emerald-200 bg-white/95 p-3 shadow-xs transition hover:border-emerald-400 hover:shadow-sm"
                            >
                                <div className="flex items-center justify-between gap-2">
                                    <span className="font-mono text-[10px] font-bold text-emerald-700">
                                        {report.code}
                                    </span>
                                    <Badge status="selesai" dot />
                                </div>
                                <p className="mt-1 line-clamp-1 text-xs font-semibold text-slate-800 group-hover:text-emerald-700">
                                    {report.title}
                                </p>
                                <p className="mt-0.5 line-clamp-1 text-[11px] text-slate-500">
                                    {report.asset_name ? report.asset_name : report.room_name ?? 'Fasilitas madrasah'}
                                    {report.room_name && report.asset_name ? ` · ${report.room_name}` : ''}
                                </p>
                                <div className="mt-2 flex items-center justify-between border-t border-emerald-100 pt-2 text-[10px] text-emerald-700">
                                    <span>Teknisi: {report.technician_name}</span>
                                    <span>{report.resolved_at_human}</span>
                                </div>
                            </Link>
                        ))}
                    </div>
                </div>
            )}

            <FilterBar filters={filters} options={filterOptions} />

            <div className="grid grid-cols-2 gap-3 lg:grid-cols-5">
                <StatCard
                    label="Ruangan"
                    value={formatNumber(kpi.rooms)}
                    hint={`${kpi.rooms_in_use} dipakai · ${kpi.rooms_available} tersedia`}
                    icon={DoorOpen}
                    tone="brand"
                />
                <StatCard
                    label="Total Aset"
                    value={formatNumber(kpi.total_assets)}
                    hint={`${formatNumber(kpi.available_assets)} unit tersedia`}
                    icon={Boxes}
                    tone="blue"
                />
                <StatCard
                    label="Aset Rusak"
                    value={formatNumber(kpi.damaged)}
                    hint={`${damagedPercent}% dari total aset`}
                    icon={AlertTriangle}
                    tone="rose"
                />
                <StatCard
                    label="Dalam Perbaikan"
                    value={formatNumber(kpi.in_repair)}
                    hint="Menunggu teknisi selesai"
                    icon={Wrench}
                    tone="amber"
                />
                <StatCard
                    label="Tiket Aktif"
                    value={formatNumber(kpi.open_tickets)}
                    hint={`${kpi.active_loans} peminjaman berjalan`}
                    icon={Ticket}
                    tone="violet"
                    className="col-span-2 lg:col-span-1"
                />
            </div>

            <div className="mt-5 grid gap-5 xl:grid-cols-3">
                <Card className="xl:col-span-2">
                    <CardHeader
                        title="Kondisi kursi sekolah"
                        description="Distribusi seluruh kursi berdasarkan status pemakaian"
                        icon={ClipboardList}
                        action={<Badge color="emerald" dot>{seatPercent}% terpakai</Badge>}
                    />
                    <div className="grid gap-4 p-5 sm:grid-cols-2">
                        <SeatDonut seats={seats} />
                        <div className="flex flex-col justify-center gap-3">
                            {SEAT_ROWS.map((row) => {
                                const value = seats[row.key] ?? 0;
                                return (
                                    <div key={row.key}>
                                        <div className="mb-1 flex items-center justify-between">
                                            <span className="flex items-center gap-1.5 text-xs font-medium text-slate-600">
                                                <span className={cn('size-2 rounded-full', row.color)} /> {row.label}
                                            </span>
                                            <span className="tabular text-xs font-bold text-slate-900">
                                                {formatNumber(value)}
                                                <span className="ml-1 font-normal text-slate-400">({percentage(value, seats.total)}%)</span>
                                            </span>
                                        </div>
                                        <div className="h-1.5 overflow-hidden rounded-full bg-slate-100">
                                            <div className={cn('h-full rounded-full', row.color)} style={{ width: `${percentage(value, seats.total)}%` }} />
                                        </div>
                                    </div>
                                );
                            })}
                            <div className="mt-1 flex items-center justify-between rounded-xl bg-slate-50 px-3 py-2">
                                <span className="text-[11px] font-medium text-slate-500">Total kursi terdata</span>
                                <span className="tabular text-sm font-bold text-slate-900">{formatNumber(seats.total)}</span>
                            </div>
                        </div>
                    </div>
                </Card>

                <Card>
                    <CardHeader title="Status ruangan" description="Kondisi ruangan saat ini" icon={DoorOpen} />
                    <div className="p-5">
                        <RoomStatusDonut status={roomStatus} />
                        <div className="mt-3 grid grid-cols-2 gap-2">
                            {[
                                ['Tersedia', roomStatus.tersedia, 'bg-emerald-500'],
                                ['Dipakai', roomStatus.dipakai, 'bg-blue-500'],
                                ['Dipesan', roomStatus.dipesan, 'bg-amber-500'],
                                ['Perawatan', (roomStatus.perawatan ?? 0) + (roomStatus.ditutup ?? 0), 'bg-slate-400'],
                            ].map(([label, value, color]) => (
                                <div key={label} className="flex items-center gap-1.5 rounded-lg bg-slate-50 px-2 py-1.5">
                                    <span className={cn('size-1.5 rounded-full', color)} />
                                    <span className="text-[10px] text-slate-500">{label}</span>
                                    <span className="tabular ml-auto text-[11px] font-bold text-slate-800">{value ?? 0}</span>
                                </div>
                            ))}
                        </div>
                        <Link href="/ruangan" className="mt-3 flex items-center justify-center gap-1 rounded-lg border border-slate-200 py-2 text-[11px] font-semibold text-slate-600 transition hover:bg-slate-50">
                            Lihat semua ruangan <ArrowRight className="size-3" />
                        </Link>
                    </div>
                </Card>
            </div>

            <div className="mt-5 grid gap-5 xl:grid-cols-3">
                <Card className="xl:col-span-2">
                    <CardHeader
                        title="Jumlah aset per kategori"
                        description="Total unit dan jumlah yang rusak"
                        icon={Boxes}
                        action={<Link href="/aset" className="text-[11px] font-semibold text-brand-700 hover:text-brand-800">Kelola aset →</Link>}
                    />
                    <div className="p-4 pb-2">
                        <CategoryBar data={categoryChart} />
                    </div>
                </Card>

                <Card>
                    <CardHeader
                        title="Peringatan aset"
                        description={`Ambang batas kerusakan ${threshold}%`}
                        icon={AlertTriangle}
                        action={<Badge color="rose">{alerts.length}</Badge>}
                    />
                    <div className="divide-y divide-slate-50">
                        {alerts.length === 0 && (
                            <p className="px-5 py-10 text-center text-xs text-slate-400">Tidak ada ruangan yang melewati ambang batas. 👍</p>
                        )}
                        {alerts.map((alert) => (
                            <Link key={alert.id} href={`/ruangan/${alert.id}`} className="block px-5 py-3 transition hover:bg-slate-50">
                                <div className="flex items-start justify-between gap-2">
                                    <div>
                                        <p className="text-xs font-semibold text-slate-800">{alert.name}</p>
                                        <p className="mt-0.5 text-[10px] text-slate-500">{alert.building} · Lantai {alert.floor}</p>
                                    </div>
                                    <Badge color="rose">{alert.percentage}%</Badge>
                                </div>
                                <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-slate-100">
                                    <div className="h-full rounded-full bg-rose-500" style={{ width: `${Math.min(alert.percentage, 100)}%` }} />
                                </div>
                                <p className="mt-1 text-[10px] text-slate-400">{alert.damaged} dari {alert.asset_qty} unit rusak</p>
                            </Link>
                        ))}
                    </div>
                </Card>
            </div>

            <div className="mt-5 grid gap-5 xl:grid-cols-3">
                <Card className="xl:col-span-2">
                    <CardHeader
                        title="Tiket kerusakan terbaru"
                        description="Laporan yang perlu ditindaklanjuti"
                        icon={Ticket}
                        action={<Link href="/tiket" className="text-[11px] font-semibold text-brand-700 hover:text-brand-800">Semua tiket →</Link>}
                    />
                    <div className="divide-y divide-slate-50">
                        {recentTickets.length === 0 && <p className="px-5 py-10 text-center text-xs text-slate-400">Belum ada tiket kerusakan.</p>}
                        {recentTickets.map((ticket) => {
                            const isResolved = ticket.status === 'selesai';

                            return (
                                <Link
                                    key={ticket.id}
                                    href={`/tiket/${ticket.id}`}
                                    className={cn(
                                        'flex items-center gap-3 px-5 py-3 transition',
                                        isResolved ? 'bg-emerald-50/45 hover:bg-emerald-50/80' : 'hover:bg-slate-50',
                                    )}
                                >
                                    <span className={cn(
                                        'grid size-8 shrink-0 place-items-center rounded-lg',
                                        isResolved
                                            ? 'bg-emerald-100 text-emerald-700'
                                            : (ticket.urgency === 'tinggi' ? 'bg-rose-50 text-rose-600' : 'bg-slate-100 text-slate-500'),
                                    )}>
                                        {isResolved ? <CheckCircle2 className="size-3.5" /> : <Wrench className="size-3.5" />}
                                    </span>
                                    <div className="min-w-0 flex-1">
                                        <p className="truncate text-xs font-semibold text-slate-800">{ticket.title}</p>
                                        <p className="mt-0.5 truncate text-[10px] text-slate-500">
                                            {ticket.asset?.name ?? ticket.room?.name ?? 'Umum'} · {ticket.code} · {ticket.reporter?.name}
                                        </p>
                                    </div>
                                    <div className="flex shrink-0 flex-col items-end gap-1">
                                        <Badge status={ticket.status} dot />
                                        <span className="text-[9px] text-slate-400">{formatDateTime(ticket.created_at)}</span>
                                    </div>
                                </Link>
                            );
                        })}
                    </div>
                </Card>

                <Card>
                    <CardHeader
                        title="Peminjaman jatuh tempo"
                        description="Dalam 7 hari ke depan"
                        icon={CalendarClock}
                        action={<Badge color={kpi.overdue_loans ? 'rose' : 'slate'}>{kpi.overdue_loans} terlambat</Badge>}
                    />
                    <div className="divide-y divide-slate-50">
                        {dueLoans.length === 0 && <p className="px-5 py-10 text-center text-xs text-slate-400">Tidak ada peminjaman yang mendekati jatuh tempo.</p>}
                        {dueLoans.map((loan) => (
                            <Link key={loan.id} href="/peminjaman" className="flex items-center gap-2.5 px-5 py-3 transition hover:bg-slate-50">
                                <span className={cn('grid size-8 shrink-0 place-items-center rounded-lg', loan.is_overdue ? 'bg-rose-50 text-rose-600' : 'bg-amber-50 text-amber-600')}>
                                    <PackageOpen className="size-3.5" />
                                </span>
                                <div className="min-w-0 flex-1">
                                    <p className="truncate text-xs font-semibold text-slate-800">{loan.facility_name ?? loan.asset?.name ?? 'Fasilitas'}</p>
                                    <p className="text-[10px] text-slate-500">{loan.borrower?.name}</p>
                                </div>
                                <Badge color={loan.is_overdue ? 'rose' : 'amber'}>
                                    {loan.is_overdue ? `${Math.abs(loan.days_left)} hari lewat` : loan.days_left === 0 ? 'Hari ini' : `${loan.days_left} hari`}
                                </Badge>
                            </Link>
                        ))}
                    </div>
                    <Link href="/peminjaman" className="flex items-center justify-center gap-1 border-t border-slate-100 py-2.5 text-[11px] font-semibold text-brand-700 hover:bg-slate-50">
                        Kelola peminjaman <ArrowRight className="size-3" />
                    </Link>
                </Card>
            </div>

            <div className="mt-5 grid gap-5 xl:grid-cols-3">
                <Card className="xl:col-span-2">
                    <CardHeader
                        title="Pemantauan ruangan"
                        description="Jumlah aset dan kondisi tiap ruangan"
                        icon={DoorOpen}
                        action={<Link href="/ruangan" className="text-[11px] font-semibold text-brand-700 hover:text-brand-800">Semua ruangan →</Link>}
                    />
                    <div className="divide-y divide-slate-50">
                        {rooms.map((room) => (
                            <Link key={room.id} href={`/ruangan/${room.id}`} className="flex items-center gap-3 px-5 py-2.5 transition hover:bg-slate-50">
                                <span className={cn(
                                    'size-2 shrink-0 rounded-full',
                                    room.status === 'tersedia' && 'bg-emerald-500',
                                    room.status === 'dipakai' && 'bg-blue-500',
                                    room.status === 'dipesan' && 'bg-amber-500',
                                    ['perawatan', 'ditutup'].includes(room.status) && 'bg-slate-400',
                                )} />
                                <div className="min-w-0 flex-1">
                                    <p className="truncate text-xs font-semibold text-slate-800">{room.name}</p>
                                    <p className="text-[10px] text-slate-500">{room.building} · Lantai {room.floor} · {room.type}</p>
                                </div>
                                <div className="hidden text-right sm:block">
                                    <p className="tabular text-xs font-semibold text-slate-700">{formatNumber(room.asset_qty)} unit</p>
                                    <p className="text-[10px] text-slate-400">{room.asset_count} jenis aset</p>
                                </div>
                                {room.damaged > 0 ? (
                                    <Badge color="rose">{room.damaged} rusak</Badge>
                                ) : (
                                    <Badge color="emerald">Baik</Badge>
                                )}
                                <ChevronRightIcon />
                            </Link>
                        ))}
                    </div>
                </Card>

                <div className="space-y-5">
                    <Card>
                        <CardHeader title="Jadwal hari ini" description="Pemesanan ruangan yang disetujui" icon={CalendarClock} />
                        <div className="divide-y divide-slate-50">
                            {todayBookings.length === 0 && <p className="px-5 py-8 text-center text-xs text-slate-400">Tidak ada jadwal hari ini.</p>}
                            {todayBookings.slice(0, 4).map((booking) => (
                                <div key={booking.id} className="flex gap-3 px-5 py-3">
                                    <div className="w-12 shrink-0 text-center">
                                        <p className="tabular text-[11px] font-bold text-brand-700">{formatTime(booking.starts_at)}</p>
                                        <p className="text-[9px] text-slate-400">{formatTime(booking.ends_at)}</p>
                                    </div>
                                    <div className="min-w-0">
                                        <p className="truncate text-xs font-semibold text-slate-800">{booking.title}</p>
                                        <p className="text-[10px] text-slate-500">{booking.room?.name} · {booking.user?.name}</p>
                                        <Badge status={booking.status} className="mt-1" />
                                    </div>
                                </div>
                            ))}
                        </div>
                        <Link href="/pemesanan" className="flex items-center justify-center gap-1 border-t border-slate-100 py-2.5 text-[11px] font-semibold text-brand-700 hover:bg-slate-50">
                            Kalender pemesanan <ArrowRight className="size-3" />
                        </Link>
                    </Card>

                    <Card>
                        <CardHeader title="Stok menipis" description="Persediaan habis pakai" icon={PackageOpen} action={<Badge color="amber">{lowStocks.length}</Badge>} />
                        {lowStocks.length === 0 ? (
                            <p className="px-5 py-8 text-center text-xs text-slate-400">Semua stok dalam kondisi aman.</p>
                        ) : (
                            <div className="divide-y divide-slate-50">
                                {lowStocks.map((asset) => (
                                    <Link key={asset.id} href={`/aset/${asset.id}`} className="flex items-center gap-2 px-5 py-2.5 transition hover:bg-slate-50">
                                        <div className="min-w-0 flex-1">
                                            <p className="truncate text-xs font-semibold text-slate-800">{asset.name}</p>
                                            <p className="text-[10px] text-slate-400">Minimum {asset.min_stock ?? asset.category?.min_stock ?? 0} unit</p>
                                        </div>
                                        <Badge color="amber">{asset.summary?.tersedia ?? 0} tersisa</Badge>
                                    </Link>
                                ))}
                            </div>
                        )}
                    </Card>
                </div>
            </div>

            <div className="mt-5">
                <Card>
                    <CardHeader
                        title="Ringkasan perangkat"
                        description="Ketersediaan perangkat elektronik dan perabot"
                        icon={TrendingUp}
                        action={<Link href="/aset?tracking=individual" className="text-[11px] font-semibold text-brand-700 hover:text-brand-800">Detail perangkat →</Link>}
                    />
                    <div className="grid gap-3 p-5 sm:grid-cols-2 lg:grid-cols-4">
                        {devices.length === 0 && <p className="text-xs text-slate-400">Belum ada data perangkat.</p>}
                        {devices.map((device) => {
                            const usage = percentage(device.dipakai, device.total);
                            return (
                                <div key={device.name} className="rounded-xl border border-slate-100 bg-slate-50/60 p-3.5">
                                    <div className="flex items-center justify-between">
                                        <p className="text-xs font-semibold text-slate-800">{device.name}</p>
                                        <span className="tabular text-sm font-bold text-slate-900">{device.total}</span>
                                    </div>
                                    <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-white">
                                        <div className="h-full rounded-full bg-blue-500" style={{ width: `${usage}%` }} />
                                    </div>
                                    <div className="mt-2 flex flex-wrap gap-x-3 gap-y-1 text-[10px]">
                                        <span className="text-emerald-600">{device.tersedia} tersedia</span>
                                        <span className="text-blue-600">{device.dipakai} dipakai</span>
                                        <span className="text-rose-600">{device.rusak} rusak</span>
                                    </div>
                                </div>
                            );
                        })}
                    </div>
                </Card>
            </div>

            <Card className="mt-5 overflow-hidden border-emerald-200/80 bg-gradient-to-br from-white via-emerald-50/35 to-slate-50">
                <div className="flex flex-wrap items-center justify-between gap-4 p-5">
                    <div className="max-w-2xl">
                        <div className="inline-flex items-center gap-1.5 rounded-full bg-emerald-100 px-2.5 py-0.5 text-[10px] font-bold tracking-wide text-emerald-800 uppercase">
                            <Sparkles className="size-3" /> Integrasi Gemini AI Multimodal
                        </div>
                        <h3 className="mt-2 text-base font-bold text-slate-900">
                            Asisten Inventaris &amp; Evaluasi Akurasi Diagnosis Kerusakan
                        </h3>
                        <p className="mt-1 text-xs text-slate-600">
                            Tanyakan kondisi inventaris, status tiket prioritas, atau jadwal peminjaman secara real-time dengan AI Assistant, serta pantau metrik ketepatan prediksi Gemini Vision untuk verifikasi teknisi.
                        </p>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                        <Link href="/tiket" className={buttonClass('outline', 'sm')}>
                            Lihat Tiket AI <ArrowRight className="size-3.5" />
                        </Link>
                        <button
                            type="button"
                            onClick={() => setAiOpen(true)}
                            className={buttonClass('primary', 'sm')}
                        >
                            <Bot className="size-3.5" /> Buka AI Assistant
                        </button>
                    </div>
                </div>
                <div className="grid gap-3 border-t border-emerald-100 bg-white/75 px-5 py-3.5 sm:grid-cols-4">
                    <div className="rounded-xl border border-slate-200/70 bg-white px-3.5 py-2.5">
                        <p className="text-[10px] font-semibold tracking-wide text-slate-400 uppercase">Tiket Dianalisis AI</p>
                        <p className="mt-0.5 text-lg font-bold text-slate-900">{formatNumber(aiMetrics.total_analyzed ?? 0)}</p>
                    </div>
                    <div className="rounded-xl border border-slate-200/70 bg-white px-3.5 py-2.5">
                        <p className="text-[10px] font-semibold tracking-wide text-slate-400 uppercase">Sudah Diverifikasi</p>
                        <p className="mt-0.5 text-lg font-bold text-slate-900">{formatNumber(aiMetrics.verified_count ?? 0)}</p>
                    </div>
                    <div className="rounded-xl border border-emerald-200/70 bg-emerald-50/50 px-3.5 py-2.5">
                        <p className="text-[10px] font-semibold tracking-wide text-emerald-700 uppercase">Prediksi Akurat</p>
                        <p className="mt-0.5 text-lg font-bold text-emerald-800">
                            {formatNumber(aiMetrics.accurate_count ?? 0)}
                            {aiMetrics.inaccurate_count > 0 && (
                                <span className="ml-1.5 text-xs font-medium text-rose-600">
                                    ({formatNumber(aiMetrics.inaccurate_count)} koreksi)
                                </span>
                            )}
                        </p>
                    </div>
                    <div className="rounded-xl border border-brand-200/70 bg-brand-50/50 px-3.5 py-2.5">
                        <p className="text-[10px] font-semibold tracking-wide text-brand-700 uppercase">Tingkat Akurasi TA</p>
                        <p className="mt-0.5 text-lg font-bold text-brand-800">
                            {aiMetrics.accuracy_rate !== null && aiMetrics.accuracy_rate !== undefined
                                ? `${aiMetrics.accuracy_rate}%`
                                : 'Menunggu Verifikasi'}
                        </p>
                    </div>
                </div>
            </Card>

            <AiAssistantWidget
                open={aiOpen}
                onOpenChange={setAiOpen}
                aiConfigured={aiConfigured}
                aiMetrics={aiMetrics}
            />
        </AppLayout>
    );
}

function ChevronRightIcon() {
    return <ArrowUpRight className="size-3.5 shrink-0 text-slate-300" />;
}
