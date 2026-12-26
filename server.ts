/**
 * Express server entry point for LITERA QUEST — The Lost World of Knowledge.
 * Handles backend-only DeepSeek AI Lyra requests (/api/lyra, /api/lyra/status),
 * health status (/api/health), and mounts Vite dev middleware or static dist/.
 */
import 'dotenv/config';
import { GoogleGenAI } from '@google/genai';
import express, { type Request, type Response } from 'express';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';
import {
  LongAnswerAiError,
  evaluateLongAnswerWithAi,
  normalizeGeneratedStep,
  type RawGeneratedStep,
} from './api/_shared.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const isProd = process.env.NODE_ENV === 'production';

function getDeepSeekKey(): string | null {
  const key = process.env.DEEPSEEK_API_KEY;
  if (!key || key === 'MY_DEEPSEEK_API_KEY' || key.trim() === '') {
    return null;
  }
  return key.trim();
}

function getGeminiKey(): string | null {
  const key = process.env.GEMINI_API_KEY;
  if (!key || key === 'MY_GEMINI_API_KEY' || key.trim() === '') {
    return null;
  }
  return key.trim();
}

const GEMINI_FAST_MODEL = 'gemini-3.5-flash-lite';

function withTimeout<T>(promise: Promise<T>, ms: number, label: string): Promise<T> {
  return Promise.race([
    promise,
    new Promise<T>((_, reject) =>
      setTimeout(() => reject(new Error(`${label} timeout setelah ${Math.round(ms / 1000)} detik.`)), ms)
    ),
  ]);
}

function getGeminiClient(): GoogleGenAI | null {
  const apiKey = getGeminiKey();
  if (!apiKey) return null;
  return new GoogleGenAI({
    apiKey,
    httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
  });
}

const LYRA_SYSTEM_BASE = [
  'Kamu adalah LYRA — The Wisdom Guide, pendamping kristal bercahaya di dalam game petualangan literasi SMP "LITERA QUEST — The Lost World of Knowledge".',
  'Aturan mutlak:',
  '1. JANGAN PERNAH memberikan jawaban akhir atau membocorkan kunci tantangan.',
  '2. Gunakan bahasa Indonesia yang ramah, tidak menghakimi, tidak mempermalukan, dan ringkas (maksimal 2–3 kalimat).',
  '3. Ajukan SATU pertanyaan pemantik dalam satu waktu untuk mendorong siswa memeriksa bukti dari bacaan.',
].join('\n');

const HINT_LEVEL_GUIDES: Record<number, string> = {
  1: 'LEVEL 1 (GENERAL HINT): Beri petunjuk umum tentang hal utama yang perlu diperhatikan siswa.',
  2: 'LEVEL 2 (TEXT DIRECTION): Arahkan siswa ke paragraf atau bagian dokumen yang relevan tanpa mengutip jawabannya.',
  3: 'LEVEL 3 (THINKING QUESTION): Ajukan satu pertanyaan berpikir untuk membantu siswa menghubungkan petunjuk.',
  4: 'LEVEL 4 (REASONING SUPPORT): Bantu siswa meninjau ulang kekuatan bukti dan alasan yang sedang mereka bangun.',
};

const app = express();
app.use(express.json({ limit: '512kb' }));

// Health check exposing real backend configuration status (never secrets)
app.get('/api/health', (_req: Request, res: Response) => {
  const hasConfig = fs.existsSync(path.resolve(__dirname, 'firebase-applet-config.json'));
  res.json({
    ok: true,
    firebaseConfigured: hasConfig,
    geminiConfigured: getGeminiKey() !== null,
    deepseekConfigured: getDeepSeekKey() !== null,
  });
});

app.get('/api/ai/status', (_req: Request, res: Response) => {
  const geminiConfigured = getGeminiKey() !== null;
  const deepseekConfigured = getDeepSeekKey() !== null;
  res.json({
    geminiConfigured,
    deepseekConfigured,
    generatorModel: geminiConfigured ? GEMINI_FAST_MODEL : deepseekConfigured ? 'deepseek-chat' : null,
  });
});

