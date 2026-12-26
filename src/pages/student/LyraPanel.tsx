/**
 * Panel pendamping belajar LYRA — terhubung langsung ke backend DeepSeek proxy
 * (/api/lyra & /api/lyra/status) dan melaporkan status konfigurasi secara jujur.
 */
import { AlertTriangle, Loader2, RefreshCw, Send, Sparkles } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { INITIAL_WORLDS, LQ_ASSETS } from '../../data/worldCatalog';
import { incrementAiHintsUsed, logAiInteraction } from '../../firebase/services';
import { askLyraBackend } from '../../lib/lyraClient';
import type { LyraStatus, StudentProgress, WorldConfig } from '../../types/litera';

interface LyraPanelProps {
  uid: string;
  progress: StudentProgress;
  worlds: WorldConfig[];
  lyraStatus: LyraStatus | null;
  onRefreshStatus: () => Promise<void>;
  onProgressUpdated: () => Promise<void>;
}

interface ChatItem {
  id: string;
  role: 'user' | 'lyra' | 'error';
  level?: number;
  text: string;
}

const HINT_LEVELS = [
  { level: 1, title: 'Level 1', desc: 'General Hint' },
  { level: 2, title: 'Level 2', desc: 'Text Direction' },
  { level: 3, title: 'Level 3', desc: 'Thinking Question' },
  { level: 4, title: 'Level 4', desc: 'Reasoning Support' },
];

