/**
 * Client HTTP untuk generator tantangan AI & saran laporan literasi di backend Gemini.
 */
import type { StoredWorldQuest } from '../types/litera';

export interface AiBackendStatus {
  geminiConfigured: boolean;
  deepseekConfigured: boolean;
  generatorModel: string | null;
}

export async function fetchAiBackendStatus(): Promise<AiBackendStatus> {
  try {
    const res = await fetch('/api/ai/status');
    if (!res.ok) {
      return { geminiConfigured: false, deepseekConfigured: false, generatorModel: null };
    }
    return (await res.json()) as AiBackendStatus;
  } catch {
    return { geminiConfigured: false, deepseekConfigured: false, generatorModel: null };
  }
}

export async function generateWorldQuestViaAi(params: {
  worldId: string;
  worldNameEn: string;
  worldNameId: string;
  crystalName: string;
  theme: string;
  introStory: string;
  literacyLevel: string;
  literacyFocus: string;
  competencyId: string;
  levelNumber?: number;
  textTypeName?: string;
  textTypeGuide?: string;
}): Promise<
  | { ok: true; quest: Omit<StoredWorldQuest, 'updatedAt'> }
  | { ok: false; error: string }
> {
  try {
    const res = await fetch('/api/ai/generate-quest', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(params),
    });
    const rawText = await res.text();
    let data: {
      quest?: Omit<StoredWorldQuest, 'updatedAt'>;
      error?: string;
    } = {};
    try {
      data = rawText ? (JSON.parse(rawText) as typeof data) : {};
    } catch {
      data = {};
    }
    if (!res.ok || !data.quest) {
      if (data.error) {
        return { ok: false, error: data.error };
      }
      const snippet = rawText.replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 120);
      return {
        ok: false,
        error: `Gagal membuat tantangan dengan AI (HTTP ${res.status}${snippet ? `: ${snippet}` : ''}).`,
      };
    }
    return { ok: true, quest: data.quest };
  } catch (err) {
    const msg = err instanceof Error ? err.message : '';
    return {
      ok: false,
      error: `Koneksi ke server AI gagal${msg ? ` (${msg.slice(0, 80)})` : ''}. Coba beberapa saat lagi.`,
    };
  }
}

export async function requestLiteracyAdviceViaAi(params: {
  studentName: string;
  summary: string;
}): Promise<{ ok: true; advice: string; model: string } | { ok: false; error: string }> {
  try {
    const res = await fetch('/api/ai/literacy-advice', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(params),
    });
    const rawText = await res.text();
    let data: {
      advice?: string;
      model?: string;
      error?: string;
    } = {};
    try {
      data = rawText ? (JSON.parse(rawText) as typeof data) : {};
    } catch {
      data = {};
    }
    if (!res.ok || !data.advice) {
      return {
        ok: false,
        error: data.error || `Analisis AI belum dapat dimuat saat ini (HTTP ${res.status}).`,
      };
    }
    return { ok: true, advice: data.advice, model: data.model || 'gemini-3.5-flash-lite' };
  } catch {
    return { ok: false, error: 'Koneksi ke endpoint saran AI terputus.' };
  }
}