function parseGeneratedDocumentText(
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

  // Split by explicit section markers (===BAGIAN=== or P1: or [BAGIAN 1]) or double newlines
  const sections: { heading: string; text: string }[] = [];
  const markerRe = /^(?:\[\s*BAGIAN\s+\d+\s*(?:[-–—:]\s*([^\]]+))?\]|===?\s*([^=\n]+?)\s*===?|P(\d+)\s*(?:\(([^)]+)\))?\s*:)\s*(.*)$/i;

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

  // Jika AI tidak memakai marker khusus, bagi berdasarkan paragraf kosong (\n\n)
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

  // Maksimal 5 paragraf/bagian; gabungkan sisa ke bagian terakhir agar konten tidak hilang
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

function extractJsonObject(raw: string): Record<string, unknown> {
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

async function runWithRetry<T>(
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

// Generate playable world mission & reading passages automatically via fast parallel Gemini pipeline
app.post('/api/ai/generate-quest', async (req: Request, res: Response) => {
  const ai = getGeminiClient();
  if (!ai) {
    res.status(503).json({
      code: 'GEMINI_KEY_MISSING',
      error: 'GEMINI_API_KEY belum tersedia di environment server untuk membuat tantangan AI.',
    });
    return;
  }

  const body = req.body as {
    worldId?: unknown;
    worldNameEn?: unknown;
    worldNameId?: unknown;
    crystalName?: unknown;
    theme?: unknown;
    introStory?: unknown;
    literacyLevel?: unknown;
    literacyFocus?: unknown;
    competencyId?: unknown;
    levelNumber?: unknown;
    textTypeName?: unknown;
    textTypeGuide?: unknown;
  };

  const worldId = typeof body.worldId === 'string' ? body.worldId.trim().slice(0, 64) : 'world-1';
  const worldNameEn =
    typeof body.worldNameEn === 'string' ? body.worldNameEn.trim().slice(0, 80) : 'Litera World';
  const worldNameId =
    typeof body.worldNameId === 'string' ? body.worldNameId.trim().slice(0, 80) : 'Dunia Literasi';
  const crystalName =
    typeof body.crystalName === 'string' ? body.crystalName.trim().slice(0, 80) : 'Kristal Pengetahuan';
  const theme = typeof body.theme === 'string' ? body.theme.trim().slice(0, 400) : '';
  const introStory = typeof body.introStory === 'string' ? body.introStory.trim().slice(0, 1200) : '';
  const literacyLevel =
    typeof body.literacyLevel === 'string'
      ? body.literacyLevel.trim().slice(0, 80)
      : 'Level 1 — Informasi Tersurat';
  const literacyFocus =
    typeof body.literacyFocus === 'string'
      ? body.literacyFocus.trim().slice(0, 200)
      : 'Menemukan informasi tersurat, gagasan utama, dan bukti teks.';
  const competencyId =
    typeof body.competencyId === 'string' ? body.competencyId.trim().slice(0, 64) : 'comp-info';
  const rawLevel = Number(body.levelNumber);
  const inferredLevelMatch = /[1-6]/.exec(literacyLevel) || /-w([1-6])$/.exec(worldId);
  const levelNumber = Math.min(
    6,
    Math.max(
      1,
      Number.isFinite(rawLevel) && rawLevel >= 1
        ? Math.round(rawLevel)
        : inferredLevelMatch
          ? Number(inferredLevelMatch[1] || inferredLevelMatch[0])
          : 1
    )
  );
  const textTypeName =
    typeof body.textTypeName === 'string' ? body.textTypeName.trim().slice(0, 80) : '';
  const textTypeGuide =
    typeof body.textTypeGuide === 'string' ? body.textTypeGuide.trim().slice(0, 600) : '';

  const LEVEL_LENGTH_RULES: Record<
    number,
    { words: string; paragraphs: string; style: string }
  > = {
    1: {
      words: '80–120 kata',
      paragraphs: '2 bagian pendek',
      style: 'Kalimat lugas & akrab; bukti jawaban tersurat jelas.',
    },
    2: {
      words: '120–170 kata',
      paragraphs: '2–3 bagian sedang',
      style: 'Mulai hadir hubungan sebab-akibat dan makna tersirat sederhana.',
    },
    3: {
      words: '170–230 kata',
      paragraphs: '3 bagian rinci',
      style: 'Memerlukan perbandingan detail dan inferensi antarbagian teks.',
    },
    4: {
      words: '230–300 kata',
      paragraphs: '3–4 bagian kaya bukti',
      style: 'Memuat fakta, opini, klaim, serta sudut pandang yang perlu diuji.',
    },
    5: {
      words: '300–380 kata',
      paragraphs: '4 bagian mendalam',
      style: 'Struktur lebih kompleks, kosakata akademis SMP, dan nuansa makna.',
    },
    6: {
      words: '380–480 kata',
      paragraphs: '4–5 bagian utuh dan panjang',
      style: 'Teks panjang penuh bukti silang untuk analisis & sintesis kritis.',
    },
  };
  const lengthRule = LEVEL_LENGTH_RULES[levelNumber];

  if (!introStory && !theme) {
    res.status(400).json({
      code: 'BAD_INPUT',
      error: 'Isi cerita pembuka atau tema dunia terlebih dahulu sebelum membuat tantangan AI.',
    });
    return;
  }

  const buildDocPrompt = (docIndex: 1 | 2) =>
    [
      `Tulis TEPAT 1 dokumen bacaan Bahasa Indonesia untuk siswa SMP (${docIndex === 1 ? 'Dokumen Pertama — sudut pandang/sumber utama' : 'Dokumen Kedua — sumber pembanding atau petunjuk pelengkap yang terhubung erat dengan sumber utama'}).`,
      `Konteks Dunia: ${worldNameEn} (${worldNameId}) — Level ${levelNumber} dari 6.`,
      textTypeName ? `Jenis Teks WAJIB: ${textTypeName}.` : '',
      textTypeGuide ? `Panduan Struktur Genre: ${textTypeGuide}` : '',
      `Tema: ${theme}`,
      `Cerita Pembuka: ${introStory}`,
      `Target Panjang WAJIB: ${lengthRule.words} dalam ${lengthRule.paragraphs}. ${lengthRule.style}`,
      `Format keluaran (teks biasa tanpa markdown bold/json):`,
      `JUDUL: <judul dokumen menarik>`,
      `SUBJUDUL: <asal/sumber dokumen singkat>`,
      `[BAGIAN 1: <nama bagian singkat>]`,
      `<isi bagian 1>`,
      `[BAGIAN 2: <nama bagian singkat>]`,
      `<isi bagian 2>`,
      `(lanjutkan sesuai jumlah bagian level ${levelNumber}; gunakan baris baru untuk bait puisi/pantun/syair, dialog drama, panel komik, atau langkah prosedur).`,
      `Sertakan fakta/detail spesifik yang unik agar dapat dijadikan bukti pertanyaan literasi.`,
    ]
      .filter(Boolean)
      .join('\n');

  try {
    // 1. Buat doc-1 dan doc-2 secara PARALEL (lebih cepat & tidak mudah timeout)
    const [rawDoc1, rawDoc2] = await Promise.all([
      runWithRetry(
        async () => {
          const r = await ai.interactions.create({
            model: GEMINI_FAST_MODEL,
            system_instruction:
              'Kamu adalah penulis bacaan edukasi literasi SMP Indonesia. Tulis teks kreatif, akurat, dan sesuai panjang kata yang diminta.',
            input: buildDocPrompt(1),
            store: false,
            generation_config: { thinking_level: 'minimal' },
          });
          const text = r.output_text?.trim();
          if (!text) throw new Error('Dokumen 1 kosong.');
          return text;
        },
        22000,
        2,
        'Pembuatan Dokumen 1'
      ),
      runWithRetry(
        async () => {
          const r = await ai.interactions.create({
            model: GEMINI_FAST_MODEL,
            system_instruction:
              'Kamu adalah penulis bacaan edukasi literasi SMP Indonesia. Tulis teks kreatif, akurat, dan sesuai panjang kata yang diminta.',
            input: buildDocPrompt(2),
            store: false,
            generation_config: { thinking_level: 'minimal' },
          });
          const text = r.output_text?.trim();
          if (!text) throw new Error('Dokumen 2 kosong.');
          return text;
        },
        22000,
        2,
        'Pembuatan Dokumen 2'
      ),
    ]);

    const doc1 = parseGeneratedDocumentText(
      rawDoc1,
      'doc-1',
      'Dokumen 1',
      `Sumber Utama ${worldNameId}`,
      `${textTypeName || 'Bacaan Utama'} · Level ${levelNumber}`
    );
    const doc2 = parseGeneratedDocumentText(
      rawDoc2,
      'doc-2',
      'Dokumen 2',
      `Sumber Pembanding ${worldNameId}`,
      `${textTypeName || 'Bacaan Pendukung'} · Level ${levelNumber}`
    );

    const doc1Summary = doc1.paragraphs.map((p) => `${p.heading}: ${p.text}`).join('\n').slice(0, 2600);
    const doc2Summary = doc2.paragraphs.map((p) => `${p.heading}: ${p.text}`).join('\n').slice(0, 2600);

    // 2. Buat 6 model tantangan dalam DUA panggilan JSON paralel agar cepat & anti-timeout
    const batchAPrompt = [
      `Berdasarkan DUA dokumen bacaan berikut, susun metadata misi + TEPAT 3 tantangan literasi SMP dengan model berbeda:`,
      `1. type="multiple_choice" (merujuk doc-1): WAJIB 4 opsi label "A","B","C","D", TEPAT 1 isCorrect=true.`,
      `2. type="matching" (merujuk doc-1 atau doc-2): 3 pasangan unik matchingPairs [{id,left,right}] + matchingOptions berisi semua right ditambah 1 pengecoh.`,
      `3. type="complex_mc" (merujuk doc-2): WAJIB 4 opsi label "A","B","C","D", DENGAN 2 ATAU 3 isCorrect=true (lebih dari satu jawaban benar!).`,
      `Dunia: ${worldNameEn} (${worldNameId}) — Level ${levelNumber} (${literacyLevel}).`,
      textTypeName ? `Jenis Teks: ${textTypeName}.` : '',
      `Fokus Kompetensi: ${literacyFocus}`,
      `Aturan: kembalikan HANYA JSON valid. Gaya petualangan ramah (hindari kata "ujian"). lyraFallbackHint = 1 pertanyaan pemantik tanpa membocorkan jawaban.`,
      `Format JSON:`,
      `{"title":"...","mechanic":"Reading Arena · 6 Model Tantangan","openingNarration":"...","closingNarration":"...","multipleChoice":{"title":"...","focusCompetency":"...","prompt":"...","relatedDocId":"doc-1","lyraFallbackHint":"...","choices":[{"id":"s1-a","label":"A","text":"...","isCorrect":false,"feedback":"..."},{"id":"s1-b","label":"B","text":"...","isCorrect":true,"feedback":"..."},{"id":"s1-c","label":"C","text":"...","isCorrect":false,"feedback":"..."},{"id":"s1-d","label":"D","text":"...","isCorrect":false,"feedback":"..."}]},"matching":{"title":"...","focusCompetency":"...","prompt":"...","relatedDocId":"doc-1","lyraFallbackHint":"...","successFeedback":"...","retryFeedback":"...","matchingPairs":[{"id":"m1","left":"...","right":"..."},{"id":"m2","left":"...","right":"..."},{"id":"m3","left":"...","right":"..."}],"matchingOptions":["...","...","...","..."]},"complexMc":{"title":"...","focusCompetency":"...","prompt":"...","relatedDocId":"doc-2","lyraFallbackHint":"...","successFeedback":"...","retryFeedback":"...","choices":[{"id":"s3-a","label":"A","text":"...","isCorrect":true,"feedback":""},{"id":"s3-b","label":"B","text":"...","isCorrect":false,"feedback":""},{"id":"s3-c","label":"C","text":"...","isCorrect":true,"feedback":""},{"id":"s3-d","label":"D","text":"...","isCorrect":false,"feedback":""}]}}`,
      ``,
      `DOKUMEN 1 (${doc1.title}):\n${doc1Summary}`,
      ``,
      `DOKUMEN 2 (${doc2.title}):\n${doc2Summary}`,
    ]
      .filter(Boolean)
      .join('\n');

    const batchBPrompt = [
      `Berdasarkan DUA dokumen bacaan berikut, susun TEPAT 3 tantangan literasi SMP:`,
      `1. type="true_false" (gabungan doc-1 & doc-2): 3 pernyataan unik (campuran true dan false) beserta explanation singkat.`,
      `2. type="short_answer" (gabungan doc-1 & doc-2): pertanyaan jawaban singkat 1–4 kata/frasa yang PASTI tertulis di teks. acceptedAnswers = 2–3 variasi jawaban/kata kunci yang valid. matchMode = "contains_any" atau "contains_all".`,
      `3. type="long_answer" (gabungan doc-1 & doc-2): pertanyaan uraian terbuka yang mengajak siswa menulis minimal 1 kalimat utuh dengan bahasanya sendiri yang berkaitan erat dengan soal dan bacaan (penilaian AI mengutamakan relevansi makna, bukan hafalan kata kunci baku). Sertakan minWords (6 sampai 8), requiredKeywords (opsional, 3–4 topik rujukan saja), longAnswerPlaceholder, dan sampleAnswer (contoh 1–2 kalimat utuh sebagai panduan makna).`,
      `Dunia: ${worldNameEn} (${worldNameId}) — Level ${levelNumber} (${literacyLevel}).`,
      textTypeName ? `Jenis Teks: ${textTypeName}.` : '',
      `Aturan: kembalikan HANYA JSON valid. Gaya petualangan ramah (hindari kata "ujian"). lyraFallbackHint = 1 pertanyaan pemantik tanpa membocorkan jawaban.`,
      `Format JSON:`,
      `{"trueFalse":{"title":"...","focusCompetency":"...","prompt":"...","relatedDocId":"doc-2","lyraFallbackHint":"...","successFeedback":"...","retryFeedback":"...","trueFalseStatements":[{"id":"tf1","statement":"...","isTrue":true,"explanation":"..."},{"id":"tf2","statement":"...","isTrue":false,"explanation":"..."},{"id":"tf3","statement":"...","isTrue":true,"explanation":"..."}]},"shortAnswer":{"title":"...","focusCompetency":"...","prompt":"...","relatedDocId":"doc-2","lyraFallbackHint":"...","successFeedback":"...","retryFeedback":"...","acceptedAnswers":["...","..."],"matchMode":"contains_any","shortAnswerPlaceholder":"Ketik jawaban singkat..."},"longAnswer":{"title":"...","focusCompetency":"...","prompt":"...","relatedDocId":"doc-2","lyraFallbackHint":"...","successFeedback":"...","retryFeedback":"...","minWords":6,"requiredKeywords":["kata1","kata2","kata3","kata4"],"longAnswerPlaceholder":"Tulis minimal 1 kalimat utuh beserta bukti dari bacaan...","sampleAnswer":"..."}}`,
      ``,
      `DOKUMEN 1 (${doc1.title}):\n${doc1Summary}`,
      ``,
      `DOKUMEN 2 (${doc2.title}):\n${doc2Summary}`,
    ]
      .filter(Boolean)
      .join('\n');

    const [rawBatchA, rawBatchB] = await Promise.all([
      runWithRetry(
        async () => {
          const r = await ai.interactions.create({
            model: GEMINI_FAST_MODEL,
            system_instruction:
              'Kamu adalah perancang tantangan game literasi SMP Indonesia. Kembalikan JSON valid saja sesuai format.',
            input: batchAPrompt,
            store: false,
            generation_config: { thinking_level: 'minimal' },
          });
          const text = r.output_text?.trim();
          if (!text) throw new Error('Paket tantangan A kosong.');
          return text;
        },
        26000,
        2,
        'Pembuatan Tantangan PG/Mencocokkan/Kompleks'
      ),
      runWithRetry(
        async () => {
          const r = await ai.interactions.create({
            model: GEMINI_FAST_MODEL,
            system_instruction:
              'Kamu adalah perancang tantangan game literasi SMP Indonesia. Kembalikan JSON valid saja sesuai format.',
            input: batchBPrompt,
            store: false,
            generation_config: { thinking_level: 'minimal' },
          });
          const text = r.output_text?.trim();
          if (!text) throw new Error('Paket tantangan B kosong.');
          return text;
        },
        26000,
        2,
        'Pembuatan Tantangan Benar-Salah/Isian'
      ),
    ]);

    const parsedA = extractJsonObject(rawBatchA) as {
      title?: string;
      mechanic?: string;
      openingNarration?: string;
      closingNarration?: string;
      multipleChoice?: RawGeneratedStep;
      matching?: RawGeneratedStep;
      complexMc?: RawGeneratedStep;
    };
    const parsedB = extractJsonObject(rawBatchB) as {
      trueFalse?: RawGeneratedStep;
      shortAnswer?: RawGeneratedStep;
      longAnswer?: RawGeneratedStep;
    };

    const steps = [
      parsedA.multipleChoice
        ? normalizeGeneratedStep(parsedA.multipleChoice, 'multiple_choice', 1, literacyLevel)
        : null,
      parsedA.matching
        ? normalizeGeneratedStep(parsedA.matching, 'matching', 2, literacyLevel)
        : null,
      parsedA.complexMc
        ? normalizeGeneratedStep(parsedA.complexMc, 'complex_mc', 3, literacyLevel)
        : null,
      parsedB.trueFalse
        ? normalizeGeneratedStep(parsedB.trueFalse, 'true_false', 4, literacyLevel)
        : null,
      parsedB.shortAnswer
        ? normalizeGeneratedStep(parsedB.shortAnswer, 'short_answer', 5, literacyLevel)
        : null,
      parsedB.longAnswer
        ? normalizeGeneratedStep(parsedB.longAnswer, 'long_answer', 6, literacyLevel)
        : null,
    ].filter((s): s is NonNullable<typeof s> => Boolean(s && s.prompt));

    if (steps.length < 4) {
      res.status(502).json({
        code: 'INVALID_STRUCTURE',
        error: 'Struktur 6 model tantangan dari AI belum lengkap. Silakan coba generate ulang.',
      });
      return;
    }

    const renumberedSteps = steps.map((s, idx) => ({ ...s, stageNumber: idx + 1 }));

    res.json({
      quest: {
        id: `quest-${worldId}-ai`,
        worldId,
        title: String(parsedA.title || `Misi ${worldNameId}`).slice(0, 120),
        subtitle: `${textTypeName ? `${textTypeName} · ` : ''}Level ${levelNumber} · ${worldNameId}`.slice(0, 160),
        crystalName,
        mechanic: String(parsedA.mechanic || 'Reading Arena · 6 Model Tantangan').slice(0, 100),
        competencyId,
        xpReward: Math.min(300, 120 + levelNumber * 25),
        coinReward: Math.min(180, 45 + levelNumber * 15),
        openingNarration: String(parsedA.openingNarration || introStory).slice(0, 1000),
        closingNarration: String(
          parsedA.closingNarration ||
            `Kamu berhasil menuntaskan tantangan di ${worldNameId} dan menyalakan ${crystalName}!`
        ).slice(0, 1000),
        documents: [doc1, doc2],
        steps: renumberedSteps,
        generatedBy: GEMINI_FAST_MODEL,
      },
    });
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    console.error('[api/ai/generate-quest] Error:', msg);
    res.status(502).json({
      code: 'GEMINI_ERROR',
      error: `Gagal membuat tantangan AI: ${msg.slice(0, 200)}`,
    });
  }
});

// Personalized literacy report advice powered by Gemini
app.post('/api/ai/literacy-advice', async (req: Request, res: Response) => {
  const ai = getGeminiClient();
  if (!ai) {
    res.status(503).json({
      code: 'GEMINI_KEY_MISSING',
      error: 'GEMINI_API_KEY belum tersedia di environment server.',
    });
    return;
  }

  const body = req.body as {
    studentName?: unknown;
    summary?: unknown;
  };
  const studentName =
    typeof body.studentName === 'string' ? body.studentName.trim().slice(0, 60) : 'Penjelajah';
  const summary =
    typeof body.summary === 'string' ? body.summary.trim().slice(0, 1500) : '';

  if (!summary) {
    res.status(400).json({ code: 'BAD_INPUT', error: 'Ringkasan data kompetensi kosong.' });
    return;
  }

  try {
    const interaction = await withTimeout(
      ai.interactions.create({
        model: GEMINI_FAST_MODEL,
        system_instruction:
          'Kamu adalah mentor literasi SMP yang hangat, praktis, dan tidak menggurui. Berikan analisis singkat dalam bahasa Indonesia (maksimal 1 paragraf evaluasi + 3 poin saran latihan nyata yang langsung bisa dilakukan siswa). Jangan sebut kata soal atau ujian.',
        input: `Buat evaluasi dan saran kemajuan literasi untuk ${studentName} berdasarkan data berikut:\n${summary}`,
        store: false,
        generation_config: { thinking_level: 'minimal' },
      }),
      20000,
      'Analisis AI'
    );

    const advice = interaction.output_text?.trim();
    if (!advice) {
      res.status(502).json({ code: 'EMPTY_OUTPUT', error: 'Respons saran AI kosong.' });
      return;
    }

    res.json({ advice, model: GEMINI_FAST_MODEL });
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    console.error('[api/ai/literacy-advice] Error:', msg);
    res.status(502).json({ code: 'GEMINI_ERROR', error: `Gagal memuat analisis AI: ${msg.slice(0, 160)}` });
  }
});

// Honest DeepSeek AI Lyra status endpoint
app.get('/api/lyra/status', (_req: Request, res: Response) => {
  const configured = getDeepSeekKey() !== null;
  res.json({
    provider: 'deepseek',
    model: 'deepseek-chat',
    configured,
    message: configured
      ? 'DeepSeek API terkonfigurasi di backend dan siap mendampingi siswa.'
      : 'DEEPSEEK_API_KEY belum dikonfigurasi di environment server. Lyra tidak akan memalsukan jawaban AI sebelum kunci backend aktif.',
  });
});

// Semantic AI grading & direct analysis for student long_answer responses
app.post('/api/ai/evaluate-long-answer', async (req: Request, res: Response) => {
  const body = req.body as {
    prompt?: unknown;
    readingContext?: unknown;
    studentAnswer?: unknown;
    sampleAnswer?: unknown;
    minWords?: unknown;
  };
  const prompt = typeof body.prompt === 'string' ? body.prompt.trim() : '';
  const readingContext = typeof body.readingContext === 'string' ? body.readingContext.trim() : '';
  const studentAnswer = typeof body.studentAnswer === 'string' ? body.studentAnswer.trim() : '';
  const sampleAnswer = typeof body.sampleAnswer === 'string' ? body.sampleAnswer.trim() : undefined;
  const minWords = typeof body.minWords === 'number' ? body.minWords : Number(body.minWords || 6);

  if (!prompt || !studentAnswer) {
    res.status(400).json({
      code: 'BAD_INPUT',
      error: 'Pertanyaan dan jawaban siswa wajib diisi.',
    });
    return;
  }

  if (studentAnswer.length > 1000) {
    res.status(400).json({
      code: 'BAD_INPUT',
      error: 'Jawaban terlalu panjang (maksimal 1000 karakter).',
    });
    return;
  }

  try {
    const result = await evaluateLongAnswerWithAi({
      prompt,
      readingContext,
      studentAnswer,
      sampleAnswer,
      minWords,
    });
    res.json(result);
  } catch (err) {
    if (err instanceof LongAnswerAiError) {
      res.status(err.status).json({ code: err.code, error: err.message });
      return;
    }
    const msg = err instanceof Error ? err.message : String(err);
    console.error('[api/ai/evaluate-long-answer] Error:', msg);
    res.status(502).json({
      code: 'AI_EVAL_ERROR',
      error: `Gagal menganalisis jawaban dengan AI: ${msg.slice(0, 140)}`,
    });
  }
});

// Backend-only DeepSeek AI Lyra endpoint
app.post('/api/lyra', async (req: Request, res: Response) => {
  const apiKey = getDeepSeekKey();
  if (!apiKey) {
    res.status(503).json({
      configured: false,
      code: 'DEEPSEEK_KEY_MISSING',
      error:
        'DEEPSEEK_API_KEY belum dikonfigurasi di server. Tambahkan DEEPSEEK_API_KEY di panel Secrets/Environment agar Lyra dapat terhubung ke DeepSeek secara nyata.',
    });
    return;
  }

  const body = req.body as {
    message?: unknown;
    hintLevel?: unknown;
    worldName?: unknown;
    readingContext?: unknown;
  };

  const message = typeof body.message === 'string' ? body.message.trim() : '';
  const hintLevel = Math.min(4, Math.max(1, Math.round(Number(body.hintLevel) || 1)));
  const worldName =
    typeof body.worldName === 'string' ? body.worldName.trim().slice(0, 80) : 'Dunia Pengetahuan';
  const readingContext =
    typeof body.readingContext === 'string' ? body.readingContext.trim().slice(0, 1800) : '';

  if (!message) {
    res.status(400).json({ error: 'Pesan untuk Lyra tidak boleh kosong.', code: 'BAD_INPUT' });
    return;
  }

  if (message.length > 500) {
    res.status(400).json({
      error: 'Pesan terlalu panjang (maksimal 500 karakter).',
      code: 'BAD_INPUT',
    });
    return;
  }

  const systemPrompt = `${LYRA_SYSTEM_BASE}\n\nMode saat ini: ${HINT_LEVEL_GUIDES[hintLevel]}\nWilayah aktif: ${worldName}`;
  const userContent = readingContext
    ? `Ringkasan bacaan:\n${readingContext}\n\nPertanyaan penjelajah: ${message}`
    : `Pertanyaan penjelajah: ${message}`;

  try {
    const response = await fetch('https://api.deepseek.com/chat/completions', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        model: 'deepseek-chat',
        messages: [
          { role: 'system', content: systemPrompt },
          { role: 'user', content: userContent },
        ],
        max_tokens: 240,
        temperature: 0.6,
      }),
    });

    const data = (await response.json().catch(() => ({}))) as {
      choices?: { message?: { content?: string } }[];
      error?: { message?: string };
    };

    if (!response.ok) {
      console.error('[api/lyra] DeepSeek API error status:', response.status);
      const geminiAi = getGeminiClient();
      if (geminiAi) {
        try {
          const fallback = await withTimeout(
            geminiAi.interactions.create({
              model: GEMINI_FAST_MODEL,
              system_instruction: systemPrompt,
              input: userContent,
              store: false,
              generation_config: { thinking_level: 'minimal' },
            }),
            15000,
            'Lyra Gemini'
          );
          const reply = fallback.output_text?.trim();
          if (reply) {
            res.json({
              configured: true,
              provider: GEMINI_FAST_MODEL,
              hintLevel,
              reply: reply.slice(0, 1000),
            });
            return;
          }
        } catch (gErr) {
          console.error('[api/lyra] Gemini fallback failed:', gErr instanceof Error ? gErr.message : gErr);
        }
      }
      res.status(502).json({
        code: 'DEEPSEEK_API_ERROR',
        error:
          data.error?.message ||
          'DeepSeek API belum dapat dihubungi saat ini. Periksa kuota atau kunci API server.',
      });
      return;
    }

    const reply = data.choices?.[0]?.message?.content?.trim();
    if (!reply) {
      res.status(502).json({
        code: 'EMPTY_OUTPUT',
        error: 'Lyra belum menerima respons teks dari DeepSeek.',
      });
      return;
    }

    res.json({
      configured: true,
      provider: 'deepseek',
      hintLevel,
      reply: reply.slice(0, 1000),
    });
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    console.error('[api/lyra] Network error:', msg);
    res.status(502).json({
      code: 'DEEPSEEK_NETWORK_ERROR',
      error: 'Koneksi backend ke DeepSeek terganggu. Coba lagi sebentar.',
    });
  }
});

async function startServer() {
  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req: Request, res: Response) => {
      const indexFile = path.join(distDir, 'index.html');
      if (fs.existsSync(indexFile)) {
        res.sendFile(indexFile);
      } else {
        res.status(404).send('Build belum tersedia.');
      }
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`LITERA QUEST berjalan di http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Gagal menyalakan server:', err);
  process.exit(1);
});
