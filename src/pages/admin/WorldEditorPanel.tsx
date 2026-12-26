/**
 * Editor Dunia & Generator Tantangan Otomatis oleh AI (khusus Admin).
 * Admin dapat mengubah judul, cerita, level literasi, gambar, lalu men-generate
 * 2 dokumen bacaan + 3 tantangan interaktif langsung dari backend Gemini AI.
 */
import {
  BookOpen,
  Check,
  Image as ImageIcon,
  Loader2,
  Save,
  Sparkles,
  Square,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { useRef, useState, type ChangeEvent, type DragEvent, type FormEvent } from 'react';
import {
  TEXT_TYPES,
  buildWorldsForTextType,
  getReadingLengthSpec,
  getTextTypeById,
} from '../../data/textTypeCatalog';
import {
  LITERACY_STAGES,
  WORLD_IMAGE_PRESETS,
  WORLD_VISUALS,
  getStageByWorldOrder,
} from '../../data/worldCatalog';
import {
  saveActiveTextTypeForStudents,
  saveWorldQuest,
  updateWorldConfig,
} from '../../firebase/services';
import { generateWorldQuestViaAi } from '../../lib/aiQuestClient';
import {
  compressImageFileToDataUrl,
  estimateDataUrlSizeKb,
  isDataUrlImage,
} from '../../lib/imageUpload';
import { getQuestionTypeMeta, getStepType } from '../../lib/questionEval';
import type { GameSettings, StoredWorldQuest, WorldConfig } from '../../types/litera';

interface WorldEditorPanelProps {
  adminUid: string;
  worlds: WorldConfig[];
  genreWorldOverrides: Record<string, WorldConfig>;
  worldQuests: Record<string, StoredWorldQuest>;
  gameSettings: GameSettings | null;
  onSaved: () => Promise<void>;
  onPlayWorld: (worldId: string) => void;
}

export function WorldEditorPanel({
  adminUid,
  worlds,
  genreWorldOverrides,
  worldQuests,
  gameSettings,
  onSaved,
  onPlayWorld,
}: WorldEditorPanelProps) {
  const publishedTypeId = gameSettings?.activeTextTypeId || 'classic';
  const [selectedGenreId, setSelectedGenreId] = useState<string>(publishedTypeId);
  const [publishingGenre, setPublishingGenre] = useState(false);
  const [publishMessage, setPublishMessage] = useState<{ kind: 'ok' | 'err'; text: string } | null>(
    null
  );
  const [editingWorld, setEditingWorld] = useState<WorldConfig | null>(null);
  const [form, setForm] = useState({
    nameEn: '',
    nameId: '',
    crystalName: '',
    theme: '',
    introStory: '',
    literacyLevel: '',
    imageUrl: '',
    status: 'active' as WorldConfig['status'],
  });
  const [draftQuest, setDraftQuest] = useState<Omit<StoredWorldQuest, 'updatedAt'> | null>(null);
  const [generating, setGenerating] = useState(false);
  const [saving, setSaving] = useState(false);
  const [uploadingImage, setUploadingImage] = useState(false);
  const [dragActive, setDragActive] = useState(false);
  const [uploadMeta, setUploadMeta] = useState<{ sizeKb: number; dims?: string; fileName?: string } | null>(null);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{ kind: 'ok' | 'err'; text: string } | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  // State untuk generate massal 6 dunia sekaligus
  const [bulkRunning, setBulkRunning] = useState(false);
  const [bulkOverwrite, setBulkOverwrite] = useState(false);
  const [bulkProgress, setBulkProgress] = useState<{
    currentIndex: number;
    total: number;
    statuses: Record<string, 'pending' | 'running' | 'done' | 'skipped' | 'error'>;
    errors: Record<string, string>;
  } | null>(null);
  const bulkCancelRef = useRef(false);

  function openEditor(world: WorldConfig) {
    const stageMeta = getStageByWorldOrder(world.order);
    const meta = WORLD_VISUALS[world.id];
    const initialImage = world.imageUrl || meta?.image || '';
    setEditingWorld(world);
    setForm({
      nameEn: world.nameEn,
      nameId: world.nameId,
      crystalName: world.crystalName,
      theme: world.theme,
      introStory: world.introStory,
      literacyLevel: world.literacyLevel || stageMeta.label,
      imageUrl: initialImage,
      status: world.status,
    });
    const existing = worldQuests[world.id];
    setDraftQuest(existing ? { ...existing } : null);
    setUploadMeta(isDataUrlImage(initialImage) ? { sizeKb: estimateDataUrlSizeKb(initialImage) } : null);
    setUploadError(null);
    setDragActive(false);
    setFeedback(null);
  }

  async function processUploadedFile(file: File | undefined | null) {
    if (!file) return;
    setUploadingImage(true);
    setUploadError(null);
    setFeedback(null);
    try {
      const result = await compressImageFileToDataUrl(file);
      setForm((prev) => ({ ...prev, imageUrl: result.dataUrl }));
      setUploadMeta({
        sizeKb: result.sizeKb,
        dims: `${result.width}×${result.height}`,
        fileName: file.name,
      });
      setFeedback({
        kind: 'ok',
        text: `Foto "${file.name}" berhasil dioptimalkan (${result.sizeKb} KB). Tekan "Simpan Dunia & Tantangan" untuk menerapkan.`,
      });
    } catch (err) {
      setUploadError(
        err instanceof Error ? err.message : 'Gagal memproses foto. Coba pilih file JPG, PNG, atau WebP.'
      );
    } finally {
      setUploadingImage(false);
      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }
    }
  }

  function handleFileInputChange(e: ChangeEvent<HTMLInputElement>) {
    void processUploadedFile(e.target.files?.[0]);
  }

  function handleDrop(e: DragEvent<HTMLDivElement>) {
    e.preventDefault();
    e.stopPropagation();
    setDragActive(false);
    void processUploadedFile(e.dataTransfer.files?.[0]);
  }

  function handleRemoveImage() {
    setForm((prev) => ({ ...prev, imageUrl: '' }));
    setUploadMeta(null);
    setUploadError(null);
  }

  const activeGenre = selectedGenreId !== 'classic' ? getTextTypeById(selectedGenreId) : undefined;
  const publishedGenreName =
    publishedTypeId === 'classic'
      ? '6 Dunia Utama (Klasik)'
      : getTextTypeById(publishedTypeId)?.name || publishedTypeId;
  const isSelectedPublished = selectedGenreId === publishedTypeId;
  const displayedWorlds = activeGenre
    ? buildWorldsForTextType(activeGenre, genreWorldOverrides)
    : worlds;

  async function handlePublishGenreForStudents() {
    setPublishingGenre(true);
    setPublishMessage(null);
    try {
      await saveActiveTextTypeForStudents(selectedGenreId, gameSettings, adminUid);
      await onSaved();
      const targetName = activeGenre ? activeGenre.name : '6 Dunia Utama (Klasik)';
      setPublishMessage({
        kind: 'ok',
        text: `"${targetName}" kini aktif untuk seluruh akun siswa. 6 dunia/level pada akun siswa akan menampilkan misi jenis teks ini secara berurutan.`,
      });
    } catch (err) {
      setPublishMessage({
        kind: 'err',
        text:
          err instanceof Error
            ? err.message.slice(0, 180)
            : 'Gagal mengaktifkan jenis teks untuk siswa.',
      });
    } finally {
      setPublishingGenre(false);
    }
  }

  async function handleGenerateAllQuests() {
    if (bulkRunning || displayedWorlds.length === 0) return;

    const allAlreadyExist = displayedWorlds.every((w) => Boolean(worldQuests[w.id]));
    const shouldOverwrite = allAlreadyExist || bulkOverwrite;

    const targets = displayedWorlds.filter((w) => shouldOverwrite || !worldQuests[w.id]);
    if (targets.length === 0) return;

    const initialStatuses: Record<string, 'pending' | 'running' | 'done' | 'skipped' | 'error'> = {};
    for (const w of displayedWorlds) {
      initialStatuses[w.id] = shouldOverwrite || !worldQuests[w.id] ? 'pending' : 'skipped';
    }

    bulkCancelRef.current = false;
    setBulkRunning(true);
    setPublishMessage(null);
    setBulkProgress({
      currentIndex: 0,
      total: targets.length,
      statuses: initialStatuses,
      errors: {},
    });

    let successCount = 0;
    let failCount = 0;
    const errors: Record<string, string> = {};

    for (let i = 0; i < targets.length; i++) {
      if (bulkCancelRef.current) break;
      const world = targets[i];
      const stageMeta =
        LITERACY_STAGES.find((s) => s.label === world.literacyLevel) ||
        getStageByWorldOrder(world.order);
      const lengthSpec = getReadingLengthSpec(world.order);

      setBulkProgress((prev) =>
        prev
          ? {
              ...prev,
              currentIndex: i + 1,
              statuses: { ...prev.statuses, [world.id]: 'running' },
            }
          : prev
      );

      try {
        const res = await generateWorldQuestViaAi({
          worldId: world.id,
          worldNameEn: world.nameEn,
          worldNameId: world.nameId,
          crystalName: world.crystalName,
          theme: activeGenre ? `${activeGenre.name} — ${world.theme}` : world.theme,
          introStory: world.introStory,
          literacyLevel: world.literacyLevel || stageMeta.label,
          literacyFocus: `${stageMeta.description} Target panjang: ${lengthSpec.label}.`,
          competencyId: stageMeta.competencyId,
          levelNumber: world.order,
          textTypeName: activeGenre?.name,
          textTypeGuide: activeGenre?.aiFormatGuide,
        });

        if (!res.ok) {
          throw new Error(res.error);
        }

        await saveWorldQuest(res.quest, adminUid);
        successCount++;
        setBulkProgress((prev) =>
          prev
            ? {
                ...prev,
                statuses: { ...prev.statuses, [world.id]: 'done' },
              }
            : prev
        );
      } catch (err) {
        failCount++;
        const msg = err instanceof Error ? err.message.slice(0, 140) : 'Gagal memproses level ini.';
        errors[world.id] = msg;
        setBulkProgress((prev) =>
          prev
            ? {
                ...prev,
                statuses: { ...prev.statuses, [world.id]: 'error' },
                errors: { ...prev.errors, [world.id]: msg },
              }
            : prev
        );
      }
    }

    await onSaved();
    setBulkRunning(false);

    const targetLabel = activeGenre ? activeGenre.name : '6 Dunia Utama (Klasik)';
    if (bulkCancelRef.current) {
      setPublishMessage({
        kind: 'ok',
        text: `Pembuatan massal dihentikan. ${successCount} level untuk "${targetLabel}" sudah tersimpan ke Firestore.`,
      });
    } else if (failCount === 0) {
      setPublishMessage({
        kind: 'ok',
        text: `Selesai! ${successCount} tantangan AI (6 model soal) untuk "${targetLabel}" berhasil dibuat dan langsung tersimpan ke Firestore.`,
      });
    } else {
      setPublishMessage({
        kind: 'err',
        text: `${successCount} level berhasil disimpan, ${failCount} level gagal. Anda dapat menekan tombol lagi untuk mengulangi level yang gagal.`,
      });
    }
  }

  async function handleGenerateAiQuest() {
    if (!editingWorld) return;
    setGenerating(true);
    setFeedback(null);
    const selectedStage =
      LITERACY_STAGES.find((s) => s.label === form.literacyLevel) ||
      getStageByWorldOrder(editingWorld.order);
    const lengthSpec = getReadingLengthSpec(editingWorld.order);

    const res = await generateWorldQuestViaAi({
      worldId: editingWorld.id,
      worldNameEn: form.nameEn,
      worldNameId: form.nameId,
      crystalName: form.crystalName,
      theme: form.theme,
      introStory: form.introStory,
      literacyLevel: form.literacyLevel,
      literacyFocus: `${selectedStage.description} Target panjang: ${lengthSpec.label}.`,
      competencyId: selectedStage.competencyId,
      levelNumber: editingWorld.order,
      textTypeName: activeGenre?.name,
      textTypeGuide: activeGenre?.aiFormatGuide,
    });

    if (res.ok) {
      setDraftQuest(res.quest);
      setFeedback({
        kind: 'ok',
        text: `AI berhasil membuat misi "${res.quest.title}" (${lengthSpec.label}, 2 dokumen & ${res.quest.steps.length} tantangan). Tekan Simpan untuk mengaktifkan.`,
      });
    } else {
      setFeedback({ kind: 'err', text: res.error });
    }
    setGenerating(false);
  }

  async function handleSave(e: FormEvent) {
    e.preventDefault();
    if (!editingWorld) return;
    setSaving(true);
    setFeedback(null);
    try {
      await updateWorldConfig({
        ...editingWorld,
        nameEn: form.nameEn,
        nameId: form.nameId,
        crystalName: form.crystalName,
        theme: form.theme,
        introStory: form.introStory,
        literacyLevel: form.literacyLevel,
        imageUrl: form.imageUrl,
        status: form.status,
      });

      if (draftQuest) {
        await saveWorldQuest(draftQuest, adminUid);
      }

      await onSaved();
      setFeedback({
        kind: 'ok',
        text: draftQuest
          ? 'Perubahan dunia dan tantangan AI berhasil disimpan ke Firestore!'
          : 'Perubahan dunia berhasil disimpan ke Firestore!',
      });
    } catch (err) {
      setFeedback({
        kind: 'err',
        text: err instanceof Error ? err.message.slice(0, 180) : 'Gagal menyimpan perubahan dunia.',
      });
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-5">
      {/* Pemilih Koleksi & Kontrol Aktif untuk Siswa (Khusus Admin) */}
      <div className="lq-panel p-4 space-y-3">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div className="space-y-0.5">
            <p className="text-xs font-semibold text-slate-100">
              Pilih Koleksi Dunia & Jenis Teks untuk Siswa
            </p>
            <p className="text-[11px] text-slate-400">
              Aktif di akun siswa saat ini:{' '}
              <strong className="text-emerald-300">{publishedGenreName}</strong>. Siswa hanya
              melihat 6 dunia dari pilihan Admin & terbuka berurutan Level 1 → 6.
            </p>
          </div>
          <div className="flex flex-col sm:flex-row flex-wrap items-stretch sm:items-center gap-2.5">
            <select
              aria-label="Pilih jenis teks yang dikelola"
              disabled={bulkRunning}
              value={selectedGenreId}
              onChange={(e) => {
                setSelectedGenreId(e.target.value);
                setEditingWorld(null);
                setPublishMessage(null);
                setBulkProgress(null);
              }}
              className="h-10 px-3 rounded-lg bg-[#0B1221] border border-cyan-500/40 text-xs font-medium text-cyan-100 min-w-[210px] disabled:opacity-60"
            >
              <option value="classic">
                6 Dunia Utama (Klasik){publishedTypeId === 'classic' ? ' — Aktif' : ''}
              </option>
              {TEXT_TYPES.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.name} (6 Dunia){publishedTypeId === t.id ? ' — Aktif' : ''}
                </option>
              ))}
            </select>

            {(() => {
              const missingCount = displayedWorlds.filter((w) => !worldQuests[w.id]).length;
              const willOverwriteAll = missingCount === 0 || bulkOverwrite;
              const buttonLabel = bulkRunning
                ? `Generate ${bulkProgress?.currentIndex || 1}/${bulkProgress?.total || 6}...`
                : willOverwriteAll
                  ? `Generate Semua (${displayedWorlds.length} Dunia)`
                  : `Generate Semua (${missingCount} Belum Ada)`;

              return (
                <>
                  {bulkRunning ? (
                    <button
                      type="button"
                      onClick={() => {
                        bulkCancelRef.current = true;
                      }}
                      className="inline-flex items-center justify-center gap-1.5 h-10 px-4 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      <Square className="w-3.5 h-3.5 fill-current" />
                      Hentikan ({bulkProgress?.currentIndex || 0}/{bulkProgress?.total || 6})
                    </button>
                  ) : (
                    <button
                      type="button"
                      disabled={displayedWorlds.length === 0 || publishingGenre}
                      onClick={() => void handleGenerateAllQuests()}
                      data-testid="generate-all-quests-btn"
                      className="inline-flex items-center justify-center gap-1.5 h-10 px-4 rounded-lg bg-violet-600 hover:bg-violet-500 disabled:opacity-55 text-white text-xs font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer"
                    >
                      <Sparkles className="w-3.5 h-3.5" />
                      {buttonLabel}
                    </button>
                  )}
                </>
              );
            })()}

            <button
              type="button"
              disabled={publishingGenre || isSelectedPublished || bulkRunning}
              onClick={handlePublishGenreForStudents}
              className={`inline-flex items-center justify-center gap-1.5 h-10 px-4 rounded-lg text-xs font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                isSelectedPublished
                  ? 'bg-emerald-950/70 border border-emerald-500/45 text-emerald-300 cursor-default'
                  : 'bg-emerald-500 hover:bg-emerald-400 text-slate-950'
              }`}
            >
              {publishingGenre ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Check className="w-3.5 h-3.5" />
              )}
              {isSelectedPublished
                ? 'Aktif untuk Siswa'
                : publishingGenre
                  ? 'Mengaktifkan...'
                  : 'Aktifkan untuk Siswa'}
            </button>
          </div>
        </div>

        {/* Opsi timpa misi lama saat sebagian sudah ada */}
        {displayedWorlds.some((w) => Boolean(worldQuests[w.id])) &&
          displayedWorlds.some((w) => !worldQuests[w.id]) &&
          !bulkRunning && (
            <label className="inline-flex items-center gap-2 text-[11px] text-slate-300 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={bulkOverwrite}
                onChange={(e) => setBulkOverwrite(e.target.checked)}
                className="rounded border-slate-600 bg-[#0B1221] accent-violet-500"
              />
              <span>Timpa & perbarui juga level yang sudah memiliki Misi AI (6 model soal)</span>
            </label>
          )}

        {/* Progres Generate Massal */}
        {bulkProgress && (
          <div className="rounded-xl bg-[#0B1221]/85 border border-violet-500/35 p-3.5 space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
              <span className="font-semibold text-violet-200 flex items-center gap-1.5">
                {bulkRunning ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin text-violet-300" />
                ) : (
                  <Sparkles className="w-3.5 h-3.5 text-emerald-300" />
                )}
                {bulkRunning
                  ? `Sedang membuat tantangan AI (${bulkProgress.currentIndex} dari ${bulkProgress.total})...`
                  : 'Ringkasan Generate Massal 6 Dunia'}
              </span>
              <span className="font-mono text-[11px] text-slate-400">
                {Object.values(bulkProgress.statuses).filter((s) => s === 'done').length} selesai ·{' '}
                {Object.values(bulkProgress.statuses).filter((s) => s === 'error').length} gagal
              </span>
            </div>

            <div className="h-2 rounded-full bg-slate-800 overflow-hidden">
              <div
                className="h-full bg-gradient-to-r from-violet-500 to-cyan-400 transition-all duration-300"
                style={{
                  width: `${Math.round(
                    (Object.values(bulkProgress.statuses).filter(
                      (s) => s === 'done' || s === 'error'
                    ).length /
                      Math.max(1, bulkProgress.total)) *
                      100
                  )}%`,
                }}
              />
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2 text-[11px]">
              {displayedWorlds.map((w) => {
                const st = bulkProgress.statuses[w.id] || 'pending';
                const badgeClass =
                  st === 'done'
                    ? 'bg-emerald-950/60 border-emerald-500/40 text-emerald-200'
                    : st === 'running'
                      ? 'bg-violet-950/70 border-violet-400/60 text-violet-100'
                      : st === 'error'
                        ? 'bg-red-950/60 border-red-500/45 text-red-200'
                        : st === 'skipped'
                          ? 'bg-slate-800/60 border-slate-700 text-slate-400'
                          : 'bg-[#111C34]/70 border-slate-700/60 text-slate-300';
                const label =
                  st === 'done'
                    ? 'Tersimpan'
                    : st === 'running'
                      ? 'Membuat...'
                      : st === 'error'
                        ? 'Gagal'
                        : st === 'skipped'
                          ? 'Dilewati'
                          : 'Menunggu';
                return (
                  <div
                    key={w.id}
                    title={bulkProgress.errors[w.id] || w.nameId}
                    className={`rounded-lg border px-2.5 py-1.5 flex items-center justify-between gap-1 ${badgeClass}`}
                  >
                    <span className="font-mono font-semibold">L{w.order}</span>
                    <span className="truncate">{label}</span>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {publishMessage && (
          <p
            className={`text-xs rounded-lg px-3.5 py-2 border ${
              publishMessage.kind === 'ok'
                ? 'bg-emerald-950/50 border-emerald-500/35 text-emerald-200'
                : 'bg-red-950/50 border-red-500/35 text-red-200'
            }`}
          >
            {publishMessage.text}
          </p>
        )}
      </div>

      {displayedWorlds.length === 0 ? (
        <div className="lq-panel p-6 text-sm text-slate-400">
          Katalog dunia utama belum diinisialisasi. Buka menu{' '}
          <strong className="text-slate-200">Ringkasan</strong> lalu tekan{' '}
          <strong className="text-slate-200">Inisialisasi Data Awal Dunia & Kompetensi</strong>.
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {displayedWorlds.map((world) => {
            const meta = WORLD_VISUALS[world.id];
            const previewImg = world.imageUrl || meta?.image;
            const stageLabel = world.literacyLevel || getStageByWorldOrder(world.order).label;
            const lengthSpec = getReadingLengthSpec(world.order);
            const hasAiQuest = Boolean(worldQuests[world.id]);

            return (
              <article key={world.id} className="lq-panel overflow-hidden flex flex-col">
                <div className="relative h-32 bg-[#0B1221] overflow-hidden">
                  {previewImg ? (
                    <img
                      src={previewImg}
                      alt={world.nameId}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <div
                      className={`w-full h-full bg-gradient-to-br ${
                        activeGenre?.gradient || meta?.gradient || ''
                      }`}
                    />
                  )}
                  <div
                    className="absolute inset-0"
                    style={{
                      background:
                        'linear-gradient(180deg, rgba(11,18,33,0.18) 0%, rgba(17,28,52,0.92) 100%)',
                    }}
                  />
                  <div className="absolute bottom-3 left-4 right-4 flex items-end justify-between gap-2">
                    <div className="min-w-0">
                      <p className="text-[11px] font-mono text-cyan-300">
                        Level {world.order} · {lengthSpec.minWords}–{lengthSpec.maxWords} kata
                      </p>
                      <h3 className="font-display text-lg font-bold text-slate-50 leading-tight truncate">
                        {activeGenre ? world.nameId : world.nameEn}
                      </h3>
                    </div>
                    {hasAiQuest && (
                      <span className="text-[11px] font-medium text-emerald-300 bg-emerald-950/75 border border-emerald-500/35 px-2 py-0.5 rounded shrink-0">
                        Misi AI Aktif
                      </span>
                    )}
                  </div>
                </div>

                <div className="p-4 flex-1 flex flex-col justify-between gap-3">
                  <div className="space-y-1">
                    <p className="text-xs font-medium text-cyan-200">{stageLabel}</p>
                    <p className="text-xs text-slate-300 line-clamp-2">{world.introStory}</p>
                  </div>
                  <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-700/40">
                    {(world.id === 'world-1' || hasAiQuest) && (
                      <button
                        type="button"
                        onClick={() => onPlayWorld(world.id)}
                        className="h-9 px-3 rounded-lg border border-slate-600/80 text-xs font-medium text-slate-200 hover:border-cyan-400/60 cursor-pointer"
                      >
                        Coba Main
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => openEditor(world)}
                      className="h-9 px-3.5 rounded-lg bg-blue-600 hover:bg-blue-500 text-xs font-semibold text-white cursor-pointer"
                    >
                      Edit & Generate AI
                    </button>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Panel / Modal Edit Dunia & AI Generator */}
      {editingWorld && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/85 backdrop-blur-sm overflow-y-auto"
          role="dialog"
          aria-modal="true"
          aria-labelledby="world-editor-title"
        >
          <form
            onSubmit={handleSave}
            className="lq-panel max-w-4xl w-full max-h-[92vh] overflow-y-auto p-5 sm:p-7 space-y-5"
          >
            <div className="flex items-start justify-between gap-4 border-b border-slate-700/50 pb-4">
              <div>
                <p className="text-xs font-mono text-cyan-300">
                  Editor Dunia {editingWorld.order}
                </p>
                <h2 id="world-editor-title" className="font-display text-2xl font-bold text-slate-50">
                  Edit Konten & Generate Tantangan AI
                </h2>
              </div>
              <button
                type="button"
                aria-label="Tutup editor dunia"
                onClick={() => setEditingWorld(null)}
                className="w-9 h-9 rounded-lg bg-slate-800/80 hover:bg-slate-700 text-slate-200 flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <label className="space-y-1.5 block">
                <span className="text-xs text-slate-300">Judul Utama (Inggris / Brand)</span>
                <input
                  type="text"
                  maxLength={80}
                  required
                  value={form.nameEn}
                  onChange={(e) => setForm({ ...form, nameEn: e.target.value })}
                  className="w-full h-10 px-3 rounded-lg bg-[#0B1221] border border-slate-700 text-sm text-slate-100"
                />
              </label>
              <label className="space-y-1.5 block">
                <span className="text-xs text-slate-300">Judul Bahasa Indonesia</span>
                <input
                  type="text"
                  maxLength={80}
                  required
                  value={form.nameId}
                  onChange={(e) => setForm({ ...form, nameId: e.target.value })}
                  className="w-full h-10 px-3 rounded-lg bg-[#0B1221] border border-slate-700 text-sm text-slate-100"
                />
              </label>
              <label className="space-y-1.5 block">
                <span className="text-xs text-slate-300">Tahap / Level Literasi</span>
                <select
                  value={form.literacyLevel}
                  onChange={(e) => setForm({ ...form, literacyLevel: e.target.value })}
                  className="w-full h-10 px-3 rounded-lg bg-[#0B1221] border border-slate-700 text-sm text-slate-100"
                >
                  {LITERACY_STAGES.map((st) => (
                    <option key={st.level} value={st.label}>
                      {st.label}
                    </option>
                  ))}
                </select>
              </label>
              <label className="space-y-1.5 block">
                <span className="text-xs text-slate-300">Status Akses</span>
                <select
                  value={form.status}
                  onChange={(e) =>
                    setForm({ ...form, status: e.target.value as WorldConfig['status'] })
                  }
                  className="w-full h-10 px-3 rounded-lg bg-[#0B1221] border border-slate-700 text-sm text-slate-100"
                >
                  <option value="active">active (terbuka)</option>
                  <option value="locked">locked (terkunci)</option>
                  <option value="draft">draft (tersembunyi)</option>
                </select>
              </label>
            </div>

            <label className="space-y-1.5 block">
              <span className="text-xs text-slate-300">Tema Singkat</span>
              <input
                type="text"
                maxLength={400}
                value={form.theme}
                onChange={(e) => setForm({ ...form, theme: e.target.value })}
                className="w-full h-10 px-3 rounded-lg bg-[#0B1221] border border-slate-700 text-sm text-slate-100"
              />
            </label>

            <label className="space-y-1.5 block">
              <span className="text-xs text-slate-300">
                Cerita Pembuka (menjadi dasar tantangan AI)
              </span>
              <textarea
                rows={4}
                maxLength={1200}
                required
                value={form.introStory}
                onChange={(e) => setForm({ ...form, introStory: e.target.value })}
                className="w-full p-3 rounded-lg bg-[#0B1221] border border-slate-700 text-sm text-slate-100 leading-relaxed"
              />
            </label>

            {/* Gambar Dunia & Cerita */}
            <div className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-xs text-slate-300 font-medium">
                  <ImageIcon className="w-4 h-4 text-cyan-300" />
                  Gambar Dunia & Cerita (Unggah Foto, Preset, atau URL HTTPS)
                </div>
                {form.imageUrl && (
                  <button
                    type="button"
                    onClick={handleRemoveImage}
                    className="inline-flex items-center gap-1 text-[11px] text-slate-400 hover:text-rose-300 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    Hapus Gambar
                  </button>
                )}
              </div>

              <input
                ref={fileInputRef}
                type="file"
                accept="image/jpeg,image/png,image/webp"
                onChange={handleFileInputChange}
                className="sr-only"
                id="world-photo-upload-input"
              />

              {/* Area Unggah Foto (Klik atau Tarik & Lepas) */}
              <div
                onDragOver={(e) => {
                  e.preventDefault();
                  setDragActive(true);
                }}
                onDragLeave={() => setDragActive(false)}
                onDrop={handleDrop}
                className={`rounded-xl border border-dashed p-4 transition-colors flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
                  dragActive
                    ? 'border-cyan-400 bg-cyan-500/10'
                    : 'border-slate-600/80 bg-[#0B1221]/80 hover:border-cyan-400/50'
                }`}
              >
                <div className="space-y-1">
                  <p className="text-xs font-semibold text-slate-100">
                    {uploadingImage
                      ? 'Mengompresi & menyiapkan foto...'
                      : 'Unggah Foto dari Komputer / HP'}
                  </p>
                  <p className="text-[11px] text-slate-400">
                    Format JPG, PNG, atau WebP (otomatis dikompresi agar cepat dimuat di halaman
                    dunia dan cerita).
                  </p>
                </div>
                <button
                  type="button"
                  disabled={uploadingImage}
                  onClick={() => fileInputRef.current?.click()}
                  className="inline-flex items-center justify-center gap-2 h-9 px-4 rounded-lg bg-cyan-500/15 hover:bg-cyan-500/25 border border-cyan-400/45 text-xs font-semibold text-cyan-200 disabled:opacity-60 cursor-pointer whitespace-nowrap shrink-0"
                >
                  {uploadingImage ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <Upload className="w-3.5 h-3.5" />
                  )}
                  {uploadingImage ? 'Memproses...' : 'Pilih Foto'}
                </button>
              </div>

              {uploadError && (
                <p className="text-xs text-red-200 bg-red-950/50 border border-red-500/35 rounded-lg px-3 py-2">
                  {uploadError}
                </p>
              )}

              {/* Pratinjau Gambar Aktif */}
              {form.imageUrl && (
                <div className="relative h-40 rounded-xl overflow-hidden border border-slate-700/70 bg-[#0B1221]">
                  <img
                    src={form.imageUrl}
                    alt="Pratinjau gambar dunia"
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover"
                  />
                  <div
                    className="absolute inset-x-0 bottom-0 px-3 py-2 flex items-center justify-between gap-2 text-[11px]"
                    style={{
                      background:
                        'linear-gradient(180deg, rgba(11,18,33,0) 0%, rgba(11,18,33,0.9) 100%)',
                    }}
                  >
                    <span className="text-slate-200 truncate">
                      {isDataUrlImage(form.imageUrl)
                        ? `Foto unggahan tersimpan (${uploadMeta?.sizeKb ?? estimateDataUrlSizeKb(form.imageUrl)} KB${uploadMeta?.dims ? ` · ${uploadMeta.dims}` : ''})`
                        : form.imageUrl}
                    </span>
                    <button
                      type="button"
                      onClick={() => fileInputRef.current?.click()}
                      className="text-cyan-300 hover:text-cyan-200 font-semibold shrink-0 cursor-pointer"
                    >
                      Ganti Foto
                    </button>
                  </div>
                </div>
              )}

              {/* Input URL HTTPS alternatif (disembunyikan isinya jika sedang memakai foto unggahan base64) */}
              <input
                type="text"
                maxLength={800}
                placeholder={
                  isDataUrlImage(form.imageUrl)
                    ? 'Atau tempel URL HTTPS untuk mengganti foto unggahan...'
                    : 'https://... atau pilih ilustrasi bawaan di bawah'
                }
                value={isDataUrlImage(form.imageUrl) ? '' : form.imageUrl}
                onChange={(e) => {
                  setUploadMeta(null);
                  setUploadError(null);
                  setForm({ ...form, imageUrl: e.target.value });
                }}
                className="w-full h-10 px-3 rounded-lg bg-[#0B1221] border border-slate-700 text-xs text-slate-100"
              />

              <div className="flex flex-wrap gap-2">
                {WORLD_IMAGE_PRESETS.map((preset) => (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() => {
                      setUploadMeta(null);
                      setUploadError(null);
                      setForm({ ...form, imageUrl: preset.url });
                    }}
                    className={`h-8 px-3 rounded-lg text-xs border cursor-pointer ${
                      form.imageUrl === preset.url
                        ? 'bg-cyan-500/20 border-cyan-400 text-cyan-200'
                        : 'bg-[#0B1221] border-slate-700 text-slate-300'
                    }`}
                  >
                    {preset.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Generator Tantangan Otomatis oleh AI */}
            <div className="rounded-xl bg-[#0B1221]/85 border border-violet-500/35 p-4 space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <p className="text-xs font-semibold text-violet-200 flex items-center gap-1.5">
                    <Sparkles className="w-4 h-4 text-violet-300" />
                    Generator Tantangan Otomatis AI (Gemini)
                  </p>
                  <p className="text-[11px] text-slate-400 mt-0.5">
                    Membuat 2 dokumen bacaan + 6 model tantangan otomatis (PG 4 opsi, Mencocokkan, PG
                    Kompleks, Benar–Salah, Jawaban Diketik, dan Jawaban Panjang min. 1 kalimat utuh).
                  </p>
                </div>
                <button
                  type="button"
                  onClick={handleGenerateAiQuest}
                  disabled={generating}
                  className="inline-flex items-center justify-center gap-2 h-10 px-4 rounded-lg bg-violet-600 hover:bg-violet-500 disabled:opacity-60 text-xs font-semibold text-white cursor-pointer whitespace-nowrap shrink-0"
                >
                  {generating ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <Sparkles className="w-3.5 h-3.5" />
                  )}
                  {generating ? 'Menyusun Tantangan...' : 'Generate Tantangan AI'}
                </button>
              </div>

              {draftQuest && (
                <div className="space-y-3 pt-3 border-t border-slate-800 text-xs">
                  <div className="flex items-center justify-between gap-2">
                    <p className="font-semibold text-emerald-300">
                      Pratinjau Misi: {draftQuest.title}
                    </p>
                    <span className="font-mono text-[11px] text-slate-400">
                      {draftQuest.generatedBy}
                    </span>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    {draftQuest.documents.map((doc) => (
                      <div
                        key={doc.id}
                        className="rounded-lg bg-[#111C34]/80 border border-slate-700/50 p-3 space-y-1"
                      >
                        <p className="font-semibold text-cyan-200 flex items-center gap-1">
                          <BookOpen className="w-3 h-3" />
                          {doc.title}
                        </p>
                        <p className="text-[11px] text-slate-400 line-clamp-3">
                          {doc.paragraphs[0]?.text}
                        </p>
                      </div>
                    ))}
                  </div>
                  <div className="space-y-1.5">
                    <p className="text-slate-400 font-medium">
                      {draftQuest.steps.length} Tantangan Interaktif:
                    </p>
                    {draftQuest.steps.map((s) => {
                      const qMeta = getQuestionTypeMeta(getStepType(s));
                      return (
                        <div
                          key={s.id}
                          className="rounded-lg bg-[#111C34]/60 border border-slate-800 px-3 py-2 text-slate-200 flex flex-wrap items-start gap-2"
                        >
                          <span className="font-mono text-cyan-300 shrink-0">
                            Tahap {s.stageNumber}.
                          </span>
                          <span className="px-2 py-0.5 rounded bg-violet-500/20 border border-violet-400/35 text-[10px] font-semibold text-violet-200 shrink-0">
                            {qMeta.shortLabel}
                          </span>
                          <span className="flex-1 min-w-[160px]">{s.prompt}</span>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>

            {feedback && (
              <p
                className={`text-xs rounded-lg px-3.5 py-2.5 border ${
                  feedback.kind === 'ok'
                    ? 'bg-emerald-950/50 border-emerald-500/35 text-emerald-200'
                    : 'bg-red-950/50 border-red-500/35 text-red-200'
                }`}
              >
                {feedback.text}
              </p>
            )}

            <div className="flex flex-wrap items-center justify-end gap-2.5 pt-3 border-t border-slate-700/40">
              <button
                type="button"
                onClick={() => setEditingWorld(null)}
                className="h-10 px-4 rounded-lg border border-slate-600 text-xs font-semibold text-slate-200 cursor-pointer"
              >
                Tutup
              </button>
              <button
                type="submit"
                disabled={saving || uploadingImage}
                className="inline-flex items-center gap-2 h-10 px-5 rounded-lg bg-cyan-500 hover:bg-cyan-400 disabled:opacity-60 text-slate-950 text-xs font-semibold cursor-pointer"
              >
                {saving ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : feedback?.kind === 'ok' ? (
                  <Check className="w-3.5 h-3.5" />
                ) : (
                  <Save className="w-3.5 h-3.5" />
                )}
                Simpan Dunia & Tantangan
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
