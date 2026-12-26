/**
 * Halaman Inventori Kristal & Pencapaian serta Editor Profil Pengguna nyata di Firestore.
 */
import { Check, Loader2, Save, Sparkles } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { CrystalSocket } from '../../components/LiteraEmblem';
import { INITIAL_WORLDS, PLAYER_TITLES, WORLD_VISUALS } from '../../data/worldCatalog';
import { updateOwnProfile } from '../../firebase/services';
import { buildGamificationSummary } from '../../lib/literaLogic';
import type {
  AvatarTheme,
  GradeLevel,
  SchoolClass,
  StudentProgress,
  UserProfile,
  WorldConfig,
} from '../../types/litera';

export function InventoryView({
  worlds,
  progress,
}: {
  worlds: WorldConfig[];
  progress: StudentProgress;
}) {
  const displayWorlds = worlds.length > 0 ? worlds : INITIAL_WORLDS;
  const gamification = buildGamificationSummary(progress);

  return (
    <div className="space-y-6 animate-lq-fade">
      <header className="space-y-1.5">
        <p className="text-xs font-medium tracking-[0.14em] uppercase text-cyan-300">
          Inventory & Achievements
        </p>
        <h1 className="font-display text-2xl sm:text-3xl font-bold text-slate-50">
          Kristal & Gelar Penjelajah
        </h1>
        <p className="text-sm text-slate-400">
          Menampilkan aset koleksi permainan dari Firestore. Transaksi hadiah misi dan artefak
          tambahan diaktifkan pada Tahap 2.
        </p>
      </header>

      <section className="lq-panel p-5 sm:p-6 space-y-4">
        <h2 className="font-display text-lg font-semibold text-slate-50">
          Enam Kristal Utama ({gamification.crystalsCount}/6)
        </h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {displayWorlds.map((world) => {
            const meta = WORLD_VISUALS[world.id] || WORLD_VISUALS['world-1'];
            const collected = progress.crystalsFound.includes(world.id);
            return (
              <div
                key={world.id}
                className="rounded-xl bg-[#0B1221]/75 border border-slate-700/50 p-4 flex items-center gap-4"
              >
                <CrystalSocket
                  active={collected}
                  colorHex={meta.accentHex}
                  label={world.crystalName}
                  size={42}
                />
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-slate-100 truncate">
                    {world.crystalName}
                  </p>
                  <p className="text-xs text-slate-400 truncate">{world.nameId}</p>
                  <p className="text-[11px] text-cyan-300 mt-1">
                    {collected ? 'Berhasil ditemukan' : 'Belum ditemukan'}
                  </p>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      <section className="lq-panel p-5 sm:p-6 space-y-4">
        <h2 className="font-display text-lg font-semibold text-slate-50">Jenjang Gelar Pemain</h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {PLAYER_TITLES.map((item) => {
            const reached = gamification.level >= item.minLevel;
            return (
              <div
                key={item.title}
                className={`rounded-xl border p-4 flex items-center justify-between gap-3 ${
                  reached
                    ? 'bg-blue-600/15 border-cyan-400/50'
                    : 'bg-[#0B1221]/55 border-slate-700/45'
                }`}
              >
                <div>
                  <p className="text-sm font-semibold text-slate-100">{item.title}</p>
                  <p className="text-xs text-slate-400">Mulai Level {item.minLevel}</p>
                </div>
                {reached ? (
                  <Sparkles className="w-4 h-4 text-amber-300 shrink-0" />
                ) : (
                  <span className="text-[11px] text-slate-500">Terkunci</span>
                )}
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
}

const AVATAR_OPTIONS: { id: AvatarTheme; label: string; swatch: string }[] = [
  { id: 'cyan', label: 'Cyan Crystal', swatch: 'from-cyan-400 to-blue-600' },
  { id: 'violet', label: 'Arcane Violet', swatch: 'from-violet-400 to-indigo-600' },
  { id: 'gold', label: 'Royal Gold', swatch: 'from-amber-300 to-yellow-600' },
  { id: 'emerald', label: 'Forest Emerald', swatch: 'from-emerald-400 to-teal-600' },
];

export function ProfileView({
  profile,
  classes,
  onSaved,
}: {
  profile: UserProfile;
  classes: SchoolClass[];
  onSaved: () => Promise<void>;
}) {
  const [displayName, setDisplayName] = useState(profile.displayName);
  const [schoolName, setSchoolName] = useState(profile.schoolName || '');
  const [gradeLevel, setGradeLevel] = useState<GradeLevel>(profile.gradeLevel || 'VII');
  const [classId, setClassId] = useState(profile.classId || '');
  const [avatarTheme, setAvatarTheme] = useState<AvatarTheme>(profile.avatarTheme || 'cyan');
  const [saving, setSaving] = useState(false);
  const [status, setStatus] = useState<{ kind: 'ok' | 'err'; text: string } | null>(null);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (!displayName.trim()) {
      setStatus({ kind: 'err', text: 'Nama tampilan tidak boleh kosong.' });
      return;
    }
    setSaving(true);
    setStatus(null);
    try {
      await updateOwnProfile(profile.uid, {
        displayName,
        schoolName,
        gradeLevel,
        classId,
        avatarTheme,
      });
      await onSaved();
      setStatus({ kind: 'ok', text: 'Profil berhasil disimpan ke Firestore.' });
    } catch (err) {
      setStatus({
        kind: 'err',
        text: err instanceof Error ? err.message.slice(0, 140) : 'Gagal menyimpan profil.',
      });
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-6 animate-lq-fade max-w-2xl">
      <header className="space-y-1.5">
        <p className="text-xs font-medium tracking-[0.14em] uppercase text-cyan-300">
          Profil Pengguna
        </p>
        <h1 className="font-display text-2xl sm:text-3xl font-bold text-slate-50">
          Identitas Penjelajah
        </h1>
        <p className="text-sm text-slate-400">
          Peran akun ({profile.role}) dikelola secara aman oleh Admin dan tidak dapat diubah sendiri.
        </p>
      </header>

      <form onSubmit={handleSubmit} className="lq-panel p-5 sm:p-7 space-y-5">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="space-y-1.5 sm:col-span-2">
            <label htmlFor="prof-name" className="block text-xs font-medium text-slate-300">
              Nama Tampilan
            </label>
            <input
              id="prof-name"
              type="text"
              maxLength={80}
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              className="w-full h-11 px-3.5 rounded-lg bg-[#0B1221] border border-slate-700/70 focus:border-cyan-400 focus:outline-none text-sm text-slate-100"
            />
          </div>

          <div className="space-y-1.5 sm:col-span-2">
            <label htmlFor="prof-email" className="block text-xs font-medium text-slate-300">
              Email Akun (Google)
            </label>
            <input
              id="prof-email"
              type="email"
              disabled
              value={profile.email}
              className="w-full h-11 px-3.5 rounded-lg bg-[#0B1221]/50 border border-slate-800 text-sm text-slate-400"
            />
          </div>

          <div className="space-y-1.5 sm:col-span-2">
            <label htmlFor="prof-school" className="block text-xs font-medium text-slate-300">
              Nama Sekolah
            </label>
            <input
              id="prof-school"
              type="text"
              maxLength={120}
              placeholder="Contoh: SMP Negeri 1 Nusantara"
              value={schoolName}
              onChange={(e) => setSchoolName(e.target.value)}
              className="w-full h-11 px-3.5 rounded-lg bg-[#0B1221] border border-slate-700/70 focus:border-cyan-400 focus:outline-none text-sm text-slate-100 placeholder:text-slate-500"
            />
          </div>

          <div className="space-y-1.5">
            <label htmlFor="prof-grade" className="block text-xs font-medium text-slate-300">
              Tingkat Kelas
            </label>
            <select
              id="prof-grade"
              value={gradeLevel}
              onChange={(e) => setGradeLevel(e.target.value as GradeLevel)}
              className="w-full h-11 px-3 rounded-lg bg-[#0B1221] border border-slate-700/70 focus:border-cyan-400 focus:outline-none text-sm text-slate-100"
            >
              <option value="VII">Kelas VII</option>
              <option value="VIII">Kelas VIII</option>
              <option value="IX">Kelas IX</option>
              <option value="-">Staf / Guru / Admin</option>
            </select>
          </div>

          <div className="space-y-1.5">
            <label htmlFor="prof-class" className="block text-xs font-medium text-slate-300">
              Rombel Kelas
            </label>
            <select
              id="prof-class"
              value={classId}
              onChange={(e) => setClassId(e.target.value)}
              className="w-full h-11 px-3 rounded-lg bg-[#0B1221] border border-slate-700/70 focus:border-cyan-400 focus:outline-none text-sm text-slate-100"
            >
              <option value="">Belum dipilih</option>
              {classes.map((cls) => (
                <option key={cls.id} value={cls.id}>
                  {cls.name} (Kelas {cls.gradeLevel})
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="space-y-2">
          <p className="text-xs font-medium text-slate-300">Aura Bingkai Avatar</p>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
            {AVATAR_OPTIONS.map((opt) => {
              const selected = avatarTheme === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setAvatarTheme(opt.id)}
                  className={`flex items-center gap-2.5 px-3 py-2.5 rounded-lg border text-xs transition-colors cursor-pointer ${
                    selected
                      ? 'bg-blue-600/15 border-cyan-400/65 text-slate-100'
                      : 'bg-[#0B1221]/70 border-slate-700/60 text-slate-300'
                  }`}
                >
                  <span className={`w-4 h-4 rounded-full bg-gradient-to-br ${opt.swatch} shrink-0`} />
                  <span className="truncate">{opt.label}</span>
                </button>
              );
            })}
          </div>
        </div>

        {status && (
          <p
            className={`text-xs flex items-center gap-1.5 ${
              status.kind === 'ok' ? 'text-emerald-300' : 'text-red-300'
            }`}
          >
            {status.kind === 'ok' && <Check className="w-4 h-4" />}
            {status.text}
          </p>
        )}

        <div className="flex justify-end pt-2 border-t border-slate-700/40">
          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center gap-2 h-11 px-5 rounded-lg bg-blue-600 hover:bg-blue-500 disabled:opacity-60 text-white text-sm font-semibold transition-colors cursor-pointer"
          >
            {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
            Simpan Perubahan
          </button>
        </div>
      </form>
    </div>
  );
}
