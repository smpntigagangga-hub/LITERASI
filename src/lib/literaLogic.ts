/**
 * Logika murni (pure domain logic) LITERA QUEST — dapat diuji dengan node:test
 * tanpa ketergantungan DOM maupun Firebase.
 */
import type { Competency, StudentProgress, UserRole, WorldConfig } from '../types/litera';
import { getPlayerTitle } from '../data/worldCatalog';

const VALID_ID_RE = /^[a-zA-Z0-9_-]{1,128}$/;

export function isValidFirestoreId(id: string): boolean {
  return VALID_ID_RE.test(id);
}

export function sanitizeSlugId(input: string, fallbackPrefix = 'item'): string {
  const slug = input
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 64);
  return slug || `${fallbackPrefix}-${Date.now()}`;
}

export function computePlayerLevelFromXp(xp: number): number {
  const safeXp = Math.max(0, Math.floor(Number.isFinite(xp) ? xp : 0));
  return Math.min(100, Math.floor(safeXp / 250) + 1);
}

export function computeLevelProgressPercent(xp: number): number {
  const safeXp = Math.max(0, Math.floor(Number.isFinite(xp) ? xp : 0));
  return Math.round(((safeXp % 250) / 250) * 100);
}

/**
 * Mengembalikan status tampilan gamifikasi (XP/Level/Gelar) secara terpisah
 * dari skor penguasaan kompetensi literasi siswa.
 */
export function buildGamificationSummary(progress: Pick<StudentProgress, 'xp' | 'coins' | 'playerLevel' | 'crystalsFound' | 'questStreak'>) {
  const calculatedLevel = Math.max(progress.playerLevel || 1, computePlayerLevelFromXp(progress.xp));
  return {
    level: calculatedLevel,
    title: getPlayerTitle(calculatedLevel),
    xpToNextLevel: 250 - (Math.max(0, progress.xp) % 250),
    progressPercent: computeLevelProgressPercent(progress.xp),
    crystalsCount: progress.crystalsFound.length,
    coins: Math.max(0, progress.coins),
    streak: Math.max(0, progress.questStreak),
  };
}

export type CompetencyStatus = 'belum_diukur' | 'perlu_bimbingan' | 'berkembang' | 'tercapai';

export function evaluateCompetencyMastery(
  score: number | undefined,
  threshold: number
): CompetencyStatus {
  if (typeof score !== 'number' || !Number.isFinite(score)) {
    return 'belum_diukur';
  }
  if (score >= threshold) return 'tercapai';
  if (score >= Math.max(40, threshold - 15)) return 'berkembang';
  return 'perlu_bimbingan';
}

export function getCompetencyStatusLabel(status: CompetencyStatus): string {
  switch (status) {
    case 'tercapai':
      return 'Tercapai';
    case 'berkembang':
      return 'Berkembang';
    case 'perlu_bimbingan':
      return 'Perlu Pendampingan';
    default:
      return 'Belum Diukur';
  }
}

export function getRecommendedFocusCompetency(
  competencies: Competency[],
  scores: Record<string, number>
): Competency | null {
  const ordered = [...competencies].sort((a, b) => a.worldOrder - b.worldOrder);
  if (ordered.length === 0) return null;

  const measuredWeak = ordered
    .filter((c) => typeof scores[c.id] === 'number' && scores[c.id] < c.masteryThreshold)
    .sort((a, b) => (scores[a.id] ?? 0) - (scores[b.id] ?? 0));
  if (measuredWeak.length > 0) return measuredWeak[0];

  const unmeasured = ordered.find((c) => typeof scores[c.id] !== 'number');
  if (unmeasured) return unmeasured;

  return null;
}

export function isWorldUnlockedForStudent(
  world: WorldConfig,
  crystalsFound: string[],
  role: UserRole
): boolean {
  if (role === 'ADMIN') return true;
  if (world.status === 'draft') return false;
  if (world.unlockedByDefault || world.status === 'active') return true;
  if (world.prerequisiteWorldId && crystalsFound.includes(world.prerequisiteWorldId)) {
    return true;
  }
  return false;
}

export function isWorldCompletedByStudent(
  worldId: string,
  completedQuestIds: string[],
  worldQuests: Record<string, { id: string }> = {}
): boolean {
  const candidates = new Set<string>([`quest-${worldId}-ai`]);
  const storedId = worldQuests[worldId]?.id;
  if (storedId) candidates.add(storedId);
  if (worldId === 'world-1') candidates.add('quest-w1-m1');
  return completedQuestIds.some((id) => candidates.has(id));
}

