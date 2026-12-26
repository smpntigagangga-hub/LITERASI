/**
 * Pusat Kontrol Admin (ADMIN) LITERA QUEST — mengelola pengguna & peran, kelas,
 * inisialisasi katalog awal, enam dunia, kompetensi, pengaturan AI Lyra, game,
 * anti-cheating, log keamanan, serta peta jalan Tahap 2–6.
 */
import {
  Activity,
  BookOpen,
  Compass,
  Database,
  Eye,
  FileText,
  GraduationCap,
  Layers,
  LayoutDashboard,
  Loader2,
  Palette,
  Plus,
  RefreshCw,
  Settings,
  Shield,
  Sparkles,
  Trash2,
  Users,
} from 'lucide-react';
import { useCallback, useEffect, useState, type FormEvent } from 'react';
import {
  deleteSchoolClass,
  fetchAiInteractions,
  fetchAllStudentProgress,
  fetchAllUsers,
  fetchClasses,
  fetchMissionAttempts,
  fetchSecurityLogs,
  saveSchoolClass,
  seedInitialCatalog,
  updateUserRoleAndStatus,
} from '../../firebase/services';
import { sanitizeSlugId } from '../../lib/literaLogic';
import type {
  AdminMenuSection,
  AiInteractionLog,
  Competency,
  GameSettings,
  LyraStatus,
  MissionAttemptRecord,
  SchoolClass,
  SecurityLog,
  StoredWorldQuest,
  StudentProgress,
  UserProfile,
  UserRole,
  WorldConfig,
} from '../../types/litera';
import {
  CompetenciesAdminPanel,
  LogsAdminPanel,
  RoadmapAdminPanel,
  SettingsAdminPanel,
} from './AdminControlPanels';
import { AdminReportsPanel } from './AdminReportsPanel';
import { LoginSettingsPanel } from './LoginSettingsPanel';
import { WorldEditorPanel } from './WorldEditorPanel';

interface AdminDashboardProps {
  profile: UserProfile;
  worlds: WorldConfig[];
  genreWorldOverrides: Record<string, WorldConfig>;
  worldQuests: Record<string, StoredWorldQuest>;
  competencies: Competency[];
  gameSettings: GameSettings | null;
  lyraStatus: LyraStatus | null;
  onRefreshCatalog: () => Promise<void>;
  onRefreshLyra: () => Promise<void>;
  onOpenStudentPreview: () => void;
  onStartMissionPreview: (worldId: string) => void;
}

const ADMIN_MENU: { id: AdminMenuSection; label: string; icon: typeof LayoutDashboard }[] = [
  { id: 'overview', label: 'Ringkasan', icon: LayoutDashboard },
  { id: 'users', label: 'Pengguna & Peran', icon: Users },
  { id: 'classes', label: 'Manajemen Kelas', icon: GraduationCap },
  { id: 'reports', label: 'Laporan Pengguna', icon: FileText },
  { id: 'worlds', label: 'Enam Dunia', icon: Compass },
  { id: 'competencies', label: 'Kompetensi', icon: BookOpen },
  { id: 'lyra-settings', label: 'AI Lyra', icon: Sparkles },
  { id: 'game-settings', label: 'Pengaturan Game', icon: Settings },
  { id: 'login-settings', label: 'Setting Halaman Login', icon: Palette },
  { id: 'anti-cheat', label: 'Anti-Cheating', icon: Shield },
  { id: 'logs', label: 'Log Sistem', icon: Activity },
  { id: 'roadmap', label: 'Tahap 2–6', icon: Layers },
];

