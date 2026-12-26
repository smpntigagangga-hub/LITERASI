/**
 * Halaman Jelajah Jenis Teks (15 genre Bahasa Indonesia SMP).
 * Setiap jenis teks memiliki 6 dunia progresif (Level 1 → Level 6)
 * dengan target panjang bacaan yang semakin meningkat di setiap level.
 */
import {
  ArrowLeft,
  BookOpen,
  CheckCircle2,
  Loader2,
  Sparkles,
} from 'lucide-react';
import { useState } from 'react';
import { CrystalSocket } from '../../components/LiteraEmblem';
import {
  TEXT_TYPES,
  TEXT_TYPE_CATEGORIES,
  buildWorldsForTextType,
  getReadingLengthSpec,
  type TextTypeCategory,
  type TextTypeDefinition,
} from '../../data/textTypeCatalog';
import { LITERACY_STAGES } from '../../data/worldCatalog';
import { generateWorldQuestViaAi } from '../../lib/aiQuestClient';
import type { StoredWorldQuest, StudentProgress, WorldConfig } from '../../types/litera';

interface TextTypesViewProps {
  progress: StudentProgress;
  genreWorldOverrides: Record<string, WorldConfig>;
  worldQuests: Record<string, StoredWorldQuest>;
  onStartGeneratedMission: (params: {
    world: WorldConfig;
    textType: TextTypeDefinition;
    quest: StoredWorldQuest;
  }) => void;
  onCacheSessionQuest: (quest: StoredWorldQuest) => void;
}