export function LyraPanel({
  uid,
  progress,
  worlds,
  lyraStatus,
  onRefreshStatus,
  onProgressUpdated,
}: LyraPanelProps) {
  const displayWorlds = worlds.length > 0 ? worlds : INITIAL_WORLDS;
  const activeWorld =
    displayWorlds.find((w) => w.id === progress.activeWorldId) || displayWorlds[0];

  const [hintLevel, setHintLevel] = useState(1);
  const [question, setQuestion] = useState('');
  const [sending, setSending] = useState(false);
  const [messages, setMessages] = useState<ChatItem[]>([
    {
      id: 'welcome',
      role: 'lyra',
      text: 'Salam, Penjelajah. Aku LYRA. Saat misi literasi dimulai nanti, tanyakan bagian bacaan yang terasa membingungkan—aku akan membimbingmu dengan pertanyaan pemantik, bukan membocorkan jawabannya.',
    },
  ]);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    const trimmed = question.trim();
    if (!trimmed || sending) return;

    const userMsg: ChatItem = {
      id: `u-${Date.now()}`,
      role: 'user',
      level: hintLevel,
      text: trimmed,
    };
    setMessages((prev) => [...prev, userMsg]);
    setQuestion('');
    setSending(true);

    const result = await askLyraBackend({
      message: trimmed,
      hintLevel,
      worldName: `${activeWorld.nameEn} (${activeWorld.nameId})`,
      readingContext: activeWorld.introStory,
    });

    if (!result.ok) {
      setMessages((prev) => [
        ...prev,
        {
          id: `e-${Date.now()}`,
          role: 'error',
          text: result.error.error,
        },
      ]);
      setSending(false);
      await onRefreshStatus();
      return;
    }

    setMessages((prev) => [
      ...prev,
      {
        id: `l-${Date.now()}`,
        role: 'lyra',
        level: result.data.hintLevel,
        text: result.data.reply,
      },
    ]);

    try {
      await logAiInteraction({
        uid,
        questId: `explore-${activeWorld.id}`,
        hintLevel: result.data.hintLevel,
        question: trimmed,
        response: result.data.reply,
        provider: result.data.provider,
      });
      await incrementAiHintsUsed(uid, progress.aiHintsUsed);
      await onProgressUpdated();
    } catch {
      // Tetap tampilkan balasan Lyra meski pencatatan log mengalami gangguan jaringan
    } finally {
      setSending(false);
    }
  }

  return (
    <div className="space-y-6 animate-lq-fade">
      <header className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div className="space-y-1.5">
          <p className="text-xs font-medium tracking-[0.14em] uppercase text-cyan-300">
            AI Companion
          </p>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-slate-50">
            LYRA — The Wisdom Guide
          </h1>
          <p className="text-sm text-slate-400">
            Integrasi backend DeepSeek API dengan sistem bantuan bertingkat 1–4.
          </p>
        </div>
        <button
          type="button"
          onClick={onRefreshStatus}
          className="inline-flex items-center gap-2 h-10 px-4 rounded-lg border border-slate-600/80 hover:border-cyan-400/60 text-xs font-semibold text-slate-200 cursor-pointer whitespace-nowrap self-start sm:self-auto"
        >
          <RefreshCw className="w-3.5 h-3.5" />
          Periksa Status Backend
        </button>
      </header>

      {/* Banner status DeepSeek jujur */}
      {lyraStatus && !lyraStatus.configured && (
        <div className="rounded-xl bg-amber-950/50 border border-amber-400/35 p-4 flex items-start gap-3 text-sm text-amber-100">
          <AlertTriangle className="w-5 h-5 text-amber-300 shrink-0 mt-0.5" />
          <div className="space-y-1">
            <p className="font-semibold text-amber-200">
              DEEPSEEK_API_KEY Belum Dikonfigurasi di Server
            </p>
            <p className="text-xs text-amber-100/85 leading-relaxed">{lyraStatus.message}</p>
          </div>
        </div>
      )}

      {lyraStatus && lyraStatus.configured && (
        <div className="rounded-xl bg-emerald-950/45 border border-emerald-400/30 p-4 flex items-center gap-3 text-xs text-emerald-100">
          <Sparkles className="w-4 h-4 text-emerald-300 shrink-0" />
          <span>{lyraStatus.message}</span>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Sidebar pilihan level bantuan */}
        <aside className="lg:col-span-4 lq-panel p-5 space-y-5 h-fit">
          <div className="flex items-center gap-3.5">
            <img
              src={LQ_ASSETS.lyraOrb}
              alt="Orb Kristal LYRA"
              referrerPolicy="no-referrer"
              className="w-14 h-14 rounded-full object-cover border border-cyan-400/40 shrink-0"
            />
            <div>
              <p className="font-display text-base font-semibold text-slate-50">Mode Bantuan</p>
              <p className="text-xs text-slate-400">Wilayah: {activeWorld.nameId}</p>
            </div>
          </div>

          <div className="space-y-2">
            {HINT_LEVELS.map((item) => {
              const selected = hintLevel === item.level;
              return (
                <button
                  key={item.level}
                  type="button"
                  onClick={() => setHintLevel(item.level)}
                  className={`w-full text-left rounded-xl px-3.5 py-2.5 border transition-colors cursor-pointer ${
                    selected
                      ? 'bg-blue-600/20 border-cyan-400/60 text-slate-50'
                      : 'bg-[#0B1221]/60 border-slate-700/50 text-slate-300 hover:border-slate-500'
                  }`}
                >
                  <p className="text-xs font-semibold">{item.title}</p>
                  <p className="text-[11px] text-slate-400">{item.desc}</p>
                </button>
              );
            })}
          </div>

          <div className="pt-3 border-t border-slate-700/40 text-xs text-slate-400 space-y-1">
            <p>
              Total bantuan tercatat:{' '}
              <strong className="text-slate-200 font-mono">{progress.aiHintsUsed}</strong>
            </p>
            <p>Provider backend: DeepSeek ({lyraStatus?.model || 'deepseek-chat'})</p>
          </div>
        </aside>

        {/* Percakapan */}
        <section className="lg:col-span-8 lq-panel flex flex-col min-h-[440px]">
          <div className="flex-1 p-5 space-y-4 overflow-y-auto max-h-[460px]">
            {messages.map((msg) => (
              <div
                key={msg.id}
                className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}
              >
                <div
                  className={`max-w-[88%] rounded-2xl px-4 py-3 text-sm leading-relaxed ${
                    msg.role === 'user'
                      ? 'bg-blue-600 text-white'
                      : msg.role === 'error'
                        ? 'bg-amber-950/65 border border-amber-400/35 text-amber-100'
                        : 'bg-[#0B1221]/85 border border-slate-700/60 text-slate-200'
                  }`}
                >
                  {msg.level && (
                    <p className="text-[10px] uppercase tracking-wider opacity-75 mb-1">
                      Level {msg.level}
                    </p>
                  )}
                  <p>{msg.text}</p>
                </div>
              </div>
            ))}
            {sending && (
              <div className="flex items-center gap-2 text-xs text-cyan-300 px-2">
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                Menghubungi backend DeepSeek...
              </div>
            )}
          </div>

          <form
            onSubmit={handleSubmit}
            className="p-4 border-t border-slate-700/45 flex items-center gap-2.5"
          >
            <label htmlFor="lyra-input" className="sr-only">
              Tanyakan sesuatu kepada LYRA
            </label>
            <input
              id="lyra-input"
              type="text"
              maxLength={500}
              value={question}
              onChange={(e) => setQuestion(e.target.value)}
              placeholder="Contoh: Bagian mana yang perlu kubaca untuk menemukan petunjuk?"
              className="flex-1 h-11 px-4 rounded-xl bg-[#0B1221] border border-slate-700/70 focus:border-cyan-400 focus:outline-none text-sm text-slate-100 placeholder:text-slate-500"
            />
            <button
              type="submit"
              disabled={sending || !question.trim()}
              aria-label="Kirim pertanyaan ke LYRA"
              className="inline-flex items-center justify-center gap-2 h-11 px-4 rounded-xl bg-cyan-500 hover:bg-cyan-400 disabled:bg-slate-700 disabled:text-slate-400 text-slate-950 font-semibold text-xs transition-colors cursor-pointer whitespace-nowrap"
            >
              <Send className="w-4 h-4" />
              <span className="hidden sm:inline">Kirim</span>
            </button>
          </form>
        </section>
      </div>
    </div>
  );
}
