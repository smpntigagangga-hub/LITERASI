/**
 * Panel konfigurasi modular Admin: Dunia, Kompetensi, AI Lyra, Game Settings,
 * Anti-Cheating, Log Keamanan/AI, serta Peta Jalan Tahap 2–6.
 */
import { AlertTriangle, Check, Loader2, Save, ShieldAlert, Sparkles } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { DEFAULT_GAME_SETTINGS, PHASE_ROADMAP_ITEMS } from '../../data/worldCatalog';
import {
  saveGlobalGameSettings,
  updateCompetencyConfig,
  updateWorldConfig,
} from '../../firebase/services';
import type {
  AiInteractionLog,
  Competency,
  GameSettings,
  LyraStatus,
  SecurityLog,
  WorldConfig,
} from '../../types/litera';

export function WorldsAdminPanel({
  worlds,
  onChanged,
}: {
  worlds: WorldConfig[];
  onChanged: () => Promise<void>;
}) {
  const [savingId, setSavingId] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  async function toggleStatus(world: WorldConfig, status: WorldConfig['status']) {
    setSavingId(world.id);
    setNotice(null);
    try {
      await updateWorldConfig({
        ...world,
        status,
        unlockedByDefault: status === 'active' && world.order === 1 ? true : world.unlockedByDefault,
      });
      await onChanged();
      setNotice(`Status "${world.nameId}" diperbarui menjadi ${status}.`);
    } finally {
      setSavingId(null);
    }
  }

  return (
    <div className="space-y-4">
      <p className="text-xs text-slate-400">
        Atur status akses enam dunia utama yang tersimpan di Firestore. Siswa hanya melihat dunia
        berstatus <strong className="text-slate-200">active</strong> atau{' '}
        <strong className="text-slate-200">locked</strong>.
      </p>
      {notice && <p className="text-xs text-emerald-300">{notice}</p>}
      {worlds.length === 0 ? (
        <div className="lq-panel p-6 text-sm text-slate-400">
          Katalog dunia belum diinisialisasi. Gunakan tombol{' '}
          <strong className="text-slate-200">Inisialisasi Data Awal Dunia & Kompetensi</strong> di
          menu Ringkasan.
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {worlds.map((world) => (
            <div key={world.id} className="lq-panel p-5 space-y-3">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="text-xs font-mono text-cyan-300">Dunia {world.order}</p>
                  <h3 className="font-display text-lg font-semibold text-slate-50">
                    {world.nameEn}
                  </h3>
                  <p className="text-xs text-slate-400">
                    {world.nameId} · {world.crystalName}
                  </p>
                </div>
                <select
                  aria-label={`Status ${world.nameId}`}
                  value={world.status}
                  disabled={savingId === world.id}
                  onChange={(e) => toggleStatus(world, e.target.value as WorldConfig['status'])}
                  className="h-9 px-2.5 rounded-lg bg-[#0B1221] border border-slate-700/80 text-xs text-slate-100"
                >
                  <option value="active">active</option>
                  <option value="locked">locked</option>
                  <option value="draft">draft</option>
                </select>
              </div>
              <p className="text-xs text-slate-300 leading-relaxed">{world.introStory}</p>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export function CompetenciesAdminPanel({
  competencies,
  onChanged,
}: {
  competencies: Competency[];
  onChanged: () => Promise<void>;
}) {
  const [savingId, setSavingId] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  async function saveThreshold(comp: Competency, rawValue: string) {
    const val = Math.min(100, Math.max(40, Math.round(Number(rawValue) || 70)));
    setSavingId(comp.id);
    setNotice(null);
    try {
      await updateCompetencyConfig({ ...comp, masteryThreshold: val });
      await onChanged();
      setNotice(`Ambang penguasaan "${comp.name}" diperbarui ke ${val}%.`);
    } finally {
      setSavingId(null);
    }
  }

  return (
    <div className="space-y-4">
      <p className="text-xs text-slate-400">
        Ambang batas penguasaan ini terpisah dari sistem XP dan Level permainan.
      </p>
      {notice && <p className="text-xs text-emerald-300">{notice}</p>}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {competencies.map((comp) => (
          <div key={comp.id} className="lq-panel p-5 flex items-center justify-between gap-4">
            <div className="space-y-1">
              <p className="text-xs font-mono text-cyan-300">Dunia {comp.worldOrder}</p>
              <h3 className="text-sm font-semibold text-slate-50">{comp.name}</h3>
              <p className="text-xs text-slate-400">{comp.description}</p>
            </div>
            <div className="shrink-0 text-right space-y-1">
              <label htmlFor={`th-${comp.id}`} className="block text-[11px] text-slate-400">
                Target (%)
              </label>
              <input
                id={`th-${comp.id}`}
                type="number"
                min={40}
                max={100}
                defaultValue={comp.masteryThreshold}
                disabled={savingId === comp.id}
                onBlur={(e) => saveThreshold(comp, e.target.value)}
                className="w-20 h-9 px-2.5 rounded-lg bg-[#0B1221] border border-slate-700 text-xs font-mono text-slate-100 text-right"
              />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

export function SettingsAdminPanel({
  mode,
  adminUid,
  gameSettings,
  lyraStatus,
  onChanged,
  onRefreshLyra,
}: {
  mode: 'lyra' | 'game' | 'anti-cheat';
  adminUid: string;
  gameSettings: GameSettings | null;
  lyraStatus: LyraStatus | null;
  onChanged: () => Promise<void>;
  onRefreshLyra: () => Promise<void>;
}) {
  const initial = gameSettings || DEFAULT_GAME_SETTINGS;
  const [form, setForm] = useState<Omit<GameSettings, 'updatedAt'>>({
    leaderboardEnabled: initial.leaderboardEnabled,
    xpMultiplier: initial.xpMultiplier,
    maxHintsPerQuest: initial.maxHintsPerQuest,
    defaultHintLevel: initial.defaultHintLevel,
    antiCheatEnabled: initial.antiCheatEnabled,
    maxTabWarnings: initial.maxTabWarnings,
    autoLockOnViolation: initial.autoLockOnViolation,
    requireTeacherUnlock: initial.requireTeacherUnlock,
    sessionMode: initial.sessionMode,
    activeTextTypeId: initial.activeTextTypeId || 'classic',
  });
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);

  async function handleSave(e: FormEvent) {
    e.preventDefault();
    setSaving(true);
    setSaved(false);
    try {
      await saveGlobalGameSettings(form, adminUid);
      await onChanged();
      setSaved(true);
    } finally {
      setSaving(false);
    }
  }

  return (
    <form onSubmit={handleSave} className="space-y-5 max-w-2xl">
      {mode === 'lyra' && (
        <div className="lq-panel p-5 space-y-4">
          <div className="flex items-start justify-between gap-4">
            <div className="space-y-1">
              <div className="flex items-center gap-2 text-xs font-medium text-cyan-300">
                <Sparkles className="w-4 h-4" />
                Status Backend DeepSeek
              </div>
              <p className="text-sm text-slate-100 font-semibold">
                {lyraStatus?.configured ? 'Terhubung (DEEPSEEK_API_KEY aktif)' : 'Belum Dikonfigurasi'}
              </p>
              <p className="text-xs text-slate-400 leading-relaxed">{lyraStatus?.message}</p>
            </div>
            <button
              type="button"
              onClick={onRefreshLyra}
              className="h-9 px-3 rounded-lg border border-slate-600/80 text-xs text-slate-200 hover:border-cyan-400/60 cursor-pointer whitespace-nowrap"
            >
              Cek Ulang
            </button>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-3 border-t border-slate-700/40">
            <label className="space-y-1.5 block">
              <span className="text-xs text-slate-300">Maks. Petunjuk per Misi</span>
              <input
                type="number"
                min={1}
                max={20}
                value={form.maxHintsPerQuest}
                onChange={(e) => setForm({ ...form, maxHintsPerQuest: Number(e.target.value) })}
                className="w-full h-10 px-3 rounded-lg bg-[#0B1221] border border-slate-700 text-sm text-slate-100 font-mono"
              />
            </label>
            <label className="space-y-1.5 block">
              <span className="text-xs text-slate-300">Level Bantuan Awal (1–4)</span>
              <select
                value={form.defaultHintLevel}
                onChange={(e) => setForm({ ...form, defaultHintLevel: Number(e.target.value) })}
                className="w-full h-10 px-3 rounded-lg bg-[#0B1221] border border-slate-700 text-sm text-slate-100"
              >
                <option value={1}>Level 1 — General Hint</option>
                <option value={2}>Level 2 — Text Direction</option>
                <option value={3}>Level 3 — Thinking Question</option>
                <option value={4}>Level 4 — Reasoning Support</option>
              </select>
            </label>
          </div>
        </div>
      )}

      {mode === 'game' && (
        <div className="lq-panel p-5 space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <label className="space-y-1.5 block">
              <span className="text-xs text-slate-300">Pengali XP (0.5–5.0)</span>
              <input
                type="number"
                step="0.1"
                min={0.5}
                max={5}
                value={form.xpMultiplier}
                onChange={(e) => setForm({ ...form, xpMultiplier: Number(e.target.value) })}
                className="w-full h-10 px-3 rounded-lg bg-[#0B1221] border border-slate-700 text-sm text-slate-100 font-mono"
              />
            </label>
            <label className="space-y-1.5 block">
              <span className="text-xs text-slate-300">Mode Sesi Bawaan</span>
              <select
                value={form.sessionMode}
                onChange={(e) =>
                  setForm({ ...form, sessionMode: e.target.value as GameSettings['sessionMode'] })
                }
                className="w-full h-10 px-3 rounded-lg bg-[#0B1221] border border-slate-700 text-sm text-slate-100"
              >
                <option value="latihan">Latihan (ramah eksplorasi)</option>
                <option value="ujian">Ujian (ketat)</option>
              </select>
            </label>
          </div>
          <label className="flex items-center justify-between gap-4 pt-3 border-t border-slate-700/40 cursor-pointer">
            <div>
              <p className="text-sm font-medium text-slate-100">Papan Peringkat Global</p>
              <p className="text-xs text-slate-400">
                Disarankan tetap nonaktif untuk mencegah perbandingan terbuka bagi siswa SMP.
              </p>
            </div>
            <input
              type="checkbox"
              checked={form.leaderboardEnabled}
              onChange={(e) => setForm({ ...form, leaderboardEnabled: e.target.checked })}
              className="w-5 h-5 accent-cyan-400"
            />
          </label>
        </div>
      )}

      {mode === 'anti-cheat' && (
        <div className="lq-panel p-5 space-y-4">
          <div className="rounded-lg bg-amber-950/45 border border-amber-400/30 p-3.5 flex items-start gap-2.5 text-xs text-amber-100">
            <ShieldAlert className="w-4 h-4 text-amber-300 shrink-0 mt-0.5" />
            <p className="leading-relaxed">
              <strong>Konsekuensi Otomatis:</strong> Pengguna non-Admin yang mencapai batas
              pelanggaran (bawaan <strong>3×</strong>) akan otomatis <strong>dinonaktifkan</strong>,
              dikeluarkan ke halaman login, dan tidak dapat masuk lagi hingga Admin mengaktifkannya
              kembali di menu <strong>Pengguna & Peran</strong>. (Browser mobile dapat memicu blur
              saat panggilan masuk; gunakan batas peringatan secara bijak.)
            </p>
          </div>

          <label className="flex items-center justify-between gap-4 cursor-pointer">
            <span className="text-sm text-slate-100">Aktifkan Pemantauan Fokus Tab</span>
            <input
              type="checkbox"
              checked={form.antiCheatEnabled}
              onChange={(e) => setForm({ ...form, antiCheatEnabled: e.target.checked })}
              className="w-5 h-5 accent-cyan-400"
            />
          </label>
          <label className="space-y-1.5 block">
            <span className="text-xs text-slate-300">Batas Peringatan Berpindah Tab</span>
            <input
              type="number"
              min={1}
              max={20}
              value={form.maxTabWarnings}
              onChange={(e) => setForm({ ...form, maxTabWarnings: Number(e.target.value) })}
              className="w-full h-10 px-3 rounded-lg bg-[#0B1221] border border-slate-700 text-sm text-slate-100 font-mono"
            />
          </label>
          <label className="flex items-center justify-between gap-4 cursor-pointer">
            <span className="text-sm text-slate-100">Kunci Otomatis Setelah Pelanggaran</span>
            <input
              type="checkbox"
              checked={form.autoLockOnViolation}
              onChange={(e) => setForm({ ...form, autoLockOnViolation: e.target.checked })}
              className="w-5 h-5 accent-cyan-400"
            />
          </label>
          <label className="flex items-center justify-between gap-4 cursor-pointer">
            <span className="text-sm text-slate-100">Wajib Buka Kunci oleh Guru/Admin</span>
            <input
              type="checkbox"
              checked={form.requireTeacherUnlock}
              onChange={(e) => setForm({ ...form, requireTeacherUnlock: e.target.checked })}
              className="w-5 h-5 accent-cyan-400"
            />
          </label>
        </div>
      )}

      <div className="flex items-center gap-4">
        <button
          type="submit"
          disabled={saving}
          className="inline-flex items-center gap-2 h-11 px-5 rounded-lg bg-blue-600 hover:bg-blue-500 disabled:opacity-60 text-white text-sm font-semibold cursor-pointer"
        >
          {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
          Simpan Pengaturan
        </button>
        {saved && (
          <span className="inline-flex items-center gap-1.5 text-xs text-emerald-300">
            <Check className="w-4 h-4" />
            Tersimpan ke Firestore
          </span>
        )}
      </div>
    </form>
  );
}

export function LogsAdminPanel({
  securityLogs,
  aiLogs,
}: {
  securityLogs: SecurityLog[];
  aiLogs: AiInteractionLog[];
}) {
  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
      <section className="lq-panel p-5 space-y-3">
        <h3 className="font-display text-base font-semibold text-slate-50">
          Log Keamanan & Audit Admin
        </h3>
        {securityLogs.length === 0 ? (
          <p className="text-xs text-slate-400">Belum ada log keamanan tercatat.</p>
        ) : (
          <div className="space-y-2.5 max-h-96 overflow-y-auto pr-1">
            {securityLogs.map((log) => (
              <div
                key={log.id}
                className="rounded-lg bg-[#0B1221]/75 border border-slate-700/50 p-3 space-y-1 text-xs"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono text-cyan-300">{log.action}</span>
                  <span
                    className={
                      log.severity === 'critical'
                        ? 'text-red-300'
                        : log.severity === 'warning'
                          ? 'text-amber-300'
                          : 'text-slate-400'
                    }
                  >
                    {log.severity}
                  </span>
                </div>
                <p className="text-slate-300 leading-snug">{log.details}</p>
              </div>
            ))}
          </div>
        )}
      </section>

      <section className="lq-panel p-5 space-y-3">
        <h3 className="font-display text-base font-semibold text-slate-50">
          Log Interaksi AI Lyra
        </h3>
        {aiLogs.length === 0 ? (
          <p className="text-xs text-slate-400">Belum ada percakapan DeepSeek AI yang tercatat.</p>
        ) : (
          <div className="space-y-2.5 max-h-96 overflow-y-auto pr-1">
            {aiLogs.map((item) => (
              <div
                key={item.id}
                className="rounded-lg bg-[#0B1221]/75 border border-slate-700/50 p-3 space-y-1 text-xs"
              >
                <p className="text-slate-400 font-mono">
                  Level {item.hintLevel} · {item.provider} · {item.questId}
                </p>
                <p className="text-slate-100">T: {item.question}</p>
                <p className="text-cyan-200/90">J: {item.response}</p>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}

export function RoadmapAdminPanel() {
  return (
    <div className="space-y-4">
      <div className="rounded-xl bg-blue-950/45 border border-blue-400/25 p-4 flex items-start gap-3 text-xs text-blue-100">
        <AlertTriangle className="w-4 h-4 text-cyan-300 shrink-0 mt-0.5" />
        <p className="leading-relaxed">
          Modul di bawah ini belum diaktifkan pada Tahap 1 — Fondasi. Semuanya telah dipetakan agar
          arsitektur Firestore dan kontrol akses dapat langsung diperluas tanpa mengubah fondasi.
        </p>
      </div>
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {PHASE_ROADMAP_ITEMS.map((item) => (
          <div key={item.phase} className="lq-panel p-5 space-y-2.5">
            <p className="text-xs font-mono text-cyan-300">{item.phase}</p>
            <h3 className="font-display text-lg font-semibold text-slate-50">{item.name}</h3>
            <ul className="space-y-1.5 text-xs text-slate-300 list-disc list-inside">
              {item.items.map((line) => (
                <li key={line}>{line}</li>
              ))}
            </ul>
          </div>
        ))}
      </div>
    </div>
  );
}
