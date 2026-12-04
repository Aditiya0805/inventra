import { Head, Link, router, useForm, usePage } from '@inertiajs/react';
import {
    AlertTriangle,
    ArrowRight,
    Bot,
    CheckCircle2,
    Clock,
    ImagePlus,
    Loader2,
    Plus,
    RotateCcw,
    Search,
    Sparkles,
    UserCheck,
    Wrench,
    X,
} from 'lucide-react';
import { useState } from 'react';
import AppLayout from '../../Components/AppLayout';
import Badge from '../../Components/Badge';
import Button, { buttonClass } from '../../Components/Button';
import { Card, StatCard } from '../../Components/Card';
import EmptyState from '../../Components/EmptyState';
import { Input, Select, Textarea } from '../../Components/Form';
import Modal from '../../Components/Modal';
import PageHeader from '../../Components/PageHeader';
import { cn, compressImage, formatCurrency, formatDate, formatNumber, postCsrfJson, timeAgo } from '../../lib/utils';

const URGENCY_ACCENT = {
    rendah: 'border-l-slate-300',
    sedang: 'border-l-amber-400',
    tinggi: 'border-l-rose-500',
    kritis: 'border-l-rose-700 bg-rose-50/30',
};

export default function TicketsIndex({
    tickets,
    filters,
    counts,
    myResolvedTickets = [],
    myResolvedCount = 0,
    aiMetrics = {},
    aiConfigured = false,
    statuses,
    urgencies,
    assets,
    rooms,
    technicians,
    stats,
}) {
    const { auth } = usePage().props;
    const user = auth?.user;
    const canReport = user?.role !== 'viewer';

    const params = typeof window !== 'undefined' ? new URLSearchParams(window.location.search) : new URLSearchParams();
    const [open, setOpen] = useState(params.get('create') === '1');
    const [photoPreview, setPhotoPreview] = useState(null);
    const [analyzingAi, setAnalyzingAi] = useState(false);
    const [aiError, setAiError] = useState('');
    const [aiMeta, setAiMeta] = useState(null);

    const form = useForm({
        asset_id: '',
        room_id: params.get('room_id') ?? '',
        title: '',
        description: '',
        urgency: 'sedang',
        photo: null,
        ai_suggested_title: '',
        ai_detected_object: '',
        ai_urgency_level: '',
        ai_initial_action: '',
    });

    const analyzePhotoWithAi = async (file) => {
        if (!file) return;
        setAnalyzingAi(true);
        setAiError('');

        try {
            const payload = new FormData();
            payload.append('photo', file);

            const result = await postCsrfJson('/tiket/analyze-photo', payload);
            setAiMeta(result);

            const suggestedDescription = [
                result.nama_objek ? `Objek terdeteksi AI: ${result.nama_objek}.` : '',
                result.rekomendasi_tindakan ? `Rekomendasi awal: ${result.rekomendasi_tindakan}` : '',
            ]
                .filter(Boolean)
                .join('\n');

            form.setData((prev) => ({
                ...prev,
                asset_id: !prev.asset_id && result.suggested_asset_id ? String(result.suggested_asset_id) : prev.asset_id,
                title: result.judul_laporan || prev.title,
                urgency: result.tingkat_urgensi || prev.urgency,
                description:
                    !prev.description || prev.description.startsWith('Objek terdeteksi AI:')
                        ? suggestedDescription || prev.description
                        : prev.description,
                ai_suggested_title: result.judul_laporan ?? '',
                ai_detected_object: result.nama_objek ?? '',
                ai_urgency_level: result.tingkat_urgensi ?? '',
                ai_initial_action: result.rekomendasi_tindakan ?? '',
            }));
        } catch (error) {
            setAiError(error.message || 'Gagal menganalisis foto dengan Gemini AI. Anda tetap dapat mengisi form secara manual.');
        } finally {
            setAnalyzingAi(false);
        }
    };

    const handlePhotoChange = async (event) => {
        const file = event.target.files?.[0];
        if (!file) return;

        let preparedFile = file;
        try {
            preparedFile = await compressImage(file);
        } catch {
            preparedFile = file;
        }

        form.setData('photo', preparedFile);
        setPhotoPreview(URL.createObjectURL(preparedFile));
        await analyzePhotoWithAi(preparedFile);
    };

    const removePhoto = () => {
        setPhotoPreview(null);
        setAiError('');
        setAiMeta(null);
        form.setData((prev) => ({
            ...prev,
            photo: null,
            ai_suggested_title: '',
            ai_detected_object: '',
            ai_urgency_level: '',
            ai_initial_action: '',
        }));
    };

    const applyFilter = (key, value) => {
        router.get('/tiket', { ...filters, [key]: value || undefined }, { preserveState: true, preserveScroll: true, replace: true });
    };

    const resetFilters = () => router.get('/tiket', {}, { preserveState: true, preserveScroll: true });

    const submit = (event) => {
        event.preventDefault();
        form.post('/tiket', {
            forceFormData: true,
            preserveScroll: true,
            onSuccess: () => {
                setOpen(false);
                setPhotoPreview(null);
                setAiError('');
                setAiMeta(null);
                form.reset(
                    'asset_id',
                    'room_id',
                    'title',
                    'description',
                    'photo',
                    'ai_suggested_title',
                    'ai_detected_object',
                    'ai_urgency_level',
                    'ai_initial_action'
                );
            },
        });
    };

    const total = Object.values(counts ?? {}).reduce((sum, value) => sum + Number(value), 0);

    return (
        <AppLayout title="Tiket Kerusakan" subtitle={`${tickets.length} tiket ditampilkan`}>
            <Head title="Tiket Kerusakan" />

            <PageHeader
                title="Tiket Kerusakan"
                description="Laporkan kerusakan aset atau ruangan dan pantau proses perbaikannya."
                actions={
                    <>
                        <button type="button" onClick={resetFilters} className={buttonClass('secondary', 'md')}>
                            <RotateCcw className="size-4" /> Reset
                        </button>
                        {canReport && (
                            <Button onClick={() => setOpen(true)}>
                                <Plus className="size-4" /> Laporkan Kerusakan
                            </Button>
                        )}
                    </>
                }
            />

            <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
                <StatCard label="Tiket Terbuka" value={formatNumber(stats.open)} hint={`${total} tiket keseluruhan`} icon={Wrench} tone="amber" />
                <StatCard label="Prioritas Tinggi" value={formatNumber(stats.urgent)} hint="Masih dalam penanganan" icon={AlertTriangle} tone="rose" />
                <StatCard label="Selesai Bulan Ini" value={formatNumber(stats.done_month)} hint="Perbaikan tuntas" icon={CheckCircle2} tone="emerald" />
                <StatCard label="Biaya Bulan Ini" value={formatCurrency(stats.cost_month, true)} hint="Total biaya perbaikan" icon={Clock} tone="violet" />
            </div>

            {myResolvedTickets.length > 0 && (
                <div className="mt-5 overflow-hidden rounded-2xl border border-emerald-200 bg-gradient-to-r from-emerald-50/90 via-teal-50/50 to-emerald-50/90 p-4 shadow-xs">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                        <div className="flex items-center gap-3">
                            <div className="grid size-10 shrink-0 place-items-center rounded-xl bg-emerald-600 text-white shadow-md shadow-emerald-600/20">
                                <CheckCircle2 className="size-5" />
                            </div>
                            <div>
                                <div className="flex flex-wrap items-center gap-2">
                                    <h3 className="text-sm font-bold text-slate-900">
                                        Laporan Anda Sudah Selesai Ditangani
                                    </h3>
                                    <span className="rounded-full bg-emerald-600 px-2.5 py-0.5 text-[10px] font-bold text-white shadow-xs">
                                        {myResolvedCount} selesai
                                    </span>
                                </div>
                                <p className="mt-0.5 text-xs text-emerald-900/75">
                                    Teknisi telah memeriksa dan menyelesaikan perbaikan laporan kerusakan Anda di bawah ini.
                                </p>
                            </div>
                        </div>

                        <button
                            type="button"
                            onClick={() => router.get('/tiket', { mine: 1, status: 'selesai' }, { preserveState: true, preserveScroll: true })}
                            className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-3.5 py-2 text-xs font-semibold text-white shadow-sm transition hover:bg-emerald-700"
                        >
                            Lihat Laporan Saya yang Selesai <ArrowRight className="size-3.5" />
                        </button>
                    </div>

                    <div className="mt-3.5 grid gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
                        {myResolvedTickets.map((item) => (
                            <Link
                                key={item.id}
                                href={`/tiket/${item.id}`}
                                className="group rounded-xl border border-emerald-200 bg-white/95 p-3 shadow-xs transition hover:border-emerald-400 hover:shadow-sm"
                            >
                                <div className="flex items-center justify-between gap-2">
                                    <span className="font-mono text-[10px] font-bold text-emerald-700">{item.code}</span>
                                    <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2 py-0.5 text-[9px] font-bold text-emerald-700">
                                        <CheckCircle2 className="size-2.5" /> Selesai
                                    </span>
                                </div>
                                <p className="mt-1 line-clamp-1 text-xs font-semibold text-slate-800 group-hover:text-emerald-700">
                                    {item.title}
                                </p>
                                <p className="mt-0.5 line-clamp-1 text-[10px] text-slate-500">
                                    {item.asset?.name ?? item.room?.name ?? 'Fasilitas madrasah'}
                                </p>
                                <p className="mt-1.5 border-t border-emerald-100 pt-1.5 text-[10px] font-medium text-emerald-700">
                                    Teknisi: {item.technician?.name ?? 'Tim Teknisi'} · {timeAgo(item.resolved_at ?? item.updated_at)}
                                </p>
                            </Link>
                        ))}
                    </div>
                </div>
            )}

            <Card className="mt-5 p-3">
                <div className="flex flex-wrap items-center gap-2">
                    <div className="relative min-w-56 flex-1">
                        <Search className="pointer-events-none absolute top-1/2 left-3 size-3.5 -translate-y-1/2 text-slate-400" />
                        <input
                            defaultValue={filters.q}
                            placeholder="Cari kode, judul, aset, atau deskripsi…"
                            onKeyDown={(event) => {
                                if (event.key === 'Enter') applyFilter('q', event.currentTarget.value);
                            }}
                            onBlur={(event) => {
                                if (event.target.value !== (filters.q ?? '')) applyFilter('q', event.target.value);
                            }}
                            className="w-full rounded-lg border border-slate-200 bg-slate-50 py-2 pr-3 pl-8.5 text-xs text-slate-700 placeholder:text-slate-400 focus:border-brand-400 focus:bg-white focus:outline-none"
                        />
                    </div>
                    <select
                        value={filters.status ?? ''}
                        onChange={(event) => applyFilter('status', event.target.value)}
                        className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-2 text-xs text-slate-600 focus:border-brand-400 focus:outline-none"
                    >
                        <option value="">Semua status</option>
                        {Object.entries(statuses).map(([key, label]) => (
                            <option key={key} value={key}>{label}</option>
                        ))}
                    </select>
                    <select
                        value={filters.urgency ?? ''}
                        onChange={(event) => applyFilter('urgency', event.target.value)}
                        className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-2 text-xs text-slate-600 focus:border-brand-400 focus:outline-none"
                    >
                        <option value="">Semua urgensi</option>
                        {Object.entries(urgencies).map(([key, label]) => (
                            <option key={key} value={key}>{label}</option>
                        ))}
                    </select>
                    <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-2 text-xs text-slate-600">
                        <input
                            type="checkbox"
                            checked={Boolean(filters.mine)}
                            onChange={(event) => applyFilter('mine', event.target.checked ? 1 : '')}
                            className="size-3.5 rounded border-slate-300 text-brand-700 focus:ring-brand-500/30"
                        />
                        Laporan saya
                    </label>
                    {user?.role === 'teknisi' && (
                        <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-2 text-xs text-slate-600">
                            <input
                                type="checkbox"
                                checked={Boolean(filters.technician)}
                                onChange={(event) => applyFilter('technician', event.target.checked ? 1 : '')}
                                className="size-3.5 rounded border-slate-300 text-brand-700 focus:ring-brand-500/30"
                            />
                            Ditugaskan ke saya
                        </label>
                    )}
                </div>
            </Card>

            {aiMetrics?.total_analyzed > 0 && (
                <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-emerald-200/80 bg-emerald-50/50 px-4 py-2.5 text-xs">
                    <div className="flex items-center gap-2 text-emerald-900">
                        <span className="inline-flex size-6 items-center justify-center rounded-lg bg-emerald-600 text-white">
                            <Sparkles className="size-3.5" />
                        </span>
                        <div>
                            <span className="font-semibold">Metrik Evaluasi Gemini AI Vision (TA): </span>
                            <span className="text-emerald-800">
                                {aiMetrics.total_analyzed} tiket dianalisis AI · {aiMetrics.verified_count} diverifikasi teknisi ({aiMetrics.accurate_count} akurat, {aiMetrics.inaccurate_count} dikoreksi)
                            </span>
                        </div>
                    </div>
                    <div className="flex items-center gap-2">
                        <span className="rounded-full bg-white px-2.5 py-0.5 font-mono text-[11px] font-bold text-emerald-700 ring-1 ring-emerald-200">
                            Akurasi: {aiMetrics.accuracy_rate !== null && aiMetrics.accuracy_rate !== undefined ? `${aiMetrics.accuracy_rate}%` : 'Belum ada verifikasi'}
                        </span>
                    </div>
                </div>
            )}

            <Card className="mt-4 overflow-hidden">
                {tickets.length === 0 ? (
                    <EmptyState
                        icon={Wrench}
                        title="Tidak ada tiket kerusakan"
                        description="Laporan kerusakan yang masuk akan tampil di sini."
                        action={canReport && <Button size="sm" onClick={() => setOpen(true)}><Plus className="size-3.5" /> Laporkan Kerusakan</Button>}
                    />
                ) : (
                    <div className="divide-y divide-slate-50">
                        {tickets.map((ticket) => {
                            const isResolved = ticket.status === 'selesai';
                            const isOwnTicket = ticket.reporter_id === user?.id;

                            return (
                                <Link
                                    key={ticket.id}
                                    href={`/tiket/${ticket.id}`}
                                    className={cn(
                                        'block border-l-4 px-5 py-3.5 transition',
                                        isResolved
                                            ? 'border-l-emerald-500 bg-emerald-50/45 hover:bg-emerald-50/80'
                                            : cn(URGENCY_ACCENT[ticket.urgency] ?? 'border-l-slate-200', 'hover:bg-slate-50/80'),
                                    )}
                                >
                                    <div className="flex flex-wrap items-start justify-between gap-2">
                                        <div className="min-w-0 flex-1">
                                            <div className="flex flex-wrap items-center gap-2">
                                                <span className={cn('font-mono text-[10px]', isResolved ? 'font-semibold text-emerald-700' : 'text-slate-400')}>
                                                    {ticket.code}
                                                </span>
                                                <Badge status={ticket.status} dot />
                                                {isResolved ? (
                                                    <>
                                                        <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-semibold text-emerald-800 ring-1 ring-emerald-600/20 ring-inset">
                                                            <CheckCircle2 className="size-3" /> Sudah Diperiksa &amp; Selesai
                                                        </span>
                                                        <Badge color="slate">{urgencies[ticket.urgency] ?? ticket.urgency}</Badge>
                                                    </>
                                                ) : (
                                                    <Badge status={ticket.urgency} />
                                                )}
                                                {isOwnTicket && (
                                                    <span className={cn(
                                                        'rounded-full px-2 py-0.5 text-[10px] font-semibold',
                                                        isResolved ? 'bg-emerald-600 text-white' : 'bg-slate-100 text-slate-600',
                                                    )}>
                                                        Laporan Anda
                                                    </span>
                                                )}
                                                {ticket.ai_suggested_title && (
                                                    <span className="inline-flex items-center gap-1 rounded-full bg-violet-50 px-2 py-0.5 text-[10px] font-semibold text-violet-700 ring-1 ring-violet-200/80">
                                                        <Sparkles className="size-2.5" />
                                                        AI Vision
                                                        {ticket.is_ai_accurate === true && ' · Akurat'}
                                                        {ticket.is_ai_accurate === false && ' · Koreksi'}
                                                    </span>
                                                )}
                                            </div>
                                            <p className={cn('mt-1 truncate text-sm font-semibold', isResolved ? 'text-emerald-950' : 'text-slate-800')}>
                                                {ticket.title}
                                            </p>
                                            <p className="mt-0.5 line-clamp-1 text-[11px] text-slate-500">{ticket.description}</p>
                                            <div className="mt-1.5 flex flex-wrap gap-x-3 gap-y-1 text-[10px] text-slate-400">
                                                <span>{ticket.asset?.name ?? 'Tanpa aset'} {ticket.asset?.code ? `(${ticket.asset.code})` : ''}</span>
                                                <span>·</span>
                                                <span>{ticket.room?.name ?? 'Tanpa ruangan'}</span>
                                                <span>·</span>
                                                <span className={isOwnTicket ? 'font-semibold text-slate-600' : ''}>
                                                    Pelapor: {ticket.reporter?.name ?? '—'}{isOwnTicket ? ' (Anda)' : ''}
                                                </span>
                                                <span>·</span>
                                                <span className={cn(ticket.technician ? (isResolved ? 'font-semibold text-emerald-700' : 'text-brand-600') : '')}>
                                                    Teknisi: {ticket.technician?.name ?? 'Belum ditugaskan'}
                                                </span>
                                            </div>
                                        </div>
                                        <div className="shrink-0 text-right">
                                            <p className="text-[10px] text-slate-400">{formatDate(ticket.created_at)}</p>
                                            {isResolved ? (
                                                <p className="mt-0.5 inline-flex items-center gap-1 rounded-md bg-emerald-100 px-1.5 py-0.5 text-[10px] font-semibold text-emerald-700">
                                                    <CheckCircle2 className="size-2.5" /> Selesai {timeAgo(ticket.resolved_at ?? ticket.updated_at)}
                                                </p>
                                            ) : (
                                                <p className="text-[10px] text-slate-400">{timeAgo(ticket.created_at)}</p>
                                            )}
                                            {Number(ticket.cost) > 0 && (
                                                <p className="mt-1 text-[10px] font-semibold text-slate-500">{formatCurrency(ticket.cost)}</p>
                                            )}
                                        </div>
                                    </div>
                                </Link>
                            );
                        })}
                    </div>
                )}
                <div className="flex items-center justify-between border-t border-slate-100 px-5 py-3 text-[10px] text-slate-400">
                    <span className="flex items-center gap-1"><UserCheck className="size-3" /> Menampilkan maksimal 200 tiket terbaru sesuai filter.</span>
                    <span>{tickets.length} tiket</span>
                </div>
            </Card>

            <Modal
                open={open}
                onClose={() => setOpen(false)}
                title="Laporkan kerusakan"
                description="Unggah foto kerusakan untuk analisis otomatis Gemini AI, lalu tinjau sebelum mengirim."
                icon={Wrench}
                footer={
                    <>
                        <Button variant="ghost" size="sm" onClick={() => setOpen(false)}>Batal</Button>
                        <Button size="sm" onClick={submit} loading={form.processing} disabled={analyzingAi}>
                            {analyzingAi ? 'Menunggu AI…' : 'Kirim laporan'}
                        </Button>
                    </>
                }
            >
                <form onSubmit={submit} className="space-y-3">
                    <div>
                        <div className="mb-1.5 flex items-center justify-between gap-2">
                            <label className="text-xs font-semibold text-slate-700">
                                Foto kerusakan <span className="font-normal text-slate-400">(opsional · auto-fill AI)</span>
                            </label>
                            <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-semibold text-emerald-700 ring-1 ring-emerald-200/80">
                                <Sparkles className="size-3" /> {aiConfigured ? 'Gemini AI Vision' : 'AI Vision'}
                            </span>
                        </div>
                        {photoPreview ? (
                            <div className="relative overflow-hidden rounded-xl border border-slate-200">
                                <img src={photoPreview} alt="Pratinjau kerusakan" className="max-h-48 w-full object-cover" />
                                <button
                                    type="button"
                                    onClick={removePhoto}
                                    className="absolute top-2 right-2 rounded-lg bg-slate-900/70 p-1.5 text-white transition hover:bg-slate-900"
                                    title="Hapus foto"
                                >
                                    <X className="size-3.5" />
                                </button>
                                <div className="flex items-center justify-between border-t border-slate-100 bg-slate-50 px-3 py-1.5 text-[10px] text-slate-600">
                                    <span className="truncate">{form.data.photo?.name}</span>
                                    <div className="ml-2 flex shrink-0 items-center gap-2">
                                        {form.data.photo && !analyzingAi && (
                                            <button
                                                type="button"
                                                onClick={() => analyzePhotoWithAi(form.data.photo)}
                                                className="inline-flex items-center gap-1 font-semibold text-brand-700 hover:text-brand-800"
                                            >
                                                <Sparkles className="size-3" /> Analisis Ulang AI
                                            </button>
                                        )}
                                        <span className="font-mono text-[9px] text-slate-400">
                                            {form.data.photo ? `${(form.data.photo.size / 1024).toFixed(0)} KB` : ''}
                                        </span>
                                    </div>
                                </div>
                            </div>
                        ) : (
                            <label className="flex cursor-pointer items-center gap-2.5 rounded-xl border border-dashed border-slate-300 bg-slate-50 px-3.5 py-3 text-xs text-slate-500 transition hover:border-brand-400 hover:bg-brand-50/40">
                                <ImagePlus className="size-4 shrink-0 text-brand-600" />
                                <div className="min-w-0">
                                    <p className="truncate font-medium text-slate-700">Pilih foto bukti kerusakan (JPG, PNG, WEBP · maks 4 MB)</p>
                                    <p className="truncate text-[10px] text-slate-400">AI akan mendeteksi objek, judul laporan, tingkat urgensi, &amp; saran penanganan</p>
                                </div>
                                <input
                                    type="file"
                                    accept="image/*"
                                    className="sr-only"
                                    onChange={handlePhotoChange}
                                />
                            </label>
                        )}
                        {form.errors.photo && <p className="mt-1 text-[11px] font-medium text-rose-600">{form.errors.photo}</p>}

                        {analyzingAi && (
                            <div className="mt-2 flex items-center gap-2.5 rounded-xl border border-brand-200 bg-brand-50/70 px-3.5 py-2.5 text-xs text-brand-800">
                                <Loader2 className="size-4 shrink-0 animate-spin text-brand-600" />
                                <div>
                                    <p className="font-semibold">AI sedang menganalisis kerusakan…</p>
                                    <p className="text-[10px] text-brand-700/80">Mengenali objek aset sekolah, tingkat urgensi, dan rekomendasi awal teknisi.</p>
                                </div>
                            </div>
                        )}

                        {!analyzingAi && aiError && (
                            <div className="mt-2 flex items-start justify-between gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-[11px] text-rose-700">
                                <div className="flex items-start gap-2">
                                    <AlertTriangle className="mt-0.5 size-3.5 shrink-0" />
                                    <span>{aiError}</span>
                                </div>
                                {form.data.photo && (
                                    <button
                                        type="button"
                                        onClick={() => analyzePhotoWithAi(form.data.photo)}
                                        className="shrink-0 font-semibold underline hover:text-rose-900"
                                    >
                                        Coba lagi
                                    </button>
                                )}
                            </div>
                        )}

                        {!analyzingAi && form.data.ai_suggested_title && (
                            <div className="mt-2 rounded-xl border border-emerald-200 bg-emerald-50/60 px-3.5 py-2.5 text-[11px] text-emerald-900">
                                <div className="flex items-center justify-between gap-2">
                                    <span className="inline-flex items-center gap-1.5 font-semibold text-emerald-800">
                                        <Bot className="size-3.5" /> Hasil Deteksi Gemini AI
                                    </span>
                                    {aiMeta?.latency_ms && (
                                        <span className="font-mono text-[10px] text-emerald-700/80">
                                            {aiMeta.model} · {aiMeta.latency_ms} ms
                                        </span>
                                    )}
                                </div>
                                <div className="mt-1.5 grid gap-1 text-[11px] text-emerald-800">
                                    <p><span className="font-semibold">Objek terdeteksi:</span> {form.data.ai_detected_object || '—'}</p>
                                    <p><span className="font-semibold">Rekomendasi awal:</span> {form.data.ai_initial_action || '—'}</p>
                                </div>
                                <p className="mt-1.5 text-[10px] text-emerald-700/80">
                                    Kolom Judul, Tingkat Urgensi, dan Catatan/Deskripsi telah diisi otomatis. Anda tetap dapat menyuntingnya di bawah sebelum mengirim.
                                </p>
                            </div>
                        )}
                    </div>

                    <Select
                        label="Aset yang rusak"
                        value={form.data.asset_id}
                        onChange={(event) => form.setData('asset_id', event.target.value)}
                        error={form.errors.asset_id}
                        placeholder="Tidak terkait aset tertentu"
                        hint="Pilih aset atau ruangan — minimal salah satu."
                    >
                        {assets.map((asset) => (
                            <option key={asset.id} value={asset.id}>
                                {asset.name} ({asset.code}) — {asset.room?.name ?? 'tanpa ruangan'}
                            </option>
                        ))}
                    </Select>

                    <Select
                        label="Ruangan"
                        value={form.data.room_id}
                        onChange={(event) => form.setData('room_id', event.target.value)}
                        error={form.errors.room_id}
                        placeholder="Tidak terkait ruangan tertentu"
                    >
                        {rooms.map((room) => (
                            <option key={room.id} value={room.id}>
                                {room.name} — {room.building?.name}
                            </option>
                        ))}
                    </Select>

                    <Input
                        label="Judul laporan"
                        required
                        value={form.data.title}
                        onChange={(event) => form.setData('title', event.target.value)}
                        error={form.errors.title}
                        placeholder="Contoh: Proyektor kelas XII tidak menyala"
                    />

                    <Textarea
                        label="Deskripsi kerusakan & catatan awal"
                        required
                        rows={4}
                        value={form.data.description}
                        onChange={(event) => form.setData('description', event.target.value)}
                        error={form.errors.description}
                        placeholder="Jelaskan gejala, lokasi, dan kondisi terkini…"
                        hint="Diisi otomatis dari saran Gemini AI saat foto diunggah; dapat disunting sesuai kondisi aktual."
                    />

                    <Select
                        label="Tingkat urgensi"
                        required
                        value={form.data.urgency}
                        onChange={(event) => form.setData('urgency', event.target.value)}
                        error={form.errors.urgency}
                    >
                        {Object.entries(urgencies).map(([key, label]) => (
                            <option key={key} value={key}>{label}</option>
                        ))}
                    </Select>

                    <p className="rounded-lg bg-amber-50 px-3 py-2 text-[10px] text-amber-700">
                        Laporan akan diteruskan ke admin sarana prasarana dan teknisi. Anda dapat memantau statusnya di halaman ini.
                    </p>
                </form>
            </Modal>
        </AppLayout>
    );
}
