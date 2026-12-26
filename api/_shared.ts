/**
 * Utilitas bersama untuk Vercel Serverless Functions (/api/*).
 * Tidak menggunakan Express agar kompatibel penuh dengan runtime serverless Vercel.
 */
import { GoogleGenAI } from '@google/genai';

export interface VercelLikeRequest {
  method?: string;
  body?: unknown;
  headers?: Record<string, string | string[] | undefined>;
}

export interface VercelLikeResponse {
  status: (code: number) => VercelLikeResponse;
  json: (payload: unknown) => unknown;
  setHeader?: (name: string, value: string) => void;
  end?: () => unknown;
}

export const GEMINI_FAST_MODEL = 'gemini-3.5-flash-lite';

export const LYRA_SYSTEM_BASE = [
  'Kamu adalah LYRA — The Wisdom Guide, pendamping kristal bercahaya di dalam game petualangan literasi SMP "LITERA QUEST — The Lost World of Knowledge".',
  'Aturan mutlak:',
  '1. JANGAN PERNAH memberikan jawaban akhir atau membocorkan kunci tantangan.',
  '2. Gunakan bahasa Indonesia yang ramah, tidak menghakimi, tidak mempermalukan, dan ringkas (maksimal 2–3 kalimat).',
  '3. Ajukan SATU pertanyaan pemantik dalam satu waktu untuk mendorong siswa memeriksa bukti dari bacaan.',
].join('\n');

export const HINT_LEVEL_GUIDES: Record<number, string> = {
  1: 'LEVEL 1 (GENERAL HINT): Beri petunjuk umum tentang hal utama yang perlu diperhatikan siswa.',
  2: 'LEVEL 2 (TEXT DIRECTION): Arahkan siswa ke paragraf atau bagian dokumen yang relevan tanpa mengutip jawabannya.',
  3: 'LEVEL 3 (THINKING QUESTION): Ajukan satu pertanyaan berpikir untuk membantu siswa menghubungkan petunjuk.',
  4: 'LEVEL 4 (REASONING SUPPORT): Bantu siswa meninjau ulang kekuatan bukti dan alasan yang sedang mereka bangun.',
};

export function getDeepSeekKey(): string | null {
  const key = process.env.DEEPSEEK_API_KEY;
  if (!key || key === 'MY_DEEPSEEK_API_KEY' || key.trim() === '') {
    return null;
  }
  return key.trim();
}

export function getGeminiKey(): string | null {
  const key = process.env.GEMINI_API_KEY;
  if (!key || key === 'MY_GEMINI_API_KEY' || key.trim() === '') {
    return null;
  }
  return key.trim();
}

export function getGeminiClient(): GoogleGenAI | null {
  const apiKey = getGeminiKey();
  if (!apiKey) return null;
  return new GoogleGenAI({
    apiKey,
    httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
  });
}

export function parseJsonBody(req: VercelLikeRequest): Record<string, unknown> {
  if (!req.body) return {};
  if (typeof req.body === 'string') {
    try {
      const parsed = JSON.parse(req.body);
      return parsed && typeof parsed === 'object' ? (parsed as Record<string, unknown>) : {};
    } catch {
      return {};
    }
  }
  return typeof req.body === 'object' ? (req.body as Record<string, unknown>) : {};
}

export function withTimeout<T>(promise: Promise<T>, ms: number, label: string): Promise<T> {
  return Promise.race([
    promise,
    new Promise<T>((_, reject) =>
      setTimeout(() => reject(new Error(`${label} timeout setelah ${Math.round(ms / 1000)} detik.`)), ms)
    ),
  ]);
}

export async function runWithRetry<T>(
  task: () => Promise<T>,
  timeoutMs: number,
  maxAttempts: number,
  label: string
): Promise<T> {
  let lastErr: unknown = null;
  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    try {
      return await withTimeout(task(), timeoutMs, `${label} (percobaan ${attempt})`);
    } catch (err) {
      lastErr = err;
    }
  }
  throw lastErr instanceof Error ? lastErr : new Error(`${label} gagal diproses.`);
}

