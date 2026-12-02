import { Head, Link, useForm, usePage } from '@inertiajs/react';
import { ArrowRight, CheckCircle2, Eye, EyeOff, Lock, Mail, UserCheck } from 'lucide-react';
import { useState } from 'react';
import AuthLayout from '../../Components/AuthLayout';
import { cn } from '../../lib/utils';

const DEMO_ACCOUNTS = [
    {
        label: 'Super Admin',
        roleHint: 'Acc peminjaman kelas, laporan & pengguna',
        email: 'admin@inventra.sch.id',
        tone: 'bg-brand-50 text-brand-800 ring-brand-200',
        activeTone: 'bg-brand-600 text-white ring-brand-600 shadow-sm',
    },
    {
        label: 'Admin Sarpras',
        roleHint: 'Kelola aset, mutasi, ruangan & gedung',
        email: 'sarpras@inventra.sch.id',
        tone: 'bg-blue-50 text-blue-800 ring-blue-200',
        activeTone: 'bg-blue-600 text-white ring-blue-600 shadow-sm',
    },
    {
        label: 'Teknisi',
        roleHint: 'Tiket kerusakan & perbaikan aset',
        email: 'teknisi@inventra.sch.id',
        tone: 'bg-violet-50 text-violet-800 ring-violet-200',
        activeTone: 'bg-violet-600 text-white ring-violet-600 shadow-sm',
    },
    {
        label: 'Guru / Staf',
        roleHint: 'Pinjam kelas/ruangan & lapor rusak',
        email: 'guru@inventra.sch.id',
        tone: 'bg-amber-50 text-amber-800 ring-amber-200',
        activeTone: 'bg-amber-600 text-white ring-amber-600 shadow-sm',
    },
    {
        label: 'Viewer / Pengawas',
        roleHint: 'Monitoring & laporan (baca-saja)',
        email: 'dikdasmen@mambalam.sch.id',
        tone: 'bg-slate-100 text-slate-800 ring-slate-200',
        activeTone: 'bg-slate-700 text-white ring-slate-700 shadow-sm',
    },
];

