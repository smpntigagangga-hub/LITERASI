/**
 * Entry point aplikasi LITERA QUEST — The Lost World of Knowledge.
 * Menampilkan 6 dunia / 6 level berdasarkan jenis teks yang DIPILIH oleh Admin,
 * menerapkan kunci berurutan ketat (Tahap 2–6 terbuka setelah tahap sebelumnya selesai),
 * dan menghapus pemilihan wilayah manual di sisi siswa.
 */
import {
  BarChart3,
  Compass,
  Gem,
  Home,
  Loader2,
  Lock,
  LogOut,
  ShieldCheck,
  Sparkles,
  User,
} from 'lucide-react';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { ErrorBoundary } from './components/ErrorBoundary';
import { LiteraEmblem } from './components/LiteraEmblem';
import { AuthProvider, useAuth } from './context/AuthContext';
import { BrandingProvider, useBranding } from './context/BrandingContext';
import {
  buildWorldsForTextType,
  getReadingLengthSpec,
  getTextTypeById,
} from './data/textTypeCatalog';
import { INITIAL_WORLDS, LITERACY_STAGES, WORLD_VISUALS } from './data/worldCatalog';
import {
  fetchAllWorldQuests,
  fetchCatalog,
  fetchClasses,
} from './firebase/services';
import { generateWorldQuestViaAi } from './lib/aiQuestClient';
import {
  getStudentActiveStageWorld,
  isWorldUnlockedStrictly,
} from './lib/literaLogic';
import { fetchLyraStatus } from './lib/lyraClient';
import { AdminDashboard } from './pages/admin/AdminDashboard';
import { LoginScreen } from './pages/LoginScreen';
import { LiteracyReportView } from './pages/student/LiteracyReportView';
import { LyraPanel } from './pages/student/LyraPanel';
import { MissionArenaView } from './pages/student/MissionArenaView';
import { InventoryView, ProfileView } from './pages/student/ProfileAndInventory';
import { StudentDashboard } from './pages/student/StudentDashboard';
import { WorldMapView } from './pages/student/WorldMapView';
import { TeacherDashboard } from './pages/teacher/TeacherDashboard';
import type {
  Competency,
  GameSettings,
  LyraStatus,
  SchoolClass,
  StoredWorldQuest,
  StudentNavTab,
  WorldConfig,
} from './types/litera';

const STUDENT_TABS: { id: StudentNavTab; label: string; icon: typeof Home }[] = [
  { id: 'dashboard', label: 'Beranda', icon: Home },
  { id: 'worlds', label: 'Dunia', icon: Compass },
  { id: 'report', label: 'Laporan', icon: BarChart3 },
  { id: 'lyra', label: 'LYRA', icon: Sparkles },
  { id: 'inventory', label: 'Kristal', icon: Gem },
  { id: 'profile', label: 'Profil', icon: User },
];

