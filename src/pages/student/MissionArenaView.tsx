/**
 * Reading Arena & Misi Interaktif LITERA QUEST.
 * Mendukung 6 model tantangan AKM literasi di setiap tahap:
 * 1. Pilihan Ganda (4 opsi)
 * 2. Mencocokkan
 * 3. Pilihan Ganda Kompleks (jawaban lebih dari 1)
 * 4. Benar – Salah
 * 5. Jawaban Diketik (isian singkat)
 * 6. Jawaban Panjang (minimal 1 kalimat utuh)
 */
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  BookOpen,
  Check,
  CheckCircle2,
  CheckSquare,
  Coins,
  Compass,
  FileText,
  Keyboard,
  Link2,
  Loader2,
  Lock,
  RotateCcw,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Square,
  ToggleLeft,
  XCircle,
  Zap,
} from 'lucide-react';
import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react';
import { CrystalSocket } from '../../components/LiteraEmblem';
import { useAuth } from '../../context/AuthContext';
import { WORLD1_MISSION_1, type PlayableQuest } from '../../data/questWorld1';
import { countWordsInDocuments } from '../../data/textTypeCatalog';
import { LQ_ASSETS } from '../../data/worldCatalog';
import {
  logSecurityEvent,
  saveMissionAttempt,
  saveMissionCompletion,
  suspendOwnAccountForViolation,
} from '../../firebase/services';
import {
  computeMissionCompletionUpdate,
  computeStepHonestyScore,
  type MissionCompletionResult,
} from '../../lib/literaLogic';
import {
  evaluateLongAnswerViaAi,
  type LongAnswerRelevance,
} from '../../lib/aiQuestClient';
import { askLyraBackend } from '../../lib/lyraClient';
import {
  checkLongAnswerFormat,
  countAnswerWords,
  evaluateComplexMc,
  evaluateMatching,
  evaluateMultipleChoice,
  evaluateShortAnswer,
  evaluateTrueFalse,
  getMatchingRightOptions,
  getQuestionTypeMeta,
  getStepType,
  normalizeAnswerText,
} from '../../lib/questionEval';
import { useAntiCheat } from '../../lib/useAntiCheat';
import type {
  GameSettings,
  LyraStatus,
  MissionStepAttemptDetail,
  QuestionType,
  StudentProgress,
  UserRole,
} from '../../types/litera';

interface MissionArenaViewProps {
  uid: string;
  userRole?: UserRole;
  progress: StudentProgress;
  gameSettings: GameSettings | null;
  lyraStatus: LyraStatus | null;
  questOverride?: PlayableQuest;
  worldImage?: string;
  worldLabel?: string;
  onBack: () => void;
  onGoToWorlds: () => void;
  onProgressUpdated: () => Promise<void>;
  onMissionActiveChange?: (isActive: boolean) => void;
}

function getTypeIcon(type: QuestionType) {
  switch (type) {
    case 'matching':
      return Link2;
    case 'complex_mc':
      return CheckSquare;
    case 'true_false':
      return ToggleLeft;
    case 'short_answer':
      return Keyboard;
    case 'long_answer':
      return FileText;
    default:
      return CheckCircle2;
  }
}

