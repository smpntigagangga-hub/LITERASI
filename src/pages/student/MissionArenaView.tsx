/**
 * Reading Arena & Misi Interaktif Pertama — "Misteri Prasasti Hutan" (Dunia 1).
 * Menghubungkan teks bacaan, tantangan bertahap, petunjuk LYRA jujur,
 * dan penyimpanan progres XP/Coins/Kristal/Kompetensi ke Firestore.
 */
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  CheckCircle2,
  Coins,
  Compass,
  Loader2,
  RotateCcw,
  Sparkles,
  Zap,
} from 'lucide-react';
import { useState } from 'react';
import { CrystalSocket } from '../../components/LiteraEmblem';
import { countWordsInDocuments } from '../../data/textTypeCatalog';
import { WORLD1_MISSION_1, type PlayableQuest } from '../../data/questWorld1';
import { LQ_ASSETS } from '../../data/worldCatalog';
import { saveMissionCompletion } from '../../firebase/services';
import { computeMissionCompletionUpdate, type MissionCompletionResult } from '../../lib/literaLogic';
import { askLyraBackend } from '../../lib/lyraClient';
import type { GameSettings, LyraStatus, StudentProgress } from '../../types/litera';

interface MissionArenaViewProps {
  uid: string;
  progress: StudentProgress;
  gameSettings: GameSettings | null;
  lyraStatus: LyraStatus | null;
  questOverride?: PlayableQuest;
  worldImage?: string;
  worldLabel?: string;
  onBack: () => void;
  onGoToWorlds: () => void;
  onProgressUpdated: () => Promise<void>;
}

