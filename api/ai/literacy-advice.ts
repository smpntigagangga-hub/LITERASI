import {
  GEMINI_FAST_MODEL,
  getGeminiClient,
  parseJsonBody,
  withTimeout,
  type VercelLikeRequest,
  type VercelLikeResponse,
} from '../_shared.js';

export default async function handler(req: VercelLikeRequest, res: VercelLikeResponse) {
  if (req.method !== 'POST') {
    res.status(405).json({ error: 'Method not allowed' });
    return;
  }

  const ai = getGeminiClient();
  if (!ai) {
    res.status(503).json({
      code: 'GEMINI_KEY_MISSING',
      error: 'GEMINI_API_KEY belum diatur di Environment Variables Vercel.',
    });
    return;
  }

  const body = parseJsonBody(req);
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

    res.status(200).json({ advice, model: GEMINI_FAST_MODEL });
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    console.error('[api/ai/literacy-advice] Error:', msg);
    res.status(502).json({
      code: 'GEMINI_ERROR',
      error: `Gagal memuat analisis AI: ${msg.slice(0, 160)}`,
    });
  }
}
