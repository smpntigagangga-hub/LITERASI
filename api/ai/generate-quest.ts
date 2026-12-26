import {
  GEMINI_FAST_MODEL,
  extractJsonObject,
  getGeminiClient,
  parseGeneratedDocumentText,
  parseJsonBody,
  runWithRetry,
  type VercelLikeRequest,
  type VercelLikeResponse,
} from '../_shared';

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

    const stepsPrompt = [
      `Berdasarkan DUA dokumen bacaan berikut, susun TEPAT 3 tantangan petualangan literasi pilihan ganda (A, B, C) untuk siswa SMP.`,
      `Dunia: ${worldNameEn} (${worldNameId}) — Level ${levelNumber} (${literacyLevel}).`,
      textTypeName ? `Jenis Teks: ${textTypeName}.` : '',
      `Fokus Kompetensi: ${literacyFocus}`,
      `Ketentuan WAJIB:`,
      `- Kembalikan HANYA JSON valid (tanpa teks tambahan di luar JSON).`,
      `- Tantangan 1 merujuk doc-1, Tantangan 2 merujuk doc-2, Tantangan 3 WAJIB menggabungkan bukti dari doc-1 DAN doc-2.`,
      `- Setiap tantangan punya tepat 3 pilihan (label "A", "B", "C") dengan tepat 1 isCorrect=true.`,
      `- Jangan gunakan kata "soal", "ujian", atau "jawaban benar". Gunakan gaya petualangan ramah.`,
      `- lyraFallbackHint berupa 1 pertanyaan pemantik Socratic (tanpa membocorkan jawaban).`,
      `Format JSON:`,
      `{"title":"...","mechanic":"...","openingNarration":"...","closingNarration":"...","steps":[{"id":"step-1","stageNumber":1,"title":"...","focusCompetency":"...","prompt":"...","relatedDocId":"doc-1","lyraFallbackHint":"...","choices":[{"id":"s1-1","label":"A","text":"...","isCorrect":false,"feedback":"..."},{"id":"s1-2","label":"B","text":"...","isCorrect":true,"feedback":"..."},{"id":"s1-3","label":"C","text":"...","isCorrect":false,"feedback":"..."}]}]}`,
      ``,
      `DOKUMEN 1 (${doc1.title}):\n${doc1Summary}`,
      ``,
      `DOKUMEN 2 (${doc2.title}):\n${doc2Summary}`,
    ]
      .filter(Boolean)
      .join('\n');

    const rawSteps = await runWithRetry(
      async () => {
        const r = await ai.interactions.create({
          model: GEMINI_FAST_MODEL,
          system_instruction:
            'Kamu adalah perancang tantangan game literasi SMP Indonesia. Kembalikan JSON valid saja sesuai format.',
          input: stepsPrompt,
          store: false,
          generation_config: { thinking_level: 'minimal' },
        });
        const text = r.output_text?.trim();
        if (!text) throw new Error('Tantangan AI kosong.');
        return text;
      },
      22000,
      2,
      'Pembuatan Tantangan'
    );

    const parsed = extractJsonObject(rawSteps) as {
      title?: string;
      mechanic?: string;
      openingNarration?: string;
      closingNarration?: string;
      steps?: Array<{
        id?: string;
        stageNumber?: number;
        title?: string;
        focusCompetency?: string;
        prompt?: string;
        relatedDocId?: string;
        lyraFallbackHint?: string;
        choices?: Array<{
          id?: string;
          label?: string;
          text?: string;
          isCorrect?: boolean;
          feedback?: string;
        }>;
      }>;
    };

    const steps = (parsed.steps || []).slice(0, 6).map((s, si) => {
      const normalizedChoices = (s.choices || []).slice(0, 3).map((c, ci) => ({
        id: String(c.id || `s${si + 1}-${ci + 1}`).slice(0, 24),
        label: ['A', 'B', 'C'][ci] || 'A',
        text: String(c.text || '').slice(0, 260),
        isCorrect: Boolean(c.isCorrect),
        feedback: String(c.feedback || '').slice(0, 320),
      }));
      if (normalizedChoices.length > 0 && !normalizedChoices.some((c) => c.isCorrect)) {
        normalizedChoices[0].isCorrect = true;
      }
      return {
        id: String(s.id || `step-${si + 1}`).slice(0, 24),
        stageNumber: si + 1,
        title: String(s.title || `Tahap ${si + 1}`).slice(0, 80),
        focusCompetency: String(s.focusCompetency || literacyLevel).slice(0, 80),
        prompt: String(s.prompt || '').slice(0, 320),
        relatedDocId: s.relatedDocId === 'doc-2' ? 'doc-2' : 'doc-1',
        lyraFallbackHint: String(
          s.lyraFallbackHint || 'Periksa kembali petunjuk utama di dokumen bacaan.'
        ).slice(0, 280),
        choices: normalizedChoices,
      };
    });

    if (steps.length === 0) {
      res.status(502).json({
        code: 'INVALID_STRUCTURE',
        error: 'Struktur tantangan dari AI belum lengkap. Silakan coba generate ulang.',
      });
      return;
    }

    res.status(200).json({
      quest: {
        id: `quest-${worldId}-ai`,
        worldId,
        title: String(parsed.title || `Misi ${worldNameId}`).slice(0, 120),
        subtitle: `${textTypeName ? `${textTypeName} · ` : ''}Level ${levelNumber} · ${worldNameId}`.slice(0, 160),
        crystalName,
        mechanic: String(parsed.mechanic || 'Hidden Evidence · Reading Arena').slice(0, 100),
        competencyId,
        xpReward: Math.min(300, 120 + levelNumber * 25),
        coinReward: Math.min(180, 45 + levelNumber * 15),
        openingNarration: String(parsed.openingNarration || introStory).slice(0, 1000),
        closingNarration: String(
          parsed.closingNarration ||
            `Kamu berhasil menuntaskan tantangan di ${worldNameId} dan menyalakan ${crystalName}!`
        ).slice(0, 1000),
        documents: [doc1, doc2],
        steps,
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
