/**
 * Utilitas bersama untuk Vercel Serverless Functions (/api/*).
 * Tidak menggunakan Express agar kompatibel penuh dengan runtime serverless Vercel.
 */
import { GoogleGenAI } from '@google/genai';

export interface VercelLikeRequest {
  method?: string;
  body?: unknown;
  headers?: Record<string, string | string[] | undefined>;
}

export interface VercelLikeResponse {
  status: (code: number) => VercelLikeResponse;
  json: (payload: unknown) => unknown;
  setHeader?: (name: string, value: string) => void;
  end?: () => unknown;
}

export const GEMINI_FAST_MODEL = 'gemini-3.5-flash-lite';

export const LYRA_SYSTEM_BASE = [
  'Kamu adalah LYRA — The Wisdom Guide, pendamping kristal bercahaya di dalam game petualangan literasi SMP "LITERA QUEST — The Lost World of Knowledge".',
  'Aturan mutlak:',
  '1. JANGAN PERNAH memberikan jawaban akhir atau membocorkan kunci tantangan.',
  '2. Gunakan bahasa Indonesia yang ramah, tidak menghakimi, tidak mempermalukan, dan ringkas (maksimal 2–3 kalimat).',
  '3. Ajukan SATU pertanyaan pemantik dalam satu waktu untuk mendorong siswa memeriksa bukti dari bacaan.',
].join('\n');

export const HINT_LEVEL_GUIDES: Record<number, string> = {
  1: 'LEVEL 1 (GENERAL HINT): Beri petunjuk umum tentang hal utama yang perlu diperhatikan siswa.',
  2: 'LEVEL 2 (TEXT DIRECTION): Arahkan siswa ke paragraf atau bagian dokumen yang relevan tanpa mengutip jawabannya.',
  3: 'LEVEL 3 (THINKING QUESTION): Ajukan satu pertanyaan berpikir untuk membantu siswa menghubungkan petunjuk.',
  4: 'LEVEL 4 (REASONING SUPPORT): Bantu siswa meninjau ulang kekuatan bukti dan alasan yang sedang mereka bangun.',
};

export function getDeepSeekKey(): string | null {
  const key = process.env.DEEPSEEK_API_KEY;
  if (!key || key === 'MY_DEEPSEEK_API_KEY' || key.trim() === '') {
    return null;
  }
  return key.trim();
}

export function getGeminiKey(): string | null {
  const key = process.env.GEMINI_API_KEY;
  if (!key || key === 'MY_GEMINI_API_KEY' || key.trim() === '') {
    return null;
  }
  return key.trim();
}

export function getGeminiClient(): GoogleGenAI | null {
  const apiKey = getGeminiKey();
  if (!apiKey) return null;
  return new GoogleGenAI({
    apiKey,
    httpOptions: { headers: { 'User-Agent': 'litera-quest-vercel' } },
  });
}

export function parseJsonBody(req: VercelLikeRequest): Record<string, unknown> {
  if (!req.body) return {};
  if (typeof req.body === 'string') {
    try {
      const parsed = JSON.parse(req.body);
      return parsed && typeof parsed === 'object' ? (parsed as Record<string, unknown>) : {};
    } catch {
      return {};
    }
  }
  return typeof req.body === 'object' ? (req.body as Record<string, unknown>) : {};
}

export function withTimeout<T>(promise: Promise<T>, ms: number, label: string): Promise<T> {
  return Promise.race([
    promise,
    new Promise<T>((_, reject) =>
      setTimeout(() => reject(new Error(`${label} timeout setelah ${Math.round(ms / 1000)} detik.`)), ms)
    ),
  ]);
}

export async function runWithRetry<T>(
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

export function parseGeneratedDocumentText(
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

  const sections: { heading: string; text: string }[] = [];
  const markerRe =
    /^(?:\[\s*BAGIAN\s+\d+\s*(?:[-–—:]\s*([^\]]+))?\]|===?\s*([^=\n]+?)\s*===?|P(\d+)\s*(?:\(([^)]+)\))?\s*:)\s*(.*)$/i;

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

export function extractJsonObject(raw: string): Record<string, unknown> {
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
