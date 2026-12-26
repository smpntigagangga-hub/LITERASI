import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildGamificationSummary,
  computeAttemptSummary,
  computeLevelProgressPercent,
  computeMissionCompletionUpdate,
  computePlayerLevelFromXp,
  computeStepHonestyScore,
  evaluateCompetencyMastery,
  getRecommendedFocusCompetency,
  getStudentActiveStageWorld,
  isValidFirestoreId,
  isWorldUnlockedForStudent,
  isWorldUnlockedStrictly,
  sanitizeSlugId,
} from './literaLogic.ts';
import { INITIAL_COMPETENCIES, INITIAL_WORLDS } from '../data/worldCatalog.ts';

test('validates Firestore IDs and sanitizes slugs safely', () => {
  assert.equal(isValidFirestoreId('world-1'), true);
  assert.equal(isValidFirestoreId('kelas_7a-2026'), true);
  assert.equal(isValidFirestoreId('bad/id'), false);
  assert.equal(isValidFirestoreId(''), false);

  assert.equal(sanitizeSlugId('Kelas VII-A (Pagi)'), 'kelas-vii-a-pagi');
  assert.ok(sanitizeSlugId('!!!', 'kls').startsWith('kls-'));
});

test('calculates player level, title, and progress separately from literacy scores', () => {
  assert.equal(computePlayerLevelFromXp(0), 1);
  assert.equal(computePlayerLevelFromXp(249), 1);
  assert.equal(computePlayerLevelFromXp(250), 2);
  assert.equal(computePlayerLevelFromXp(500), 3);
  assert.equal(computeLevelProgressPercent(125), 50);

  const summary = buildGamificationSummary({
    xp: 600,
    coins: 120,
    playerLevel: 1,
    crystalsFound: ['world-1'],
    questStreak: 4,
  });
  assert.equal(summary.level, 3);
  assert.equal(summary.title, 'Curious Reader');
  assert.equal(summary.crystalsCount, 1);
  assert.equal(summary.progressPercent, 40);
});

test('evaluates competency mastery without conflating XP', () => {
  assert.equal(evaluateCompetencyMastery(undefined, 75), 'belum_diukur');
  assert.equal(evaluateCompetencyMastery(40, 75), 'perlu_bimbingan');
  assert.equal(evaluateCompetencyMastery(65, 75), 'berkembang');
  assert.equal(evaluateCompetencyMastery(82, 75), 'tercapai');
});

test('recommends weakest measured competency first, otherwise first unmeasured', () => {
  const focusMeasured = getRecommendedFocusCompetency(INITIAL_COMPETENCIES, {
    'comp-info': 80,
    'comp-makna': 52,
    'comp-inferensi': 64,
  });
  assert.equal(focusMeasured?.id, 'comp-makna');

  const focusUnmeasured = getRecommendedFocusCompetency(INITIAL_COMPETENCIES, {
    'comp-info': 85,
  });
  assert.equal(focusUnmeasured?.id, 'comp-makna');
});

test('checks world unlock rules accurately for student and admin', () => {
  const w1 = INITIAL_WORLDS[0];
  const w2 = INITIAL_WORLDS[1];

  assert.equal(isWorldUnlockedForStudent(w1, [], 'SISWA'), true);
  assert.equal(isWorldUnlockedForStudent(w2, [], 'SISWA'), false);
  assert.equal(isWorldUnlockedForStudent(w2, ['world-1'], 'SISWA'), true);
  assert.equal(isWorldUnlockedForStudent(w2, [], 'ADMIN'), true);
  assert.equal(
    isWorldUnlockedForStudent({ ...w2, status: 'draft' }, ['world-1'], 'SISWA'),
    false
  );
});

test('computes mission completion rewards safely on first clear and replay', async () => {
  const { computeMissionCompletionUpdate } = await import('./literaLogic.ts');
  const baseProgress = {
    uid: 'u1',
    xp: 0,
    coins: 0,
    playerLevel: 1,
    title: 'New Explorer',
    questStreak: 0,
    crystalsFound: [],
    completedQuestIds: [],
    activeWorldId: 'world-1',
    competencyScores: {},
    aiHintsUsed: 0,
  };

  const first = computeMissionCompletionUpdate(baseProgress, {
    questId: 'quest-w1-m1',
    worldId: 'world-1',
    competencyId: 'comp-info',
    baseXp: 150,
    baseCoins: 60,
    totalSteps: 3,
    wrongAttempts: 1,
  });

  assert.equal(first.isFirstClear, true);
  assert.equal(first.xp, 150);
  assert.equal(first.coins, 60);
  assert.equal(first.questStreak, 1);
  assert.equal(first.masteryScore, 82);
  assert.deepEqual(first.crystalsFound, ['world-1']);
  assert.deepEqual(first.completedQuestIds, ['quest-w1-m1']);
  assert.equal(first.competencyScores['comp-info'], 82);

  // Replay tidak menggandakan kristal atau daftar misi selesai
  const replay = computeMissionCompletionUpdate(
    { ...baseProgress, ...first },
    {
      questId: 'quest-w1-m1',
      worldId: 'world-1',
      competencyId: 'comp-info',
      baseXp: 150,
      baseCoins: 60,
      totalSteps: 3,
      wrongAttempts: 0,
    }
  );

  assert.equal(replay.isFirstClear, false);
  assert.equal(replay.crystalsFound.length, 1);
  assert.equal(replay.completedQuestIds.length, 1);
  assert.equal(replay.xp, 175);
  assert.equal(replay.competencyScores['comp-info'], 100);
});

