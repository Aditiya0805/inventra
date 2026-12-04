import { Bot, Loader2, RotateCcw, Send, Sparkles, X } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { cn, postCsrfJson } from '../lib/utils';

const QUICK_PROMPTS = [
    'Aset atau ruangan apa saja yang paling mendesak diperbaiki?',
    'Ringkas metrik akurasi AI pada tiket kerusakan saat ini.',
    'Apakah ada peminjaman aset yang terlambat atau mendekati jatuh tempo?',
    'Berikan rekomendasi prioritas pemeliharaan minggu ini.',
];

export default function AiAssistantWidget({ open, onOpenChange, aiConfigured = false, aiMetrics = {} }) {
    const [internalOpen, setInternalOpen] = useState(false);
    const isOpen = open !== undefined ? open : internalOpen;
    const setOpen = onOpenChange ?? setInternalOpen;

    const [question, setQuestion] = useState('');
    const [messages, setMessages] = useState([
        {
            role: 'model',
            text: 'Halo! Saya Asisten AI Inventra (Gemini) yang terhubung langsung dengan data inventaris, peminjaman, ruangan, dan tiket kerusakan saat ini. Silakan ajukan pertanyaan atau pilih topik cepat di bawah.',
        },
    ]);
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState('');
    const scrollRef = useRef(null);

    useEffect(() => {
        if (scrollRef.current) {
            scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
        }
    }, [messages, loading, isOpen]);

    const sendQuestion = async (rawText) => {
        const trimmed = (rawText ?? question).trim();
        if (!trimmed || loading) return;

        const nextHistory = messages
            .slice(1)
            .slice(-8)
            .map((item) => ({ role: item.role, text: item.text }));

        setMessages((prev) => [...prev, { role: 'user', text: trimmed }]);
        setQuestion('');
        setError('');
        setLoading(true);

        try {
            const data = await postCsrfJson('/dashboard/ai-assistant', {
                question: trimmed,
                history: nextHistory,
            });

            setMessages((prev) => [
                ...prev,
                {
                    role: 'model',
                    text: data.reply,
                    model: data.model,
                    latency_ms: data.latency_ms,
                },
            ]);
        } catch (err) {
            setError(err.message || 'Gagal menghubungi Asisten AI.');
        } finally {
            setLoading(false);
        }
    };

    const resetChat = () => {
        setError('');
        setMessages([
            {
                role: 'model',
                text: 'Percakapan direset. Silakan tanyakan ringkasan aset, status perbaikan, peminjaman terlambat, atau evaluasi akurasi AI.',
            },
        ]);
    };

    return (
        <>
            {!isOpen && (
                <button
                    type="button"
                    onClick={() => setOpen(true)}
                    className="fixed right-5 bottom-5 z-40 inline-flex items-center gap-2.5 rounded-full bg-brand-700 px-4 py-3 text-xs font-semibold text-white shadow-lg shadow-brand-900/20 transition hover:bg-brand-800 focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-500"
                >
                    <Sparkles className="size-4 text-emerald-200" />
                    <span>Tanya Inventra AI</span>
                    {aiMetrics?.total_analyzed > 0 && aiMetrics?.accuracy_rate !== null && (
                        <span className="rounded-full bg-white/15 px-2 py-0.5 font-mono text-[10px]">
                            Akurasi {aiMetrics.accuracy_rate}%
                        </span>
                    )}
                </button>
            )}

            {isOpen && (
                <div className="fixed right-5 bottom-5 z-50 flex max-h-[80vh] w-[min(26rem,calc(100vw-2rem))] flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl shadow-slate-900/15">
                    <div className="flex items-center justify-between gap-2 border-b border-slate-100 bg-gradient-to-r from-brand-800 to-brand-700 px-4 py-3 text-white">
                        <div className="flex min-w-0 items-center gap-2.5">
                            <span className="flex size-8 shrink-0 items-center justify-center rounded-xl bg-white/15">
                                <Bot className="size-4" />
                            </span>
                            <div className="min-w-0">
                                <p className="truncate text-xs font-bold">Inventra AI Assistant</p>
                                <p className="truncate text-[10px] text-emerald-100">
                                    {aiConfigured ? 'Gemini Multimodal · Konteks Real-Time' : 'Mode Konfigurasi · Perlu API Key'}
                                </p>
                            </div>
                        </div>
                        <div className="flex items-center gap-1">
                            <button
                                type="button"
                                onClick={resetChat}
                                className="rounded-lg p-1.5 text-white/80 transition hover:bg-white/15 hover:text-white"
                                title="Reset percakapan"
                            >
                                <RotateCcw className="size-3.5" />
                            </button>
                            <button
                                type="button"
                                onClick={() => setOpen(false)}
                                className="rounded-lg p-1.5 text-white/80 transition hover:bg-white/15 hover:text-white"
                                title="Tutup asisten AI"
                            >
                                <X className="size-4" />
                            </button>
                        </div>
                    </div>

                    <div ref={scrollRef} className="flex-1 space-y-3 overflow-y-auto bg-slate-50/70 p-4">
                        {messages.map((msg, idx) => (
                            <div
                                key={idx}
                                className={cn('flex flex-col', msg.role === 'user' ? 'items-end' : 'items-start')}
                            >
                                <div
                                    className={cn(
                                        'max-w-[88%] rounded-2xl px-3.5 py-2.5 text-xs leading-relaxed whitespace-pre-line shadow-xs',
                                        msg.role === 'user'
                                            ? 'rounded-br-sm bg-brand-700 text-white'
                                            : 'rounded-bl-sm border border-slate-200/80 bg-white text-slate-700',
                                    )}
                                >
                                    {msg.text}
                                </div>
                                {msg.role === 'model' && msg.model && (
                                    <span className="mt-1 px-1 font-mono text-[9px] text-slate-400">
                                        {msg.model}
                                        {msg.latency_ms ? ` · ${msg.latency_ms} ms` : ''}
                                    </span>
                                )}
                            </div>
                        ))}

                        {loading && (
                            <div className="flex items-start">
                                <div className="inline-flex items-center gap-2 rounded-2xl rounded-bl-sm border border-slate-200 bg-white px-3.5 py-2.5 text-xs text-slate-600 shadow-xs">
                                    <Loader2 className="size-3.5 animate-spin text-brand-600" />
                                    <span>Inventra AI sedang menganalisis data…</span>
                                </div>
                            </div>
                        )}

                        {error && (
                            <div className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-[11px] text-rose-700">
                                {error}
                            </div>
                        )}
                    </div>

                    <div className="border-t border-slate-100 bg-white px-3 pt-2.5 pb-3">
                        <div className="mb-2 flex flex-wrap gap-1.5">
                            {QUICK_PROMPTS.map((preset) => (
                                <button
                                    key={preset}
                                    type="button"
                                    disabled={loading}
                                    onClick={() => sendQuestion(preset)}
                                    className="rounded-full border border-slate-200 bg-slate-50 px-2.5 py-1 text-left text-[10px] font-medium text-slate-600 transition hover:border-brand-300 hover:bg-brand-50 hover:text-brand-800 disabled:opacity-50"
                                >
                                    {preset}
                                </button>
                            ))}
                        </div>
                        <form
                            onSubmit={(event) => {
                                event.preventDefault();
                                sendQuestion();
                            }}
                            className="flex items-center gap-2"
                        >
                            <input
                                type="text"
                                value={question}
                                onChange={(event) => setQuestion(event.target.value)}
                                placeholder="Tulis pertanyaan seputar inventaris…"
                                maxLength={600}
                                className="flex-1 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-800 placeholder:text-slate-400 focus:border-brand-400 focus:bg-white focus:outline-none"
                            />
                            <button
                                type="submit"
                                disabled={loading || !question.trim()}
                                className="inline-flex size-8 shrink-0 items-center justify-center rounded-xl bg-brand-700 text-white transition hover:bg-brand-800 disabled:cursor-not-allowed disabled:opacity-45"
                                title="Kirim pertanyaan"
                            >
                                <Send className="size-3.5" />
                            </button>
                        </form>
                    </div>
                </div>
            )}
        </>
    );
}
