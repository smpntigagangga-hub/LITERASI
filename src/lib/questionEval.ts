/**
 * Logika murni evaluasi & metadata tampilan untuk 6 model soal literasi:
 * Pilihan Ganda (4 opsi), Mencocokkan, Pilihan Ganda Kompleks (>1 benar),
 * Benar-Salah, Jawaban Singkat (diketik), dan Jawaban Panjang (min. 1 kalimat utuh).
 */
import type { QuestionType, StoredWorldQuestStep } from '../types/litera';

export interface QuestionTypeMeta {
  type: QuestionType;
  label: string;
  shortLabel: string;
  instruction: string;
}

export const QUESTION_TYPE_META: Record<QuestionType, QuestionTypeMeta> = {
  multiple_choice: {
    type: 'multiple_choice',
    label: 'Pilihan Ganda (4 Opsi)',
    shortLabel: 'PG 4 Opsi',
    instruction: 'Pilih satu jawaban paling tepat berdasarkan bukti pada teks.',
  },
  matching: {
    type: 'matching',
    label: 'Mencocokkan',
    shortLabel: 'Mencocokkan',
    instruction: 'Pasangkan setiap item di kiri dengan keterangan yang sesuai di kanan.',
  },
  complex_mc: {
    type: 'complex_mc',
    label: 'Pilihan Ganda Kompleks',
    shortLabel: 'PG Kompleks',
    instruction: 'Centang semua jawaban yang benar (jawaban benar lebih dari satu).',
  },
  true_false: {
    type: 'true_false',
    label: 'Benar – Salah',
    shortLabel: 'Benar / Salah',
    instruction: 'Tentukan Benar atau Salah untuk setiap pernyataan di bawah ini.',
  },
  short_answer: {
    type: 'short_answer',
    label: 'Jawaban Diketik',
    shortLabel: 'Isian Singkat',
    instruction: 'Ketik jawaban singkat dan tepat sesuai informasi di dalam bacaan.',
  },
  long_answer: {
    type: 'long_answer',
    label: 'Jawaban Panjang (Min. 1 Kalimat Utuh)',
    shortLabel: 'Jawaban Panjang',
    instruction: 'Tulis jawaban lengkap minimal 1 kalimat utuh yang disertai alasan/bukti dari bacaan.',
  },
};

export const ORDERED_QUESTION_TYPES: QuestionType[] = [
  'multiple_choice',
  'matching',
  'complex_mc',
  'true_false',
  'short_answer',
  'long_answer',
];

export function getStepType(
  step: Pick<
    StoredWorldQuestStep,
    'type' | 'matchingPairs' | 'trueFalseStatements' | 'acceptedAnswers' | 'requiredKeywords' | 'minWords'
  >
): QuestionType {
  if (step.type && step.type in QUESTION_TYPE_META) {
    return step.type;
  }
  if (step.matchingPairs && step.matchingPairs.length > 0) return 'matching';
  if (step.trueFalseStatements && step.trueFalseStatements.length > 0) return 'true_false';
  if ((step.requiredKeywords && step.requiredKeywords.length > 0) || typeof step.minWords === 'number') {
    return 'long_answer';
  }
  if (step.acceptedAnswers && step.acceptedAnswers.length > 0) return 'short_answer';
  return 'multiple_choice';
}

export function getQuestionTypeMeta(type: QuestionType): QuestionTypeMeta {
  return QUESTION_TYPE_META[type];
}