function LiteraShell() {
  const { authReady, firebaseUser, profile, progress, signOut, refreshUserData } = useAuth();
  const { branding } = useBranding();
  const [studentTab, setStudentTab] = useState<StudentNavTab>('dashboard');
  const [activeMissionWorldId, setActiveMissionWorldId] = useState<string>('world-1');
  const [activeMissionMeta, setActiveMissionMeta] = useState<{
    worldImage?: string;
    worldLabel?: string;
    returnTab: StudentNavTab;
  }>({ returnTab: 'dashboard' });
  const [previewStudent, setPreviewStudent] = useState(false);
  const [selectedWorld, setSelectedWorld] = useState<WorldConfig | null>(null);
  const [worlds, setWorlds] = useState<WorldConfig[]>([]);
  const [genreWorldOverrides, setGenreWorldOverrides] = useState<Record<string, WorldConfig>>({});
  const [worldQuests, setWorldQuests] = useState<Record<string, StoredWorldQuest>>({});
  const [sessionQuests, setSessionQuests] = useState<Record<string, StoredWorldQuest>>({});
  const [competencies, setCompetencies] = useState<Competency[]>([]);
  const [classes, setClasses] = useState<SchoolClass[]>([]);
  const [gameSettings, setGameSettings] = useState<GameSettings | null>(null);
  const [lyraStatus, setLyraStatus] = useState<LyraStatus | null>(null);
  const [generatingWorldId, setGeneratingWorldId] = useState<string | null>(null);
  const [missionError, setMissionError] = useState<string | null>(null);
  const [isMissionActive, setIsMissionActive] = useState(false);

  useEffect(() => {
    if (studentTab !== 'mission') {
      setIsMissionActive(false);
    }
  }, [studentTab]);

  const loadCatalog = useCallback(async () => {
    if (!profile) return;
    try {
      const [cat, cls, quests] = await Promise.all([
        fetchCatalog(profile.role),
        fetchClasses(profile.role),
        fetchAllWorldQuests(profile.role),
      ]);
      setWorlds(cat.worlds);
      setGenreWorldOverrides(cat.genreWorldOverrides);
      setCompetencies(cat.competencies);
      setGameSettings(cat.gameSettings);
      setClasses(cls);
      setWorldQuests(quests);
    } catch (err) {
      console.error('Gagal memuat katalog awal:', err);
    }
  }, [profile]);

  const loadLyraStatus = useCallback(async () => {
    const status = await fetchLyraStatus();
    setLyraStatus(status);
  }, []);

  useEffect(() => {
    if (profile && profile.active) {
      loadCatalog();
      loadLyraStatus();
    }
  }, [profile, loadCatalog, loadLyraStatus]);

  const mergedQuests = useMemo(
    () => ({ ...sessionQuests, ...worldQuests }),
    [sessionQuests, worldQuests]
  );

  // Jenis teks yang DIPILIH oleh Admin (default: 6 Dunia Utama / classic)
  const publishedTextTypeId = gameSettings?.activeTextTypeId || 'classic';
  const activeGenre =
    publishedTextTypeId !== 'classic' ? getTextTypeById(publishedTextTypeId) : undefined;
  const activeCollectionWorlds = useMemo(() => {
    if (activeGenre) {
      return buildWorldsForTextType(activeGenre, genreWorldOverrides);
    }
    return worlds.length > 0 ? worlds : INITIAL_WORLDS;
  }, [activeGenre, genreWorldOverrides, worlds]);
  const collectionTitle = activeGenre ? activeGenre.name : 'Peta Enam Dunia Pengetahuan';

  if (!authReady) {
    return (
      <div className="min-h-screen lq-ambient-canvas flex flex-col items-center justify-center gap-4 p-6">
        <LiteraEmblem size={56} className="animate-lq-float" />
        <div className="flex items-center gap-2 text-sm text-slate-300">
          <Loader2 className="w-4 h-4 animate-spin text-cyan-400" />
          Membuka gerbang pengetahuan...
        </div>
      </div>
    );
  }

  if (!firebaseUser || !profile || !progress) {
    return <LoginScreen />;
  }

  if (!profile.active) {
    return (
      <div className="min-h-screen lq-ambient-canvas flex items-center justify-center p-6">
        <div className="lq-panel max-w-md w-full p-6 text-center space-y-4">
          <h1 className="font-display text-xl font-bold text-slate-50">Akun Dinonaktifkan</h1>
          <p className="text-sm text-slate-300 leading-relaxed">
            Akses untuk akun {profile.email} sedang dinonaktifkan oleh Admin. Hubungi guru atau
            administrator sekolah untuk mengaktifkan kembali.
          </p>
          <button
            type="button"
            onClick={signOut}
            className="h-11 px-5 rounded-lg bg-slate-700 hover:bg-slate-600 text-sm font-semibold text-white cursor-pointer"
          >
            Keluar
          </button>
        </div>
      </div>
    );
  }

  const isRolePanel =
    (profile.role === 'ADMIN' || profile.role === 'GURU') && !previewStudent;
  // Saat Admin/Guru membuka Pratinjau Siswa, seluruh aturan kunci berurutan harus
  // berjalan persis seperti akun SISWA sungguhan (Tahap 2–6 terkunci sampai tahap sebelumnya selesai).
  const effectiveStudentViewRole = previewStudent ? 'SISWA' : profile.role;
  // Nonaktifkan tombol Keluar ketika siswa sedang berada di halaman tugas atau menjawab soal
  const isLogoutDisabled = !isRolePanel && studentTab === 'mission' && isMissionActive;

  async function launchWorldMission(
    targetWorld: WorldConfig,
    returnTab: StudentNavTab,
    overrideAllWorlds?: WorldConfig[]
  ) {
    if (!profile || !progress) return;
    setMissionError(null);
    const list = overrideAllWorlds || activeCollectionWorlds;

    // Kunci berurutan ketat: siswa (termasuk Pratinjau Siswa) tidak bisa melompati tahap 2–6
    if (
      !isWorldUnlockedStrictly(
        targetWorld,
        list,
        progress.completedQuestIds,
        mergedQuests,
        effectiveStudentViewRole
      )
    ) {
      setMissionError(
        `Tahap Level ${targetWorld.order} masih terkunci. Selesaikan Level ${targetWorld.order - 1} terlebih dahulu.`
      );
      setStudentTab('worlds');
      return;
    }

    const existing = mergedQuests[targetWorld.id];
    const isClassicWorld1 = targetWorld.id === 'world-1';

    if (existing || isClassicWorld1) {
      setActiveMissionWorldId(targetWorld.id);
      setActiveMissionMeta({
        worldImage: targetWorld.imageUrl,
        worldLabel: activeGenre
          ? `${activeGenre.name} · Level ${targetWorld.order} (${targetWorld.nameId})`
          : `${targetWorld.nameEn} (${targetWorld.nameId})`,
        returnTab,
      });
      setStudentTab('mission');
      return;
    }

    // Jika Admin mengaktifkan jenis teks & belum menyimpan misi level ini, susun otomatis via AI
    setGeneratingWorldId(targetWorld.id);
    const stageMeta = LITERACY_STAGES[targetWorld.order - 1] || LITERACY_STAGES[0];
    const lengthSpec = getReadingLengthSpec(targetWorld.order);
    const res = await generateWorldQuestViaAi({
      worldId: targetWorld.id,
      worldNameEn: targetWorld.nameEn,
      worldNameId: targetWorld.nameId,
      crystalName: targetWorld.crystalName,
      theme: activeGenre ? `${activeGenre.name} — ${targetWorld.theme}` : targetWorld.theme,
      introStory: targetWorld.introStory,
      literacyLevel: targetWorld.literacyLevel || stageMeta.label,
      literacyFocus: `${stageMeta.description} Target panjang: ${lengthSpec.label}.`,
      competencyId: stageMeta.competencyId,
      levelNumber: targetWorld.order,
      textTypeName: activeGenre?.name,
      textTypeGuide: activeGenre?.aiFormatGuide,
    });
    setGeneratingWorldId(null);

    if (!res.ok) {
      setMissionError(res.error);
      setStudentTab('worlds');
      return;
    }

    const generatedQuest: StoredWorldQuest = { ...res.quest };
    setSessionQuests((prev) => ({ ...prev, [generatedQuest.worldId]: generatedQuest }));
    setActiveMissionWorldId(targetWorld.id);
    setActiveMissionMeta({
      worldImage: targetWorld.imageUrl,
      worldLabel: activeGenre
        ? `${activeGenre.name} · Level ${targetWorld.order} (${targetWorld.nameId})`
        : `${targetWorld.nameEn} (${targetWorld.nameId})`,
      returnTab,
    });
    setStudentTab('mission');
  }

  return (
    <div className="min-h-screen lq-ambient-canvas text-slate-100 flex">
      {/* Sidebar Desktop */}
      <aside className="hidden lg:flex w-64 shrink-0 flex-col justify-between border-r border-slate-700/45 bg-[#090f1d]/90 px-4 py-6 sticky top-0 h-screen">
        <div className="space-y-8">
          <div className="flex items-center gap-3 px-2">
            <LiteraEmblem size={36} />
            <div className="leading-tight">
              <p className="font-display text-sm font-bold tracking-[0.12em] text-slate-100 truncate">
                {branding.brandName}
              </p>
              <p className="text-[11px] text-cyan-300">{profile.role}</p>
            </div>
          </div>

          {!isRolePanel ? (
            <nav aria-label="Navigasi Siswa" className="space-y-1">
              {STUDENT_TABS.map((tab) => {
                const Icon = tab.icon;
                const active = studentTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => {
                      setMissionError(null);
                      setStudentTab(tab.id);
                    }}
                    className={`w-full flex items-center gap-3 h-11 px-3.5 rounded-xl text-sm font-medium transition-colors cursor-pointer ${
                      active
                        ? 'bg-blue-600/20 text-cyan-200 border border-cyan-400/35'
                        : 'text-slate-300 hover:bg-slate-800/60 border border-transparent'
                    }`}
                  >
                    <Icon className="w-4 h-4 shrink-0" />
                    <span>{tab.label}</span>
                  </button>
                );
              })}
            </nav>
          ) : (
            <div className="space-y-2 px-2">
              <div className="flex items-center gap-2 text-xs text-cyan-300 font-medium">
                <ShieldCheck className="w-4 h-4" />
                Mode {profile.role}
              </div>
              <p className="text-xs text-slate-400 leading-relaxed">
                Seluruh pengelolaan peran, kelas, dunia, jenis teks siswa, dan pengaturan terhubung
                langsung ke Firestore.
              </p>
            </div>
          )}
        </div>

        <div className="space-y-2 border-t border-slate-800 pt-4">
          {(profile.role === 'ADMIN' || profile.role === 'GURU') && previewStudent && (
            <button
              type="button"
              onClick={() => setPreviewStudent(false)}
              className="w-full h-10 px-3 rounded-lg bg-blue-600/20 border border-blue-400/35 text-xs font-semibold text-blue-200 hover:bg-blue-600/30 cursor-pointer"
            >
              Kembali ke Panel {profile.role}
            </button>
          )}
          <button
            type="button"
            disabled={isLogoutDisabled}
            onClick={isLogoutDisabled ? undefined : signOut}
            title={
              isLogoutDisabled
                ? 'Tombol Keluar dinonaktifkan selama berada di halaman tugas atau menjawab soal'
                : 'Keluar dari akun'
            }
            className={`w-full flex items-center gap-2.5 h-10 px-3.5 rounded-lg text-xs font-medium transition-colors ${
              isLogoutDisabled
                ? 'text-slate-500 bg-slate-900/40 border border-slate-800 cursor-not-allowed opacity-70'
                : 'text-slate-400 hover:text-slate-100 hover:bg-slate-800/60 cursor-pointer'
            }`}
          >
            {isLogoutDisabled ? <Lock className="w-4 h-4 shrink-0" /> : <LogOut className="w-4 h-4 shrink-0" />}
            <span>{isLogoutDisabled ? 'Keluar (Terkunci)' : 'Keluar'}</span>
          </button>
        </div>
      </aside>

      {/* Konten Utama */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Header Mobile */}
        <header className="lg:hidden sticky top-0 z-30 h-14 px-4 bg-[#0B1221]/92 backdrop-blur-md border-b border-slate-700/45 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <LiteraEmblem size={28} />
            <span className="font-display text-sm font-bold tracking-[0.1em] truncate max-w-[180px]">
              {branding.brandName}
            </span>
          </div>
          <div className="flex items-center gap-2">
            {(profile.role === 'ADMIN' || profile.role === 'GURU') && previewStudent && (
              <button
                type="button"
                onClick={() => setPreviewStudent(false)}
                className="h-8 px-2.5 rounded-lg bg-blue-600/25 text-[11px] font-semibold text-cyan-200"
              >
                Panel {profile.role}
              </button>
            )}
            <button
              type="button"
              disabled={isLogoutDisabled}
              onClick={isLogoutDisabled ? undefined : signOut}
              aria-label={
                isLogoutDisabled
                  ? 'Keluar dinonaktifkan selama mengerjakan tugas'
                  : 'Keluar dari akun'
              }
              title={
                isLogoutDisabled
                  ? 'Tombol Keluar dinonaktifkan selama berada di halaman tugas atau menjawab soal'
                  : 'Keluar dari akun'
              }
              className={`w-9 h-9 rounded-lg flex items-center justify-center transition-colors ${
                isLogoutDisabled
                  ? 'text-slate-500 bg-slate-900/40 cursor-not-allowed opacity-60'
                  : 'text-slate-300 hover:bg-slate-800 cursor-pointer'
              }`}
            >
              {isLogoutDisabled ? <Lock className="w-4 h-4" /> : <LogOut className="w-4 h-4" />}
            </button>
          </div>
        </header>

        <main className="flex-1 max-w-6xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-6 pb-24 lg:pb-10">
          {isRolePanel ? (
            profile.role === 'ADMIN' ? (
              <AdminDashboard
                profile={profile}
                worlds={worlds}
                genreWorldOverrides={genreWorldOverrides}
                worldQuests={worldQuests}
                competencies={competencies}
                gameSettings={gameSettings}
                lyraStatus={lyraStatus}
                onRefreshCatalog={loadCatalog}
                onRefreshLyra={loadLyraStatus}
                onOpenStudentPreview={() => setPreviewStudent(true)}
                onStartMissionPreview={(wid) => {
                  const found =
                    worlds.find((w) => w.id === wid) ||
                    genreWorldOverrides[wid] ||
                    activeCollectionWorlds.find((w) => w.id === wid);
                  setPreviewStudent(true);
                  setActiveMissionWorldId(wid);
                  setActiveMissionMeta({
                    worldImage: found?.imageUrl,
                    worldLabel: found ? `${found.nameEn} (${found.nameId})` : undefined,
                    returnTab: 'worlds',
                  });
                  setStudentTab('mission');
                }}
              />
            ) : (
              <TeacherDashboard
                profile={profile}
                competencies={competencies}
                onOpenStudentPreview={() => setPreviewStudent(true)}
              />
            )
          ) : (
            <>
              {studentTab === 'dashboard' && (
                <StudentDashboard
                  profile={profile}
                  progress={progress}
                  worlds={activeCollectionWorlds}
                  collectionTitle={collectionTitle}
                  isGenreCollection={Boolean(activeGenre)}
                  worldQuests={mergedQuests}
                  competencies={competencies}
                  classes={classes}
                  lyraStatus={lyraStatus}
                  role={effectiveStudentViewRole}
                  onNavigate={(tab) => {
                    if (tab === 'mission') {
                      const nextWorld = getStudentActiveStageWorld(
                        activeCollectionWorlds,
                        progress.completedQuestIds,
                        mergedQuests
                      );
                      if (nextWorld) {
                        void launchWorldMission(nextWorld, 'dashboard');
                      }
                      return;
                    }
                    setStudentTab(tab);
                  }}
                  onStartWorldMission={(w) => void launchWorldMission(w, 'dashboard')}
                  onOpenWorldDetail={(w) => {
                    setSelectedWorld(w);
                    setStudentTab('worlds');
                  }}
                />
              )}
              {studentTab === 'worlds' && (
                <WorldMapView
                  worlds={activeCollectionWorlds}
                  collectionTitle={collectionTitle}
                  collectionDescription={activeGenre?.description}
                  accentHex={activeGenre?.accentHex}
                  gradient={activeGenre?.gradient}
                  worldQuests={mergedQuests}
                  progress={progress}
                  role={effectiveStudentViewRole}
                  isGenreCollection={Boolean(activeGenre)}
                  generatingWorldId={generatingWorldId}
                  missionError={missionError}
                  onStartMission={(w) => void launchWorldMission(w, 'worlds')}
                  selectedWorld={selectedWorld}
                  onSelectWorld={setSelectedWorld}
                />
              )}
              {studentTab === 'report' && (
                <LiteracyReportView
                  profile={profile}
                  progress={progress}
                  competencies={competencies}
                  classes={classes}
                  worldQuests={mergedQuests}
                  onStartWorldMission={(wid) => {
                    const orderMatch = /([1-6])$/.exec(wid);
                    const targetOrder = orderMatch ? Number(orderMatch[1]) : 1;
                    const targetWorld =
                      activeCollectionWorlds.find((w) => w.order === targetOrder) ||
                      activeCollectionWorlds[0];
                    if (targetWorld) {
                      if (
                        isWorldUnlockedStrictly(
                          targetWorld,
                          activeCollectionWorlds,
                          progress.completedQuestIds,
                          mergedQuests,
                          effectiveStudentViewRole
                        )
                      ) {
                        void launchWorldMission(targetWorld, 'report');
                      } else {
                        const unlockedCurrent = getStudentActiveStageWorld(
                          activeCollectionWorlds,
                          progress.completedQuestIds,
                          mergedQuests
                        );
                        setMissionError(
                          `Tahap Level ${targetWorld.order} masih terkunci. Selesaikan Level ${unlockedCurrent?.order || 1} terlebih dahulu.`
                        );
                        setStudentTab('worlds');
                      }
                    }
                  }}
                />
              )}
              {studentTab === 'mission' && (() => {
                const missionWorld =
                  activeCollectionWorlds.find((w) => w.id === activeMissionWorldId) ||
                  worlds.find((w) => w.id === activeMissionWorldId) ||
                  genreWorldOverrides[activeMissionWorldId];
                const customQuest = mergedQuests[activeMissionWorldId];
                const visual =
                  WORLD_VISUALS[activeMissionWorldId] ||
                  WORLD_VISUALS[`world-${missionWorld?.order || 1}`];
                return (
                  <MissionArenaView
                    key={`${activeMissionWorldId}-${customQuest?.id || 'default'}`}
                    uid={profile.uid}
                    userRole={profile.role}
                    progress={progress}
                    gameSettings={gameSettings}
                    lyraStatus={lyraStatus}
                    questOverride={customQuest}
                    worldImage={activeMissionMeta.worldImage || missionWorld?.imageUrl || visual?.image}
                    worldLabel={
                      activeMissionMeta.worldLabel ||
                      (missionWorld
                        ? activeGenre
                          ? `${activeGenre.name} · Level ${missionWorld.order} (${missionWorld.nameId})`
                          : `${missionWorld.nameEn} (${missionWorld.nameId})`
                        : undefined)
                    }
                    onBack={() => setStudentTab(activeMissionMeta.returnTab || 'dashboard')}
                    onGoToWorlds={() => setStudentTab('worlds')}
                    onProgressUpdated={refreshUserData}
                    onMissionActiveChange={setIsMissionActive}
                  />
                );
              })()}
              {studentTab === 'lyra' && (
                <LyraPanel
                  uid={profile.uid}
                  progress={progress}
                  worlds={activeCollectionWorlds}
                  lyraStatus={lyraStatus}
                  onRefreshStatus={loadLyraStatus}
                  onProgressUpdated={refreshUserData}
                />
              )}
              {studentTab === 'inventory' && (
                <InventoryView worlds={activeCollectionWorlds} progress={progress} />
              )}
              {studentTab === 'profile' && (
                <ProfileView
                  profile={profile}
                  classes={classes}
                  onSaved={refreshUserData}
                />
              )}
            </>
          )}
        </main>

        {/* Bottom Navigation Mobile (khusus tampilan Siswa) */}
        {!isRolePanel && (
          <nav
            aria-label="Navigasi Bawah"
            className="lg:hidden fixed bottom-0 left-0 right-0 z-30 h-16 bg-[#090f1d]/95 backdrop-blur-md border-t border-slate-700/50 grid grid-cols-6"
          >
            {STUDENT_TABS.map((tab) => {
              const Icon = tab.icon;
              const active = studentTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => {
                    setMissionError(null);
                    setStudentTab(tab.id);
                  }}
                  className={`flex flex-col items-center justify-center gap-1 text-[11px] font-medium transition-colors ${
                    active ? 'text-cyan-300' : 'text-slate-400'
                  }`}
                >
                  <Icon className="w-5 h-5" />
                  <span>{tab.label}</span>
                </button>
              );
            })}
          </nav>
        )}
      </div>
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <BrandingProvider>
        <AuthProvider>
          <LiteraShell />
        </AuthProvider>
      </BrandingProvider>
    </ErrorBoundary>
  );
}
