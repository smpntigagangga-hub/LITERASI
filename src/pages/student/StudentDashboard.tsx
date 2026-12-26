/**
 * Dashboard utama Penjelajah (SISWA).
 * Memisahkan secara tegas indikator gamifikasi (XP, Koin, Level, Streak, Kristal)
 * dari skor penguasaan kompetensi literasi.
 */
import {
  ArrowRight,
  BookOpen,
  Coins,
  Compass,
  Flame,
  Sparkles,
  Target,
  Zap,
} from 'lucide-react';
import { LiteracyStageLadder } from '../../components/LiteracyStageLadder';
import { CrystalSocket } from '../../components/LiteraEmblem';
import { getReadingLengthSpec } from '../../data/textTypeCatalog';
import {
  INITIAL_COMPETENCIES,
  INITIAL_WORLDS,
  LQ_ASSETS,
  WORLD_VISUALS,
  getStageByWorldOrder,
} from '../../data/worldCatalog';
import {
  buildGamificationSummary,
  evaluateCompetencyMastery,
  getCompetencyStatusLabel,
  getRecommendedFocusCompetency,
  getStudentActiveStageWorld,
  isWorldCompletedByStudent,
  isWorldUnlockedStrictly,
} from '../../lib/literaLogic';
import type {
  Competency,
  LyraStatus,
  SchoolClass,
  StoredWorldQuest,
  StudentNavTab,
  StudentProgress,
  UserProfile,
  UserRole,
  WorldConfig,
} from '../../types/litera';

interface StudentDashboardProps {
  profile: UserProfile;
  progress: StudentProgress;
  worlds: WorldConfig[];
  collectionTitle: string;
  isGenreCollection: boolean;
  worldQuests: Record<string, StoredWorldQuest>;
  competencies: Competency[];
  classes: SchoolClass[];
  lyraStatus: LyraStatus | null;
  role: UserRole;
  onNavigate: (tab: StudentNavTab) => void;
  onStartWorldMission: (world: WorldConfig) => void;
  onOpenWorldDetail: (world: WorldConfig) => void;
}

const AVATAR_RING: Record<string, string> = {
  cyan: 'from-cyan-400 to-blue-600',
  violet: 'from-violet-400 to-indigo-600',
  gold: 'from-amber-300 to-yellow-600',
  emerald: 'from-emerald-400 to-teal-600',
};

