/**
 * Peta 6 Dunia / 6 Level sesuai jenis teks yang DIPILIH oleh Admin.
 * Tahap 2–6 terkunci ketat sampai siswa menuntaskan tahap sebelumnya.
 * Fitur manual "Jadikan Wilayah Aktif" sudah dihapus — posisi aktif otomatis.
 */
import { CheckCircle2, Loader2, Lock, Sparkles, X } from 'lucide-react';
import { CrystalSocket } from '../../components/LiteraEmblem';
import { getReadingLengthSpec } from '../../data/textTypeCatalog';
import { WORLD_VISUALS, getStageByWorldOrder } from '../../data/worldCatalog';
import {
  getStudentActiveStageWorld,
  isWorldCompletedByStudent,
  isWorldUnlockedStrictly,
} from '../../lib/literaLogic';
import type { StoredWorldQuest, StudentProgress, UserRole, WorldConfig } from '../../types/litera';

interface WorldMapViewProps {
  worlds: WorldConfig[];
  collectionTitle: string;
  collectionDescription?: string;
  accentHex?: string;
  gradient?: string;
  worldQuests: Record<string, StoredWorldQuest>;
  progress: StudentProgress;
  role: UserRole;
  isGenreCollection: boolean;
  generatingWorldId?: string | null;
  missionError?: string | null;
  onStartMission: (world: WorldConfig) => void;
  selectedWorld: WorldConfig | null;
  onSelectWorld: (world: WorldConfig | null) => void;
}

function ProceduralWorldBackdrop({
  world,
  gradientOverride,
  accentOverride,
}: {
  world: WorldConfig;
  gradientOverride?: string;
  accentOverride?: string;
}) {
  const meta = WORLD_VISUALS[`world-${world.order}`] || WORLD_VISUALS['world-1'];
  const accentHex = accentOverride || meta.accentHex;
  const gradient = gradientOverride || meta.gradient;
  return (
    <div className={`relative w-full h-full bg-gradient-to-br ${gradient} overflow-hidden`}>
      <svg
        viewBox="0 0 320 200"
        className="w-full h-full opacity-55"
        preserveAspectRatio="xMidYMid slice"
        aria-hidden="true"
      >
        <circle cx="160" cy="96" r="68" stroke={accentHex} strokeOpacity="0.35" strokeWidth="1" fill="none" />
        <circle cx="160" cy="96" r="44" stroke={accentHex} strokeOpacity="0.45" strokeWidth="1.2" fill="none" />
        {world.order === 4 && (
          <path d="M132 180 L146 60 L160 40 L174 60 L188 180 Z" fill="#0B1221" fillOpacity="0.6" stroke={accentHex} strokeOpacity="0.65" strokeWidth="1.4" />
        )}
        {world.order === 5 && (
          <path d="M90 180 V95 L112 95 V110 H135 V78 H185 V110 H208 V95 H230 V180 Z" fill="#0B1221" fillOpacity="0.6" stroke={accentHex} strokeOpacity="0.65" strokeWidth="1.4" />
        )}
        {world.order === 6 && (
          <path d="M88 180 L108 115 L134 115 L160 48 L186 115 L212 115 L232 180 Z" fill="#0B1221" fillOpacity="0.6" stroke={accentHex} strokeOpacity="0.7" strokeWidth="1.5" />
        )}
        <circle cx="160" cy="70" r="3" fill={accentHex} />
        <circle cx="80" cy="54" r="1.8" fill="#F1F5F9" fillOpacity="0.6" />
        <circle cx="242" cy="48" r="2" fill="#F1F5F9" fillOpacity="0.5" />
        <circle cx="215" cy="142" r="1.5" fill="#F1F5F9" fillOpacity="0.4" />
      </svg>
    </div>
  );
}

