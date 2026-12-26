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
    const data = (await res.json().catch(() => ({}))) as {
      quest?: Omit<StoredWorldQuest, 'updatedAt'>;
      error?: string;
    };
    if (!res.ok || !data.quest) {
      return { ok: false, error: data.error || 'Gagal membuat tantangan dengan AI.' };
    }
    return { ok: true, quest: data.quest };
  } catch {
    return { ok: false, error: 'Koneksi ke server AI gagal. Coba beberapa saat lagi.' };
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
    const data = (await res.json().catch(() => ({}))) as {
      advice?: string;
      model?: string;
      error?: string;
    };
    if (!res.ok || !data.advice) {
      return { ok: false, error: data.error || 'Analisis AI belum dapat dimuat saat ini.' };
    }
    return { ok: true, advice: data.advice, model: data.model || 'gemini-3.5-flash-lite' };
  } catch {
    return { ok: false, error: 'Koneksi ke endpoint saran AI terputus.' };
  }
}
