import {
  GEMINI_FAST_MODEL,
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
  const geminiConfigured = getGeminiKey() !== null;
  const deepseekConfigured = getDeepSeekKey() !== null;
  res.status(200).json({
    geminiConfigured,
    deepseekConfigured,
    generatorModel: geminiConfigured ? GEMINI_FAST_MODEL : deepseekConfigured ? 'deepseek-chat' : null,
  });
}