export function WorldMapView({
  worlds,
  collectionTitle,
  collectionDescription,
  accentHex,
  gradient,
  worldQuests,
  progress,
  role,
  isGenreCollection,
  generatingWorldId,
  missionError,
  onStartMission,
  selectedWorld,
  onSelectWorld,
}: WorldMapViewProps) {
  const orderedWorlds = [...worlds].sort((a, b) => a.order - b.order);
  const autoActiveWorld = getStudentActiveStageWorld(
    orderedWorlds,
    progress.completedQuestIds,
    worldQuests
  );

  return (
    <div className="space-y-6 animate-lq-fade">
      <header className="space-y-1.5">
        <p className="text-xs font-medium tracking-[0.14em] uppercase text-cyan-300">
          Misi Aktif dari Admin · 6 Dunia Progresif
        </p>
        <h1 className="font-display text-2xl sm:text-3xl font-bold text-slate-50">
          {collectionTitle}
        </h1>
        <p className="text-sm text-slate-400 max-w-2xl leading-relaxed">
          {collectionDescription ||
            'Setiap dunia mewakili satu tahap literasi (Level 1–6) dengan panjang bacaan yang meningkat.'}{' '}
          Tahap 2 hingga 6 hanya terbuka setelah kamu menyelesaikan tahap sebelumnya.
        </p>
      </header>

      {missionError && (
        <p className="text-xs text-red-200 bg-red-950/50 border border-red-500/35 rounded-xl px-4 py-3">
          {missionError}
        </p>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-5">
        {orderedWorlds.map((world) => {
          const meta = WORLD_VISUALS[`world-${world.order}`] || WORLD_VISUALS['world-1'];
          const unlocked = isWorldUnlockedStrictly(
            world,
            orderedWorlds,
            progress.completedQuestIds,
            worldQuests,
            role
          );
          const completed = isWorldCompletedByStudent(
            world.id,
            progress.completedQuestIds,
            worldQuests
          );
          const isCurrent = autoActiveWorld?.id === world.id && !completed;
          const lengthSpec = getReadingLengthSpec(world.order);
          const color = accentHex || meta.accentHex;
          const isGenerating = generatingWorldId === world.id;

          return (
            <article
              key={world.id}
              onClick={() => onSelectWorld(world)}
              role="button"
              tabIndex={0}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  onSelectWorld(world);
                }
              }}
              className={`lq-panel overflow-hidden cursor-pointer transition-all flex flex-col ${
                completed
                  ? 'border-emerald-500/45 hover:border-emerald-400/70'
                  : isCurrent
                    ? 'ring-1 ring-cyan-400/65 hover:border-cyan-400'
                    : unlocked
                      ? 'hover:border-cyan-400/55'
                      : 'opacity-80 hover:border-slate-500/70'
              }`}
            >
              <div className="relative h-44 overflow-hidden">
                {(world.imageUrl || meta.image) ? (
                  <img
                    src={world.imageUrl || meta.image}
                    alt={world.nameId}
                    referrerPolicy="no-referrer"
                    className={`w-full h-full object-cover transition-transform duration-500 ${
                      unlocked ? 'hover:scale-105' : 'grayscale-[65%] brightness-65'
                    }`}
                  />
                ) : (
                  <ProceduralWorldBackdrop
                    world={world}
                    gradientOverride={gradient}
                    accentOverride={accentHex}
                  />
                )}
                <div
                  className="absolute inset-0"
                  style={{
                    background:
                      'linear-gradient(180deg, rgba(11,18,33,0.14) 0%, rgba(17,28,52,0.95) 100%)',
                  }}
                />
                <div className="absolute top-3.5 left-4 right-4 flex items-center justify-between text-xs gap-2">
                  <span className="font-mono text-slate-200 bg-[#0B1221]/80 px-2 py-0.5 rounded">
                    Level {world.order} · {lengthSpec.minWords}–{lengthSpec.maxWords} kata
                  </span>
                  <span className="inline-flex items-center gap-1 text-slate-200 bg-[#0B1221]/80 px-2 py-0.5 rounded shrink-0">
                    {completed ? (
                      <>
                        <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
                        Selesai
                      </>
                    ) : isCurrent ? (
                      <>
                        <Sparkles className="w-3.5 h-3.5 text-cyan-300" />
                        Tahap Aktif
                      </>
                    ) : unlocked ? (
                      <>
                        <Sparkles className="w-3.5 h-3.5 text-cyan-300" />
                        Terbuka
                      </>
                    ) : (
                      <>
                        <Lock className="w-3.5 h-3.5 text-slate-400" />
                        Terkunci
                      </>
                    )}
                  </span>
                </div>
                <div className="absolute bottom-3.5 left-4 right-4 flex items-end justify-between gap-3">
                  <div className="min-w-0">
                    <h2 className="font-display text-lg font-bold text-slate-50 leading-tight truncate">
                      {isGenreCollection ? world.nameId : world.nameEn}
                    </h2>
                    <p className="text-xs text-slate-300 truncate">
                      {isGenreCollection ? world.nameEn : world.nameId}
                    </p>
                  </div>
                  <CrystalSocket
                    active={completed || isCurrent}
                    colorHex={color}
                    label={world.crystalName}
                    size={30}
                  />
                </div>
              </div>

              <div className="p-4 flex-1 flex flex-col justify-between gap-3">
                <p className="text-xs text-slate-300 leading-relaxed line-clamp-3">
                  {world.introStory}
                </p>
                <div className="pt-2 border-t border-slate-700/40 flex items-center justify-between gap-2 text-[11px] text-slate-400">
                  <span className="truncate">{lengthSpec.label}</span>
                  <span
                    className={`font-medium shrink-0 inline-flex items-center gap-1 ${
                      isGenerating
                        ? 'text-cyan-300'
                        : completed
                          ? 'text-emerald-300'
                          : unlocked
                            ? 'text-cyan-300'
                            : 'text-amber-300/90'
                    }`}
                  >
                    {isGenerating ? (
                      <>
                        <Loader2 className="w-3 h-3 animate-spin" />
                        Menyusun...
                      </>
                    ) : unlocked ? (
                      completed ? (
                        'Main Ulang →'
                      ) : (
                        'Mulai →'
                      )
                    ) : (
                      `Selesaikan Level ${world.order - 1}`
                    )}
                  </span>
                </div>
              </div>
            </article>
          );
        })}
      </div>

      {/* Modal Detail Dunia (tanpa tombol manual "Jadikan Wilayah Aktif") */}
      {selectedWorld && (
        <WorldDetailModal
          world={selectedWorld}
          isGenreCollection={isGenreCollection}
          gradientOverride={gradient}
          accentOverride={accentHex}
          hasPlayableQuest={
            isGenreCollection ||
            selectedWorld.id === 'world-1' ||
            Boolean(worldQuests[selectedWorld.id])
          }
          unlocked={isWorldUnlockedStrictly(
            selectedWorld,
            orderedWorlds,
            progress.completedQuestIds,
            worldQuests,
            role
          )}
          completed={isWorldCompletedByStudent(
            selectedWorld.id,
            progress.completedQuestIds,
            worldQuests
          )}
          isGenerating={generatingWorldId === selectedWorld.id}
          onClose={() => onSelectWorld(null)}
          onStartMission={() => {
            const target = selectedWorld;
            onSelectWorld(null);
            onStartMission(target);
          }}
        />
      )}
    </div>
  );
}