export function MissionArenaView({
  uid,
  userRole = 'SISWA',
  progress,
  gameSettings,
  lyraStatus,
  questOverride,
  worldImage,
  worldLabel,
  onBack,
  onGoToWorlds,
  onProgressUpdated,
  onMissionActiveChange,
}: MissionArenaViewProps) {
  const { signOutWithReason } = useAuth();
  const quest = questOverride || WORLD1_MISSION_1;
  const heroImage = worldImage || LQ_ASSETS.worldForest;
  const [phase, setPhase] = useState<'intro' | 'play' | 'complete'>('intro');
  const [stepIndex, setStepIndex] = useState(0);
  const [activeDocId, setActiveDocId] = useState(quest.documents[0]?.id || 'doc-1');

  // State untuk 6 model jawaban
  const [selectedChoiceId, setSelectedChoiceId] = useState<string | null>(null);
  const [selectedComplexIds, setSelectedComplexIds] = useState<string[]>([]);
  const [matchingSelections, setMatchingSelections] = useState<Record<string, string>>({});
  const [trueFalseSelections, setTrueFalseSelections] = useState<Record<string, boolean | undefined>>({});
  const [typedAnswer, setTypedAnswer] = useState('');
  const [checkedAttempt, setCheckedAttempt] = useState(false);

  const [feedback, setFeedback] = useState<{ correct: boolean; text: string } | null>(null);
  const [wrongAttempts, setWrongAttempts] = useState(0);
  const [stepAttempts, setStepAttempts] = useState<Record<string, number>>({});
  const [completedStepDetails, setCompletedStepDetails] = useState<MissionStepAttemptDetail[]>([]);
  const [stepCleared, setStepCleared] = useState(false);

  const [lyraHintText, setLyraHintText] = useState<string | null>(null);
  const [lyraHintProvider, setLyraHintProvider] = useState<string | null>(null);
  const [askingLyra, setAskingLyra] = useState(false);

  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [result, setResult] = useState<MissionCompletionResult | null>(null);
  const [suspendingAccount, setSuspendingAccount] = useState(false);
  const [evaluatingLongAnswer, setEvaluatingLongAnswer] = useState(false);
  const [longAnswerAnalysis, setLongAnswerAnalysis] = useState<{
    relevanceLevel: LongAnswerRelevance;
    provider: string;
  } | null>(null);
  const [longAnswerAiError, setLongAnswerAiError] = useState<string | null>(null);
  const suspendingRef = useRef(false);

  // Beri tahu Shell aplikasi bahwa siswa sedang berada di halaman tugas / menjawab soal
  useEffect(() => {
    const active = phase === 'intro' || phase === 'play';
    onMissionActiveChange?.(active);
  }, [phase, onMissionActiveChange]);

  useEffect(() => {
    return () => {
      onMissionActiveChange?.(false);
    };
  }, [onMissionActiveChange]);

  const antiCheatEnabled = gameSettings?.antiCheatEnabled ?? true;
  const maxTabWarnings = Math.max(1, gameSettings?.maxTabWarnings ?? 3);

  const handleAntiCheatViolation = useCallback(
    (nextCount: number, reason: string, isLocked: boolean) => {
      logSecurityEvent(
        uid,
        isLocked ? 'ANTI_CHEAT_LOCKED' : 'ANTI_CHEAT_WARNING',
        isLocked ? 'critical' : 'warning',
        `Misi "${quest.title}" (${quest.worldId}): ${reason} (peringatan ${nextCount}/${maxTabWarnings}).`
      ).catch(() => {});

      if (isLocked && userRole !== 'ADMIN' && !suspendingRef.current) {
        suspendingRef.current = true;
        setSuspendingAccount(true);
        const lockReason = `Akun Anda dinonaktifkan secara otomatis karena melakukan pelanggaran mode fokus sebanyak ${nextCount} kali. Anda tidak dapat masuk kembali sampai Admin mengaktifkan ulang akun Anda.`;
        void (async () => {
          await suspendOwnAccountForViolation(uid, nextCount, reason);
          await signOutWithReason(lockReason);
        })();
      }
    },
    [uid, userRole, quest.title, quest.worldId, maxTabWarnings, signOutWithReason]
  );

  // Selalu aktifkan kunci otomatis pada batas pelanggaran (bawaan 3×) saat mode fokus aktif
  const antiCheat = useAntiCheat({
    enabled: phase === 'play' && antiCheatEnabled,
    maxWarnings: maxTabWarnings,
    autoLock: true,
    onViolation: handleAntiCheatViolation,
  });

  const currentStep = quest.steps[stepIndex];
  const currentType = getStepType(currentStep);
  const currentTypeMeta = getQuestionTypeMeta(currentType);
  const TypeIcon = getTypeIcon(currentType);
  const activeDoc =
    quest.documents.find((d) => d.id === activeDocId) || quest.documents[0];
  const alreadyCompleted = progress.completedQuestIds.includes(quest.id);
  const currentStepTryCount = stepAttempts[currentStep.id] || 0;

  function recordSubmissionResult(evalRes: { correct: boolean; incomplete?: boolean; feedback: string }) {
    setCheckedAttempt(true);
    setFeedback({ correct: evalRes.correct, text: evalRes.feedback });

    if (!evalRes.incomplete) {
      setStepAttempts((prev) => ({
        ...prev,
        [currentStep.id]: (prev[currentStep.id] || 0) + 1,
      }));
    }

    if (evalRes.correct) {
      setStepCleared(true);
    } else if (!evalRes.incomplete) {
      setWrongAttempts((prev) => prev + 1);
    }
  }

  function clearStepInputs() {
    setSelectedChoiceId(null);
    setSelectedComplexIds([]);
    setMatchingSelections({});
    setTrueFalseSelections({});
    setTypedAnswer('');
    setCheckedAttempt(false);
    setFeedback(null);
    setStepCleared(false);
    setLyraHintText(null);
    setLyraHintProvider(null);
    setEvaluatingLongAnswer(false);
    setLongAnswerAnalysis(null);
    setLongAnswerAiError(null);
  }

  function resetMission() {
    setStepIndex(0);
    setActiveDocId(quest.documents[0].id);
    clearStepInputs();
    setWrongAttempts(0);
    setStepAttempts({});
    setCompletedStepDetails([]);
    setSaveError(null);
    setResult(null);
    antiCheat.resetAntiCheat();
    setPhase('play');
  }

  function handleSelectSingleChoice(choiceId: string) {
    if (stepCleared || antiCheat.locked) return;
    const evalRes = evaluateMultipleChoice(currentStep, choiceId);
    setSelectedChoiceId(choiceId);
    recordSubmissionResult(evalRes);
  }

  function toggleComplexChoice(choiceId: string) {
    if (stepCleared || antiCheat.locked) return;
    setCheckedAttempt(false);
    setSelectedComplexIds((prev) =>
      prev.includes(choiceId) ? prev.filter((id) => id !== choiceId) : [...prev, choiceId]
    );
  }

  function handleCheckComplexMc() {
    if (stepCleared || antiCheat.locked) return;
    const evalRes = evaluateComplexMc(currentStep, selectedComplexIds);
    recordSubmissionResult(evalRes);
  }

  function handleCheckMatching() {
    if (stepCleared || antiCheat.locked) return;
    const evalRes = evaluateMatching(currentStep, matchingSelections);
    recordSubmissionResult(evalRes);
  }

  function handleCheckTrueFalse() {
    if (stepCleared || antiCheat.locked) return;
    const evalRes = evaluateTrueFalse(currentStep, trueFalseSelections);
    recordSubmissionResult(evalRes);
  }

  function handleCheckShortAnswer(e?: FormEvent) {
    if (e) e.preventDefault();
    if (stepCleared || antiCheat.locked) return;
    const evalRes = evaluateShortAnswer(currentStep, typedAnswer);
    recordSubmissionResult(evalRes);
  }

  async function handleCheckLongAnswer(e?: FormEvent) {
    if (e) e.preventDefault();
    if (stepCleared || antiCheat.locked || evaluatingLongAnswer) return;

    setLongAnswerAiError(null);
    setLongAnswerAnalysis(null);

    const formatIssue = checkLongAnswerFormat(currentStep, typedAnswer);
    if (formatIssue) {
      recordSubmissionResult(formatIssue);
      return;
    }

    setEvaluatingLongAnswer(true);
    setFeedback(null);

    // Sertakan kedua dokumen bacaan (ringkas & terpotong aman) agar analisis lintas dokumen akurat
    const combinedContext = quest.documents
      .map((doc) => {
        const body = doc.paragraphs.map((p) => `${p.heading}: ${p.text}`).join('\n');
        return `[${doc.label} — ${doc.title}]\n${body}`;
      })
      .join('\n\n')
      .slice(0, 3200);

    const aiRes = await evaluateLongAnswerViaAi({
      prompt: currentStep.prompt,
      readingContext: combinedContext,
      studentAnswer: typedAnswer.trim(),
      sampleAnswer: currentStep.sampleAnswer,
      minWords: currentStep.minWords,
    });

    setEvaluatingLongAnswer(false);

    if (!aiRes.ok) {
      setLongAnswerAiError(aiRes.error);
      return;
    }

    setLongAnswerAnalysis({
      relevanceLevel: aiRes.relevanceLevel,
      provider: aiRes.provider,
    });
    recordSubmissionResult({
      correct: aiRes.isCorrect,
      feedback: aiRes.analysis,
    });
  }

  async function handleAskLyra() {
    if (askingLyra) return;
    setAskingLyra(true);
    setLyraHintText(null);
    setLyraHintProvider(null);

    const contextText = activeDoc.paragraphs
      .map((p) => `${p.heading}: ${p.text}`)
      .join('\n');

    const res = await askLyraBackend({
      message: `Aku sedang mengerjakan tantangan (${currentTypeMeta.label}) tahap "${currentStep.title}": ${currentStep.prompt}`,
      hintLevel: Math.min(4, Math.max(1, gameSettings?.defaultHintLevel || 1)),
      worldName: worldLabel || 'The Secret Forest (Hutan Rahasia)',
      readingContext: contextText,
    });

    if (res.ok) {
      setLyraHintText(res.data.reply);
      setLyraHintProvider(res.data.provider || 'ai');
    } else {
      setLyraHintText(currentStep.lyraFallbackHint);
      setLyraHintProvider('fallback');
    }
    setAskingLyra(false);
  }

  async function handleNextStep() {
    if (stepIndex + 1 < quest.steps.length) {
      const nextStep = quest.steps[stepIndex + 1];
      setStepIndex(stepIndex + 1);
      setActiveDocId(nextStep.relatedDocId);
      clearStepInputs();
      return;
    }

    setSaving(true);
    setSaveError(null);
    const stepDetails: MissionStepAttemptDetail[] = quest.steps.map((s) => {
      const attempts = Math.max(1, stepAttempts[s.id] || 1);
      return {
        stageNumber: s.stageNumber,
        title: s.title,
        questionType: getStepType(s),
        attempts,
        score: computeStepHonestyScore(attempts),
      };
    });
    const stepAttemptsList = stepDetails.map((d) => d.attempts);

    const computed = computeMissionCompletionUpdate(progress, {
      questId: quest.id,
      worldId: quest.worldId,
      competencyId: quest.competencyId,
      baseXp: quest.xpReward,
      baseCoins: quest.coinReward,
      totalSteps: quest.steps.length,
      wrongAttempts,
      stepAttemptsList,
      xpMultiplier: gameSettings?.xpMultiplier || 1,
    });

    setCompletedStepDetails(stepDetails);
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
      try {
        await saveMissionAttempt({
          uid,
          questId: quest.id,
          questTitle: quest.title,
          worldId: quest.worldId,
          competencyId: quest.competencyId,
          masteryScore: computed.masteryScore,
          totalSteps: quest.steps.length,
          firstTryCorrectCount: computed.firstTryCorrectCount,
          multiTryCount: computed.multiTryCount,
          totalAttempts: computed.totalAttempts,
          wrongAttempts,
          tabWarnings: antiCheat.warnings,
          lockedByAntiCheat: antiCheat.locked,
          stepDetails,
        });
      } catch (attemptErr) {
        console.warn('Gagal menyimpan rincian riwayat percobaan:', attemptErr);
      }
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
    const modelLabels = Array.from(
      new Set(quest.steps.map((s) => getQuestionTypeMeta(getStepType(s)).shortLabel))
    );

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
                <p className="text-slate-400">Dokumen & Tantangan</p>
                <p className="font-semibold text-slate-100">
                  {quest.documents.length} Dokumen · {quest.steps.length} Tantangan
                </p>
              </div>
              <div className="rounded-xl bg-[#0B1221]/75 border border-slate-700/50 p-3.5 space-y-1">
                <p className="text-slate-400">Hadiah Misi</p>
                <p className="font-semibold text-amber-300">
                  +{quest.xpReward} XP · +{quest.coinReward} Coins
                </p>
              </div>
            </div>

            <div className="space-y-2">
              <p className="text-[11px] font-medium text-slate-400 uppercase tracking-wider">
                Model Tantangan di Misi Ini
              </p>
              <div className="flex flex-wrap gap-2">
                {modelLabels.map((lbl) => (
                  <span
                    key={lbl}
                    className="inline-flex items-center px-2.5 py-1 rounded-lg bg-blue-600/15 border border-cyan-400/30 text-[11px] font-medium text-cyan-200"
                  >
                    {lbl}
                  </span>
                ))}
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-slate-700/40">
              <p className="text-xs text-slate-400">
                {alreadyCompleted
                  ? 'Misi ini sudah pernah diselesaikan. Kamu tetap bisa memainkannya kembali.'
                  : 'Semua jawaban berasal dari bukti di dalam dokumen bacaan.'}
              </p>
              <button
                type="button"
                onClick={resetMission}
                data-testid="start-mission-confirm"
                className="inline-flex items-center gap-2 h-12 px-6 rounded-xl bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-semibold text-sm transition-colors cursor-pointer whitespace-nowrap"
              >
                {alreadyCompleted ? 'Mainkan Ulang Misi' : 'Mulai Misi Sekarang'}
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
              {result.isFirstClear ? `${quest.crystalName} Ditemukan` : 'Latihan Ulang Selesai'}
            </p>
            <h1 className="font-display text-2xl sm:text-3xl font-bold text-slate-50">
              {quest.title} Tuntas!
            </h1>
            <p className="text-sm text-slate-300 leading-relaxed max-w-lg mx-auto">
              {quest.closingNarration}
            </p>
          </div>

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
                Skor Literasi Jujur
              </div>
              <p className="font-mono text-xl font-bold text-emerald-300 mt-1">
                {result.masteryScore}%
              </p>
              <p className="text-[11px] text-slate-400 mt-0.5">Berbasis jumlah percobaan</p>
            </div>
          </div>

          {/* Ringkasan Kejujuran Percobaan & Anti-Cheating */}
          <div className="rounded-xl bg-[#0B1221]/75 border border-slate-700/60 p-4 text-left space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-xs font-semibold text-cyan-200 inline-flex items-center gap-1.5">
                <ShieldCheck className="w-4 h-4 text-emerald-300" />
                Rincian Kejujuran & Fokus Belajar
              </p>
              <span className="text-[11px] text-slate-400">
                1× benar = 100 · 2× = 75 · 3× = 55 · ≥4× = 40
              </span>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs">
              <div className="rounded-lg bg-emerald-950/35 border border-emerald-500/30 p-2.5">
                <p className="text-emerald-200/80">Benar 1×</p>
                <p className="font-mono text-base font-bold text-emerald-300 mt-0.5">
                  {result.firstTryCorrectCount}/{quest.steps.length}
                </p>
              </div>
              <div className="rounded-lg bg-amber-950/35 border border-amber-500/30 p-2.5">
                <p className="text-amber-200/80">Butuh &gt;1×</p>
                <p className="font-mono text-base font-bold text-amber-300 mt-0.5">
                  {result.multiTryCount}
                </p>
              </div>
              <div className="rounded-lg bg-slate-900/70 border border-slate-700/60 p-2.5">
                <p className="text-slate-400">Total Coba</p>
                <p className="font-mono text-base font-bold text-slate-100 mt-0.5">
                  {result.totalAttempts}×
                </p>
              </div>
              <div
                className={`rounded-lg border p-2.5 ${
                  antiCheat.warnings > 0
                    ? 'bg-red-950/35 border-red-500/35'
                    : 'bg-slate-900/70 border-slate-700/60'
                }`}
              >
                <p className={antiCheat.warnings > 0 ? 'text-red-200' : 'text-slate-400'}>
                  Peringatan Fokus
                </p>
                <p
                  className={`font-mono text-base font-bold mt-0.5 ${
                    antiCheat.warnings > 0 ? 'text-red-300' : 'text-emerald-300'
                  }`}
                >
                  {antiCheat.warnings}×
                </p>
              </div>
            </div>

            {completedStepDetails.length > 0 && (
              <div className="overflow-x-auto pt-1">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-slate-700/60 text-slate-400">
                      <th className="py-1.5 pr-2 font-medium">Tahap</th>
                      <th className="py-1.5 pr-2 font-medium">Model</th>
                      <th className="py-1.5 pr-2 font-medium text-center">Percobaan</th>
                      <th className="py-1.5 font-medium text-right">Skor</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-800/70">
                    {completedStepDetails.map((sd) => (
                      <tr key={sd.stageNumber}>
                        <td className="py-1.5 pr-2 text-slate-200 font-medium">
                          Tahap {sd.stageNumber}
                        </td>
                        <td className="py-1.5 pr-2 text-slate-400">
                          {getQuestionTypeMeta(sd.questionType as QuestionType).shortLabel}
                        </td>
                        <td className="py-1.5 pr-2 text-center font-mono text-slate-200">
                          {sd.attempts}×
                        </td>
                        <td
                          className={`py-1.5 text-right font-mono font-bold ${
                            sd.score === 100
                              ? 'text-emerald-300'
                              : sd.score >= 75
                                ? 'text-cyan-300'
                                : 'text-amber-300'
                          }`}
                        >
                          {sd.score}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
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

  const matchingRightOptions = currentType === 'matching' ? getMatchingRightOptions(currentStep) : [];

  // --- READING ARENA & 5 MODEL TANTANGAN ---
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
          <span className="hidden sm:inline">{currentStep.focusCompetency}</span>
          <div className="flex items-center gap-1">
            {quest.steps.map((s, idx) => (
              <span
                key={s.id}
                title={`Tahap ${s.stageNumber}: ${getQuestionTypeMeta(getStepType(s)).shortLabel}`}
                className={`h-2 w-5 rounded-full transition-colors ${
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

      {/* Bar Status Mode Fokus (Anti-Cheating Lintas Perangkat) */}
      {antiCheatEnabled && (
        <div
          className={`rounded-xl px-4 py-2.5 border flex flex-wrap items-center justify-between gap-2 text-xs ${
            antiCheat.warnings > 0
              ? 'bg-amber-950/45 border-amber-400/45 text-amber-100'
              : 'bg-emerald-950/30 border-emerald-500/30 text-emerald-100'
          }`}
        >
          <span className="inline-flex items-center gap-2 font-medium">
            {antiCheat.warnings > 0 ? (
              <ShieldAlert className="w-4 h-4 text-amber-300 shrink-0" />
            ) : (
              <ShieldCheck className="w-4 h-4 text-emerald-300 shrink-0" />
            )}
            Mode Fokus Aktif — Jangan pindah tab, aplikasi, atau salin teks bacaan
          </span>
          <span className="font-mono text-[11px] tabular-nums">
            Peringatan: {antiCheat.warnings}/{maxTabWarnings}
            {currentStepTryCount > 0 ? ` · Percobaan tahap ini: ${currentStepTryCount}×` : ''}
          </span>
        </div>
      )}

      {antiCheat.actionNotice && (
        <div
          role="alert"
          className="rounded-lg px-3.5 py-2 bg-amber-950/70 border border-amber-400/50 text-xs text-amber-100 flex items-center gap-2"
        >
          <AlertTriangle className="w-4 h-4 text-amber-300 shrink-0" />
          <span>{antiCheat.actionNotice}</span>
        </div>
      )}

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

          <div className={`p-5 sm:p-6 space-y-4 ${antiCheatEnabled ? 'select-none' : ''}`}>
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

        {/* Kanan: Tantangan Multi-Model & Petunjuk LYRA */}
        <section className="lg:col-span-6 lq-panel p-5 sm:p-6 space-y-5">
          <div className="space-y-2.5">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs font-mono text-amber-300">
                Tantangan {currentStep.stageNumber}
              </span>
              <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-lg bg-cyan-500/15 border border-cyan-400/35 text-[11px] font-semibold text-cyan-200">
                <TypeIcon className="w-3.5 h-3.5" />
                {currentTypeMeta.label}
              </span>
            </div>
            <h2 className="font-display text-lg sm:text-xl font-semibold text-slate-50 leading-snug">
              {currentStep.prompt}
            </h2>
            <p className="text-xs text-slate-400">{currentTypeMeta.instruction}</p>
          </div>

          {/* 1. PILIHAN GANDA (4 OPSI) */}
          {currentType === 'multiple_choice' && (
            <div className="space-y-2.5">
              {(currentStep.choices || []).map((choice) => {
                const selected = selectedChoiceId === choice.id;
                const isCorrectChoice = selected && choice.isCorrect;
                const isWrongChoice = selected && !choice.isCorrect;
                return (
                  <button
                    key={choice.id}
                    type="button"
                    disabled={stepCleared}
                    onClick={() => handleSelectSingleChoice(choice.id)}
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
          )}

          {/* 2. MENCOCOKKAN */}
          {currentType === 'matching' && (
            <div className="space-y-3">
              {(currentStep.matchingPairs || []).map((pair, idx) => {
                const chosen = matchingSelections[pair.id] || '';
                const isPairRight =
                  checkedAttempt &&
                  Boolean(chosen) &&
                  normalizeAnswerText(chosen) === normalizeAnswerText(pair.right);
                const isPairWrong = checkedAttempt && Boolean(chosen) && !isPairRight;

                return (
                  <div
                    key={pair.id}
                    className={`rounded-xl p-3.5 border transition-colors space-y-2 ${
                      isPairRight
                        ? 'bg-emerald-950/45 border-emerald-400/50'
                        : isPairWrong
                          ? 'bg-amber-950/45 border-amber-400/45'
                          : 'bg-[#0B1221]/70 border-slate-700/60'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <p className="text-sm font-medium text-slate-100">
                        <span className="font-mono text-xs text-cyan-300 mr-2">{idx + 1}.</span>
                        {pair.left}
                      </p>
                      {isPairRight && (
                        <CheckCircle2 className="w-4 h-4 text-emerald-300 shrink-0 mt-0.5" />
                      )}
                      {isPairWrong && (
                        <XCircle className="w-4 h-4 text-amber-300 shrink-0 mt-0.5" />
                      )}
                    </div>
                    <select
                      aria-label={`Pasangan untuk ${pair.left}`}
                      disabled={stepCleared}
                      value={chosen}
                      onChange={(e) => {
                        setCheckedAttempt(false);
                        setMatchingSelections((prev) => ({ ...prev, [pair.id]: e.target.value }));
                      }}
                      className="w-full h-10 px-3 rounded-lg bg-[#091122] border border-slate-600/80 text-xs sm:text-sm text-slate-100 disabled:opacity-75 focus:outline-none focus:border-cyan-400"
                    >
                      <option value="">— Pilih keterangan yang cocok —</option>
                      {matchingRightOptions.map((opt) => (
                        <option key={opt} value={opt}>
                          {opt}
                        </option>
                      ))}
                    </select>
                  </div>
                );
              })}

              {!stepCleared && (
                <button
                  type="button"
                  onClick={handleCheckMatching}
                  className="inline-flex items-center gap-2 h-10 px-5 rounded-lg bg-cyan-500 hover:bg-cyan-400 text-slate-950 text-xs font-semibold cursor-pointer"
                >
                  <Check className="w-4 h-4" />
                  Periksa Pasangan
                </button>
              )}
            </div>
          )}

          {/* 3. PILIHAN GANDA KOMPLEKS (>1 JAWABAN BENAR) */}
          {currentType === 'complex_mc' && (
            <div className="space-y-3">
              <div className="space-y-2.5">
                {(currentStep.choices || []).map((choice) => {
                  const checked = selectedComplexIds.includes(choice.id);
                  const showRight = stepCleared && choice.isCorrect;
                  const showWrongPick = checkedAttempt && !stepCleared && checked && !choice.isCorrect;
                  return (
                    <button
                      key={choice.id}
                      type="button"
                      disabled={stepCleared}
                      onClick={() => toggleComplexChoice(choice.id)}
                      aria-pressed={checked}
                      className={`w-full text-left rounded-xl p-4 border transition-all flex items-start gap-3 cursor-pointer disabled:cursor-default ${
                        showRight
                          ? 'bg-emerald-950/60 border-emerald-400/60 text-emerald-50'
                          : showWrongPick
                            ? 'bg-amber-950/50 border-amber-400/50 text-amber-50'
                            : checked
                              ? 'bg-blue-600/20 border-cyan-400/60 text-slate-50'
                              : 'bg-[#0B1221]/70 border-slate-700/60 hover:border-cyan-400/40 text-slate-200'
                      }`}
                    >
                      <span className="shrink-0 mt-0.5 text-cyan-300">
                        {checked ? (
                          <CheckSquare className="w-5 h-5" />
                        ) : (
                          <Square className="w-5 h-5 text-slate-500" />
                        )}
                      </span>
                      <span className="text-sm leading-relaxed">
                        <strong className="font-mono text-xs text-slate-400 mr-2">
                          {choice.label}.
                        </strong>
                        {choice.text}
                      </span>
                    </button>
                  );
                })}
              </div>

              {!stepCleared && (
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs text-slate-400">
                    {selectedComplexIds.length} opsi dipilih
                  </span>
                  <button
                    type="button"
                    onClick={handleCheckComplexMc}
                    className="inline-flex items-center gap-2 h-10 px-5 rounded-lg bg-cyan-500 hover:bg-cyan-400 text-slate-950 text-xs font-semibold cursor-pointer"
                  >
                    <Check className="w-4 h-4" />
                    Periksa Pilihan
                  </button>
                </div>
              )}
            </div>
          )}

          {/* 4. BENAR – SALAH */}
          {currentType === 'true_false' && (
            <div className="space-y-3">
              {(currentStep.trueFalseStatements || []).map((item, idx) => {
                const picked = trueFalseSelections[item.id];
                const isRowRight = checkedAttempt && typeof picked === 'boolean' && picked === item.isTrue;
                const isRowWrong = checkedAttempt && typeof picked === 'boolean' && picked !== item.isTrue;

                return (
                  <div
                    key={item.id}
                    className={`rounded-xl p-4 border space-y-3 transition-colors ${
                      isRowRight
                        ? 'bg-emerald-950/45 border-emerald-400/50'
                        : isRowWrong
                          ? 'bg-amber-950/45 border-amber-400/45'
                          : 'bg-[#0B1221]/70 border-slate-700/60'
                    }`}
                  >
                    <p className="text-sm text-slate-100 leading-relaxed">
                      <span className="font-mono text-xs text-cyan-300 mr-2">{idx + 1}.</span>
                      {item.statement}
                    </p>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        disabled={stepCleared}
                        onClick={() => {
                          setCheckedAttempt(false);
                          setTrueFalseSelections((prev) => ({ ...prev, [item.id]: true }));
                        }}
                        className={`flex-1 h-9 rounded-lg text-xs font-semibold border transition-colors cursor-pointer disabled:cursor-default ${
                          picked === true
                            ? 'bg-cyan-500/25 border-cyan-400 text-cyan-100'
                            : 'bg-[#091122] border-slate-700 text-slate-300 hover:border-slate-500'
                        }`}
                      >
                        Benar
                      </button>
                      <button
                        type="button"
                        disabled={stepCleared}
                        onClick={() => {
                          setCheckedAttempt(false);
                          setTrueFalseSelections((prev) => ({ ...prev, [item.id]: false }));
                        }}
                        className={`flex-1 h-9 rounded-lg text-xs font-semibold border transition-colors cursor-pointer disabled:cursor-default ${
                          picked === false
                            ? 'bg-cyan-500/25 border-cyan-400 text-cyan-100'
                            : 'bg-[#091122] border-slate-700 text-slate-300 hover:border-slate-500'
                        }`}
                      >
                        Salah
                      </button>
                    </div>
                    {stepCleared && item.explanation && (
                      <p className="text-xs text-emerald-200/90 pt-1">{item.explanation}</p>
                    )}
                  </div>
                );
              })}

              {!stepCleared && (
                <button
                  type="button"
                  onClick={handleCheckTrueFalse}
                  className="inline-flex items-center gap-2 h-10 px-5 rounded-lg bg-cyan-500 hover:bg-cyan-400 text-slate-950 text-xs font-semibold cursor-pointer"
                >
                  <Check className="w-4 h-4" />
                  Periksa Jawaban
                </button>
              )}
            </div>
          )}

          {/* 5. JAWABAN DIKETIK */}
          {currentType === 'short_answer' && (
            <form onSubmit={handleCheckShortAnswer} className="space-y-3">
              <div className="space-y-1.5">
                <label
                  htmlFor={`short-answer-${currentStep.id}`}
                  className="text-xs font-medium text-slate-300"
                >
                  Ketik jawabanmu berdasarkan bacaan:
                </label>
                <input
                  id={`short-answer-${currentStep.id}`}
                  type="text"
                  disabled={stepCleared}
                  maxLength={200}
                  value={typedAnswer}
                  onChange={(e) => {
                    setCheckedAttempt(false);
                    setTypedAnswer(e.target.value);
                  }}
                  placeholder={currentStep.shortAnswerPlaceholder || 'Ketik jawaban singkat di sini...'}
                  className={`w-full h-12 px-4 rounded-xl bg-[#0B1221] border text-sm text-slate-100 placeholder:text-slate-500 focus:outline-none disabled:opacity-80 ${
                    stepCleared
                      ? 'border-emerald-400/60 bg-emerald-950/30'
                      : 'border-slate-600/80 focus:border-cyan-400'
                  }`}
                />
              </div>

              {!stepCleared && (
                <button
                  type="submit"
                  className="inline-flex items-center gap-2 h-10 px-5 rounded-lg bg-cyan-500 hover:bg-cyan-400 text-slate-950 text-xs font-semibold cursor-pointer"
                >
                  <Check className="w-4 h-4" />
                  Periksa Jawaban
                </button>
              )}
            </form>
          )}

          {/* 6. JAWABAN PANJANG (MINIMAL 1 KALIMAT UTUH) */}
          {currentType === 'long_answer' && (() => {
            const minWords = Math.max(4, Math.min(30, Math.round(currentStep.minWords || 6)));
            const liveWords = countAnswerWords(typedAnswer);
            const meetsWordMin = liveWords >= minWords;

            return (
              <form onSubmit={handleCheckLongAnswer} className="space-y-3">
                <div className="space-y-1.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <label
                      htmlFor={`long-answer-${currentStep.id}`}
                      className="text-xs font-medium text-slate-300"
                    >
                      Tulis minimal 1 kalimat utuh berdasarkan bacaan:
                    </label>
                    <span
                      className={`font-mono text-[11px] tabular-nums ${
                        meetsWordMin ? 'text-emerald-300' : 'text-amber-300'
                      }`}
                    >
                      {liveWords} / min. {minWords} kata
                    </span>
                  </div>
                  <textarea
                    id={`long-answer-${currentStep.id}`}
                    rows={4}
                    disabled={stepCleared || evaluatingLongAnswer}
                    maxLength={800}
                    value={typedAnswer}
                    onChange={(e) => {
                      setCheckedAttempt(false);
                      setLongAnswerAiError(null);
                      setTypedAnswer(e.target.value);
                    }}
                    placeholder={
                      currentStep.longAnswerPlaceholder ||
                      'Tulis jawaban lengkap minimal 1 kalimat utuh dengan bahasamu sendiri...'
                    }
                    className={`w-full p-4 rounded-xl bg-[#0B1221] border text-sm text-slate-100 placeholder:text-slate-500 leading-relaxed focus:outline-none disabled:opacity-80 resize-y ${
                      stepCleared
                        ? 'border-emerald-400/60 bg-emerald-950/30'
                        : 'border-slate-600/80 focus:border-cyan-400'
                    }`}
                  />
                  <p className="text-[11px] text-slate-400">
                    Gunakan bahasamu sendiri (tidak terpaku pada kata kunci baku). AI akan langsung
                    menilai dan menganalisis keterkaitan jawabanmu dengan soal & bacaan.
                  </p>
                </div>

                {longAnswerAiError && (
                  <div
                    role="alert"
                    className="rounded-xl p-3.5 text-xs leading-relaxed border bg-red-950/45 border-red-400/40 text-red-100"
                  >
                    {longAnswerAiError}
                  </div>
                )}

                {!stepCleared && (
                  <button
                    type="submit"
                    disabled={evaluatingLongAnswer}
                    className="inline-flex items-center gap-2 h-10 px-5 rounded-lg bg-cyan-500 hover:bg-cyan-400 disabled:opacity-70 text-slate-950 text-xs font-semibold cursor-pointer"
                  >
                    {evaluatingLongAnswer ? (
                      <>
                        <Loader2 className="w-4 h-4 animate-spin" />
                        AI sedang menganalisis...
                      </>
                    ) : (
                      <>
                        <Sparkles className="w-4 h-4" />
                        Nilai & Analisis dengan AI
                      </>
                    )}
                  </button>
                )}

                {stepCleared && currentStep.sampleAnswer && (
                  <div className="rounded-xl bg-emerald-950/30 border border-emerald-500/30 p-3 text-xs text-emerald-100/90 space-y-1">
                    <p className="font-semibold text-emerald-300">Contoh rujukan jawaban:</p>
                    <p className="leading-relaxed">{currentStep.sampleAnswer}</p>
                  </div>
                )}
              </form>
            );
          })()}

          {feedback && (
            <div
              role="status"
              className={`rounded-xl p-4 text-sm leading-relaxed border space-y-1.5 ${
                feedback.correct
                  ? 'bg-emerald-950/45 border-emerald-400/35 text-emerald-100'
                  : 'bg-amber-950/45 border-amber-400/35 text-amber-100'
              }`}
            >
              {currentType === 'long_answer' && longAnswerAnalysis && (
                <div className="flex flex-wrap items-center gap-2 text-[11px] font-semibold">
                  <span className="inline-flex items-center gap-1 text-cyan-200">
                    <Sparkles className="w-3.5 h-3.5" />
                    Analisis AI ·{' '}
                    {longAnswerAnalysis.relevanceLevel === 'relevan'
                      ? 'Relevan dengan Soal'
                      : longAnswerAnalysis.relevanceLevel === 'kurang_relevan'
                        ? 'Kurang Relevan'
                        : 'Belum Relevan'}
                  </span>
                </div>
              )}
              <p>{feedback.text}</p>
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
                  {lyraHintProvider === 'deepseek'
                    ? 'LYRA (DeepSeek AI)'
                    : lyraHintProvider && lyraHintProvider !== 'fallback'
                      ? `LYRA (${lyraHintProvider})`
                      : 'Petunjuk Bawaan Misi'}
                </p>
                <p className="leading-relaxed">{lyraHintText}</p>
                {lyraHintProvider === 'fallback' && !lyraStatus?.configured && (
                  <p className="text-[11px] text-amber-200/85 pt-1">
                    Tambahkan kunci AI di environment server untuk mengaktifkan balasan AI dinamis
                    dari Lyra.
                  </p>
                )}
              </div>
            )}
          </div>
        </section>
      </div>

      {/* Modal Peringatan Anti-Cheating */}
      {antiCheat.showWarningModal && !antiCheat.locked && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="ac-warning-title"
          className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-sm flex items-center justify-center p-4"
        >
          <div className="lq-panel max-w-md w-full p-6 border-amber-400/55 space-y-4">
            <div className="flex items-start gap-3">
              <div className="w-11 h-11 rounded-xl bg-amber-500/20 border border-amber-400/40 flex items-center justify-center shrink-0">
                <ShieldAlert className="w-5 h-5 text-amber-300" />
              </div>
              <div className="space-y-1">
                <h3 id="ac-warning-title" className="font-display text-lg font-bold text-amber-200">
                  Peringatan Mode Fokus ({antiCheat.warnings}/{maxTabWarnings})
                </h3>
                <p className="text-xs text-slate-200 leading-relaxed">
                  {antiCheat.lastReason ||
                    'Sistem mendeteksi kamu meninggalkan halaman misi sementara.'}
                </p>
              </div>
            </div>
            <p className="text-xs text-slate-400 leading-relaxed bg-[#0B1221]/80 rounded-lg p-3 border border-slate-700/60">
              Peringatan ini tercatat di laporan belajar dan dapat dilihat oleh guru/admin. Jika
              mencapai <strong>{maxTabWarnings}× pelanggaran</strong>, akun akan otomatis{' '}
              <strong>dinonaktifkan</strong>, dikeluarkan ke halaman login, dan hanya Admin yang
              dapat mengaktifkannya kembali.
            </p>
            <button
              type="button"
              onClick={antiCheat.dismissWarning}
              className="w-full h-11 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-bold cursor-pointer"
            >
              Saya Mengerti, Kembali ke Misi
            </button>
          </div>
        </div>
      )}

      {/* Layar Kunci Otomatis Anti-Cheating (3× pelanggaran -> nonaktifkan & logout) */}
      {antiCheat.locked && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="ac-locked-title"
          className="fixed inset-0 z-50 bg-slate-950/92 backdrop-blur-md flex items-center justify-center p-4"
        >
          <div className="lq-panel max-w-md w-full p-6 border-red-500/55 text-center space-y-4">
            <div className="w-14 h-14 mx-auto rounded-2xl bg-red-500/20 border border-red-400/50 flex items-center justify-center">
              <Lock className="w-7 h-7 text-red-300" />
            </div>
            <div className="space-y-1.5">
              <h3 id="ac-locked-title" className="font-display text-xl font-bold text-red-200">
                {userRole === 'ADMIN'
                  ? 'Simulasi Kunci Otomatis (Mode Admin)'
                  : 'Akun Dinonaktifkan Otomatis'}
              </h3>
              <p className="text-xs text-slate-300 leading-relaxed">
                {userRole === 'ADMIN'
                  ? `Batas pelanggaran fokus (${antiCheat.warnings}/${maxTabWarnings}) tercapai. Pada akun pengguna/siswa sungguhan, akun akan langsung dinonaktifkan dan dikeluarkan ke halaman login sampai Admin mengaktifkannya kembali.`
                  : `Batas pelanggaran fokus (${antiCheat.warnings}/${maxTabWarnings}) telah tercapai. Akun Anda sedang dinonaktifkan dan Anda akan dikembalikan ke halaman login. Hubungi Admin untuk mengaktifkan kembali akun Anda.`}
              </p>
            </div>
            {suspendingAccount && (
              <p className="inline-flex items-center justify-center gap-2 text-xs text-red-200">
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                Menonaktifkan akun dan mengeluarkan sesi...
              </p>
            )}
            {userRole === 'ADMIN' && (
              <div className="flex flex-wrap items-center justify-center gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={resetMission}
                  className="inline-flex items-center gap-1.5 h-10 px-4 rounded-lg border border-amber-400/50 text-xs font-semibold text-amber-200 hover:bg-amber-950/40 cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  Ulangi Pratinjau
                </button>
                <button
                  type="button"
                  onClick={onBack}
                  className="inline-flex items-center gap-1.5 h-10 px-5 rounded-lg bg-blue-600 hover:bg-blue-500 text-xs font-semibold text-white cursor-pointer"
                >
                  Kembali ke Beranda
                </button>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