test('builds literacy stage report highlighting weak stages and active stage', async () => {
  const { buildLiteracyReport } = await import('./literaLogic.ts');
  const { LITERACY_STAGES } = await import('../data/worldCatalog.ts');

  const report = buildLiteracyReport(LITERACY_STAGES, INITIAL_COMPETENCIES, {
    'comp-info': 85,
    'comp-makna': 55,
    'comp-inferensi': 62,
  });

  assert.equal(report.masteredCount, 1);
  assert.equal(report.measuredCount, 3);
  assert.equal(report.weakStages.length, 2);
  assert.equal(report.weakStages[0].competencyId, 'comp-makna');
  assert.equal(report.currentStageLevel, 2);
  assert.equal(report.unmeasuredStages.length, 3);
  assert.ok(report.primaryRecommendation.includes('Tahap 2'));
});

test('strictly locks stages 2-6 until previous stage is completed and derives active stage automatically', () => {
  const worlds = INITIAL_WORLDS.slice(0, 6);
  // Baru mulai: hanya Tahap 1 terbuka, Tahap 2-6 terkunci
  assert.equal(isWorldUnlockedStrictly(worlds[0], worlds, [], {}, 'SISWA'), true);
  assert.equal(isWorldUnlockedStrictly(worlds[1], worlds, [], {}, 'SISWA'), false);
  assert.equal(isWorldUnlockedStrictly(worlds[5], worlds, [], {}, 'SISWA'), false);
  assert.equal(getStudentActiveStageWorld(worlds, [], {})?.order, 1);

  // Admin tetap bisa membuka semua tahap untuk kurasi
  assert.equal(isWorldUnlockedStrictly(worlds[4], worlds, [], {}, 'ADMIN'), true);

  // Setelah menyelesaikan Tahap 1, hanya Tahap 2 yang terbuka dan otomatis jadi tahap aktif
  assert.equal(isWorldUnlockedStrictly(worlds[1], worlds, ['quest-w1-m1'], {}, 'SISWA'), true);
  assert.equal(isWorldUnlockedStrictly(worlds[2], worlds, ['quest-w1-m1'], {}, 'SISWA'), false);
  assert.equal(getStudentActiveStageWorld(worlds, ['quest-w1-m1'], {})?.order, 2);

  // Untuk genre custom (misal cerpen-w1..w6), cek berdasarkan quest-cerpen-w1-ai
  const cerpenWorlds = worlds.map((w) => ({
    ...w,
    id: `cerpen-w${w.order}`,
    prerequisiteWorldId: w.order > 1 ? `cerpen-w${w.order - 1}` : '',
  }));
  assert.equal(isWorldUnlockedStrictly(cerpenWorlds[1], cerpenWorlds, ['quest-w1-m1'], {}, 'SISWA'), false);
  assert.equal(
    isWorldUnlockedStrictly(cerpenWorlds[1], cerpenWorlds, ['quest-cerpen-w1-ai'], {}, 'SISWA'),
    true
  );
  assert.equal(
    isWorldUnlockedStrictly(cerpenWorlds[2], cerpenWorlds, ['quest-cerpen-w1-ai'], {}, 'SISWA'),
    false
  );
  assert.equal(getStudentActiveStageWorld(cerpenWorlds, ['quest-cerpen-w1-ai'], {})?.id, 'cerpen-w2');
});

test('scores students honestly based on attempts per step (1st try vs multi-try)', () => {
  assert.equal(computeStepHonestyScore(1), 100);
  assert.equal(computeStepHonestyScore(2), 75);
  assert.equal(computeStepHonestyScore(3), 55);
  assert.equal(computeStepHonestyScore(4), 40);
  assert.equal(computeStepHonestyScore(7), 40);

  const firstTrySummary = computeAttemptSummary([1, 1, 1, 1, 1]);
  assert.equal(firstTrySummary.masteryScore, 100);
  assert.equal(firstTrySummary.firstTryCorrectCount, 5);
  assert.equal(firstTrySummary.multiTryCount, 0);
  assert.equal(firstTrySummary.totalAttempts, 5);

  const multiTrySummary = computeAttemptSummary([1, 2, 3, 1, 2]);
  assert.equal(multiTrySummary.masteryScore, 81); // (100+75+55+100+75)/5 = 81
  assert.equal(multiTrySummary.firstTryCorrectCount, 2);
  assert.equal(multiTrySummary.multiTryCount, 3);
  assert.equal(multiTrySummary.totalAttempts, 9);
  assert.ok(firstTrySummary.masteryScore > multiTrySummary.masteryScore);

  const baseProgress = {
    uid: 'u1',
    xp: 0,
    coins: 0,
    playerLevel: 1,
    title: 'New Explorer',
    questStreak: 0,
    crystalsFound: [],
    completedQuestIds: [],
    activeWorldId: 'world-1',
    competencyScores: {},
    aiHintsUsed: 0,
  };
  const perfect = computeMissionCompletionUpdate(baseProgress, {
    questId: 'q1',
    worldId: 'world-1',
    competencyId: 'comp-info',
    baseXp: 150,
    baseCoins: 60,
    totalSteps: 5,
    wrongAttempts: 0,
    stepAttemptsList: [1, 1, 1, 1, 1],
  });
  const retried = computeMissionCompletionUpdate(baseProgress, {
    questId: 'q1',
    worldId: 'world-1',
    competencyId: 'comp-info',
    baseXp: 150,
    baseCoins: 60,
    totalSteps: 5,
    wrongAttempts: 4,
    stepAttemptsList: [1, 2, 3, 1, 2],
  });
  assert.equal(perfect.masteryScore, 100);
  assert.equal(retried.masteryScore, 81);
  assert.equal(perfect.firstTryCorrectCount, 5);
  assert.equal(retried.multiTryCount, 3);
  assert.equal(retried.totalAttempts, 9);
});
