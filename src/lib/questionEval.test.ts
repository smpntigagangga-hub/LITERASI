import assert from 'node:assert/strict';
import test from 'node:test';
import { WORLD1_MISSION_1 } from '../data/questWorld1';
import {
  countAnswerWords,
  evaluateComplexMc,
  evaluateLongAnswer,
  evaluateMatching,
  evaluateMultipleChoice,
  evaluateShortAnswer,
  evaluateTrueFalse,
  getMatchingRightOptions,
  getStepType,
  normalizeAnswerText,
} from './questionEval';

test('WORLD1_MISSION_1 includes all 6 requested question models', () => {
  const types = WORLD1_MISSION_1.steps.map((s) => getStepType(s));
  assert.deepEqual(types, [
    'multiple_choice',
    'matching',
    'complex_mc',
    'true_false',
    'short_answer',
    'long_answer',
  ]);
  // Pilihan ganda harus punya 4 opsi
  assert.equal(WORLD1_MISSION_1.steps[0].choices?.length, 4);
  // Pilihan ganda kompleks harus punya >1 jawaban benar
  const complexCorrect = (WORLD1_MISSION_1.steps[2].choices || []).filter((c) => c.isCorrect);
  assert.ok(complexCorrect.length >= 2);
});

test('evaluateMultipleChoice handles right, wrong, and missing selection', () => {
  const step = WORLD1_MISSION_1.steps[0];
  assert.equal(evaluateMultipleChoice(step, '').incomplete, true);
  assert.equal(evaluateMultipleChoice(step, 's1-a').correct, false);
  assert.equal(evaluateMultipleChoice(step, 's1-c').correct, true);
  assert.equal(evaluateMultipleChoice(step, 's1-d').correct, false);
});

test('evaluateMatching requires every pair and checks accuracy strictly', () => {
  const step = WORLD1_MISSION_1.steps[1];
  const opts = getMatchingRightOptions(step);
  assert.ok(opts.length >= 3);
  assert.equal(evaluateMatching(step, { 'm-1': 'Menuju jurang kering' }).incomplete, true);
  assert.equal(
    evaluateMatching(step, {
      'm-1': 'Dipenuhi rawa berkabut',
      'm-2': 'Menuju jurang kering',
      'm-3': 'Berhenti lima detik di altar batu',
    }).correct,
    false
  );
  assert.equal(
    evaluateMatching(step, {
      'm-1': 'Menuju jurang kering',
      'm-2': 'Dipenuhi rawa berkabut',
      'm-3': 'Berhenti lima detik di altar batu',
    }).correct,
    true
  );
});

test('evaluateComplexMc requires all correct options and zero wrong options', () => {
  const step = WORLD1_MISSION_1.steps[2];
  assert.equal(evaluateComplexMc(step, []).incomplete, true);
  assert.equal(evaluateComplexMc(step, ['s3-a']).correct, false);
  assert.equal(evaluateComplexMc(step, ['s3-a', 's3-b', 's3-c']).correct, false);
  assert.equal(evaluateComplexMc(step, ['s3-a', 's3-c']).correct, true);
});

test('evaluateTrueFalse checks completion and every boolean judgment', () => {
  const step = WORLD1_MISSION_1.steps[3];
  assert.equal(evaluateTrueFalse(step, { 'tf-1': true }).incomplete, true);
  assert.equal(
    evaluateTrueFalse(step, { 'tf-1': true, 'tf-2': true, 'tf-3': true }).correct,
    false
  );
  assert.equal(
    evaluateTrueFalse(step, { 'tf-1': true, 'tf-2': false, 'tf-3': true }).correct,
    true
  );
});

test('evaluateShortAnswer normalizes punctuation and casing across match modes', () => {
  assert.equal(normalizeAnswerText('  Desir, Gemericik!   Hening. '), 'desir gemericik hening');
  const step = WORLD1_MISSION_1.steps[4];
  assert.equal(evaluateShortAnswer(step, '   ').incomplete, true);
  assert.equal(evaluateShortAnswer(step, 'desir, gemericik, hening!').correct, true);
  assert.equal(evaluateShortAnswer(step, 'Hening saja').correct, false);
  assert.equal(evaluateShortAnswer(step, 'DESIR dan GEMERICIK lalu HENING').correct, true);
  assert.equal(
    evaluateShortAnswer(
      { ...step, acceptedAnswers: ['kota kata'], matchMode: 'exact' },
      'Kota Kata!'
    ).correct,
    true
  );
  assert.equal(
    evaluateShortAnswer(
      { ...step, acceptedAnswers: ['air sungai'], matchMode: 'contains_any' },
      'melalui air sungai di barat'
    ).correct,
    true
  );
});

test('evaluateLongAnswer enforces at least one complete sentence and evidence keywords', () => {
  const step = WORLD1_MISSION_1.steps[5];
  assert.equal(countAnswerWords('   '), 0);
  assert.equal(countAnswerWords('Banyak penjelajah gagal karena terburu-buru.'), 6);
  assert.equal(evaluateLongAnswer(step, '').incomplete, true);
  assert.equal(evaluateLongAnswer(step, 'terburu buru').incomplete, true);
  assert.equal(
    evaluateLongAnswer(step, 'altar altar altar altar altar altar altar').correct,
    false
  );
  assert.equal(
    evaluateLongAnswer(step, 'Saya tidak suka berjalan di hutan pada pagi hari yang sangat dingin sekali').correct,
    false
  );
  assert.equal(
    evaluateLongAnswer(
      step,
      'Banyak penjelajah gagal karena terlalu terburu-buru dan tidak berhenti lima detik di depan altar batu.'
    ).correct,
    true
  );
  assert.equal(
    evaluateLongAnswer(
      { ...step, requiredKeywords: [], minWords: 6 },
      'Cerita ini sangat menarik untuk dibaca bersama teman di sekolah.'
    ).correct,
    true
  );
});