export function normalizeAnswerText(text: string): string {
  return text
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function getMatchingRightOptions(step: StoredWorldQuestStep): string[] {
  const pairRights = (step.matchingPairs || []).map((p) => p.right.trim()).filter(Boolean);
  const custom = (step.matchingOptions || []).map((o) => o.trim()).filter(Boolean);
  const merged = Array.from(new Set([...custom, ...pairRights]));
  // Urutan deterministik agar tidak berubah saat komponen re-render
  return merged.sort((a, b) => a.localeCompare(b, 'id'));
}

export interface EvalResult {
  correct: boolean;
  feedback: string;
  incomplete?: boolean;
  correctCount?: number;
  totalCount?: number;
}

export function evaluateMultipleChoice(
  step: StoredWorldQuestStep,
  selectedChoiceId: string
): EvalResult {
  const choice = (step.choices || []).find((c) => c.id === selectedChoiceId);
  if (!choice) {
    return {
      correct: false,
      incomplete: true,
      feedback: 'Pilih salah satu opsi jawaban terlebih dahulu.',
    };
  }
  return {
    correct: choice.isCorrect,
    feedback:
      choice.feedback ||
      (choice.isCorrect
        ? step.successFeedback || 'Tepat! Pilihanmu sesuai dengan bukti pada bacaan.'
        : step.retryFeedback || 'Belum tepat. Periksa kembali bagian teks yang dirujuk.'),
  };
}

export function evaluateComplexMc(
  step: StoredWorldQuestStep,
  selectedIds: string[]
): EvalResult {
  const choices = step.choices || [];
  const correctIds = choices.filter((c) => c.isCorrect).map((c) => c.id);
  const pickedSet = new Set(selectedIds);

  if (pickedSet.size === 0) {
    return {
      correct: false,
      incomplete: true,
      feedback: 'Centang minimal satu pilihan sebelum memeriksa jawaban.',
    };
  }

  let matchedCorrect = 0;
  let pickedWrong = 0;
  for (const c of choices) {
    if (c.isCorrect && pickedSet.has(c.id)) matchedCorrect++;
    if (!c.isCorrect && pickedSet.has(c.id)) pickedWrong++;
  }

  const allRight = matchedCorrect === correctIds.length && pickedWrong === 0;
  if (allRight) {
    return {
      correct: true,
      correctCount: matchedCorrect,
      totalCount: correctIds.length,
      feedback:
        step.successFeedback ||
        `Tepat! Seluruh ${correctIds.length} pernyataan benar berhasil kamu temukan tanpa pengecoh.`,
    };
  }

  const hintDetail =
    pickedWrong > 0
      ? `Ada pilihan yang kurang tepat (${matchedCorrect} dari ${correctIds.length} pernyataan benar tercentang).`
      : `Masih kurang lengkap (${matchedCorrect} dari ${correctIds.length} pernyataan benar tercentang).`;

  return {
    correct: false,
    correctCount: matchedCorrect,
    totalCount: correctIds.length,
    feedback: `${step.retryFeedback || 'Periksa kembali bukti pada teks.'} ${hintDetail}`,
  };
}

export function evaluateMatching(
  step: StoredWorldQuestStep,
  selections: Record<string, string>
): EvalResult {
  const pairs = step.matchingPairs || [];
  if (pairs.length === 0) {
    return { correct: false, incomplete: true, feedback: 'Pasangan mencocokkan belum tersedia.' };
  }

  const unanswered = pairs.filter((p) => !(selections[p.id] || '').trim());
  if (unanswered.length > 0) {
    return {
      correct: false,
      incomplete: true,
      feedback: `Lengkapi semua pasangan terlebih dahulu (${pairs.length - unanswered.length} dari ${pairs.length} terisi).`,
    };
  }

  let correctCount = 0;
  for (const p of pairs) {
    if (normalizeAnswerText(selections[p.id] || '') === normalizeAnswerText(p.right)) {
      correctCount++;
    }
  }

  const allRight = correctCount === pairs.length;
  return {
    correct: allRight,
    correctCount,
    totalCount: pairs.length,
    feedback: allRight
      ? step.successFeedback ||
        `Tepat! Seluruh ${pairs.length} pasangan cocok dengan bukti pada bacaan.`
      : `${step.retryFeedback || 'Ada pasangan yang belum sesuai bukti teks.'} (${correctCount} dari ${pairs.length} pasangan sudah tepat.)`,
  };
}

export function evaluateTrueFalse(
  step: StoredWorldQuestStep,
  selections: Record<string, boolean | undefined>
): EvalResult {
  const statements = step.trueFalseStatements || [];
  if (statements.length === 0) {
    return { correct: false, incomplete: true, feedback: 'Pernyataan Benar–Salah belum tersedia.' };
  }

  const answeredCount = statements.filter((s) => typeof selections[s.id] === 'boolean').length;
  if (answeredCount < statements.length) {
    return {
      correct: false,
      incomplete: true,
      feedback: `Pilih Benar atau Salah untuk semua pernyataan (${answeredCount} dari ${statements.length} terjawab).`,
    };
  }

  let correctCount = 0;
  for (const s of statements) {
    if (selections[s.id] === s.isTrue) {
      correctCount++;
    }
  }

  const allRight = correctCount === statements.length;
  return {
    correct: allRight,
    correctCount,
    totalCount: statements.length,
    feedback: allRight
      ? step.successFeedback ||
        `Tepat! Semua ${statements.length} pernyataan berhasil kamu verifikasi dengan benar.`
      : `${step.retryFeedback || 'Beberapa pernyataan perlu diperiksa ulang di dalam teks.'} (${correctCount} dari ${statements.length} pernyataan sudah tepat.)`,
  };
}

export function evaluateShortAnswer(
  step: StoredWorldQuestStep,
  typedText: string
): EvalResult {
  const cleanedInput = normalizeAnswerText(typedText);
  if (!cleanedInput) {
    return {
      correct: false,
      incomplete: true,
      feedback: 'Ketik jawabanmu terlebih dahulu sebelum memeriksa.',
    };
  }

  const accepted = (step.acceptedAnswers || [])
    .map((a) => normalizeAnswerText(a))
    .filter(Boolean);
  if (accepted.length === 0) {
    return {
      correct: true,
      feedback: step.successFeedback || 'Jawabanmu tercatat.',
    };
  }

  const mode = step.matchMode || 'contains_any';
  let isMatch = false;

  if (mode === 'exact') {
    isMatch = accepted.some((ans) => cleanedInput === ans);
  } else if (mode === 'contains_all') {
    // Mendukung urutan frasa lengkap atau seluruh kata kunci utama muncul berurutan/terpenuhi
    const tokens = Array.from(
      new Set(
        accepted[0]
          .split(' ')
          .filter((w) => w.length >= 2)
      )
    );
    isMatch =
      accepted.some((ans) => cleanedInput === ans || cleanedInput.includes(ans)) ||
      (tokens.length > 0 && tokens.every((tok) => cleanedInput.includes(tok)));
  } else {
    isMatch = accepted.some(
      (ans) =>
        cleanedInput === ans ||
        cleanedInput.includes(ans) ||
        (ans.length >= 4 && cleanedInput.length >= 3 && ans.includes(cleanedInput) && cleanedInput.length >= Math.floor(ans.length * 0.7))
    );
  }

  return {
    correct: isMatch,
    feedback: isMatch
      ? step.successFeedback || 'Tepat! Jawaban yang kamu ketik sesuai dengan bukti pada bacaan.'
      : step.retryFeedback ||
        'Jawabanmu belum sesuai kata kunci utama di dalam bacaan. Coba periksa kembali bagian teks yang ditunjuk.',
  };
}

export function countAnswerWords(text: string): number {
  const cleaned = normalizeAnswerText(text);
  if (!cleaned) return 0;
  return cleaned.split(' ').filter(Boolean).length;
}

/**
 * Evaluasi jawaban panjang minimal 1 kalimat utuh:
 * - Memeriksa jumlah kata minimum (default 6 kata) dan variasi kata unik (mencegah spam kata sama).
 * - Jika step menyediakan requiredKeywords, minimal separuh kata kunci (min 1, maks 2) harus muncul.
 */
export function evaluateLongAnswer(
  step: StoredWorldQuestStep,
  typedText: string
): EvalResult {
  const raw = typedText.trim();
  const cleaned = normalizeAnswerText(raw);
  const minWords = Math.max(4, Math.min(30, Math.round(step.minWords || 6)));

  if (!cleaned) {
    return {
      correct: false,
      incomplete: true,
      feedback: `Tulis jawabanmu dalam minimal 1 kalimat utuh (minimal ${minWords} kata).`,
    };
  }

  const words = cleaned.split(' ').filter(Boolean);
  const meaningfulWords = words.filter((w) => /[a-z]/.test(w) && w.length >= 2);
  const uniqueWords = new Set(words);
  const minUnique = Math.min(4, Math.max(3, minWords - 2));

  if (words.length < minWords || meaningfulWords.length < Math.min(4, minWords)) {
    return {
      correct: false,
      incomplete: true,
      feedback: `Jawaban masih terlalu singkat (${words.length}/${minWords} kata). Susun minimal 1 kalimat utuh yang lengkap dan jelas.`,
    };
  }

  if (uniqueWords.size < minUnique) {
    return {
      correct: false,
      incomplete: false,
      feedback:
        'Jawaban terlihat mengulang kata yang sama. Tuliskan 1 kalimat utuh dengan gagasan dan alasan yang jelas berdasarkan bacaan.',
    };
  }

  const keywords = (step.requiredKeywords || [])
    .map((k) => normalizeAnswerText(k))
    .filter(Boolean);

  if (keywords.length === 0) {
    return {
      correct: true,
      feedback:
        step.successFeedback ||
        'Bagus! Jawabanmu sudah berupa kalimat utuh dan jelas berdasarkan bacaan.',
    };
  }

  const matchedKeywords = keywords.filter((kw) => cleaned.includes(kw));
  const needed = Math.min(2, Math.max(1, Math.ceil(keywords.length / 2)));

  if (matchedKeywords.length >= needed) {
    return {
      correct: true,
      correctCount: matchedKeywords.length,
      totalCount: keywords.length,
      feedback:
        step.successFeedback ||
        'Hebat! Jawaban panjangmu tersusun dalam kalimat utuh dan didukung bukti penting dari bacaan.',
    };
  }

  return {
    correct: false,
    correctCount: matchedKeywords.length,
    totalCount: keywords.length,
    feedback:
      step.retryFeedback ||
      `Kalimatmu sudah cukup panjang, namun bukti utama dari bacaan belum lengkap. Coba kaitkan jawabanmu dengan isi teks yang diminta.`,
  };
}