/**
 * Kunci berurutan ketat untuk siswa:
 * - Level 1 selalu terbuka (selama bukan draft).
 * - Level 2–6 HANYA terbuka jika siswa sudah menyelesaikan tahap sebelumnya (order - 1).
 * - Admin tetap dapat membuka semua level untuk pratinjau & kurasi.
 */
export function isWorldUnlockedStrictly(
  world: WorldConfig,
  allWorlds: WorldConfig[],
  completedQuestIds: string[],
  worldQuests: Record<string, { id: string }> = {},
  role: UserRole = 'SISWA'
): boolean {
  if (role === 'ADMIN') return true;
  if (world.status === 'draft') return false;
  if (world.order <= 1) return true;
  const previousWorld = allWorlds.find((w) => w.order === world.order - 1);
  if (!previousWorld) return false;
  return isWorldCompletedByStudent(previousWorld.id, completedQuestIds, worldQuests);
}

/**
 * Menentukan otomatis dunia/tahap aktif siswa saat ini (menggantikan fitur
 * manual "Jadikan Wilayah Aktif"): tahap pertama yang belum selesai.
 */
export function getStudentActiveStageWorld(
  allWorlds: WorldConfig[],
  completedQuestIds: string[],
  worldQuests: Record<string, { id: string }> = {}
): WorldConfig | null {
  const ordered = [...allWorlds].sort((a, b) => a.order - b.order);
  if (ordered.length === 0) return null;
  return (
    ordered.find((w) => !isWorldCompletedByStudent(w.id, completedQuestIds, worldQuests)) ||
    ordered[ordered.length - 1]
  );
}

export interface MissionCompletionResult {
  xp: number;
  coins: number;
  playerLevel: number;
  title: string;
  questStreak: number;
  crystalsFound: string[];
  completedQuestIds: string[];
  competencyScores: Record<string, number>;
  earnedXp: number;
  earnedCoins: number;
  isFirstClear: boolean;
  masteryScore: number;
}

/**
 * Menghitung pembaruan progres misi pertama dengan batas kenaikan aman
 * dan memisahkan XP/Coins dari skor kompetensi literasi (accuracyScore 0–100).
 */
export function computeMissionCompletionUpdate(
  current: StudentProgress,
  params: {
    questId: string;
    worldId: string;
    competencyId: string;
    baseXp: number;
    baseCoins: number;
    totalSteps: number;
    wrongAttempts: number;
    xpMultiplier?: number;
  }
): MissionCompletionResult {
  const isFirstClear = !current.completedQuestIds.includes(params.questId);
  const multiplier = Math.min(5, Math.max(0.5, params.xpMultiplier || 1));

  // Akurasi literasi murni berdasarkan kesalahan baca (0–100), proporsional dengan jumlah tahap
  const penaltyPerWrong = Math.round(54 / Math.max(3, params.totalSteps || 3));
  const rawScore = 100 - Math.max(0, params.wrongAttempts) * penaltyPerWrong;
  const masteryScore = Math.max(40, Math.min(100, Math.round(rawScore)));

  // Reward gamifikasi: replay memberi XP latihan lebih kecil & dibatasi agar aman
  const earnedXp = isFirstClear
    ? Math.min(300, Math.round(params.baseXp * multiplier))
    : Math.min(50, Math.round(25 * multiplier));
  const earnedCoins = isFirstClear ? Math.min(200, Math.round(params.baseCoins)) : 10;

  const nextXp = Math.min(1000000, Math.max(0, current.xp) + earnedXp);
  const nextCoins = Math.min(1000000, Math.max(0, current.coins) + earnedCoins);
  const calculatedLevel = computePlayerLevelFromXp(nextXp);
  const nextLevel = Math.min(
    Math.max(current.playerLevel, 1) + 2,
    Math.max(current.playerLevel || 1, calculatedLevel)
  );
  const nextStreak = isFirstClear
    ? Math.min(3650, (current.questStreak || 0) + 1)
    : current.questStreak || 0;

  const crystalMatch = /^[a-z0-9-]+-w([1-6])$/.exec(params.worldId);
  const crystalId = crystalMatch ? `world-${crystalMatch[1]}` : params.worldId;
  const nextCrystals = current.crystalsFound.includes(crystalId)
    ? [...current.crystalsFound]
    : [...current.crystalsFound, crystalId].slice(0, 6);

  const nextCompleted = isFirstClear
    ? [...current.completedQuestIds, params.questId].slice(0, 200)
    : [...current.completedQuestIds];

  const prevComp = current.competencyScores[params.competencyId];
  const nextCompScores = {
    ...current.competencyScores,
    [params.competencyId]:
      typeof prevComp === 'number' ? Math.max(prevComp, masteryScore) : masteryScore,
  };

  return {
    xp: nextXp,
    coins: nextCoins,
    playerLevel: nextLevel,
    title: getPlayerTitle(nextLevel),
    questStreak: nextStreak,
    crystalsFound: nextCrystals,
    completedQuestIds: nextCompleted,
    competencyScores: nextCompScores,
    earnedXp,
    earnedCoins,
    isFirstClear,
    masteryScore,
  };
}