export function StudentDashboard({
  profile,
  progress,
  worlds,
  collectionTitle,
  isGenreCollection,
  worldQuests,
  competencies,
  classes,
  lyraStatus,
  role,
  onNavigate,
  onStartWorldMission,
  onOpenWorldDetail,
}: StudentDashboardProps) {
  const displayWorlds = (worlds.length > 0 ? worlds : INITIAL_WORLDS)
    .slice()
    .sort((a, b) => a.order - b.order);
  const displayComps = competencies.length > 0 ? competencies : INITIAL_COMPETENCIES;
  const gamification = buildGamificationSummary(progress);
  const activeWorld =
    getStudentActiveStageWorld(displayWorlds, progress.completedQuestIds, worldQuests) ||
    displayWorlds[0];
  const activeWorldCompleted = isWorldCompletedByStudent(
    activeWorld.id,
    progress.completedQuestIds,
    worldQuests
  );
  const completedOrders = displayWorlds
    .filter((w) => isWorldCompletedByStudent(w.id, progress.completedQuestIds, worldQuests))
    .map((w) => w.order);
  const unlockedOrders = displayWorlds
    .filter((w) =>
      isWorldUnlockedStrictly(w, displayWorlds, progress.completedQuestIds, worldQuests, role)
    )
    .map((w) => w.order);
  const activeLengthSpec = getReadingLengthSpec(activeWorld.order);
  const activeMeta = WORLD_VISUALS[`world-${activeWorld.order}`] || WORLD_VISUALS['world-1'];
  const focusComp = getRecommendedFocusCompetency(displayComps, progress.competencyScores);
  const className = classes.find((c) => c.id === profile.classId)?.name;

  return (
    <div className="space-y-6 animate-lq-fade">
      {/* Header Penjelajah */}
      <section className="lq-panel p-5 sm:p-7 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
        <div className="flex items-center gap-4 min-w-0">
          <div
            className={`w-14 h-14 sm:w-16 sm:h-16 rounded-2xl bg-gradient-to-br ${AVATAR_RING[profile.avatarTheme || 'cyan']} p-0.5 shrink-0`}
          >
            <div className="w-full h-full rounded-[14px] bg-[#0B1221] flex items-center justify-center overflow-hidden">
              {profile.photoURL ? (
                <img
                  src={profile.photoURL}
                  alt={profile.displayName}
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover"
                />
              ) : (
                <span className="font-display text-xl font-bold text-slate-100">
                  {profile.displayName.charAt(0).toUpperCase()}
                </span>
              )}
            </div>
          </div>

          <div className="min-w-0 space-y-1">
            <p className="text-xs text-cyan-300 font-medium">
              Level {gamification.level} · {gamification.title}
            </p>
            <h1 className="font-display text-2xl sm:text-3xl font-bold text-slate-50 truncate">
              {profile.displayName}
            </h1>
            <p className="text-xs text-slate-400">
              {profile.schoolName || 'Sekolah belum diisi'} · Kelas {profile.gradeLevel || 'VII'}
              {className ? ` (${className})` : ''}
            </p>
          </div>
        </div>

        {/* Statistik gamifikasi ringkas */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 lg:gap-4 shrink-0">
          <div className="rounded-xl bg-[#0B1221]/70 border border-slate-700/50 px-3.5 py-2.5">
            <div className="flex items-center gap-1.5 text-xs text-slate-400">
              <Zap className="w-3.5 h-3.5 text-blue-400" />
              XP
            </div>
            <p className="font-mono text-lg font-semibold text-slate-50 mt-0.5 tabular-nums">
              {progress.xp}
            </p>
          </div>
          <div className="rounded-xl bg-[#0B1221]/70 border border-slate-700/50 px-3.5 py-2.5">
            <div className="flex items-center gap-1.5 text-xs text-slate-400">
              <Coins className="w-3.5 h-3.5 text-amber-400" />
              Coins
            </div>
            <p className="font-mono text-lg font-semibold text-slate-50 mt-0.5 tabular-nums">
              {gamification.coins}
            </p>
          </div>
          <div className="rounded-xl bg-[#0B1221]/70 border border-slate-700/50 px-3.5 py-2.5">
            <div className="flex items-center gap-1.5 text-xs text-slate-400">
              <Flame className="w-3.5 h-3.5 text-orange-400" />
              Streak
            </div>
            <p className="font-mono text-lg font-semibold text-slate-50 mt-0.5 tabular-nums">
              {gamification.streak}
            </p>
          </div>
          <div className="rounded-xl bg-[#0B1221]/70 border border-slate-700/50 px-3.5 py-2.5">
            <div className="flex items-center gap-1.5 text-xs text-slate-400">
              <Sparkles className="w-3.5 h-3.5 text-cyan-400" />
              Kristal
            </div>
            <p className="font-mono text-lg font-semibold text-slate-50 mt-0.5 tabular-nums">
              {gamification.crystalsCount}/6
            </p>
          </div>
        </div>
      </section>

      {/* Bar XP menuju level berikutnya */}
      <div className="lq-panel-subtle px-5 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-2 text-xs text-slate-300">
          <span className="font-medium text-slate-100">Kemajuan Eksplorasi</span>
          <span className="text-slate-500">·</span>
          <span>{gamification.xpToNextLevel} XP menuju Level {gamification.level + 1}</span>
        </div>
        <div className="flex-1 max-w-sm h-2 rounded-full bg-slate-800 overflow-hidden">
          <div
            className="h-full rounded-full bg-gradient-to-r from-cyan-400 via-blue-500 to-violet-500 transition-all duration-500"
            style={{ width: `${Math.max(4, gamification.progressPercent)}%` }}
          />
        </div>
      </div>

      {/* Tangga Tahapan Literasi (Posisi Siswa Level 1–6) */}
      <LiteracyStageLadder
        competencies={displayComps}
        scores={progress.competencyScores}
        collectionTitle={collectionTitle}
        currentStageOrder={activeWorld.order}
        completedOrders={completedOrders}
        unlockedOrders={unlockedOrders}
        onSelectWorldOrder={(order) => {
          const found = displayWorlds.find((w) => w.order === order);
          if (found) onOpenWorldDetail(found);
        }}
        onOpenReport={() => onNavigate('report')}
      />

      {/* Grid Utama: Dunia Aktif + LYRA */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Dunia Aktif */}
        <article className="lg:col-span-7 lq-panel overflow-hidden flex flex-col">
          <div className="relative h-48 sm:h-56 overflow-hidden">
            {(activeWorld.imageUrl || activeMeta.image) ? (
              <img
                src={activeWorld.imageUrl || activeMeta.image}
                alt={activeWorld.nameId}
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover"
              />
            ) : (
              <div className={`w-full h-full bg-gradient-to-br ${activeMeta.gradient}`} />
            )}
            <div
              className="absolute inset-0"
              style={{
                background:
                  'linear-gradient(180deg, rgba(11,18,33,0.18) 0%, rgba(17,28,52,0.94) 100%)',
              }}
            />
            <div className="absolute bottom-4 left-5 right-5 flex items-end justify-between gap-4">
              <div>
                <p className="text-xs font-medium text-cyan-300">
                  {collectionTitle} · Level {activeWorld.order} ({activeLengthSpec.minWords}–
                  {activeLengthSpec.maxWords} kata)
                </p>
                <h2 className="font-display text-2xl font-bold text-slate-50 mt-0.5">
                  {isGenreCollection ? activeWorld.nameId : activeWorld.nameEn}
                </h2>
                <p className="text-xs text-slate-300">
                  {isGenreCollection
                    ? activeWorld.literacyLevel || getStageByWorldOrder(activeWorld.order).label
                    : activeWorld.nameId}
                </p>
              </div>
              <CrystalSocket
                active={activeWorldCompleted}
                colorHex={activeMeta.accentHex}
                label={activeWorld.crystalName}
                size={40}
              />
            </div>
          </div>

          <div className="p-5 sm:p-6 flex-1 flex flex-col justify-between gap-5">
            <p className="text-sm text-slate-300 leading-relaxed">{activeWorld.introStory}</p>
            <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-slate-700/40">
              <span className="text-xs text-slate-400">
                Panjang Bacaan: {activeLengthSpec.label} · {activeWorld.crystalName}
              </span>
              <div className="flex flex-wrap items-center gap-2.5">
                <button
                  type="button"
                  onClick={() => onStartWorldMission(activeWorld)}
                  data-testid="dashboard-start-mission"
                  className="inline-flex items-center gap-1.5 h-10 px-4 rounded-lg bg-cyan-500 hover:bg-cyan-400 text-slate-950 text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap"
                >
                  <Sparkles className="w-3.5 h-3.5" />
                  {activeWorldCompleted
                    ? `Mainkan Ulang Level ${activeWorld.order}`
                    : `Mulai Misi Level ${activeWorld.order}`}
                </button>
                <button
                  type="button"
                  onClick={() => onOpenWorldDetail(activeWorld)}
                  className="h-10 px-4 rounded-lg border border-slate-600/80 hover:border-cyan-400/60 text-slate-200 text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap"
                >
                  Lihat Dunia
                </button>
                <button
                  type="button"
                  onClick={() => onNavigate('worlds')}
                  className="inline-flex items-center gap-1.5 h-10 px-4 rounded-lg bg-blue-600 hover:bg-blue-500 text-white text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap"
                >
                  <Compass className="w-3.5 h-3.5" />
                  Peta 6 Dunia
                </button>
              </div>
            </div>
          </div>
        </article>

        {/* Pendamping LYRA */}
        <aside className="lg:col-span-5 lq-panel p-5 sm:p-6 flex flex-col justify-between gap-5">
          <div className="flex items-start gap-4">
            <img
              src={LQ_ASSETS.lyraOrb}
              alt="LYRA — The Wisdom Guide"
              referrerPolicy="no-referrer"
              className="w-16 h-16 rounded-full object-cover border border-cyan-400/35 shrink-0 animate-lq-float"
            />
            <div className="space-y-1">
              <p className="text-xs font-medium text-cyan-300">LYRA · The Wisdom Guide</p>
              <h2 className="font-display text-lg font-semibold text-slate-50">
                Pendamping Berpikir Kritis
              </h2>
              <p className="text-xs text-slate-400 leading-relaxed">
                Memberi petunjuk bertingkat agar kamu menemukan bukti sendiri tanpa membocorkan jawaban.
              </p>
            </div>
          </div>

          <div className="rounded-xl bg-[#0B1221]/80 border border-slate-700/60 p-4 space-y-2">
            <p className="text-xs font-medium text-slate-200">
              Status Koneksi AI:{' '}
              <span className={lyraStatus?.configured ? 'text-emerald-300' : 'text-amber-300'}>
                {lyraStatus === null
                  ? 'Memeriksa backend...'
                  : lyraStatus.configured
                    ? 'Aktif (DeepSeek)'
                    : 'Belum Dikonfigurasi'}
              </span>
            </p>
            <p className="text-xs text-slate-400 leading-relaxed">
              {lyraStatus?.message ||
                'Memeriksa status kunci DeepSeek di server backend tanpa membocorkan kredensial.'}
            </p>
          </div>

          <div className="flex items-center justify-between gap-3">
            <span className="text-xs text-slate-400">
              Petunjuk digunakan: <strong className="text-slate-200">{progress.aiHintsUsed}</strong>
            </span>
            <button
              type="button"
              onClick={() => onNavigate('lyra')}
              className="inline-flex items-center gap-1.5 h-10 px-4 rounded-lg bg-violet-600/90 hover:bg-violet-500 text-white text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap"
            >
              Buka Lyra
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </aside>
      </div>

      {/* Soket 6 Kristal */}
      <section className="lq-panel p-5 sm:p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="font-display text-lg font-semibold text-slate-50">
              Koleksi Enam Kristal Pengetahuan
            </h2>
            <p className="text-xs text-slate-400 mt-0.5">
              Setiap dunia yang dituntaskan menyalakan satu kristal utama di inventarimu.
            </p>
          </div>
          <span className="text-xs font-mono text-cyan-300 tabular-nums">
            {gamification.crystalsCount} dari 6 terkumpul
          </span>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
          {displayWorlds.map((world) => {
            const meta = WORLD_VISUALS[world.id] || WORLD_VISUALS['world-1'];
            const collected = progress.crystalsFound.includes(world.id);
            return (
              <button
                key={world.id}
                type="button"
                onClick={() => onOpenWorldDetail(world)}
                className="rounded-xl bg-[#0B1221]/70 hover:bg-[#13203d] border border-slate-700/50 hover:border-cyan-400/40 p-3 flex flex-col items-center text-center gap-2 transition-colors cursor-pointer"
              >
                <CrystalSocket
                  active={collected}
                  colorHex={meta.accentHex}
                  label={world.crystalName}
                  size={34}
                />
                <div>
                  <p className="text-xs font-medium text-slate-100 leading-tight">
                    {world.nameId}
                  </p>
                  <p className="text-[11px] text-slate-400 mt-0.5">
                    {collected ? 'Terkumpul' : `Dunia ${world.order}`}
                  </p>
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {/* Profil Kompetensi Literasi (TERPISAH dari XP/Coins) */}
      <section className="lq-panel p-5 sm:p-6 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
          <div className="space-y-1">
            <div className="flex items-center gap-2 text-xs font-medium text-amber-300">
              <BookOpen className="w-3.5 h-3.5" />
              Pemetaan Kompetensi Literasi
            </div>
            <h2 className="font-display text-lg font-semibold text-slate-50">
              Penguasaan Membaca & Penalaran
            </h2>
            <p className="text-xs text-slate-400 max-w-2xl">
              Nilai kompetensi dihitung terpisah dari XP, Koin, maupun Level permainan. Pada fondasi
              Tahap 1 ini, skor masih kosong hingga misi diagnostik dan permainan Tahap 2–4 aktif.
            </p>
          </div>
          {focusComp && (
            <div className="flex items-center gap-2 text-xs text-cyan-200 shrink-0">
              <Target className="w-4 h-4 text-cyan-400" />
              Fokus awal: <strong className="font-semibold text-slate-100">{focusComp.name}</strong>
            </div>
          )}
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3.5">
          {displayComps.map((comp) => {
            const score = progress.competencyScores[comp.id];
            const status = evaluateCompetencyMastery(score, comp.masteryThreshold);
            const widthPct = typeof score === 'number' ? Math.min(100, Math.max(0, score)) : 0;

            return (
              <div
                key={comp.id}
                className="rounded-xl bg-[#0B1221]/65 border border-slate-700/50 p-4 space-y-2.5"
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="text-xs font-semibold text-slate-100">{comp.name}</p>
                    <p className="text-[11px] text-slate-400 mt-0.5 leading-snug">
                      {comp.description}
                    </p>
                  </div>
                  <span className="font-mono text-xs text-slate-300 shrink-0 tabular-nums">
                    {typeof score === 'number' ? `${score}%` : '—'}
                  </span>
                </div>
                <div className="h-1.5 rounded-full bg-slate-800 overflow-hidden">
                  <div
                    className={`h-full rounded-full ${
                      status === 'tercapai'
                        ? 'bg-emerald-400'
                        : status === 'berkembang'
                          ? 'bg-blue-400'
                          : status === 'perlu_bimbingan'
                            ? 'bg-amber-400'
                            : 'bg-slate-600'
                    }`}
                    style={{ width: `${widthPct}%` }}
                  />
                </div>
                <div className="flex items-center justify-between text-[11px] text-slate-400">
                  <span>{getCompetencyStatusLabel(status)}</span>
                  <span>Target {comp.masteryThreshold}%</span>
                </div>
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
}
