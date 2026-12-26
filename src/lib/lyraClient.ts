/**
 * Client HTTP untuk backend proxy DeepSeek AI Lyra.
 * Tidak pernah menyimpan atau membaca API key di browser.
 */
import type { LyraStatus } from '../types/litera';

export interface LyraReply {
  configured: true;
  provider: string;
  hintLevel: number;
  reply: string;
}

export interface LyraErrorResult {
  configured?: boolean;
  code: string;
  error: string;
}

export async function fetchLyraStatus(): Promise<LyraStatus> {
  try {
    const res = await fetch('/api/lyra/status', { method: 'GET' });
    if (!res.ok) {
      return {
        provider: 'deepseek',
        model: 'deepseek-chat',
        configured: false,
        message: 'Status backend Lyra belum dapat dibaca saat ini.',
      };
    }
    return (await res.json()) as LyraStatus;
  } catch {
    return {
      provider: 'deepseek',
      model: 'deepseek-chat',
      configured: false,
      message: 'Koneksi ke server backend terputus.',
    };
  }
}

export async function askLyraBackend(params: {
  message: string;
  hintLevel: number;
  worldName?: string;
  readingContext?: string;
}): Promise<{ ok: true; data: LyraReply } | { ok: false; error: LyraErrorResult }> {
  try {
    const res = await fetch('/api/lyra', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(params),
    });

    const payload = (await res.json().catch(() => ({}))) as Partial<LyraReply & LyraErrorResult>;

    if (!res.ok || !payload.reply) {
      return {
        ok: false,
        error: {
          configured: payload.configured,
          code: payload.code || 'LYRA_UNAVAILABLE',
          error:
            payload.error ||
            'Lyra belum dapat dihubungi saat ini. Pastikan backend DeepSeek aktif.',
        },
      };
    }

    return {
      ok: true,
      data: {
        configured: true,
        provider: payload.provider || 'deepseek',
        hintLevel: payload.hintLevel || params.hintLevel,
        reply: payload.reply,
      },
    };
  } catch {
    return {
      ok: false,
      error: {
        configured: false,
        code: 'NETWORK_ERROR',
        error: 'Koneksi ke endpoint /api/lyra gagal. Coba beberapa saat lagi.',
      },
    };
  }
}
