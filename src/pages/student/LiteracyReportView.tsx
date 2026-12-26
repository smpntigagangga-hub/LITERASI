/**
 * Halaman Laporan Literasi Pengguna — memetakan di tahap literasi mana pengguna
 * kuat maupun lemah, disertai saran kemajuan konkret dan analisis AI backend.
 */
import {
  AlertTriangle,
  ArrowRight,
  BookOpen,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Download,
  Loader2,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Target,
  TrendingUp,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { useBranding } from '../../context/BrandingContext';
import { INITIAL_COMPETENCIES, LITERACY_STAGES } from '../../data/worldCatalog';
import { fetchMissionAttempts } from '../../firebase/services';
import { requestLiteracyAdviceViaAi } from '../../lib/aiQuestClient';
import { buildLiteracyReport } from '../../lib/literaLogic';
import {
  downloadStudentF4Pdf,
  formatAttemptDateId,
  summarizeHonestyMetrics,
} from '../../lib/pdfReport';
import { getQuestionTypeMeta } from '../../lib/questionEval';
import type {
  Competency,
  MissionAttemptRecord,
  QuestionType,
  SchoolClass,
  StoredWorldQuest,
  StudentProgress,
  UserProfile,
} from '../../types/litera';

interface LiteracyReportViewProps {
  profile: UserProfile;
  progress: StudentProgress;
  competencies: Competency[];
  classes?: SchoolClass[];
  worldQuests: Record<string, StoredWorldQuest>;
  onStartWorldMission: (worldId: string) => void;
}

export function LiteracyReportView({
  profile,
  progress,
  competencies,
  classes = [],
  worldQuests,
  onStartWorldMission,
}: LiteracyReportViewProps) {
  const { branding } = useBranding();
  const displayComps = competencies.length > 0 ? competencies : INITIAL_COMPETENCIES;
  const report = buildLiteracyReport(LITERACY_STAGES, displayComps, progress.competencyScores);
  const className = classes.find((c) => c.id === profile.classId)?.name;

  const [attempts, setAttempts] = useState<MissionAttemptRecord[]>([]);
  const [loadingAttempts, setLoadingAttempts] = useState(true);
  const [expandedAttemptId, setExpandedAttemptId] = useState<string | null>(null);
  const [downloadingPdf, setDownloadingPdf] = useState(false);

  const [aiAdvice, setAiAdvice] = useState<string | null>(null);
  const [aiModel, setAiModel] = useState<string | null>(null);
  const [aiError, setAiError] = useState<string | null>(null);
  const [loadingAdvice, setLoadingAdvice] = useState(false);

  useEffect(() => {
    let active = true;
    setLoadingAttempts(true);
    fetchMissionAttempts(profile.role, profile.uid)
      .then((list) => {
        if (active) {
          // Untuk pratinjau admin/guru, tetap filter agar hanya riwayat akun sendiri yang tampil di sini
          setAttempts(list.filter((item) => item.uid === profile.uid));
        }
      })
      .finally(() => {
        if (active) setLoadingAttempts(false);
      });
    return () => {
      active = false;
    };
  }, [profile.uid, profile.role]);

  const honesty = summarizeHonestyMetrics(attempts);

  function handleDownloadF4Pdf() {
    setDownloadingPdf(true);
    try {
      downloadStudentF4Pdf({
        brandName: branding.brandName,
        brandSubtitle: branding.brandSubtitle,
        profile,
        className,
        progress,
        report,
        attempts,
      });
    } finally {
      setDownloadingPdf(false);
    }
  }

  async function handleGenerateAiAdvice() {
    setLoadingAdvice(true);
    setAiError(null);
    const summaryLines = report.entries.map(
      (e) =>
        `- ${e.code} (${e.label}): ${e.score !== null ? `${e.score}%` : 'belum diukur'} [target ${e.threshold}%, status: ${e.statusLabel}]`
    );
    const summary = [
      `Posisi tahap aktif: Tahap ${report.currentStageLevel} (${report.currentStageLabel})`,
      `Misi selesai: ${progress.completedQuestIds.length}`,
      `Bantuan Lyra digunakan: ${progress.aiHintsUsed} kali`,
      `Rincian tiap tahap:`,
      ...summaryLines,
    ].join('\n');

    const res = await requestLiteracyAdviceViaAi({
      studentName: profile.displayName,
      summary,
    });
    if (res.ok) {
      setAiAdvice(res.advice);
      setAiModel(res.model);
    } else {
      setAiError(res.error);
    }
    setLoadingAdvice(false);
  }

  return (
    <div className="space-y-6 animate-lq-fade">
      <header className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div className="space-y-1.5">
          <p className="text-xs font-medium tracking-[0.14em] uppercase text-cyan-300">
            Laporan Literasi Pengguna
          </p>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-slate-50">
            Analisis Tahapan & Saran Kemajuan
          </h1>
          <p className="text-sm text-slate-400 max-w-2xl">
            Memetakan posisi tahapan literasi {profile.displayName} secara terpisah dari XP atau
            Level permainan agar area yang perlu diperkuat langsung terlihat jelas.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 self-start sm:self-auto">
          <button
            type="button"
            onClick={handleDownloadF4Pdf}
            disabled={downloadingPdf}
            data-testid="download-f4-pdf-btn"
            className="inline-flex items-center gap-2 h-10 px-4 rounded-lg bg-cyan-500 hover:bg-cyan-400 disabled:opacity-60 text-xs font-semibold text-slate-950 cursor-pointer whitespace-nowrap"
          >
            {downloadingPdf ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <Download className="w-3.5 h-3.5" />
            )}
            Unduh PDF (F4)
          </button>
          <button
            type="button"
            onClick={handleGenerateAiAdvice}
            disabled={loadingAdvice}
            className="inline-flex items-center gap-2 h-10 px-4 rounded-lg bg-violet-600 hover:bg-violet-500 disabled:opacity-60 text-xs font-semibold text-white cursor-pointer whitespace-nowrap"
          >
            {loadingAdvice ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <Sparkles className="w-3.5 h-3.5" />
            )}
            Minta Saran AI
          </button>
        </div>
      </header>

      {/* KPI Ringkas Laporan */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="lq-panel p-4 space-y-1">
          <div className="flex items-center gap-1.5 text-xs text-cyan-300">
            <Target className="w-3.5 h-3.5" />
            Posisi Aktif
          </div>
          <p className="font-display text-2xl font-bold text-slate-50">
            Tahap {report.currentStageLevel}
          </p>
          <p className="text-[11px] text-slate-400 truncate">
            {report.entries[report.currentStageLevel - 1]?.shortLabel}
          </p>
        </div>
        <div className="lq-panel p-4 space-y-1">
          <div className="flex items-center gap-1.5 text-xs text-emerald-300">
            <CheckCircle2 className="w-3.5 h-3.5" />
            Tahap Tercapai
          </div>
          <p className="font-mono text-2xl font-bold text-slate-50 tabular-nums">
            {report.masteredCount}/6
          </p>
          <p className="text-[11px] text-slate-400">Memenuhi target</p>
        </div>
        <div className="lq-panel p-4 space-y-1">
          <div className="flex items-center gap-1.5 text-xs text-amber-300">
            <AlertTriangle className="w-3.5 h-3.5" />
            Perlu Penguatan
          </div>
          <p className="font-mono text-2xl font-bold text-slate-50 tabular-nums">
            {report.weakStages.length}
          </p>
          <p className="text-[11px] text-slate-400">Di bawah target</p>
        </div>
        <div className="lq-panel p-4 space-y-1">
          <div className="flex items-center gap-1.5 text-xs text-violet-300">
            <BookOpen className="w-3.5 h-3.5" />
            Misi & Bantuan
          </div>
          <p className="font-mono text-2xl font-bold text-slate-50 tabular-nums">
            {progress.completedQuestIds.length}
          </p>
          <p className="text-[11px] text-slate-400">
            Petunjuk LYRA: {progress.aiHintsUsed}×
          </p>
        </div>
      </div>

      {/* Ringkasan Kejujuran Percobaan & Anti-Cheating */}
      <section className="lq-panel p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="font-display text-lg font-semibold text-slate-50 inline-flex items-center gap-2">
              <ShieldCheck className="w-5 h-5 text-emerald-300" />
              Ringkasan Kejujuran Percobaan & Fokus
            </h2>
            <p className="text-xs text-slate-400 mt-0.5">
              Skor dihitung jujur berdasarkan jumlah percobaan per soal (1× benar = 100 · 2× = 75 ·
              3× = 55 · ≥4× = 40).
            </p>
          </div>
          {honesty.avgHonestyScore !== null && (
            <span className="font-mono text-sm font-bold text-cyan-300 bg-cyan-950/60 border border-cyan-500/35 px-3 py-1.5 rounded-lg">
              Rata-rata Skor Jujur: {honesty.avgHonestyScore}%
            </span>
          )}
        </div>

        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
          <div className="rounded-xl bg-emerald-950/35 border border-emerald-500/30 p-3.5">
            <p className="text-emerald-200/85">Benar 1× Percobaan</p>
            <p className="font-mono text-xl font-bold text-emerald-300 mt-1 tabular-nums">
              {honesty.firstTryTotal}
            </p>
            <p className="text-[11px] text-slate-400 mt-0.5">
              {honesty.firstTryPercent !== null
                ? `${honesty.firstTryPercent}% dari ${honesty.totalSteps} soal`
                : 'Belum ada riwayat'}
            </p>
          </div>
          <div className="rounded-xl bg-amber-950/35 border border-amber-500/30 p-3.5">
            <p className="text-amber-200/85">Perlu &gt;1× Percobaan</p>
            <p className="font-mono text-xl font-bold text-amber-300 mt-1 tabular-nums">
              {honesty.multiTryTotal}
            </p>
            <p className="text-[11px] text-slate-400 mt-0.5">Mendapat pengurangan skor</p>
          </div>
          <div className="rounded-xl bg-[#0B1221]/80 border border-slate-700/60 p-3.5">
            <p className="text-slate-300">Total Percobaan</p>
            <p className="font-mono text-xl font-bold text-slate-100 mt-1 tabular-nums">
              {honesty.totalAttemptsCount}×
            </p>
            <p className="text-[11px] text-slate-400 mt-0.5">
              Dari {honesty.totalMissions} misi tercatat
            </p>
          </div>
          <div
            className={`rounded-xl border p-3.5 ${
              honesty.totalWarnings > 0
                ? 'bg-red-950/35 border-red-500/40'
                : 'bg-[#0B1221]/80 border-slate-700/60'
            }`}
          >
            <p
              className={`inline-flex items-center gap-1 ${
                honesty.totalWarnings > 0 ? 'text-red-200' : 'text-slate-300'
              }`}
            >
              {honesty.totalWarnings > 0 ? (
                <ShieldAlert className="w-3.5 h-3.5 text-red-300" />
              ) : (
                <ShieldCheck className="w-3.5 h-3.5 text-emerald-300" />
              )}
              Peringatan Anti-Cheat
            </p>
            <p
              className={`font-mono text-xl font-bold mt-1 tabular-nums ${
                honesty.totalWarnings > 0 ? 'text-red-300' : 'text-emerald-300'
              }`}
            >
              {honesty.totalWarnings}×
            </p>
            <p className="text-[11px] text-slate-400 mt-0.5">
              {honesty.lockedCount > 0
                ? `${honesty.lockedCount}× sesi sempat terkunci`
                : 'Tidak ada penguncian'}
            </p>
          </div>
        </div>
      </section>

      {/* Saran Analisis AI */}
      {(aiAdvice || aiError) && (
        <section className="lq-panel p-5 border-violet-400/40 space-y-2.5">
          <div className="flex items-center gap-2 text-xs font-semibold text-violet-200">
            <Sparkles className="w-4 h-4 text-violet-300" />
            {aiAdvice
              ? `Analisis & Saran Personal (${aiModel || 'gemini-3.5-flash-lite'})`
              : 'Status Analisis AI'}
          </div>
          {aiAdvice ? (
            <div className="text-sm text-slate-200 leading-relaxed whitespace-pre-line">
              {aiAdvice}
            </div>
          ) : (
            <p className="text-xs text-amber-200">{aiError}</p>
          )}
        </section>
      )}

      {/* Rekomendasi Utama */}
      <section className="lq-panel p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-1.5">
          <div className="flex items-center gap-2 text-xs font-semibold text-cyan-300">
            <TrendingUp className="w-4 h-4" />
            Rekomendasi Kemajuan Utama
          </div>
          <p className="text-sm text-slate-100 leading-relaxed max-w-3xl">
            {report.primaryRecommendation}
          </p>
        </div>
        {(report.weakStages[0]?.worldId || report.unmeasuredStages[0]?.worldId) && (
          <button
            type="button"
            onClick={() =>
              onStartWorldMission(
                report.weakStages[0]?.worldId || report.unmeasuredStages[0]?.worldId || 'world-1'
              )
            }
            className="inline-flex items-center gap-1.5 h-10 px-4 rounded-lg bg-cyan-500 hover:bg-cyan-400 text-slate-950 text-xs font-semibold cursor-pointer whitespace-nowrap shrink-0"
          >
            Latih Tahap Ini
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        )}
      </section>

      {/* Area Lemah vs Area Kuat */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <section className="lq-panel p-5 space-y-4">
          <h2 className="font-display text-lg font-semibold text-amber-200">
            Tahapan yang Perlu Diperkuat
          </h2>
          {report.weakStages.length === 0 ? (
            <p className="text-xs text-slate-400 leading-relaxed">
              {report.measuredCount === 0
                ? 'Belum ada data misi yang selesai. Mainkan Misi 1 di Dunia 1 agar sistem dapat mendeteksi kekuatan dan area yang perlu dilatih.'
                : 'Belum ada tahap di bawah target! Lanjutkan ke tahap berikutnya yang belum diukur.'}
            </p>
          ) : (
            <div className="space-y-3">
              {report.weakStages.map((stage) => (
                <div
                  key={stage.competencyId}
                  className="rounded-xl bg-amber-950/35 border border-amber-500/35 p-4 space-y-2"
                >
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-sm font-semibold text-slate-100">{stage.label}</p>
                    <span className="font-mono text-xs text-amber-300 tabular-nums">
                      {stage.score}% / {stage.threshold}%
                    </span>
                  </div>
                  <p className="text-xs text-amber-100/90 leading-relaxed">{stage.adviceTip}</p>
                  {(stage.worldId === 'world-1' || Boolean(worldQuests[stage.worldId])) && (
                    <button
                      type="button"
                      onClick={() => onStartWorldMission(stage.worldId)}
                      className="text-xs font-semibold text-cyan-300 hover:text-cyan-200 inline-flex items-center gap-1 cursor-pointer pt-1"
                    >
                      Ulangi misi dunia ini <ArrowRight className="w-3 h-3" />
                    </button>
                  )}
                </div>
              ))}
            </div>
          )}
        </section>

        <section className="lq-panel p-5 space-y-4">
          <h2 className="font-display text-lg font-semibold text-emerald-200">
            Tahapan yang Sudah Kuat
          </h2>
          {report.strongStages.length === 0 ? (
            <p className="text-xs text-slate-400 leading-relaxed">
              Selesaikan misi pertama untuk mulai mencatat tahapan literasi yang sudah kamu kuasai.
            </p>
          ) : (
            <div className="space-y-3">
              {report.strongStages.map((stage) => (
                <div
                  key={stage.competencyId}
                  className="rounded-xl bg-emerald-950/30 border border-emerald-500/30 p-4 flex items-center justify-between gap-3"
                >
                  <div>
                    <p className="text-sm font-semibold text-slate-100">{stage.label}</p>
                    <p className="text-xs text-emerald-200/80 mt-0.5">
                      Sudah mencapai ambang target ({stage.threshold}%)
                    </p>
                  </div>
                  <span className="font-mono text-sm font-bold text-emerald-300 tabular-nums">
                    {stage.score}%
                  </span>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>

      {/* Rincian Lengkap 6 Tahapan */}
      <section className="lq-panel p-5 sm:p-6 space-y-4">
        <h2 className="font-display text-lg font-semibold text-slate-50">
          Rincian Skor & Saran Tiap Tahap (1–6)
        </h2>
        <div className="space-y-3.5">
          {report.entries.map((stage) => {
            const pct = stage.score ?? 0;
            const playable = stage.worldId === 'world-1' || Boolean(worldQuests[stage.worldId]);
            return (
              <div
                key={stage.level}
                className="rounded-xl bg-[#0B1221]/70 border border-slate-700/50 p-4 space-y-2.5"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <p className="text-xs font-mono text-cyan-300">
                      {stage.code} · {stage.statusLabel}
                      {stage.level === report.currentStageLevel ? ' · Posisi Saat Ini' : ''}
                    </p>
                    <h3 className="text-sm font-semibold text-slate-100">{stage.label}</h3>
                  </div>
                  <div className="flex items-center gap-3">
                    <span className="font-mono text-sm text-slate-100 tabular-nums">
                      {stage.score !== null ? `${stage.score}%` : 'Belum diukur'}
                    </span>
                    {playable && (
                      <button
                        type="button"
                        onClick={() => onStartWorldMission(stage.worldId)}
                        className="h-8 px-3 rounded-lg border border-cyan-400/50 text-xs font-medium text-cyan-200 hover:bg-cyan-950/50 cursor-pointer whitespace-nowrap"
                      >
                        Buka Misi
                      </button>
                    )}
                  </div>
                </div>
                <div className="h-2 rounded-full bg-slate-800 overflow-hidden">
                  <div
                    className={`h-full rounded-full transition-all duration-500 ${
                      stage.status === 'tercapai'
                        ? 'bg-emerald-400'
                        : stage.status === 'berkembang'
                          ? 'bg-blue-400'
                          : stage.status === 'perlu_bimbingan'
                            ? 'bg-amber-400'
                            : 'bg-slate-600'
                    }`}
                    style={{ width: `${pct}%` }}
                  />
                </div>
                <p className="text-xs text-slate-400 leading-relaxed">
                  Saran: {stage.adviceTip} (Target: {stage.threshold}%)
                </p>
              </div>
            );
          })}
        </div>
      </section>

      {/* Riwayat Misi & Kejujuran Percobaan */}
      <section className="lq-panel p-5 sm:p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="font-display text-lg font-semibold text-slate-50">
              Riwayat Misi & Kejujuran Percobaan
            </h2>
            <p className="text-xs text-slate-400 mt-0.5">
              Setiap misi mencatat berapa kali soal dijawab hingga benar beserta peringatan fokus.
            </p>
          </div>
          <button
            type="button"
            onClick={handleDownloadF4Pdf}
            className="inline-flex items-center gap-1.5 h-8 px-3 rounded-lg border border-cyan-400/50 text-xs font-medium text-cyan-200 hover:bg-cyan-950/50 cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            Cetak PDF F4
          </button>
        </div>

        {loadingAttempts ? (
          <p className="text-xs text-slate-400 inline-flex items-center gap-2">
            <Loader2 className="w-3.5 h-3.5 animate-spin text-cyan-300" />
            Memuat riwayat percobaan...
          </p>
        ) : attempts.length === 0 ? (
          <p className="text-xs text-slate-400 rounded-xl bg-[#0B1221]/60 border border-slate-700/50 p-4">
            Belum ada riwayat misi yang tercatat setelah sistem penilaian berbasis jumlah percobaan
            diaktifkan. Selesaikan satu misi untuk melihat rinciannya di sini dan di laporan PDF F4.
          </p>
        ) : (
          <div className="space-y-3">
            {attempts.map((att, idx) => {
              const rowId = att.id || `${att.questId}-${idx}`;
              const expanded = expandedAttemptId === rowId;
              return (
                <div
                  key={rowId}
                  className="rounded-xl bg-[#0B1221]/70 border border-slate-700/55 overflow-hidden"
                >
                  <button
                    type="button"
                    onClick={() => setExpandedAttemptId(expanded ? null : rowId)}
                    className="w-full p-4 text-left flex flex-wrap items-center justify-between gap-3 hover:bg-slate-800/35 cursor-pointer"
                  >
                    <div className="space-y-0.5 min-w-0">
                      <p className="text-sm font-semibold text-slate-100 truncate">
                        {att.questTitle}
                      </p>
                      <p className="text-[11px] text-slate-400">
                        {formatAttemptDateId(att.createdAt)} · {att.totalSteps} tantangan · Total{' '}
                        {att.totalAttempts}× percobaan
                      </p>
                    </div>
                    <div className="flex flex-wrap items-center gap-2.5 text-xs">
                      <span className="font-mono font-bold text-emerald-300 bg-emerald-950/50 border border-emerald-500/35 px-2.5 py-1 rounded-lg">
                        {att.firstTryCorrectCount} benar 1×
                      </span>
                      <span className="font-mono font-bold text-amber-300 bg-amber-950/50 border border-amber-500/35 px-2.5 py-1 rounded-lg">
                        {att.multiTryCount} &gt;1×
                      </span>
                      <span
                        className={`font-mono font-semibold px-2.5 py-1 rounded-lg border ${
                          att.tabWarnings > 0
                            ? 'text-red-300 bg-red-950/50 border-red-500/35'
                            : 'text-slate-300 bg-slate-900/70 border-slate-700/60'
                        }`}
                      >
                        {att.tabWarnings}× fokus
                      </span>
                      <span className="font-mono text-sm font-bold text-cyan-300 w-12 text-right tabular-nums">
                        {att.masteryScore}%
                      </span>
                      {expanded ? (
                        <ChevronUp className="w-4 h-4 text-slate-400" />
                      ) : (
                        <ChevronDown className="w-4 h-4 text-slate-400" />
                      )}
                    </div>
                  </button>

                  {expanded && Array.isArray(att.stepDetails) && att.stepDetails.length > 0 && (
                    <div className="px-4 pb-4 pt-2 border-t border-slate-800/80 overflow-x-auto">
                      <table className="w-full text-left text-xs">
                        <thead>
                          <tr className="text-slate-400 border-b border-slate-800">
                            <th className="py-1.5 pr-3 font-medium">Tahap</th>
                            <th className="py-1.5 pr-3 font-medium">Model Soal</th>
                            <th className="py-1.5 pr-3 font-medium text-center">Percobaan</th>
                            <th className="py-1.5 font-medium text-right">Skor Tahap</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-800/60">
                          {att.stepDetails.map((sd) => (
                            <tr key={sd.stageNumber}>
                              <td className="py-1.5 pr-3 text-slate-200 font-medium">
                                Tahap {sd.stageNumber} — {sd.title}
                              </td>
                              <td className="py-1.5 pr-3 text-slate-400">
                                {getQuestionTypeMeta(sd.questionType as QuestionType).shortLabel}
                              </td>
                              <td className="py-1.5 pr-3 text-center font-mono text-slate-100">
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
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
