import {
  GEMINI_FAST_MODEL,
  HINT_LEVEL_GUIDES,
  LYRA_SYSTEM_BASE,
  getDeepSeekKey,
  getGeminiClient,
  parseJsonBody,
  withTimeout,
  type VercelLikeRequest,
  type VercelLikeResponse,
} from './_shared.js';

async function replyViaGemini(systemPrompt: string, userContent: string): Promise<string | null> {
  const geminiAi = getGeminiClient();
  if (!geminiAi) return null;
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
    return fallback.output_text?.trim() || null;
  } catch (err) {
    console.error('[api/lyra] Gemini fallback failed:', err instanceof Error ? err.message : err);
    return null;
  }
}

export default async function handler(req: VercelLikeRequest, res: VercelLikeResponse) {
  if (req.method !== 'POST') {
    res.status(405).json({ error: 'Method not allowed' });
    return;
  }

  const body = parseJsonBody(req);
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

  const deepSeekKey = getDeepSeekKey();
  if (!deepSeekKey) {
    const geminiReply = await replyViaGemini(systemPrompt, userContent);
    if (geminiReply) {
      res.status(200).json({
        configured: true,
        provider: GEMINI_FAST_MODEL,
        hintLevel,
        reply: geminiReply.slice(0, 1000),
      });
      return;
    }
    res.status(503).json({
      configured: false,
      code: 'AI_KEY_MISSING',
      error:
        'GEMINI_API_KEY atau DEEPSEEK_API_KEY belum diatur di Environment Variables Vercel agar Lyra dapat merespons secara nyata.',
    });
    return;
  }

  try {
    const response = await fetch('https://api.deepseek.com/chat/completions', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${deepSeekKey}`,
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
      const geminiReply = await replyViaGemini(systemPrompt, userContent);
      if (geminiReply) {
        res.status(200).json({
          configured: true,
          provider: GEMINI_FAST_MODEL,
          hintLevel,
          reply: geminiReply.slice(0, 1000),
        });
        return;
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

    res.status(200).json({
      configured: true,
      provider: 'deepseek',
      hintLevel,
      reply: reply.slice(0, 1000),
    });
  } catch (err) {
    console.error('[api/lyra] Network error:', err instanceof Error ? err.message : err);
    const geminiReply = await replyViaGemini(systemPrompt, userContent);
    if (geminiReply) {
      res.status(200).json({
        configured: true,
        provider: GEMINI_FAST_MODEL,
        hintLevel,
        reply: geminiReply.slice(0, 1000),
      });
      return;
    }
    res.status(502).json({
      code: 'DEEPSEEK_NETWORK_ERROR',
      error: 'Koneksi backend ke layanan AI terganggu. Coba lagi sebentar.',
    });
  }
}