export function MissionArenaView({
  uid,
  progress,
  gameSettings,
  lyraStatus,
  questOverride,
  worldImage,
  worldLabel,
  onBack,
  onGoToWorlds,
  onProgressUpdated,
}: MissionArenaViewProps) {
  const quest = questOverride || WORLD1_MISSION_1;
  const heroImage = worldImage || LQ_ASSETS.worldForest;
  const [phase, setPhase] = useState<'intro' | 'play' | 'complete'>('intro');
  const [stepIndex, setStepIndex] = useState(0);
  const [activeDocId, setActiveDocId] = useState(quest.documents[0]?.id || 'doc-1');
  const [selectedChoiceId, setSelectedChoiceId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{ correct: boolean; text: string } | null>(null);
  const [wrongAttempts, setWrongAttempts] = useState(0);
  const [stepCleared, setStepCleared] = useState(false);

  const [lyraHintText, setLyraHintText] = useState<string | null>(null);
  const [lyraHintSource, setLyraHintSource] = useState<'deepseek' | 'fallback' | null>(null);
  const [askingLyra, setAskingLyra] = useState(false);

  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [result, setResult] = useState<MissionCompletionResult | null>(null);

  const currentStep = quest.steps[stepIndex];
  const activeDoc =
    quest.documents.find((d) => d.id === activeDocId) || quest.documents[0];
  const alreadyCompleted = progress.completedQuestIds.includes(quest.id);

  function resetMission() {
    setStepIndex(0);
    setActiveDocId(quest.documents[0].id);
    setSelectedChoiceId(null);
    setFeedback(null);
    setWrongAttempts(0);
    setStepCleared(false);
    setLyraHintText(null);
    setLyraHintSource(null);
    setSaveError(null);
    setResult(null);
    setPhase('play');
  }

  function handleSelectChoice(choiceId: string) {
    if (stepCleared) return;
    const choice = currentStep.choices.find((c) => c.id === choiceId);
    if (!choice) return;

    setSelectedChoiceId(choiceId);
    setFeedback({ correct: choice.isCorrect, text: choice.feedback });

    if (choice.isCorrect) {
      setStepCleared(true);
    } else {
      setWrongAttempts((prev) => prev + 1);
    }
  }

  async function handleAskLyra() {
    if (askingLyra) return;
    setAskingLyra(true);
    setLyraHintText(null);
    setLyraHintSource(null);

    const contextText = activeDoc.paragraphs
      .map((p) => `${p.heading}: ${p.text}`)
      .join('\n');

    const res = await askLyraBackend({
      message: `Aku sedang mengerjakan tahap "${currentStep.title}": ${currentStep.prompt}`,
      hintLevel: Math.min(4, Math.max(1, gameSettings?.defaultHintLevel || 1)),
      worldName: worldLabel || 'The Secret Forest (Hutan Rahasia)',
      readingContext: contextText,
    });

    if (res.ok) {
      setLyraHintText(res.data.reply);
      setLyraHintSource('deepseek');
    } else {
      setLyraHintText(currentStep.lyraFallbackHint);
      setLyraHintSource('fallback');
    }
    setAskingLyra(false);
  }

  async function handleNextStep() {
    if (stepIndex + 1 < quest.steps.length) {
      const nextStep = quest.steps[stepIndex + 1];
      setStepIndex(stepIndex + 1);
      setActiveDocId(nextStep.relatedDocId);
      setSelectedChoiceId(null);
      setFeedback(null);
      setStepCleared(false);
      setLyraHintText(null);
      setLyraHintSource(null);
      return;
    }

    // Selesaikan misi & simpan progres ke Firestore
    setSaving(true);
    setSaveError(null);
    const computed = computeMissionCompletionUpdate(progress, {
      questId: quest.id,
      worldId: quest.worldId,
      competencyId: quest.competencyId,
      baseXp: quest.xpReward,
      baseCoins: quest.coinReward,
      totalSteps: quest.steps.length,
      wrongAttempts,
      xpMultiplier: gameSettings?.xpMultiplier || 1,
    });

    setResult(computed);
    setPhase('complete');

    try {
      await saveMissionCompletion(uid, {
        xp: computed.xp,
        coins: computed.coins,
        playerLevel: computed.playerLevel,
        title: computed.title,
        questStreak: computed.questStreak,
        crystalsFound: computed.crystalsFound,
        completedQuestIds: computed.completedQuestIds,
        competencyScores: computed.competencyScores,
      });
      await onProgressUpdated();
    } catch (err) {
      setSaveError(
        err instanceof Error
          ? 'Progres misi berhasil diselesaikan, namun gagal menyimpan ke Firestore. Periksa koneksi atau izin aturan database.'
          : 'Gagal menyimpan progres ke Firestore.'
      );
    } finally {
      setSaving(false);
    }
  }

  // --- LAYAR PEMBUKA ---
  if (phase === 'intro') {
    return (
      <div className="space-y-6 animate-lq-fade max-w-4xl mx-auto">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-2 text-xs font-medium text-slate-300 hover:text-cyan-300 cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" />
          Kembali ke Beranda
        </button>

        <article className="lq-panel overflow-hidden">
          <div className="relative h-56 sm:h-72 overflow-hidden">
            <img
              src={heroImage}
              alt={quest.title}
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover"
            />
            <div
              className="absolute inset-0"
              style={{
                background:
                  'linear-gradient(180deg, rgba(11,18,33,0.18) 0%, rgba(17,28,52,0.96) 100%)',
              }}
            />
            <div className="absolute bottom-5 left-6 right-6 flex items-end justify-between gap-4">
              <div>
                <p className="text-xs font-medium text-cyan-300">{quest.subtitle}</p>
                <h1 className="font-display text-3xl sm:text-4xl font-bold text-slate-50 mt-1">
                  {quest.title}
                </h1>
              </div>
              <CrystalSocket
                active={progress.crystalsFound.includes(quest.worldId)}
                colorHex="#22d3ee"
                label={quest.crystalName}
                size={46}
              />
            </div>
          </div>

          <div className="p-6 sm:p-8 space-y-6">
            <p className="text-sm sm:text-base text-slate-200 leading-relaxed">
              {quest.openingNarration}
            </p>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
              <div className="rounded-xl bg-[#0B1221]/75 border border-slate-700/50 p-3.5 space-y-1">
                <p className="text-slate-400">Mekanisme</p>
                <p className="font-semibold text-slate-100">{quest.mechanic}</p>
              </div>
              <div className="rounded-xl bg-[#0B1221]/75 border border-slate-700/50 p-3.5 space-y-1">
                <p className="text-slate-400">Dokumen Bukti</p>
                <p className="font-semibold text-slate-100">2 Catatan · 3 Tantangan</p>
              </div>
              <div className="rounded-xl bg-[#0B1221]/75 border border-slate-700/50 p-3.5 space-y-1">
                <p className="text-slate-400">Hadiah Misi</p>
                <p className="font-semibold text-amber-300">
                  +{quest.xpReward} XP · +{quest.coinReward} Coins
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-slate-700/40">
              <p className="text-xs text-slate-400">
                {alreadyCompleted
                  ? 'Misi ini sudah pernah diselesaikan. Kamu tetap bisa memainkannya kembali.'
                  : 'Semua jawaban berasal dari isi Prasasti Batu & Catatan Ekspedisi.'}
              </p>
              <button
                type="button"
                onClick={resetMission}
                data-testid="start-mission-confirm"
                className="inline-flex items-center gap-2 h-12 px-6 rounded-xl bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-semibold text-sm transition-colors cursor-pointer whitespace-nowrap"
              >
                {alreadyCompleted ? 'Mainkan Ulang Misi' : 'Masuk ke Hutan Rahasia'}
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        </article>
      </div>
    );
  }

  // --- LAYAR SELESAI ---
  if (phase === 'complete' && result) {
    return (
      <div className="space-y-6 animate-lq-fade max-w-2xl mx-auto">
        <section className="lq-panel p-6 sm:p-8 text-center space-y-6">
          <div className="w-20 h-20 mx-auto rounded-full bg-cyan-500/15 border border-cyan-400/40 flex items-center justify-center animate-lq-float">
            <CrystalSocket active colorHex="#22d3ee" label={quest.crystalName} size={46} />
          </div>

          <div className="space-y-2">
            <p className="text-xs font-medium tracking-[0.16em] uppercase text-cyan-300">
              {result.isFirstClear ? 'Kristal Informasi Ditemukan' : 'Latihan Ulang Selesai'}
            </p>
            <h1 className="font-display text-2xl sm:text-3xl font-bold text-slate-50">
              {quest.title} Tuntas!
            </h1>
            <p className="text-sm text-slate-300 leading-relaxed max-w-lg mx-auto">
              {quest.closingNarration}
            </p>
          </div>

          {/* Hadiah Gamifikasi vs Kompetensi Literasi (Terpisah) */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-left">
            <div className="rounded-xl bg-[#0B1221]/80 border border-slate-700/50 p-4">
              <div className="flex items-center gap-1.5 text-xs text-slate-400">
                <Zap className="w-3.5 h-3.5 text-blue-400" />
                Bonus XP
              </div>
              <p className="font-mono text-xl font-bold text-slate-50 mt-1">+{result.earnedXp}</p>
              <p className="text-[11px] text-slate-400 mt-0.5">
                Level {result.playerLevel} · {result.title}
              </p>
            </div>
            <div className="rounded-xl bg-[#0B1221]/80 border border-slate-700/50 p-4">
              <div className="flex items-center gap-1.5 text-xs text-slate-400">
                <Coins className="w-3.5 h-3.5 text-amber-400" />
                Coins
              </div>
              <p className="font-mono text-xl font-bold text-amber-300 mt-1">
                +{result.earnedCoins}
              </p>
              <p className="text-[11px] text-slate-400 mt-0.5">Total {result.coins} Coins</p>
            </div>
            <div className="rounded-xl bg-[#0B1221]/80 border border-cyan-500/35 p-4">
              <div className="flex items-center gap-1.5 text-xs text-cyan-300">
                <BookOpen className="w-3.5 h-3.5" />
                Kompetensi Info
              </div>
              <p className="font-mono text-xl font-bold text-emerald-300 mt-1">
                {result.masteryScore}%
              </p>
              <p className="text-[11px] text-slate-400 mt-0.5">Terpisah dari XP</p>
            </div>
          </div>

          {saving && (
            <p className="inline-flex items-center gap-2 text-xs text-cyan-300">
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
              Menyimpan progres ke Firestore...
            </p>
          )}
          {!saving && !saveError && (
            <p className="inline-flex items-center gap-1.5 text-xs text-emerald-300">
              <CheckCircle2 className="w-4 h-4" />
              Progres tersimpan ke akun Firestore Anda.
            </p>
          )}
          {saveError && (
            <p className="text-xs text-amber-200 bg-amber-950/50 border border-amber-400/30 rounded-lg px-4 py-2.5">
              {saveError}
            </p>
          )}

          <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
            <button
              type="button"
              onClick={resetMission}
              className="inline-flex items-center gap-1.5 h-11 px-4 rounded-lg border border-slate-600/80 text-xs font-semibold text-slate-200 hover:bg-slate-800 cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Ulangi Misi
            </button>
            <button
              type="button"
              onClick={onGoToWorlds}
              className="inline-flex items-center gap-1.5 h-11 px-4 rounded-lg border border-cyan-400/50 text-xs font-semibold text-cyan-200 hover:bg-cyan-950/40 cursor-pointer"
            >
              <Compass className="w-3.5 h-3.5" />
              Lihat Peta Dunia
            </button>
            <button
              type="button"
              onClick={onBack}
              className="inline-flex items-center gap-1.5 h-11 px-5 rounded-lg bg-blue-600 hover:bg-blue-500 text-xs font-semibold text-white cursor-pointer"
            >
              Kembali ke Beranda
            </button>
          </div>
        </section>
      </div>
    );
  }

  // --- READING ARENA & TANTANGAN ---
  return (
    <div className="space-y-5 animate-lq-fade">
      {/* Header Progress Misi */}
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={onBack}
            aria-label="Keluar dari misi"
            className="w-9 h-9 rounded-lg border border-slate-700/80 hover:border-cyan-400/50 flex items-center justify-center text-slate-200 cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
          </button>
          <div>
            <p className="text-xs text-cyan-300 font-medium">{quest.title}</p>
            <p className="text-sm font-semibold text-slate-100">
              Tahap {currentStep.stageNumber} dari {quest.steps.length}: {currentStep.title}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2.5 text-xs text-slate-300">
          <span>{currentStep.focusCompetency}</span>
          <div className="flex items-center gap-1">
            {quest.steps.map((s, idx) => (
              <span
                key={s.id}
                className={`h-2 w-6 rounded-full transition-colors ${
                  idx < stepIndex
                    ? 'bg-emerald-400'
                    : idx === stepIndex
                      ? 'bg-cyan-400'
                      : 'bg-slate-700'
                }`}
              />
            ))}
          </div>
        </div>
      </header>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Kiri: Reading Arena (2 Dokumen Bukti) */}
        <section className="lg:col-span-6 lq-panel overflow-hidden">
          <div className="px-4 pt-4 pb-3 border-b border-slate-700/50 flex items-center gap-2 overflow-x-auto">
            {quest.documents.map((doc) => {
              const active = doc.id === activeDocId;
              return (
                <button
                  key={doc.id}
                  type="button"
                  onClick={() => setActiveDocId(doc.id)}
                  className={`inline-flex items-center gap-1.5 h-9 px-3.5 rounded-lg text-xs font-medium border transition-colors cursor-pointer whitespace-nowrap ${
                    active
                      ? 'bg-blue-600/25 border-cyan-400/60 text-cyan-100'
                      : 'bg-[#0B1221]/60 border-slate-700/50 text-slate-300 hover:border-slate-500'
                  }`}
                >
                  <BookOpen className="w-3.5 h-3.5" />
                  {doc.label}
                </button>
              );
            })}
          </div>

          <div className="p-5 sm:p-6 space-y-4">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div>
                <h2 className="font-display text-xl font-bold text-slate-50">{activeDoc.title}</h2>
                <p className="text-xs text-slate-400 mt-0.5">{activeDoc.subtitle}</p>
              </div>
              <span className="font-mono text-[11px] text-cyan-300 bg-cyan-950/60 border border-cyan-500/30 px-2.5 py-1 rounded-lg shrink-0">
                {countWordsInDocuments([activeDoc])} kata
              </span>
            </div>

            <div className="space-y-3.5">
              {activeDoc.paragraphs.map((p) => (
                <div
                  key={p.id}
                  className="rounded-xl bg-[#0B1221]/70 border border-slate-700/45 p-4 space-y-1.5"
                >
                  <p className="text-[11px] font-mono uppercase tracking-wider text-cyan-300/90">
                    {p.heading}
                  </p>
                  <p className="text-sm text-slate-200 leading-relaxed whitespace-pre-line">
                    {p.text}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Kanan: Tantangan & Petunjuk LYRA */}
        <section className="lg:col-span-6 lq-panel p-5 sm:p-6 space-y-5">
          <div className="space-y-2">
            <p className="text-xs font-mono text-amber-300">Tantangan {currentStep.stageNumber}</p>
            <h2 className="font-display text-lg sm:text-xl font-semibold text-slate-50 leading-snug">
              {currentStep.prompt}
            </h2>
          </div>

          <div className="space-y-2.5">
            {currentStep.choices.map((choice) => {
              const selected = selectedChoiceId === choice.id;
              const isCorrectChoice = selected && choice.isCorrect;
              const isWrongChoice = selected && !choice.isCorrect;
              return (
                <button
                  key={choice.id}
                  type="button"
                  disabled={stepCleared}
                  onClick={() => handleSelectChoice(choice.id)}
                  className={`w-full text-left rounded-xl p-4 border transition-all flex items-start gap-3 cursor-pointer disabled:cursor-default ${
                    isCorrectChoice
                      ? 'bg-emerald-950/60 border-emerald-400/60 text-emerald-50'
                      : isWrongChoice
                        ? 'bg-amber-950/55 border-amber-400/50 text-amber-50'
                        : 'bg-[#0B1221]/70 border-slate-700/60 hover:border-cyan-400/50 text-slate-200'
                  }`}
                >
                  <span className="w-7 h-7 rounded-lg bg-slate-800/90 border border-slate-600/60 font-mono text-xs font-semibold flex items-center justify-center shrink-0">
                    {choice.label}
                  </span>
                  <span className="text-sm leading-relaxed">{choice.text}</span>
                </button>
              );
            })}
          </div>

          {feedback && (
            <div
              className={`rounded-xl p-4 text-sm leading-relaxed border ${
                feedback.correct
                  ? 'bg-emerald-950/45 border-emerald-400/35 text-emerald-100'
                  : 'bg-amber-950/45 border-amber-400/35 text-amber-100'
              }`}
            >
              {feedback.text}
            </div>
          )}

          {/* Bantuan LYRA */}
          <div className="pt-3 border-t border-slate-700/40 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <button
                type="button"
                onClick={handleAskLyra}
                disabled={askingLyra}
                className="inline-flex items-center gap-2 h-10 px-4 rounded-lg bg-violet-600/85 hover:bg-violet-500 disabled:opacity-60 text-white text-xs font-semibold transition-colors cursor-pointer"
              >
                {askingLyra ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Sparkles className="w-3.5 h-3.5" />
                )}
                Minta Petunjuk LYRA
              </button>

              {stepCleared && (
                <button
                  type="button"
                  onClick={handleNextStep}
                  className="inline-flex items-center gap-1.5 h-10 px-5 rounded-lg bg-cyan-500 hover:bg-cyan-400 text-slate-950 text-xs font-semibold transition-colors cursor-pointer"
                >
                  {stepIndex + 1 < quest.steps.length ? 'Lanjut Tahap Berikutnya' : 'Ambil Kristal'}
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              )}
            </div>

            {lyraHintText && (
              <div className="rounded-xl bg-violet-950/40 border border-violet-400/30 p-3.5 text-xs text-violet-100 space-y-1">
                <p className="font-semibold text-violet-200">
                  {lyraHintSource === 'deepseek'
                    ? 'LYRA (DeepSeek AI)'
                    : 'Petunjuk Bawaan Misi (DeepSeek belum dikonfigurasi)'}
                </p>
                <p className="leading-relaxed">{lyraHintText}</p>
                {lyraHintSource === 'fallback' && !lyraStatus?.configured && (
                  <p className="text-[11px] text-amber-200/85 pt-1">
                    Tambahkan DEEPSEEK_API_KEY di environment server untuk mengaktifkan balasan AI
                    dinamis dari Lyra.
                  </p>
                )}
              </div>
            )}
          </div>
        </section>
      </div>
    </div>
  );
}