function WorldDetailModal({
  world,
  isGenreCollection,
  gradientOverride,
  accentOverride,
  hasPlayableQuest,
  unlocked,
  completed,
  isGenerating,
  onClose,
  onStartMission,
}: {
  world: WorldConfig;
  isGenreCollection: boolean;
  gradientOverride?: string;
  accentOverride?: string;
  hasPlayableQuest: boolean;
  unlocked: boolean;
  completed: boolean;
  isGenerating: boolean;
  onClose: () => void;
  onStartMission: () => void;
}) {
  const meta = WORLD_VISUALS[`world-${world.order}`] || WORLD_VISUALS['world-1'];
  const lengthSpec = getReadingLengthSpec(world.order);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="world-modal-title"
    >
      <div className="lq-panel max-w-lg w-full overflow-hidden animate-lq-fade">
        <div className="relative h-44 overflow-hidden">
          {(world.imageUrl || meta.image) ? (
            <img
              src={world.imageUrl || meta.image}
              alt={world.nameId}
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover"
            />
          ) : (
            <ProceduralWorldBackdrop
              world={world}
              gradientOverride={gradientOverride}
              accentOverride={accentOverride}
            />
          )}
          <div
            className="absolute inset-0"
            style={{
              background:
                'linear-gradient(180deg, rgba(11,18,33,0.2) 0%, rgba(17,28,52,0.96) 100%)',
            }}
          />
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup detail dunia"
            className="absolute top-3.5 right-3.5 w-9 h-9 rounded-lg bg-[#0B1221]/80 hover:bg-[#0B1221] text-slate-200 flex items-center justify-center cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
          <div className="absolute bottom-3.5 left-5 right-5">
            <p className="text-xs text-cyan-300 font-medium">
              Level {world.order} · {world.crystalName}
            </p>
            <h2 id="world-modal-title" className="font-display text-2xl font-bold text-slate-50">
              {isGenreCollection ? world.nameId : world.nameEn}
            </h2>
            <p className="text-xs text-slate-300">
              {isGenreCollection ? world.nameEn : world.nameId}
            </p>
          </div>
        </div>

        <div className="p-5 sm:p-6 space-y-4">
          <p className="text-sm text-slate-200 leading-relaxed">{world.introStory}</p>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
            <div className="rounded-lg bg-[#0B1221]/75 border border-slate-700/50 p-3 space-y-1">
              <p className="text-slate-400">Target Panjang Bacaan</p>
              <p className="font-semibold text-cyan-200">{lengthSpec.label}</p>
              <p className="text-slate-400">{lengthSpec.paragraphRange}</p>
            </div>
            <div className="rounded-lg bg-[#0B1221]/75 border border-slate-700/50 p-3 space-y-1">
              <p className="text-slate-400">Tahap Literasi & Status</p>
              <p className="font-semibold text-slate-100">
                {world.literacyLevel || getStageByWorldOrder(world.order).label}
              </p>
              <p
                className={
                  completed
                    ? 'text-emerald-300'
                    : unlocked
                      ? 'text-cyan-300'
                      : 'text-amber-300'
                }
              >
                {completed
                  ? 'Tahap selesai dituntaskan'
                  : unlocked
                    ? 'Tahap terbuka & siap dimainkan'
                    : `Terkunci — selesaikan Level ${world.order - 1}`}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-end gap-2.5 pt-3 border-t border-slate-700/40">
            <button
              type="button"
              onClick={onClose}
              className="h-10 px-4 rounded-lg border border-slate-600/80 text-slate-200 text-xs font-semibold hover:bg-slate-800/70 transition-colors cursor-pointer"
            >
              Tutup
            </button>
            {unlocked && hasPlayableQuest ? (
              <button
                type="button"
                disabled={isGenerating}
                onClick={onStartMission}
                className="inline-flex items-center gap-1.5 h-10 px-4 rounded-lg bg-cyan-500 hover:bg-cyan-400 disabled:opacity-60 text-slate-950 text-xs font-semibold transition-colors cursor-pointer"
              >
                {isGenerating ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Sparkles className="w-3.5 h-3.5" />
                )}
                {completed
                  ? `Mainkan Ulang Level ${world.order}`
                  : `Mulai Misi Level ${world.order}`}
              </button>
            ) : !unlocked ? (
              <span className="inline-flex items-center gap-1.5 text-xs text-amber-300 px-2">
                <Lock className="w-3.5 h-3.5" />
                Selesaikan Level {world.order - 1} terlebih dahulu
              </span>
            ) : (
              <span className="text-xs text-slate-400 px-2">
                Misi belum tersedia dari Admin.
              </span>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
