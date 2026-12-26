import {
  getDeepSeekKey,
  getGeminiKey,
  type VercelLikeRequest,
  type VercelLikeResponse,
} from '../_shared.js';

export default function handler(req: VercelLikeRequest, res: VercelLikeResponse) {
  if (req.method && req.method !== 'GET') {
    res.status(405).json({ error: 'Method not allowed' });
    return;
  }
  const deepseekConfigured = getDeepSeekKey() !== null;
  const geminiConfigured = getGeminiKey() !== null;
  const configured = deepseekConfigured || geminiConfigured;
  res.status(200).json({
    provider: deepseekConfigured ? 'deepseek' : geminiConfigured ? 'gemini-3.5-flash-lite' : 'deepseek',
    model: deepseekConfigured ? 'deepseek-chat' : geminiConfigured ? 'gemini-3.5-flash-lite' : 'deepseek-chat',
    configured,
    message: deepseekConfigured
      ? 'DeepSeek API terkonfigurasi di backend dan siap mendampingi siswa.'
      : geminiConfigured
        ? 'Menggunakan Gemini AI (gemini-3.5-flash-lite) sebagai pendamping aktif Lyra.'
        : 'DEEPSEEK_API_KEY / GEMINI_API_KEY belum dikonfigurasi di Environment Variables Vercel.',
  });
}