export function TextTypesView({
  progress,
  genreWorldOverrides,
  worldQuests,
  onStartGeneratedMission,
  onCacheSessionQuest,
}: TextTypesViewProps) {
  const [selectedCategory, setSelectedCategory] = useState<'Semua' | TextTypeCategory>('Semua');
  const [activeTextTypeId, setActiveTextTypeId] = useState<string | null>(null);
  const [generatingWorldId, setGeneratingWorldId] = useState<string | null>(null);
  const [genError, setGenError] = useState<string | null>(null);

  const visibleTypes =
    selectedCategory === 'Semua'
      ? TEXT_TYPES
      : TEXT_TYPES.filter((t) => t.category === selectedCategory);

  const activeTextType = activeTextTypeId
    ? TEXT_TYPES.find((t) => t.id === activeTextTypeId) || null
    : null;

  async function handlePlayWorld(world: WorldConfig, textType: TextTypeDefinition) {
    setGenError(null);
    const existing = worldQuests[world.id];
    if (existing) {
      onStartGeneratedMission({ world, textType, quest: existing });
      return;
    }

    setGeneratingWorldId(world.id);
    const stageMeta = LITERACY_STAGES[world.order - 1] || LITERACY_STAGES[0];
    const lengthSpec = getReadingLengthSpec(world.order);
    const res = await generateWorldQuestViaAi({
      worldId: world.id,
      worldNameEn: world.nameEn,
      worldNameId: world.nameId,
      crystalName: world.crystalName,
      theme: `${textType.name} — ${world.theme}`,
      introStory: world.introStory,
      literacyLevel: world.literacyLevel || stageMeta.label,
      literacyFocus: `${stageMeta.description} Target panjang: ${lengthSpec.label}.`,
      competencyId: stageMeta.competencyId,
      levelNumber: world.order,
      textTypeName: textType.name,
      textTypeGuide: textType.aiFormatGuide,
    });
    setGeneratingWorldId(null);

    if (!res.ok) {
      setGenError(res.error);
      return;
    }

    const questWithTs: StoredWorldQuest = { ...res.quest };
    onCacheSessionQuest(questWithTs);
    onStartGeneratedMission({ world, textType, quest: questWithTs });
  }

  // Tampilan 6 Dunia di dalam Jenis Teks yang dipilih
  if (activeTextType) {
    const genreWorlds = buildWorldsForTextType(activeTextType, genreWorldOverrides);

    return (
      <div className="space-y-6 animate-lq-fade">
        <div className="space-y-3">
          <button
            type="button"
            onClick={() => {
              setActiveTextTypeId(null);
              setGenError(null);
            }}
            className="inline-flex items-center gap-2 text-xs font-medium text-cyan-300 hover:text-cyan-200 cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
            Kembali ke Daftar 15 Jenis Teks
          </button>

          <div className="lq-panel p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="space-y-1.5">
              <p className="text-[11px] font-medium uppercase tracking-[0.14em] text-cyan-300">
                {activeTextType.category} · 6 Dunia Progresif
              </p>
              <h1 className="font-display text-2xl sm:text-3xl font-bold text-slate-50">
                {activeTextType.name}
              </h1>
              <p className="text-sm text-slate-300 max-w-2xl leading-relaxed">
                {activeTextType.description} Setiap kenaikan level menyajikan bacaan lebih panjang
                (80–120 kata di Level 1 hingga 380–480 kata di Level 6).
              </p>
            </div>
            <div className="text-right shrink-0 space-y-0.5">
              <p className="font-mono text-xs text-slate-400">Progres Genre</p>
              <p className="font-mono text-xl font-bold text-cyan-300">
                {
                  genreWorlds.filter((w) =>
                    progress.completedQuestIds.includes(`quest-${w.id}-ai`)
                  ).length
                }
                /6
              </p>
              <p className="text-[11px] text-slate-400">dunia tuntas</p>
            </div>
          </div>
        </div>

        {genError && (
          <p className="text-xs text-red-200 bg-red-950/50 border border-red-500/35 rounded-xl px-4 py-3">
            {genError}
          </p>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-5">
          {genreWorlds.map((world) => {
            const lengthSpec = getReadingLengthSpec(world.order);
            const stageMeta = LITERACY_STAGES[world.order - 1];
            const savedQuest = worldQuests[world.id];
            const questId = savedQuest?.id || `quest-${world.id}-ai`;
            const cleared = progress.completedQuestIds.includes(questId);
            const isGenerating = generatingWorldId === world.id;

            return (
              <article
                key={world.id}
                className={`lq-panel overflow-hidden flex flex-col transition-all ${
                  cleared ? 'border-emerald-500/45' : 'hover:border-cyan-400/50'
                }`}
              >
                <div className="relative h-36 bg-[#0B1221] overflow-hidden">
                  {world.imageUrl ? (
                    <img
                      src={world.imageUrl}
                      alt={world.nameId}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <div className={`w-full h-full bg-gradient-to-br ${activeTextType.gradient}`} />
                  )}
                  <div
                    className="absolute inset-0"
                    style={{
                      background:
                        'linear-gradient(180deg, rgba(11,18,33,0.16) 0%, rgba(17,28,52,0.95) 100%)',
                    }}
                  />
                  <div className="absolute top-3 left-3.5 right-3.5 flex items-center justify-between gap-2 text-[11px]">
                    <span className="font-mono text-cyan-200 bg-[#0B1221]/80 px-2 py-0.5 rounded">
                      Level {world.order} · {lengthSpec.minWords}–{lengthSpec.maxWords} kata
                    </span>
                    {cleared ? (
                      <span className="inline-flex items-center gap-1 text-emerald-300 bg-emerald-950/80 border border-emerald-500/35 px-2 py-0.5 rounded">
                        <CheckCircle2 className="w-3 h-3" />
                        Selesai
                      </span>
                    ) : savedQuest ? (
                      <span className="text-cyan-200 bg-cyan-950/75 border border-cyan-500/30 px-2 py-0.5 rounded">
                        Misi Siap
                      </span>
                    ) : null}
                  </div>
                  <div className="absolute bottom-3 left-3.5 right-3.5 flex items-end justify-between gap-2">
                    <div className="min-w-0">
                      <p className="text-[11px] text-slate-300 truncate">{stageMeta.shortLabel}</p>
                      <h2 className="font-display text-lg font-bold text-slate-50 leading-tight truncate">
                        {world.nameId}
                      </h2>
                    </div>
                    <CrystalSocket
                      active={cleared}
                      colorHex={activeTextType.accentHex}
                      label={world.crystalName}
                      size={28}
                    />
                  </div>
                </div>

                <div className="p-4 flex-1 flex flex-col justify-between gap-3">
                  <div className="space-y-1.5">
                    <p className="text-[11px] text-cyan-300 font-medium">
                      Panjang Bacaan: {lengthSpec.label} ({lengthSpec.paragraphRange})
                    </p>
                    <p className="text-xs text-slate-300 leading-relaxed line-clamp-2">
                      {world.introStory}
                    </p>
                  </div>

                  <button
                    type="button"
                    disabled={Boolean(generatingWorldId)}
                    onClick={() => void handlePlayWorld(world, activeTextType)}
                    className="w-full inline-flex items-center justify-center gap-2 h-10 px-4 rounded-lg bg-cyan-500 hover:bg-cyan-400 disabled:opacity-60 text-slate-950 text-xs font-semibold transition-colors cursor-pointer"
                  >
                    {isGenerating ? (
                      <>
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        Menyusun Bacaan Level {world.order}...
                      </>
                    ) : (
                      <>
                        <Sparkles className="w-3.5 h-3.5" />
                        {savedQuest ? 'Mulai Misi' : 'Mainkan via AI'}
                      </>
                    )}
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      </div>
    );
  }

  // Daftar 15 Jenis Teks
  return (
    <div className="space-y-6 animate-lq-fade">
      <header className="space-y-2">
        <p className="text-xs font-medium tracking-[0.14em] uppercase text-cyan-300">
          Perpustakaan Genre · 15 Jenis Teks × 6 Dunia
        </p>
        <h1 className="font-display text-2xl sm:text-3xl font-bold text-slate-50">
          Jelajah Jenis Teks
        </h1>
        <p className="text-sm text-slate-400 max-w-3xl leading-relaxed">
          Pilih satu dari 15 jenis teks Bahasa Indonesia SMP. Setiap jenis teks memiliki{' '}
          <strong className="text-slate-200">6 dunia bertingkat (Level 1–6)</strong> dengan panjang
          bacaan yang terus bertambah dari 80–120 kata hingga 380–480 kata per dokumen.
        </p>
      </header>

      {/* Filter Kategori */}
      <div className="flex flex-wrap gap-2">
        {(['Semua', ...TEXT_TYPE_CATEGORIES] as const).map((cat) => (
          <button
            key={cat}
            type="button"
            onClick={() => setSelectedCategory(cat)}
            className={`h-9 px-3.5 rounded-lg text-xs font-medium border transition-colors cursor-pointer ${
              selectedCategory === cat
                ? 'bg-cyan-500/20 border-cyan-400/60 text-cyan-200'
                : 'bg-[#0B1221]/80 border-slate-700/70 text-slate-300 hover:border-slate-500'
            }`}
          >
            {cat}
          </button>
        ))}
      </div>

      {/* Grid 15 Jenis Teks */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-4">
        {visibleTypes.map((textType) => {
          const worldsForType = buildWorldsForTextType(textType, genreWorldOverrides);
          const readyCount = worldsForType.filter((w) => Boolean(worldQuests[w.id])).length;
          const clearedCount = worldsForType.filter((w) =>
            progress.completedQuestIds.includes(worldQuests[w.id]?.id || `quest-${w.id}-ai`)
          ).length;

          return (
            <button
              key={textType.id}
              type="button"
              onClick={() => setActiveTextTypeId(textType.id)}
              className="lq-panel p-5 text-left flex flex-col justify-between gap-4 hover:border-cyan-400/55 transition-colors cursor-pointer group"
            >
              <div className="space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 text-[11px] font-medium text-slate-300">
                    <BookOpen className="w-3.5 h-3.5" style={{ color: textType.accentHex }} />
                    {textType.category}
                  </span>
                  <span className="font-mono text-[11px] text-cyan-300">6 Dunia</span>
                </div>
                <h2 className="font-display text-lg font-bold text-slate-50 group-hover:text-cyan-200 transition-colors leading-snug">
                  {textType.name}
                </h2>
                <p className="text-xs text-slate-400 leading-relaxed line-clamp-2">
                  {textType.description}
                </p>
              </div>

              <div className="space-y-2 pt-3 border-t border-slate-700/45">
                <div className="flex items-center justify-between text-[11px]">
                  <span className="text-slate-400">
                    {readyCount > 0 ? `${readyCount}/6 misi siap` : 'Siap dibuat via AI'}
                  </span>
                  <span className="font-mono text-emerald-300">{clearedCount}/6 tuntas</span>
                </div>
                <div className="h-1.5 rounded-full bg-slate-800 overflow-hidden">
                  <div
                    className="h-full rounded-full transition-all"
                    style={{
                      width: `${Math.round((clearedCount / 6) * 100)}%`,
                      backgroundColor: textType.accentHex,
                    }}
                  />
                </div>
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
}