export function AdminDashboard({
  profile,
  worlds,
  genreWorldOverrides,
  worldQuests,
  competencies,
  gameSettings,
  lyraStatus,
  onRefreshCatalog,
  onRefreshLyra,
  onOpenStudentPreview,
  onStartMissionPreview,
}: AdminDashboardProps) {
  const [section, setSection] = useState<AdminMenuSection>('overview');
  const [users, setUsers] = useState<UserProfile[]>([]);
  const [classes, setClasses] = useState<SchoolClass[]>([]);
  const [progressList, setProgressList] = useState<StudentProgress[]>([]);
  const [missionAttempts, setMissionAttempts] = useState<MissionAttemptRecord[]>([]);
  const [securityLogs, setSecurityLogs] = useState<SecurityLog[]>([]);
  const [aiLogs, setAiLogs] = useState<AiInteractionLog[]>([]);
  const [loading, setLoading] = useState(true);
  const [seeding, setSeeding] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [roleFilter, setRoleFilter] = useState<'ALL' | UserRole>('ALL');

  // Form tambah kelas
  const [className, setClassName] = useState('');
  const [classGrade, setClassGrade] = useState<'VII' | 'VIII' | 'IX'>('VII');
  const [teacherName, setTeacherName] = useState('');
  const [savingClass, setSavingClass] = useState(false);

  const loadAdminData = useCallback(async () => {
    setLoading(true);
    try {
      const [uList, cList, pList, mAttempts, sLogs, aLogs] = await Promise.all([
        fetchAllUsers(),
        fetchClasses('ADMIN'),
        fetchAllStudentProgress(),
        fetchMissionAttempts('ADMIN', profile.uid),
        fetchSecurityLogs(),
        fetchAiInteractions('ADMIN', profile.uid),
      ]);
      setUsers(uList);
      setClasses(cList);
      setProgressList(pList);
      setMissionAttempts(mAttempts);
      setSecurityLogs(sLogs);
      setAiLogs(aLogs);
    } finally {
      setLoading(false);
    }
  }, [profile.uid]);

  useEffect(() => {
    loadAdminData();
  }, [loadAdminData]);

  async function handleSeedCatalog() {
    setSeeding(true);
    setNotice(null);
    try {
      await seedInitialCatalog(profile.uid);
      await Promise.all([onRefreshCatalog(), loadAdminData()]);
      setNotice('Berhasil menginisialisasi 6 dunia utama, 6 kompetensi, dan pengaturan global.');
    } catch (err) {
      setNotice(err instanceof Error ? `Gagal inisialisasi: ${err.message}` : 'Gagal inisialisasi.');
    } finally {
      setSeeding(false);
    }
  }

  async function handleUserUpdate(target: UserProfile, role: UserRole, active: boolean) {
    await updateUserRoleAndStatus(target.uid, role, active, profile.uid);
    await loadAdminData();
    setNotice(`Akun ${target.displayName} diperbarui.`);
  }

  async function handleAddClass(e: FormEvent) {
    e.preventDefault();
    if (!className.trim()) return;
    setSavingClass(true);
    try {
      const id = sanitizeSlugId(`kelas-${classGrade}-${className}`, 'kelas');
      await saveSchoolClass(
        {
          id,
          name: className,
          gradeLevel: classGrade,
          teacherName: teacherName || undefined,
          status: 'active',
        },
        true
      );
      setClassName('');
      setTeacherName('');
      await loadAdminData();
      setNotice(`Kelas "${className}" berhasil ditambahkan.`);
    } finally {
      setSavingClass(false);
    }
  }

  const filteredUsers =
    roleFilter === 'ALL' ? users : users.filter((u) => u.role === roleFilter);

  return (
    <div className="space-y-6 animate-lq-fade">
      {/* Header Admin */}
      <header className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div className="space-y-1">
          <p className="text-xs font-medium tracking-[0.14em] uppercase text-cyan-300">
            Admin Control Center
          </p>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-slate-50">
            {ADMIN_MENU.find((m) => m.id === section)?.label}
          </h1>
          <p className="text-xs text-slate-400">
            Masuk sebagai {profile.displayName} ({profile.email})
          </p>
        </div>
        <div className="flex items-center gap-2.5 flex-wrap">
          <button
            type="button"
            onClick={() => onStartMissionPreview('world-1')}
            className="inline-flex items-center gap-1.5 h-10 px-4 rounded-lg bg-cyan-500 hover:bg-cyan-400 text-xs font-semibold text-slate-950 cursor-pointer whitespace-nowrap"
          >
            <Sparkles className="w-3.5 h-3.5" />
            Coba Misi 1
          </button>
          <button
            type="button"
            onClick={onOpenStudentPreview}
            className="inline-flex items-center gap-1.5 h-10 px-4 rounded-lg border border-slate-600/80 hover:border-cyan-400/60 text-xs font-semibold text-slate-200 cursor-pointer whitespace-nowrap"
          >
            <Eye className="w-3.5 h-3.5" />
            Pratinjau Siswa
          </button>
          <button
            type="button"
            onClick={() => {
              onRefreshCatalog();
              onRefreshLyra();
              loadAdminData();
            }}
            className="inline-flex items-center gap-1.5 h-10 px-4 rounded-lg bg-blue-600 hover:bg-blue-500 text-xs font-semibold text-white cursor-pointer whitespace-nowrap"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            Segarkan
          </button>
        </div>
      </header>

      {/* Navigasi Modul Admin */}
      <nav aria-label="Menu Admin" className="flex items-center gap-2 overflow-x-auto pb-1">
        {ADMIN_MENU.map((item) => {
          const Icon = item.icon;
          const active = section === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setSection(item.id)}
              className={`inline-flex items-center gap-1.5 h-9 px-3.5 rounded-lg text-xs font-medium border transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                active
                  ? 'bg-blue-600/25 border-cyan-400/60 text-slate-50'
                  : 'bg-[#111C34]/75 border-slate-700/50 text-slate-300 hover:border-slate-500'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              {item.label}
            </button>
          );
        })}
      </nav>

      {notice && (
        <p className="rounded-lg bg-cyan-950/50 border border-cyan-400/35 px-4 py-2.5 text-xs text-cyan-100">
          {notice}
        </p>
      )}

      {/* RINGKASAN */}
      {section === 'overview' && (
        <div className="space-y-5">
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="lq-panel p-4">
              <p className="text-xs text-slate-400">Pengguna</p>
              <p className="font-mono text-2xl font-bold text-slate-50 mt-1 tabular-nums">
                {users.length}
              </p>
            </div>
            <div className="lq-panel p-4">
              <p className="text-xs text-slate-400">Kelas</p>
              <p className="font-mono text-2xl font-bold text-slate-50 mt-1 tabular-nums">
                {classes.length}
              </p>
            </div>
            <div className="lq-panel p-4">
              <p className="text-xs text-slate-400">Dunia di Firestore</p>
              <p className="font-mono text-2xl font-bold text-slate-50 mt-1 tabular-nums">
                {worlds.length}/6
              </p>
            </div>
            <div className="lq-panel p-4">
              <p className="text-xs text-slate-400">Status DeepSeek AI</p>
              <p
                className={`text-sm font-semibold mt-2 ${
                  lyraStatus?.configured ? 'text-emerald-300' : 'text-amber-300'
                }`}
              >
                {lyraStatus?.configured ? 'Aktif' : 'Belum Dikonfigurasi'}
              </p>
            </div>
          </div>

          <section className="lq-panel p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="space-y-1">
              <div className="flex items-center gap-2 text-xs font-medium text-cyan-300">
                <Database className="w-4 h-4" />
                Inisialisasi Katalog Awal Firestore
              </div>
              <p className="text-xs text-slate-300 max-w-xl leading-relaxed">
                Menulis 6 dunia utama, 6 kompetensi literasi SMP, dan pengaturan global bawaan ke
                database Firestore secara atomik (hanya dijalankan atas perintah Admin).
              </p>
            </div>
            <button
              type="button"
              onClick={handleSeedCatalog}
              disabled={seeding}
              className="inline-flex items-center justify-center gap-2 h-11 px-5 rounded-lg bg-cyan-500 hover:bg-cyan-400 disabled:opacity-60 text-slate-950 font-semibold text-xs cursor-pointer whitespace-nowrap shrink-0"
            >
              {seeding ? <Loader2 className="w-4 h-4 animate-spin" /> : <Database className="w-4 h-4" />}
              Inisialisasi Data Awal Dunia & Kompetensi
            </button>
          </section>
        </div>
      )}

      {/* PENGGUNA & PERAN */}
      {section === 'users' && (
        <section className="lq-panel p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="font-display text-lg font-semibold text-slate-50">
              Manajemen Akun & RBAC
            </h2>
            <select
              aria-label="Filter peran pengguna"
              value={roleFilter}
              onChange={(e) => setRoleFilter(e.target.value as 'ALL' | UserRole)}
              className="h-9 px-3 rounded-lg bg-[#0B1221] border border-slate-700 text-xs text-slate-100"
            >
              <option value="ALL">Semua Peran</option>
              <option value="SISWA">SISWA</option>
              <option value="GURU">GURU</option>
              <option value="ADMIN">ADMIN</option>
            </select>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-slate-700/60 text-xs text-slate-400">
                  <th className="py-2.5 pr-4 font-medium">Pengguna</th>
                  <th className="py-2.5 pr-4 font-medium">Sekolah / Kelas</th>
                  <th className="py-2.5 pr-4 font-medium">Peran</th>
                  <th className="py-2.5 font-medium">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/70">
                {filteredUsers.map((u) => (
                  <tr key={u.uid}>
                    <td className="py-3 pr-4">
                      <p className="font-medium text-slate-100">{u.displayName}</p>
                      <p className="text-xs text-slate-400">{u.email}</p>
                    </td>
                    <td className="py-3 pr-4 text-xs text-slate-300">
                      {u.schoolName || '—'} · {u.gradeLevel || '-'}
                    </td>
                    <td className="py-3 pr-4">
                      <select
                        aria-label={`Peran ${u.displayName}`}
                        value={u.role}
                        onChange={(e) =>
                          handleUserUpdate(u, e.target.value as UserRole, u.active)
                        }
                        className="h-8 px-2 rounded bg-[#0B1221] border border-slate-700 text-xs text-slate-100"
                      >
                        <option value="SISWA">SISWA</option>
                        <option value="GURU">GURU</option>
                        <option value="ADMIN">ADMIN</option>
                      </select>
                    </td>
                    <td className="py-3">
                      <button
                        type="button"
                        onClick={() => handleUserUpdate(u, u.role, !u.active)}
                        className={`h-8 px-3 rounded text-xs font-medium cursor-pointer ${
                          u.active
                            ? 'bg-emerald-950/60 text-emerald-300 border border-emerald-500/35'
                            : 'bg-red-950/60 text-red-300 border border-red-500/35'
                        }`}
                      >
                        {u.active ? 'Aktif' : 'Nonaktif'}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {/* MANAJEMEN KELAS */}
      {section === 'classes' && (
        <div className="space-y-5">
          <form onSubmit={handleAddClass} className="lq-panel p-5 grid grid-cols-1 sm:grid-cols-4 gap-3 items-end">
            <label className="space-y-1 block sm:col-span-2">
              <span className="text-xs text-slate-300">Nama Kelas</span>
              <input
                type="text"
                maxLength={60}
                placeholder="Contoh: VII-A Nusantara"
                value={className}
                onChange={(e) => setClassName(e.target.value)}
                className="w-full h-10 px-3 rounded-lg bg-[#0B1221] border border-slate-700 text-sm text-slate-100"
              />
            </label>
            <label className="space-y-1 block">
              <span className="text-xs text-slate-300">Tingkat</span>
              <select
                value={classGrade}
                onChange={(e) => setClassGrade(e.target.value as 'VII' | 'VIII' | 'IX')}
                className="w-full h-10 px-3 rounded-lg bg-[#0B1221] border border-slate-700 text-sm text-slate-100"
              >
                <option value="VII">VII</option>
                <option value="VIII">VIII</option>
                <option value="IX">IX</option>
              </select>
            </label>
            <button
              type="submit"
              disabled={savingClass || !className.trim()}
              className="inline-flex items-center justify-center gap-1.5 h-10 px-4 rounded-lg bg-blue-600 hover:bg-blue-500 disabled:opacity-50 text-white text-xs font-semibold cursor-pointer whitespace-nowrap"
            >
              <Plus className="w-4 h-4" />
              Tambah Kelas
            </button>
          </form>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {classes.map((cls) => (
              <div key={cls.id} className="lq-panel p-4 flex items-center justify-between gap-3">
                <div>
                  <p className="text-sm font-semibold text-slate-100">{cls.name}</p>
                  <p className="text-xs text-slate-400">
                    Kelas {cls.gradeLevel} · {cls.status}
                  </p>
                </div>
                <button
                  type="button"
                  aria-label={`Hapus kelas ${cls.name}`}
                  onClick={async () => {
                    await deleteSchoolClass(cls.id);
                    await loadAdminData();
                  }}
                  className="w-9 h-9 rounded-lg hover:bg-red-950/60 text-slate-400 hover:text-red-300 flex items-center justify-center cursor-pointer"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {section === 'reports' && (
        <AdminReportsPanel
          users={users}
          classes={classes}
          competencies={competencies}
          progressList={progressList}
          missionAttempts={missionAttempts}
          loading={loading}
        />
      )}

      {section === 'worlds' && (
        <WorldEditorPanel
          adminUid={profile.uid}
          worlds={worlds}
          genreWorldOverrides={genreWorldOverrides}
          worldQuests={worldQuests}
          gameSettings={gameSettings}
          onSaved={async () => {
            await onRefreshCatalog();
            await loadAdminData();
          }}
          onPlayWorld={onStartMissionPreview}
        />
      )}
      {section === 'competencies' && (
        <CompetenciesAdminPanel competencies={competencies} onChanged={onRefreshCatalog} />
      )}
      {section === 'lyra-settings' && (
        <SettingsAdminPanel
          mode="lyra"
          adminUid={profile.uid}
          gameSettings={gameSettings}
          lyraStatus={lyraStatus}
          onChanged={onRefreshCatalog}
          onRefreshLyra={onRefreshLyra}
        />
      )}
      {section === 'game-settings' && (
        <SettingsAdminPanel
          mode="game"
          adminUid={profile.uid}
          gameSettings={gameSettings}
          lyraStatus={lyraStatus}
          onChanged={onRefreshCatalog}
          onRefreshLyra={onRefreshLyra}
        />
      )}
      {section === 'login-settings' && <LoginSettingsPanel adminUid={profile.uid} />}
      {section === 'anti-cheat' && (
        <SettingsAdminPanel
          mode="anti-cheat"
          adminUid={profile.uid}
          gameSettings={gameSettings}
          lyraStatus={lyraStatus}
          onChanged={onRefreshCatalog}
          onRefreshLyra={onRefreshLyra}
        />
      )}
      {section === 'logs' && <LogsAdminPanel securityLogs={securityLogs} aiLogs={aiLogs} />}
      {section === 'roadmap' && <RoadmapAdminPanel />}
    </div>
  );
}
