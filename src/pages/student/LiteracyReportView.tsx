/**
 * Halaman Laporan Literasi Pengguna — memetakan di tahap literasi mana pengguna
 * kuat maupun lemah, disertai saran kemajuan konkret dan analisis AI backend.
 */
import {
  AlertTriangle,
  ArrowRight,
  BookOpen,
  CheckCircle2,
  Loader2,
  Sparkles,
  Target,
  TrendingUp,
} from 'lucide-react';
import { useState } from 'react';
import { INITIAL_COMPETENCIES, LITERACY_STAGES } from '../../data/worldCatalog';
import { requestLiteracyAdviceViaAi } from '../../lib/aiQuestClient';
import { buildLiteracyReport } from '../../lib/literaLogic';
import type {
  Competency,
  StoredWorldQuest,
  StudentProgress,
  UserProfile,
} from '../../types/litera';

interface LiteracyReportViewProps {
  profile: UserProfile;
  progress: StudentProgress;
  competencies: Competency[];
  worldQuests: Record<string, StoredWorldQuest>;
  onStartWorldMission: (worldId: string) => void;
}

export function LiteracyReportView({
  profile,
  progress,
  competencies,
  worldQuests,
  onStartWorldMission,
}: LiteracyReportViewProps) {
  const displayComps = competencies.length > 0 ? competencies : INITIAL_COMPETENCIES;
  const report = buildLiteracyReport(LITERACY_STAGES, displayComps, progress.competencyScores);

  const [aiAdvice, setAiAdvice] = useState<string | null>(null);
  const [aiModel, setAiModel] = useState<string | null>(null);
  const [aiError, setAiError] = useState<string | null>(null);
  const [loadingAdvice, setLoadingAdvice] = useState(false);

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

        <button
          type="button"
          onClick={handleGenerateAiAdvice}
          disabled={loadingAdvice}
          className="inline-flex items-center gap-2 h-10 px-4 rounded-lg bg-violet-600 hover:bg-violet-500 disabled:opacity-60 text-xs font-semibold text-white cursor-pointer whitespace-nowrap self-start sm:self-auto"
        >
          {loadingAdvice ? (
            <Loader2 className="w-3.5 h-3.5 animate-spin" />
          ) : (
            <Sparkles className="w-3.5 h-3.5" />
          )}
          Minta Saran AI
        </button>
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
    </div>
  );
}