export function parseGeneratedDocumentText(
  rawText: string,
  docId: 'doc-1' | 'doc-2',
  defaultLabel: string,
  defaultTitle: string,
  defaultSubtitle: string
) {
  const normalized = rawText.replace(/\r\n/g, '\n').trim();
  const titleMatch = /^JUDUL\s*:\s*(.+)$/im.exec(normalized);
  const subtitleMatch = /^SUBJUDUL\s*:\s*(.+)$/im.exec(normalized);

  const title = (titleMatch?.[1] || defaultTitle).trim().replace(/^\*+|\*+$/g, '').slice(0, 100);
  const subtitle = (subtitleMatch?.[1] || defaultSubtitle)
    .trim()
    .replace(/^\*+|\*+$/g, '')
    .slice(0, 120);

  const bodyLines = normalized
    .split('\n')
    .filter((line) => !/^(?:JUDUL|SUBJUDUL)\s*:/i.test(line.trim()));
  const body = bodyLines.join('\n').trim();

  const sections: { heading: string; text: string }[] = [];
  const markerRe =
    /^(?:\[\s*BAGIAN\s+\d+\s*(?:[-–—:]\s*([^\]]+))?\]|===?\s*([^=\n]+?)\s*===?|P(\d+)\s*(?:\(([^)]+)\))?\s*:)\s*(.*)$/i;

  let currentHeading = '';
  let currentBuf: string[] = [];

  const flushCurrent = () => {
    const joined = currentBuf.join('\n').trim();
    if (joined) {
      sections.push({
        heading: (currentHeading || `Bagian ${sections.length + 1}`).trim().slice(0, 60),
        text: joined,
      });
    }
    currentBuf = [];
  };

  for (const rawLine of body.split('\n')) {
    const trimmed = rawLine.trim();
    const m = markerRe.exec(trimmed);
    if (m) {
      flushCurrent();
      currentHeading = m[1] || m[2] || m[4] || `Bagian ${sections.length + 1}`;
      if (m[5]?.trim()) {
        currentBuf.push(m[5].trim());
      }
      continue;
    }
    currentBuf.push(rawLine);
  }
  flushCurrent();

  let finalParagraphs = sections;
  if (finalParagraphs.length <= 1 && body.includes('\n\n')) {
    finalParagraphs = body
      .split(/\n{2,}/)
      .map((chunk) => chunk.trim())
      .filter(Boolean)
      .map((text, idx) => ({
        heading: `Bagian ${idx + 1}`,
        text,
      }));
  }

  if (finalParagraphs.length === 0) {
    finalParagraphs = [{ heading: 'Bagian 1', text: body || defaultTitle }];
  }

  if (finalParagraphs.length > 5) {
    const head = finalParagraphs.slice(0, 4);
    const tailText = finalParagraphs
      .slice(4)
      .map((p) => p.text)
      .join('\n\n');
    finalParagraphs = [...head, { heading: finalParagraphs[4].heading || 'Bagian 5', text: tailText }];
  }

  return {
    id: docId,
    label: defaultLabel,
    title,
    subtitle,
    paragraphs: finalParagraphs.map((p, pi) => ({
      id: `${docId}-p${pi + 1}`,
      heading: p.heading.replace(/^\*+|\*+$/g, '').slice(0, 60),
      text: p.text.slice(0, 1400),
    })),
  };
}

