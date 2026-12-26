import {
  GEMINI_FAST_MODEL,
  extractJsonObject,
  getGeminiClient,
  normalizeGeneratedStep,
  parseGeneratedDocumentText,
  parseJsonBody,
  runWithRetry,
  type RawGeneratedStep,
  type VercelLikeRequest,
  type VercelLikeResponse,
} from '../_shared.js';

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

export default async function handler(req: VercelLikeRequest, res: VercelLikeResponse) {
  if (req.method !== 'POST') {
    res.status(405).json({ error: 'Method not allowed' });
    return;
  }

  const ai = getGeminiClient();
  if (!ai) {
    res.status(503).json({
      code: 'GEMINI_KEY_MISSING',
      error: 'GEMINI_API_KEY belum diatur di Environment Variables Vercel untuk membuat tantangan AI.',
    });
    return;
  }

  const body = parseJsonBody(req);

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
      `3. type="long_answer" (gabungan doc-1 & doc-2): pertanyaan uraian terbuka yang mengajak siswa menulis minimal 1 kalimat utuh dengan bahasamu sendiri yang berkaitan erat dengan soal dan bacaan (penilaian AI mengutamakan relevansi makna, bukan hafalan kata kunci baku). Sertakan minWords (6 sampai 8), requiredKeywords (opsional, 3–4 topik rujukan saja), longAnswerPlaceholder, dan sampleAnswer (contoh 1–2 kalimat utuh sebagai panduan makna).`,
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

    res.status(200).json({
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
}
