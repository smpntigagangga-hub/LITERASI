import {
  getDeepSeekKey,
  getGeminiKey,
  type VercelLikeRequest,
  type VercelLikeResponse,
} from './_shared.js';

export default function handler(req: VercelLikeRequest, res: VercelLikeResponse) {
  if (req.method && req.method !== 'GET') {
    res.status(405).json({ error: 'Method not allowed' });
    return;
  }
  res.status(200).json({
    ok: true,
    firebaseConfigured: true,
    geminiConfigured: getGeminiKey() !== null,
    deepseekConfigured: getDeepSeekKey() !== null,
  });
}