export default function Login() {
    const { flash } = usePage().props;
    const [showPassword, setShowPassword] = useState(false);
    const { data, setData, post, processing, errors, reset } = useForm({
        email: '',
        password: '',
        remember: false,
    });

    const selectedAccount = DEMO_ACCOUNTS.find((account) => account.email === data.email);

    const submit = (event) => {
        event.preventDefault();
        post('/login', { onFinish: () => reset('password') });
    };

    const fillDemo = (email) => {
        setData({
            ...data,
            email,
            password: 'password',
        });
    };

    return (
        <AuthLayout title="Masuk ke Sistem" description="Pilih akun peran di bawah atau masukkan email sekolah Anda terlebih dahulu.">
            <Head title="Masuk" />

            {flash?.success && (
                <div className="mb-4 rounded-xl bg-emerald-50 px-4 py-3 text-xs font-medium text-emerald-700 ring-1 ring-emerald-200">
                    {flash.success}
                </div>
            )}

            <div className="mb-5 rounded-2xl border border-slate-200 bg-slate-50/80 p-3.5">
                <div className="flex items-center justify-between gap-2">
                    <p className="flex items-center gap-1.5 text-[10px] font-bold tracking-[0.1em] text-slate-500 uppercase">
                        <UserCheck className="size-3.5 text-brand-600" /> Pilih Akun Login
                    </p>
                    {selectedAccount ? (
                        <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-semibold text-emerald-700">
                            Dipilih: {selectedAccount.label}
                        </span>
                    ) : (
                        <span className="text-[10px] text-slate-400">Kata sandi: password</span>
                    )}
                </div>

                <div className="mt-2.5 grid grid-cols-1 gap-1.5 sm:grid-cols-2">
                    {DEMO_ACCOUNTS.map((account) => {
                        const isSelected = data.email === account.email;

                        return (
                            <button
                                key={account.email}
                                type="button"
                                onClick={() => fillDemo(account.email)}
                                className={cn(
                                    'relative rounded-xl px-3 py-2 text-left ring-1 ring-inset transition hover:brightness-95',
                                    isSelected ? account.activeTone : account.tone,
                                    account.email === 'dikdasmen@mambalam.sch.id' && 'sm:col-span-2',
                                )}
                            >
                                <div className="flex items-center justify-between gap-1.5">
                                    <span className="text-[11px] font-bold">{account.label}</span>
                                    {isSelected && <CheckCircle2 className="size-3.5 shrink-0" />}
                                </div>
                                <span className={cn('mt-0.5 block truncate text-[9px]', isSelected ? 'text-white/85' : 'opacity-75')}>
                                    {account.roleHint}
                                </span>
                            </button>
                        );
                    })}
                </div>
            </div>

            <form onSubmit={submit} className="space-y-4">
                <div>
                    <label htmlFor="email" className="mb-1.5 block text-xs font-semibold text-slate-700">
                        Email sekolah
                    </label>
                    <div className="relative">
                        <Mail className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-slate-400" />
                        <input
                            id="email"
                            type="email"
                            required
                            autoComplete="username"
                            value={data.email}
                            onChange={(event) => setData('email', event.target.value)}
                            placeholder="Pilih peran di atas atau ketik email..."
                            className="w-full rounded-xl border border-slate-300 bg-white py-3 pr-3 pl-10 text-sm text-slate-900 shadow-sm transition placeholder:text-slate-400 focus:border-brand-500 focus:ring-4 focus:ring-brand-500/10 focus:outline-none"
                        />
                    </div>
                    {errors.email && <p className="mt-1.5 text-[11px] font-medium text-rose-600">{errors.email}</p>}
                </div>

                <div>
                    <div className="mb-1.5 flex items-center justify-between">
                        <label htmlFor="password" className="text-xs font-semibold text-slate-700">
                            Kata sandi
                        </label>
                        <Link href="/forgot-password" className="text-[11px] font-semibold text-brand-700 hover:text-brand-800">
                            Lupa kata sandi?
                        </Link>
                    </div>
                    <div className="relative">
                        <Lock className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-slate-400" />
                        <input
                            id="password"
                            type={showPassword ? 'text' : 'password'}
                            required
                            autoComplete="current-password"
                            value={data.password}
                            onChange={(event) => setData('password', event.target.value)}
                            placeholder="Masukkan kata sandi"
                            className="w-full rounded-xl border border-slate-300 bg-white py-3 pr-10 pl-10 text-sm text-slate-900 shadow-sm transition placeholder:text-slate-400 focus:border-brand-500 focus:ring-4 focus:ring-brand-500/10 focus:outline-none"
                        />
                        <button
                            type="button"
                            onClick={() => setShowPassword((prev) => !prev)}
                            className="absolute top-1/2 right-3 -translate-y-1/2 rounded p-0.5 text-slate-400 hover:text-slate-600"
                        >
                            {showPassword ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
                        </button>
                    </div>
                    {errors.password && <p className="mt-1.5 text-[11px] font-medium text-rose-600">{errors.password}</p>}
                </div>

                <label className="flex items-center gap-2 text-xs text-slate-600">
                    <input
                        type="checkbox"
                        checked={data.remember}
                        onChange={(event) => setData('remember', event.target.checked)}
                        className="size-4 rounded border-slate-300 text-brand-700 focus:ring-brand-500/30"
                    />
                    Ingat saya di perangkat ini
                </label>

                <button
                    type="submit"
                    disabled={processing || !data.email || !data.password}
                    className="group flex w-full items-center justify-center gap-2 rounded-xl bg-brand-700 px-4 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-brand-800 disabled:cursor-not-allowed disabled:opacity-50"
                >
                    {processing ? 'Memproses…' : 'Masuk ke dashboard'}
                    {!processing && <ArrowRight className="size-4 transition group-hover:translate-x-0.5" />}
                </button>
            </form>
        </AuthLayout>
    );
}
