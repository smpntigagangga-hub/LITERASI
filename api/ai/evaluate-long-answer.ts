import {
  LongAnswerAiError,
  evaluateLongAnswerWithAi,
  parseJsonBody,
  type VercelLikeRequest,
  type VercelLikeResponse,
} from '../_shared.js';

export default async function handler(req: VercelLikeRequest, res: VercelLikeResponse) {
  if (req.method !== 'POST') {
    res.status(405).json({ error: 'Method not allowed' });
    return;
  }

  const body = parseJsonBody(req);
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
    res.status(200).json(result);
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
}
