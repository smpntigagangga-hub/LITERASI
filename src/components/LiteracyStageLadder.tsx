/**
 * Tangga Tahapan Literasi (Level 1–6) yang jelas dan visual agar siswa selalu tahu
 * sedang berada di tahap mana, tahap yang sudah selesai, serta tahap yang masih terkunci.
 */
import { ArrowRight, CheckCircle2, Compass, Lock, Target } from 'lucide-react';
import { INITIAL_COMPETENCIES, LITERACY_STAGES } from '../data/worldCatalog';
import { buildLiteracyReport } from '../lib/literaLogic';
import type { Competency } from '../types/litera';

interface LiteracyStageLadderProps {
  competencies: Competency[];
  scores: Record<string, number>;
  collectionTitle?: string;
  currentStageOrder?: number;
  completedOrders?: number[];
  unlockedOrders?: number[];
  compact?: boolean;
  onSelectWorldOrder?: (order: number) => void;
  onOpenReport?: () => void;
}

export function LiteracyStageLadder({
  competencies,
  scores,
  collectionTitle,
  currentStageOrder,
  completedOrders,
  unlockedOrders,
  compact = false,
  onSelectWorldOrder,
  onOpenReport,
}: LiteracyStageLadderProps) {
  const displayComps = competencies.length > 0 ? competencies : INITIAL_COMPETENCIES;
  const report = buildLiteracyReport(LITERACY_STAGES, displayComps, scores);
  const activeLevel = currentStageOrder ?? report.currentStageLevel;
  const activeMeta =
    LITERACY_STAGES.find((s) => s.level === activeLevel) || LITERACY_STAGES[0];

  return (
    <section className="lq-panel p-5 sm:p-6 space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2 text-xs font-medium text-cyan-300">
            <Compass className="w-4 h-4" />
            <span>
              Tahapan Literasi · Level {activeLevel} dari 6
              {collectionTitle ? ` · ${collectionTitle}` : ''}
            </span>
          </div>
          <h2 className="font-display text-lg sm:text-xl font-semibold text-slate-50">
            {activeMeta.label}
          </h2>
          {!compact && (
            <p className="text-xs text-slate-400 max-w-2xl leading-relaxed">
              Selesaikan setiap tahap secara berurutan untuk membuka tahap berikutnya.{' '}
              {report.primaryRecommendation}
            </p>
          )}
        </div>
        {onOpenReport && (
          <button
            type="button"
            onClick={onOpenReport}
            className="inline-flex items-center gap-1.5 h-9 px-3.5 rounded-lg border border-cyan-400/45 hover:bg-cyan-950/40 text-xs font-semibold text-cyan-200 transition-colors cursor-pointer whitespace-nowrap self-start sm:self-auto"
          >
            Lihat Laporan Lengkap
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        )}
      </div>

      {/* Tangga 6 Tahap Berurutan */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5">
        {report.entries.map((stage) => {
          const isCompleted = completedOrders
            ? completedOrders.includes(stage.level)
            : stage.status === 'tercapai';
          const isUnlocked = unlockedOrders
            ? unlockedOrders.includes(stage.level)
            : true;
          const isCurrent = stage.level === activeLevel && !isCompleted;
          const isWeak = stage.score !== null && stage.score < stage.threshold && isUnlocked;

          return (
            <button
              key={stage.level}
              type="button"
              onClick={() => onSelectWorldOrder?.(stage.level)}
              className={`rounded-xl border p-3 text-left transition-all flex flex-col justify-between gap-2.5 cursor-pointer ${
                isCurrent
                  ? 'bg-blue-600/20 border-cyan-400/75 ring-1 ring-cyan-400/40'
                  : isCompleted
                    ? 'bg-emerald-950/35 border-emerald-500/40 hover:border-emerald-400/70'
                    : isWeak
                      ? 'bg-amber-950/35 border-amber-500/40 hover:border-amber-400/70'
                      : isUnlocked
                        ? 'bg-[#0B1221]/65 border-slate-700/50 hover:border-slate-500'
                        : 'bg-[#0B1221]/40 border-slate-800/80 opacity-65'
              }`}
            >
              <div className="flex items-center justify-between gap-1">
                <span className="text-[11px] font-mono text-slate-300">{stage.code}</span>
                {isCompleted ? (
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                ) : isCurrent ? (
                  <Target className="w-3.5 h-3.5 text-cyan-300 shrink-0" />
                ) : !isUnlocked ? (
                  <Lock className="w-3.5 h-3.5 text-slate-500 shrink-0" />
                ) : (
                  <Target className="w-3.5 h-3.5 text-slate-500 shrink-0" />
                )}
              </div>

              <div>
                <p className="text-xs font-semibold text-slate-100 leading-tight">
                  {stage.shortLabel}
                </p>
                <p
                  className={`text-[11px] mt-1 font-mono tabular-nums ${
                    isCompleted
                      ? 'text-emerald-300'
                      : isWeak
                        ? 'text-amber-300'
                        : isCurrent
                          ? 'text-cyan-300'
                          : 'text-slate-500'
                  }`}
                >
                  {isCompleted
                    ? stage.score !== null
                      ? `Selesai · ${stage.score}%`
                      : 'Selesai'
                    : isCurrent
                      ? 'Tahap Aktif'
                      : !isUnlocked
                        ? 'Terkunci'
                        : stage.score !== null
                          ? `${stage.score}%`
                          : 'Terbuka'}
                </p>
              </div>
            </button>
          );
        })}
      </div>
    </section>
  );
}
