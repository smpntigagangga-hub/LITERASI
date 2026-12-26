/**
 * Dashboard Guru (GURU) — membaca daftar siswa (where role == 'SISWA'),
 * kelas aktif, kerangka kompetensi literasi, dan log interaksi AI Lyra dari Firestore.
 */
import { BookOpen, GraduationCap, RefreshCw, Sparkles, Users } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import {
  fetchAiInteractions,
  fetchAllStudentProgress,
  fetchClasses,
  fetchStudentsForTeacher,
} from '../../firebase/services';
import type {
  AiInteractionLog,
  Competency,
  SchoolClass,
  StudentProgress,
  UserProfile,
} from '../../types/litera';

interface TeacherDashboardProps {
  profile: UserProfile;
  competencies: Competency[];
  onOpenStudentPreview: () => void;
}

export function TeacherDashboard({
  profile,
  competencies,
  onOpenStudentPreview,
}: TeacherDashboardProps) {
  const [students, setStudents] = useState<UserProfile[]>([]);
  const [progressMap, setProgressMap] = useState<Record<string, StudentProgress>>({});
  const [classes, setClasses] = useState<SchoolClass[]>([]);
  const [aiLogs, setAiLogs] = useState<AiInteractionLog[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [sList, pList, cList, aList] = await Promise.all([
        fetchStudentsForTeacher(),
        fetchAllStudentProgress(),
        fetchClasses('GURU'),
        fetchAiInteractions('GURU', profile.uid),
      ]);
      setStudents(sList);
      const map: Record<string, StudentProgress> = {};
      for (const p of pList) map[p.uid] = p;
      setProgressMap(map);
      setClasses(cList);
      setAiLogs(aList);
    } catch (err) {
      setError(
        err instanceof Error
          ? 'Gagal memuat data kelas dari Firestore. Pastikan peran akunmu sudah aktif sebagai GURU.'
          : 'Terjadi kesalahan saat membaca data.'
      );
    } finally {
      setLoading(false);
    }
  }, [profile.uid]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  return (
    <div className="space-y-6 animate-lq-fade">
      <header className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div className="space-y-1.5">
          <p className="text-xs font-medium tracking-[0.14em] uppercase text-cyan-300">
            Portal Guru
          </p>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-slate-50">
            Pemantauan Kelas & Literasi
          </h1>
          <p className="text-sm text-slate-400">
            Selamat bertugas, {profile.displayName}. Anda hanya dapat memantau akun berperan SISWA.
          </p>
        </div>
        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={onOpenStudentPreview}
            className="h-10 px-4 rounded-lg border border-slate-600/80 hover:border-cyan-400/60 text-xs font-semibold text-slate-200 cursor-pointer whitespace-nowrap"
          >
            Pratinjau Siswa
          </button>
          <button
            type="button"
            onClick={loadData}
            className="inline-flex items-center gap-1.5 h-10 px-4 rounded-lg bg-blue-600 hover:bg-blue-500 text-xs font-semibold text-white cursor-pointer whitespace-nowrap"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            Muat Ulang
          </button>
        </div>
      </header>

      {error && (
        <div className="rounded-xl bg-red-950/60 border border-red-400/35 p-4 text-sm text-red-100">
          {error}
        </div>
      )}

      {/* Ringkasan KPI */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="lq-panel p-5 flex items-center gap-4">
          <Users className="w-8 h-8 text-cyan-400 shrink-0" />
          <div>
            <p className="text-xs text-slate-400">Siswa Terdaftar</p>
            <p className="font-mono text-2xl font-bold text-slate-50 tabular-nums">
              {students.length}
            </p>
          </div>
        </div>
        <div className="lq-panel p-5 flex items-center gap-4">
          <GraduationCap className="w-8 h-8 text-blue-400 shrink-0" />
          <div>
            <p className="text-xs text-slate-400">Kelas Aktif</p>
            <p className="font-mono text-2xl font-bold text-slate-50 tabular-nums">
              {classes.filter((c) => c.status === 'active').length}
            </p>
          </div>
        </div>
        <div className="lq-panel p-5 flex items-center gap-4">
          <Sparkles className="w-8 h-8 text-violet-400 shrink-0" />
          <div>
            <p className="text-xs text-slate-400">Interaksi LYRA Tercatat</p>
            <p className="font-mono text-2xl font-bold text-slate-50 tabular-nums">
              {aiLogs.length}
            </p>
          </div>
        </div>
      </div>

      {/* Daftar Siswa */}
      <section className="lq-panel p-5 sm:p-6 space-y-4">
        <div className="flex items-center justify-between gap-2">
          <h2 className="font-display text-lg font-semibold text-slate-50">Daftar Penjelajah</h2>
          <span className="text-xs text-slate-400">Sumber langsung: Firestore</span>
        </div>

        {loading ? (
          <p className="text-sm text-slate-400 py-6">Memuat daftar siswa...</p>
        ) : students.length === 0 ? (
          <p className="text-sm text-slate-400 py-6">
            Belum ada akun siswa yang masuk ke platform.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-slate-700/60 text-xs text-slate-400">
                  <th className="py-2.5 pr-4 font-medium">Nama Siswa</th>
                  <th className="py-2.5 pr-4 font-medium">Tingkat</th>
                  <th className="py-2.5 pr-4 font-medium">Level / XP</th>
                  <th className="py-2.5 pr-4 font-medium">Kristal</th>
                  <th className="py-2.5 font-medium">Bantuan LYRA</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/70">
                {students.map((stu) => {
                  const prog = progressMap[stu.uid];
                  return (
                    <tr key={stu.uid} className="text-slate-200">
                      <td className="py-3 pr-4">
                        <p className="font-medium text-slate-100">{stu.displayName}</p>
                        <p className="text-xs text-slate-400">{stu.schoolName || stu.email}</p>
                      </td>
                      <td className="py-3 pr-4 text-xs text-slate-300">
                        Kelas {stu.gradeLevel || 'VII'}
                      </td>
                      <td className="py-3 pr-4 font-mono text-xs tabular-nums">
                        Lv.{prog?.playerLevel || 1} · {prog?.xp || 0} XP
                      </td>
                      <td className="py-3 pr-4 font-mono text-xs tabular-nums">
                        {prog?.crystalsFound.length || 0}/6
                      </td>
                      <td className="py-3 font-mono text-xs tabular-nums">
                        {prog?.aiHintsUsed || 0}×
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Kerangka Kompetensi & Catatan Tahap 6 */}
      <section className="lq-panel p-5 sm:p-6 space-y-4">
        <div className="flex items-center gap-2 text-xs font-medium text-amber-300">
          <BookOpen className="w-4 h-4" />
          Kerangka Kompetensi Literasi
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {competencies.map((comp) => (
            <div
              key={comp.id}
              className="rounded-xl bg-[#0B1221]/65 border border-slate-700/50 p-3.5 space-y-1"
            >
              <p className="text-xs font-semibold text-slate-100">{comp.name}</p>
              <p className="text-[11px] text-slate-400">{comp.description}</p>
              <p className="text-[11px] text-cyan-300 pt-1">
                Ambang penguasaan: {comp.masteryThreshold}%
              </p>
            </div>
          ))}
        </div>
        <p className="text-xs text-slate-400 pt-2 border-t border-slate-700/40">
          Grafik analisis mendalam, diagnosa adaptif, dan ekspor laporan PDF/Excel belum diaktifkan
          pada Tahap 1 dan dijadwalkan pada Tahap 4 & Tahap 6.
        </p>
      </section>
    </div>
  );
}