export interface StageReportEntry {
  level: number;
  code: string;
  label: string;
  shortLabel: string;
  competencyId: string;
  worldId: string;
  score: number | null;
  threshold: number;
  status: CompetencyStatus;
  statusLabel: string;
  adviceTip: string;
}

export interface LiteracyReportSummary {
  currentStageLevel: number;
  currentStageLabel: string;
  masteredCount: number;
  measuredCount: number;
  weakStages: StageReportEntry[];
  strongStages: StageReportEntry[];
  unmeasuredStages: StageReportEntry[];
  entries: StageReportEntry[];
  primaryRecommendation: string;
}

/**
 * Menyusun laporan tahapan literasi (Level 1–6) untuk mendeteksi
 * level yang lemah, yang sudah kuat, tahap posisi aktif siswa, dan saran kemajuan.
 */
export function buildLiteracyReport(
  stages: {
    level: number;
    code: string;
    label: string;
    shortLabel: string;
    competencyId: string;
    worldId: string;
    adviceTip: string;
  }[],
  competencies: Competency[],
  scores: Record<string, number>
): LiteracyReportSummary {
  const entries: StageReportEntry[] = stages.map((stage) => {
    const comp = competencies.find((c) => c.id === stage.competencyId);
    const threshold = comp?.masteryThreshold ?? 75;
    const raw = scores[stage.competencyId];
    const score = typeof raw === 'number' && Number.isFinite(raw) ? raw : null;
    const status = evaluateCompetencyMastery(score ?? undefined, threshold);
    return {
      level: stage.level,
      code: stage.code,
      label: stage.label,
      shortLabel: stage.shortLabel,
      competencyId: stage.competencyId,
      worldId: stage.worldId,
      score,
      threshold,
      status,
      statusLabel: getCompetencyStatusLabel(status),
      adviceTip: stage.adviceTip,
    };
  });

  const weakStages = entries
    .filter((e) => e.score !== null && e.score < e.threshold)
    .sort((a, b) => (a.score ?? 0) - (b.score ?? 0));
  const strongStages = entries.filter((e) => e.score !== null && e.score >= e.threshold);
  const unmeasuredStages = entries.filter((e) => e.score === null);

  // Tentukan tahap posisi aktif siswa saat ini
  const currentEntry = weakStages[0] || unmeasuredStages[0] || entries[entries.length - 1];

  let primaryRecommendation = 'Semua tahap literasi telah tercapai. Pertahankan kebiasaan membaca kritis lintas sumber!';
  if (weakStages.length > 0) {
    primaryRecommendation = `Prioritaskan penguatan ${weakStages[0].code} (${weakStages[0].shortLabel}, skor ${weakStages[0].score}% / target ${weakStages[0].threshold}%). ${weakStages[0].adviceTip}`;
  } else if (unmeasuredStages.length > 0) {
    primaryRecommendation = `Tahap berikutnya yang siap dijelajahi adalah ${unmeasuredStages[0].code} (${unmeasuredStages[0].shortLabel}). ${unmeasuredStages[0].adviceTip}`;
  }

  return {
    currentStageLevel: currentEntry?.level ?? 1,
    currentStageLabel: currentEntry?.label ?? 'Level 1 — Informasi Tersurat',
    masteredCount: strongStages.length,
    measuredCount: strongStages.length + weakStages.length,
    weakStages,
    strongStages,
    unmeasuredStages,
    entries,
    primaryRecommendation,
  };
}