export function extractJsonObject(raw: string): Record<string, unknown> {
  const cleaned = raw
    .trim()
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/\s*```$/i, '')
    .trim();
  const start = cleaned.indexOf('{');
  const end = cleaned.lastIndexOf('}');
  if (start === -1 || end === -1 || end <= start) {
    throw new Error('Format JSON tantangan dari AI tidak ditemukan.');
  }
  return JSON.parse(cleaned.slice(start, end + 1)) as Record<string, unknown>;
}

export type NormalizedStepType =
  | 'multiple_choice'
  | 'matching'
  | 'complex_mc'
  | 'true_false'
  | 'short_answer'
  | 'long_answer';

export interface RawGeneratedStep {
  id?: string;
  stageNumber?: number;
  type?: string;
  title?: string;
  focusCompetency?: string;
  prompt?: string;
  relatedDocId?: string;
  lyraFallbackHint?: string;
  successFeedback?: string;
  retryFeedback?: string;
  choices?: Array<{
    id?: string;
    label?: string;
    text?: string;
    isCorrect?: boolean;
    feedback?: string;
  }>;
  matchingPairs?: Array<{ id?: string; left?: string; right?: string }>;
  matchingOptions?: string[];
  trueFalseStatements?: Array<{
    id?: string;
    statement?: string;
    isTrue?: boolean;
    explanation?: string;
  }>;
  acceptedAnswers?: string[];
  matchMode?: string;
  shortAnswerPlaceholder?: string;
  minWords?: number;
  requiredKeywords?: string[];
  longAnswerPlaceholder?: string;
  sampleAnswer?: string;
}

export function normalizeGeneratedStep(
  raw: RawGeneratedStep,
  forcedType: NormalizedStepType,
  stageNumber: number,
  literacyLevel: string
) {
  const baseId = `step-${stageNumber}`;
  const common = {
    id: String(raw.id || baseId).slice(0, 24),
    stageNumber,
    type: forcedType,
    title: String(raw.title || `Tahap ${stageNumber}`).slice(0, 80),
    focusCompetency: String(raw.focusCompetency || literacyLevel).slice(0, 80),
    prompt: String(raw.prompt || '').slice(0, 320),
    relatedDocId: raw.relatedDocId === 'doc-2' ? 'doc-2' : 'doc-1',
    lyraFallbackHint: String(
      raw.lyraFallbackHint || 'Periksa kembali petunjuk utama di dokumen bacaan.'
    ).slice(0, 280),
    successFeedback: raw.successFeedback
      ? String(raw.successFeedback).slice(0, 320)
      : 'Tepat! Jawabanmu sesuai dengan bukti di dalam bacaan.',
    retryFeedback: raw.retryFeedback
      ? String(raw.retryFeedback).slice(0, 320)
      : 'Belum tepat. Periksa kembali bagian dokumen yang dirujuk.',
  };

  if (forcedType === 'multiple_choice') {
    const labels = ['A', 'B', 'C', 'D'];
    const choices = (raw.choices || []).slice(0, 4).map((c, ci) => ({
      id: String(c.id || `s${stageNumber}-${ci + 1}`).slice(0, 24),
      label: labels[ci] || 'A',
      text: String(c.text || '').slice(0, 260),
      isCorrect: Boolean(c.isCorrect),
      feedback: String(c.feedback || '').slice(0, 320),
    }));
    // Pastikan tepat 1 opsi benar
    let seenTrue = false;
    for (const c of choices) {
      if (c.isCorrect && !seenTrue) {
        seenTrue = true;
      } else if (c.isCorrect) {
        c.isCorrect = false;
      }
    }
    if (choices.length > 0 && !seenTrue) choices[0].isCorrect = true;
    return { ...common, choices };
  }

  if (forcedType === 'complex_mc') {
    const labels = ['A', 'B', 'C', 'D'];
    const choices = (raw.choices || []).slice(0, 4).map((c, ci) => ({
      id: String(c.id || `s${stageNumber}-${ci + 1}`).slice(0, 24),
      label: labels[ci] || 'A',
      text: String(c.text || '').slice(0, 260),
      isCorrect: Boolean(c.isCorrect),
      feedback: String(c.feedback || '').slice(0, 320),
    }));
    // Jamin minimal 2 opsi benar dan minimal 1 pengecoh bila tersedia >= 3 opsi
    const correctCount = choices.filter((c) => c.isCorrect).length;
    if (correctCount < 2 && choices.length >= 2) {
      const firstFalse = choices.find((c) => !c.isCorrect);
      if (firstFalse) firstFalse.isCorrect = true;
      if (choices.filter((c) => c.isCorrect).length < 2 && choices[1]) {
        choices[1].isCorrect = true;
      }
    }
    if (choices.length >= 3 && choices.every((c) => c.isCorrect)) {
      choices[choices.length - 1].isCorrect = false;
    }
    return { ...common, choices };
  }

  if (forcedType === 'matching') {
    const pairs = (raw.matchingPairs || [])
      .map((p, pi) => ({
        id: String(p.id || `m${stageNumber}-${pi + 1}`).slice(0, 24),
        left: String(p.left || '').trim().slice(0, 140),
        right: String(p.right || '').trim().slice(0, 160),
      }))
      .filter((p) => p.left && p.right)
      .slice(0, 4);
    const extraOptions = (raw.matchingOptions || [])
      .map((o) => String(o || '').trim().slice(0, 160))
      .filter(Boolean);
    const matchingOptions = Array.from(
      new Set([...extraOptions, ...pairs.map((p) => p.right)])
    ).slice(0, 6);
    return { ...common, matchingPairs: pairs, matchingOptions };
  }

  if (forcedType === 'true_false') {
    const statements = (raw.trueFalseStatements || [])
      .map((t, ti) => ({
        id: String(t.id || `tf${stageNumber}-${ti + 1}`).slice(0, 24),
        statement: String(t.statement || '').trim().slice(0, 260),
        isTrue: Boolean(t.isTrue),
        explanation: String(t.explanation || '').trim().slice(0, 260),
      }))
      .filter((t) => t.statement)
      .slice(0, 4);
    return { ...common, trueFalseStatements: statements };
  }

  if (forcedType === 'long_answer') {
    const rawMin = Number(raw.minWords);
    const minWords =
      Number.isFinite(rawMin) && rawMin >= 4 ? Math.min(20, Math.round(rawMin)) : 6;
    const requiredKeywords = Array.from(
      new Set(
        (raw.requiredKeywords || [])
          .map((k) => String(k || '').trim().toLowerCase().slice(0, 40))
          .filter((k) => k.length >= 2)
      )
    ).slice(0, 8);
    return {
      ...common,
      minWords,
      requiredKeywords,
      longAnswerPlaceholder: String(
        raw.longAnswerPlaceholder ||
          'Tulis jawaban lengkap minimal 1 kalimat utuh disertai bukti bacaan...'
      ).slice(0, 120),
      sampleAnswer: raw.sampleAnswer ? String(raw.sampleAnswer).trim().slice(0, 320) : undefined,
    };
  }

  // short_answer
  const acceptedAnswers = Array.from(
    new Set(
      (raw.acceptedAnswers || [])
        .map((a) => String(a || '').trim().slice(0, 120))
        .filter(Boolean)
    )
  ).slice(0, 6);
  const mode =
    raw.matchMode === 'exact' || raw.matchMode === 'contains_all' || raw.matchMode === 'contains_any'
      ? raw.matchMode
      : 'contains_any';
  return {
    ...common,
    acceptedAnswers,
    matchMode: mode,
    shortAnswerPlaceholder: String(
      raw.shortAnswerPlaceholder || 'Ketik jawaban singkat sesuai teks...'
    ).slice(0, 80),
  };
}

export type LongAnswerRelevance = 'relevan' | 'kurang_relevan' | 'belum_relevan';

export interface LongAnswerEvalInput {
  prompt: string;
  readingContext: string;
  studentAnswer: string;
  sampleAnswer?: string;
  minWords?: number;
}

export interface LongAnswerEvalOutput {
  isCorrect: boolean;
  relevanceLevel: LongAnswerRelevance;
  analysis: string;
  provider: string;
}

export class LongAnswerAiError extends Error {
  status: number;
  code: string;
  constructor(message: string, status: number, code: string) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

function normalizeLongAnswerAiPayload(
  parsed: Record<string, unknown>,
  provider: string
): LongAnswerEvalOutput {
  const rawLevel = typeof parsed.relevanceLevel === 'string' ? parsed.relevanceLevel.trim().toLowerCase() : '';
  const isCorrect = Boolean(parsed.isCorrect);
  const relevanceLevel: LongAnswerRelevance =
    rawLevel === 'relevan' || rawLevel === 'kurang_relevan' || rawLevel === 'belum_relevan'
      ? rawLevel
      : isCorrect
        ? 'relevan'
        : 'kurang_relevan';
  const rawAnalysis =
    typeof parsed.analysis === 'string' ? parsed.analysis.trim() : '';
  const fallbackAnalysis = isCorrect
    ? 'Bagus! Jawabanmu sudah relevan dengan pertanyaan dan isi bacaan.'
    : 'Jawabanmu belum cukup berkaitan dengan inti pertanyaan berdasarkan bacaan. Coba kaitkan lagi alasanmu dengan konteks teks.';
  return {
    isCorrect: relevanceLevel === 'relevan' ? true : isCorrect && relevanceLevel !== 'belum_relevan',
    relevanceLevel,
    analysis: (rawAnalysis || fallbackAnalysis).slice(0, 650),
    provider,
  };
}

/**
 * Penilaian & analisis langsung berbasis AI untuk soal Jawaban Panjang.
 * Fokus pada keterkaitan makna jawaban dengan soal & bacaan — tidak kaku pada kata kunci.
 */
export async function evaluateLongAnswerWithAi(
  input: LongAnswerEvalInput
): Promise<LongAnswerEvalOutput> {
  const prompt = input.prompt.trim().slice(0, 600);
  const readingContext = input.readingContext.trim().slice(0, 3200);
  const studentAnswer = input.studentAnswer.trim().slice(0, 1000);
  const sampleAnswer = input.sampleAnswer ? input.sampleAnswer.trim().slice(0, 450) : '';
  const minWords = Math.max(4, Math.min(30, Math.round(input.minWords || 6)));

  const systemInstruction = [
    'Kamu adalah guru penilai literasi SMP berbahasa Indonesia yang objektif, hangat, dan membangun.',
    'Tugasmu menilai dan langsung menganalisis jawaban uraian siswa (Jawaban Panjang).',
    'ATURAN PENILAIAN WAJIB:',
    '1. JANGAN terpaku pada kecocokan kata kunci persis. Biarkan siswa mengeksplorasi kalimat dan diksinya sendiri (sinonim, parafrase, gaya bahasa sendiri).',
    '2. Acuan utama kebenaran adalah: apakah jawaban siswa berupa minimal 1 kalimat utuh yang bermakna, masuk akal, dan RELEVAN/BERKAITAN dengan pertanyaan serta konteks bacaan.',
    '3. Abaikan salah ketik kecil, huruf besar-kecil, atau tanda baca selama makna utamanya jelas dan tepat.',
    '4. Tetapkan isCorrect=true dan relevanceLevel="relevan" jika jawaban secara makna sudah menjawab inti soal dan selaras dengan bacaan.',
    '5. Tetapkan isCorrect=false dan relevanceLevel="kurang_relevan" jika jawaban menyentuh topik tetapi belum menjawab inti pertanyaan atau kurang nyambung dengan bacaan.',
    '6. Tetapkan isCorrect=false dan relevanceLevel="belum_relevan" jika jawaban melenceng dari soal, asal-asalan, bertentangan dengan fakta bacaan, atau bukan kalimat bermakna.',
    '7. Tulis field "analysis" dalam bahasa Indonesia yang ramah, ringkas (2–3 kalimat), dan langsung menganalisis keterkaitan jawaban siswa dengan soal/bacaan. Jika belum benar, beri arahan perbaikan tanpa membocorkan jawaban contoh mentah-mentah.',
    'Balas HANYA dalam JSON valid sesuai skema.',
  ].join('\n');

  const userPayload = [
    readingContext ? `Teks Bacaan:\n${readingContext}` : '',
    `Pertanyaan:\n${prompt}`,
    sampleAnswer ? `Rujukan Makna (bukan satu-satunya kalimat yang benar, hanya panduan relevansi):\n${sampleAnswer}` : '',
    `Minimum kata panduan: ${minWords} kata.`,
    `Jawaban Siswa:\n"${studentAnswer}"`,
    'Nilai keterkaitan makna jawaban siswa terhadap pertanyaan dan bacaan, lalu tulis analisis singkat.',
  ]
    .filter(Boolean)
    .join('\n\n');

  const gemini = getGeminiClient();
  const deepseekKey = getDeepSeekKey();

  if (!gemini && !deepseekKey) {
    throw new LongAnswerAiError(
      'Layanan AI penilai jawaban panjang belum dikonfigurasi di server.',
      503,
      'AI_KEY_MISSING'
    );
  }

  let lastErr: unknown = null;

  if (gemini) {
    try {
      const interaction = await withTimeout(
        gemini.interactions.create({
          model: GEMINI_FAST_MODEL,
          system_instruction: systemInstruction,
          input: userPayload,
          store: false,
          generation_config: { thinking_level: 'minimal' },
          response_format: {
            type: 'text',
            mime_type: 'application/json',
            schema: {
              type: 'object',
              properties: {
                isCorrect: {
                  type: 'boolean',
                  description: 'true bila jawaban relevan dan menjawab inti soal sesuai bacaan.',
                },
                relevanceLevel: {
                  type: 'string',
                  description: 'Salah satu dari: relevan, kurang_relevan, belum_relevan.',
                },
                analysis: {
                  type: 'string',
                  description: 'Analisis langsung 2-3 kalimat ramah dalam bahasa Indonesia mengenai keterkaitan jawaban siswa dengan soal dan bacaan.',
                },
              },
              required: ['isCorrect', 'relevanceLevel', 'analysis'],
            },
          },
        }),
        18000,
        'Evaluasi AI Jawaban Panjang'
      );

      const rawText = interaction.output_text?.trim();
      if (!rawText) {
        throw new Error('Respons penilaian AI kosong.');
      }
      const parsed = extractJsonObject(rawText);
      return normalizeLongAnswerAiPayload(parsed, GEMINI_FAST_MODEL);
    } catch (err) {
      lastErr = err;
    }
  }

  if (deepseekKey) {
    try {
      const response = await withTimeout(
        fetch('https://api.deepseek.com/chat/completions', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${deepseekKey}`,
          },
          body: JSON.stringify({
            model: 'deepseek-chat',
            messages: [
              {
                role: 'system',
                content: `${systemInstruction}\nFormat JSON wajib: {"isCorrect":boolean,"relevanceLevel":"relevan"|"kurang_relevan"|"belum_relevan","analysis":"..."}`,
              },
              { role: 'user', content: userPayload },
            ],
            max_tokens: 320,
            temperature: 0.3,
          }),
        }),
        18000,
        'Evaluasi DeepSeek Jawaban Panjang'
      );

      const data = (await response.json().catch(() => ({}))) as {
        choices?: { message?: { content?: string } }[];
        error?: { message?: string };
      };
      if (!response.ok) {
        throw new Error(data.error?.message || `DeepSeek HTTP ${response.status}`);
      }
      const rawContent = data.choices?.[0]?.message?.content?.trim();
      if (!rawContent) {
        throw new Error('Respons DeepSeek kosong.');
      }
      const parsed = extractJsonObject(rawContent);
      return normalizeLongAnswerAiPayload(parsed, 'deepseek');
    } catch (err) {
      lastErr = err;
    }
  }

  const msg = lastErr instanceof Error ? lastErr.message : String(lastErr || 'Gagal menilai jawaban.');
  throw new LongAnswerAiError(
    `AI belum dapat menganalisis jawaban saat ini: ${msg.slice(0, 140)}`,
    502,
    'AI_EVAL_ERROR'
  );
}


