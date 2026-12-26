/**
 * Panel Laporan Pengguna di Admin Control Center.
 * Menampilkan perbandingan skor jujur (benar 1× vs >1× percobaan), peringatan anti-cheating,
 * posisi tahap terlemah tiap pengguna, rincian riwayat misi, serta unduhan PDF ukuran F4.
 */
import {
  ChevronDown,
  ChevronUp,
  Download,
  FileText,
  Loader2,
  Search,
  ShieldAlert,
  ShieldCheck,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import { useBranding } from '../../context/BrandingContext';
import { INITIAL_COMPETENCIES, LITERACY_STAGES } from '../../data/worldCatalog';
import { buildLiteracyReport } from '../../lib/literaLogic';
import {
  downloadStudentF4Pdf,
  formatAttemptDateId,
  summarizeHonestyMetrics,
} from '../../lib/pdfReport';
import { getQuestionTypeMeta } from '../../lib/questionEval';
import type {
  Competency,
  MissionAttemptRecord,
  QuestionType,
  SchoolClass,
  StudentProgress,
  UserProfile,
} from '../../types/litera';

interface AdminReportsPanelProps {
  users: UserProfile[];
  classes: SchoolClass[];
  competencies: Competency[];
  progressList: StudentProgress[];
  missionAttempts: MissionAttemptRecord[];
  loading: boolean;
}

function makeEmptyProgress(uid: string): StudentProgress {
  return {
    uid,
    xp: 0,
    coins: 0,
    playerLevel: 1,
    title: 'New Explorer',
    questStreak: 0,
    crystalsFound: [],
    completedQuestIds: [],
    activeWorldId: 'world-1',
    competencyScores: {},
    aiHintsUsed: 0,
  };
}

export function AdminReportsPanel({
  users,
  classes,
  competencies,
  progressList,
  missionAttempts,
  loading,
}: AdminReportsPanelProps) {
  const { branding } = useBranding();
  const [searchQuery, setSearchQuery] = useState('');
  const [classFilter, setClassFilter] = useState('ALL');
  const [roleFilter, setRoleFilter] = useState<'SISWA' | 'ALL'>('SISWA');
  const [expandedUid, setExpandedUid] = useState<string | null>(null);

  const displayComps = competencies.length > 0 ? competencies : INITIAL_COMPETENCIES;

  const progressMap = useMemo(() => {
    const map: Record<string, StudentProgress> = {};
    for (const p of progressList) {
      map[p.uid] = p;
    }
    return map;
  }, [progressList]);

  const attemptsByUser = useMemo(() => {
    const map: Record<string, MissionAttemptRecord[]> = {};
    for (const att of missionAttempts) {
      if (!map[att.uid]) map[att.uid] = [];
      map[att.uid].push(att);
    }
    return map;
  }, [missionAttempts]);

  const globalHonesty = useMemo(
    () => summarizeHonestyMetrics(missionAttempts),
    [missionAttempts]
  );

  const rows = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return users
      .filter((u) => (roleFilter === 'ALL' ? true : u.role === 'SISWA'))
      .filter((u) => (classFilter === 'ALL' ? true : u.classId === classFilter))
      .filter(
        (u) =>
          !q ||
          u.displayName.toLowerCase().includes(q) ||
          u.email.toLowerCase().includes(q) ||
          (u.schoolName || '').toLowerCase().includes(q)
      )
      .map((user) => {
        const progress = progressMap[user.uid] || makeEmptyProgress(user.uid);
        const attempts = attemptsByUser[user.uid] || [];
        const report = buildLiteracyReport(
          LITERACY_STAGES,
          displayComps,
          progress.competencyScores
        );
        const honesty = summarizeHonestyMetrics(attempts);
        const classLabel =
          classes.find((c) => c.id === user.classId)?.name || user.gradeLevel || '-';
        return { user, progress, attempts, report, honesty, classLabel };
      })
      .sort((a, b) => {
        if (b.honesty.totalWarnings !== a.honesty.totalWarnings) {
          return b.honesty.totalWarnings - a.honesty.totalWarnings;
        }
        return (b.honesty.avgHonestyScore ?? -1) - (a.honesty.avgHonestyScore ?? -1);
      });
  }, [users, roleFilter, classFilter, searchQuery, progressMap, attemptsByUser, displayComps, classes]);

  return (
    <div className="space-y-5">
      {/* KPI Lintas Pengguna */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="lq-panel p-4">
          <p className="text-xs text-slate-400">Total Misi Tercatat</p>
          <p className="font-mono text-2xl font-bold text-slate-50 mt-1 tabular-nums">
            {globalHonesty.totalMissions}
          </p>
          <p className="text-[11px] text-slate-400 mt-0.5">{users.filter((u) => u.role === 'SISWA').length} akun siswa</p>
        </div>
        <div className="lq-panel p-4">
          <p className="text-xs text-emerald-300">Akurasi Benar 1×</p>
          <p className="font-mono text-2xl font-bold text-emerald-300 mt-1 tabular-nums">
            {globalHonesty.firstTryPercent !== null ? `${globalHonesty.firstTryPercent}%` : '-'}
          </p>
          <p className="text-[11px] text-slate-400 mt-0.5">
            {globalHonesty.firstTryTotal} dari {globalHonesty.totalSteps} soal
          </p>
        </div>
        <div className="lq-panel p-4">
          <p className="text-xs text-cyan-300">Rata-rata Skor Jujur</p>
          <p className="font-mono text-2xl font-bold text-cyan-300 mt-1 tabular-nums">
            {globalHonesty.avgHonestyScore !== null ? `${globalHonesty.avgHonestyScore}%` : '-'}
          </p>
          <p className="text-[11px] text-slate-400 mt-0.5">1× = 100 · 2× = 75 · 3× = 55 · ≥4× = 40</p>
        </div>
        <div className="lq-panel p-4">
          <p className="text-xs text-amber-300">Total Peringatan Fokus</p>
          <p
            className={`font-mono text-2xl font-bold mt-1 tabular-nums ${
              globalHonesty.totalWarnings > 0 ? 'text-red-300' : 'text-emerald-300'
            }`}
          >
            {globalHonesty.totalWarnings}×
          </p>
          <p className="text-[11px] text-slate-400 mt-0.5">
            {globalHonesty.lockedCount}× sesi terkunci otomatis
          </p>
        </div>
      </div>

      {/* Filter & Tabel Laporan */}
      <section className="lq-panel p-5 space-y-4">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div>
            <h2 className="font-display text-lg font-semibold text-slate-50 inline-flex items-center gap-2">
              <FileText className="w-5 h-5 text-cyan-300" />
              Laporan Hasil Literasi & Kejujuran Pengguna
            </h2>
            <p className="text-xs text-slate-400 mt-0.5">
              Pantau perbedaan siswa yang menjawab benar 1× vs berulang kali, peringatan pindah tab,
              lalu unduh laporan individual berformat PDF F4 (210 × 330 mm).
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <label className="relative">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Cari nama atau email..."
                className="h-9 pl-8 pr-3 rounded-lg bg-[#0B1221] border border-slate-700 text-xs text-slate-100 placeholder:text-slate-500 w-48"
              />
            </label>
            <select
              aria-label="Filter kelas laporan"
              value={classFilter}
              onChange={(e) => setClassFilter(e.target.value)}
              className="h-9 px-2.5 rounded-lg bg-[#0B1221] border border-slate-700 text-xs text-slate-100"
            >
              <option value="ALL">Semua Kelas</option>
              {classes.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
            <select
              aria-label="Filter peran laporan"
              value={roleFilter}
              onChange={(e) => setRoleFilter(e.target.value as 'SISWA' | 'ALL')}
              className="h-9 px-2.5 rounded-lg bg-[#0B1221] border border-slate-700 text-xs text-slate-100"
            >
              <option value="SISWA">Hanya Siswa</option>
              <option value="ALL">Semua Pengguna</option>
            </select>
          </div>
        </div>

        {loading ? (
          <div className="py-10 flex items-center justify-center gap-2 text-xs text-slate-400">
            <Loader2 className="w-4 h-4 animate-spin text-cyan-300" />
            Memuat data laporan pengguna...
          </div>
        ) : rows.length === 0 ? (
          <p className="text-xs text-slate-400 rounded-xl bg-[#0B1221]/60 border border-slate-700/50 p-5 text-center">
            Tidak ada pengguna yang cocok dengan filter saat ini.
          </p>
        ) : (
          <div className="space-y-3">
            {rows.map(({ user, progress, attempts, report, honesty, classLabel }) => {
              const expanded = expandedUid === user.uid;
              const weakLabel = report.weakStages[0]
                ? `${report.weakStages[0].code} (${report.weakStages[0].score}%)`
                : report.measuredCount > 0
                  ? 'Semua tercapai'
                  : 'Belum diukur';

              return (
                <div
                  key={user.uid}
                  className="rounded-xl bg-[#0B1221]/70 border border-slate-700/55 overflow-hidden"
                >
                  <div className="p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
                    <div className="min-w-0 space-y-0.5">
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="text-sm font-semibold text-slate-100 truncate">
                          {user.displayName}
                        </p>
                        <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-slate-800 border border-slate-700 text-slate-300">
                          {user.role}
                        </span>
                        <span className="text-[11px] text-cyan-300">{classLabel}</span>
                      </div>
                      <p className="text-xs text-slate-400 truncate">
                        {user.email} · Level {progress.playerLevel} · {progress.crystalsFound.length}
                        /6 Kristal · Fokus terlemah: {weakLabel}
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 text-xs shrink-0">
                      <span
                        title="Rata-rata skor jujur berbasis jumlah percobaan"
                        className="font-mono font-bold text-cyan-300 bg-cyan-950/55 border border-cyan-500/35 px-2.5 py-1 rounded-lg"
                      >
                        {honesty.avgHonestyScore !== null ? `${honesty.avgHonestyScore}%` : '—'}
                      </span>
                      <span
                        title="Jumlah soal benar 1× vs butuh lebih dari 1×"
                        className="font-mono px-2.5 py-1 rounded-lg bg-slate-900 border border-slate-700/70 text-slate-200"
                      >
                        1×: <strong className="text-emerald-300">{honesty.firstTryTotal}</strong> ·
                        &gt;1×: <strong className="text-amber-300">{honesty.multiTryTotal}</strong>
                      </span>
                      <span
                        title="Jumlah peringatan anti-cheating"
                        className={`inline-flex items-center gap-1 font-mono font-semibold px-2.5 py-1 rounded-lg border ${
                          honesty.totalWarnings > 0
                            ? 'bg-red-950/50 border-red-500/45 text-red-300'
                            : 'bg-emerald-950/40 border-emerald-500/30 text-emerald-300'
                        }`}
                      >
                        {honesty.totalWarnings > 0 ? (
                          <ShieldAlert className="w-3.5 h-3.5" />
                        ) : (
                          <ShieldCheck className="w-3.5 h-3.5" />
                        )}
                        {honesty.totalWarnings}×
                      </span>
                      <button
                        type="button"
                        onClick={() => setExpandedUid(expanded ? null : user.uid)}
                        className="inline-flex items-center gap-1 h-8 px-2.5 rounded-lg border border-slate-600/80 text-slate-200 hover:bg-slate-800 cursor-pointer"
                      >
                        Detail
                        {expanded ? (
                          <ChevronUp className="w-3.5 h-3.5" />
                        ) : (
                          <ChevronDown className="w-3.5 h-3.5" />
                        )}
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          downloadStudentF4Pdf({
                            brandName: branding.brandName,
                            brandSubtitle: branding.brandSubtitle,
                            profile: user,
                            className: classLabel,
                            progress,
                            report,
                            attempts,
                          })
                        }
                        className="inline-flex items-center gap-1.5 h-8 px-3 rounded-lg bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-semibold cursor-pointer"
                      >
                        <Download className="w-3.5 h-3.5" />
                        PDF F4
                      </button>
                    </div>
                  </div>

                  {expanded && (
                    <div className="px-4 pb-4 pt-3 border-t border-slate-800/80 space-y-4">
                      {/* Skor 6 Tahap Literasi */}
                      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2">
                        {report.entries.map((entry) => (
                          <div
                            key={entry.level}
                            className="rounded-lg bg-slate-900/75 border border-slate-700/60 p-2.5 text-xs"
                          >
                            <p className="font-mono text-[10px] text-cyan-300">{entry.code}</p>
                            <p className="font-semibold text-slate-200 truncate">
                              {entry.shortLabel}
                            </p>
                            <p
                              className={`font-mono text-sm font-bold mt-1 ${
                                entry.score === null
                                  ? 'text-slate-500'
                                  : entry.score >= entry.threshold
                                    ? 'text-emerald-300'
                                    : 'text-amber-300'
                              }`}
                            >
                              {entry.score !== null ? `${entry.score}%` : '-'}
                            </p>
                          </div>
                        ))}
                      </div>

                      {/* Riwayat Misi Siswa */}
                      {attempts.length === 0 ? (
                        <p className="text-xs text-slate-400">
                          Pengguna ini belum memiliki riwayat misi tercatat pada sistem penilaian
                          jujur.
                        </p>
                      ) : (
                        <div className="overflow-x-auto">
                          <table className="w-full text-left text-xs">
                            <thead>
                              <tr className="border-b border-slate-700/60 text-slate-400">
                                <th className="py-1.5 pr-3 font-medium">Misi</th>
                                <th className="py-1.5 pr-3 font-medium">Tanggal</th>
                                <th className="py-1.5 pr-3 font-medium text-center">Skor Jujur</th>
                                <th className="py-1.5 pr-3 font-medium text-center">1× / &gt;1×</th>
                                <th className="py-1.5 pr-3 font-medium text-center">Total Coba</th>
                                <th className="py-1.5 font-medium text-center">Peringatan</th>
                              </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-800/70">
                              {attempts.map((att, idx) => (
                                <tr key={att.id || `${att.questId}-${idx}`}>
                                  <td className="py-2 pr-3">
                                    <p className="text-slate-100 font-medium">{att.questTitle}</p>
                                    {Array.isArray(att.stepDetails) && att.stepDetails.length > 0 && (
                                      <p className="text-[11px] text-slate-400 mt-0.5">
                                        {att.stepDetails
                                          .map(
                                            (sd) =>
                                              `T${sd.stageNumber} (${getQuestionTypeMeta(sd.questionType as QuestionType).shortLabel}): ${sd.attempts}× → ${sd.score}`
                                          )
                                          .join(' · ')}
                                      </p>
                                    )}
                                  </td>
                                  <td className="py-2 pr-3 text-slate-400 whitespace-nowrap">
                                    {formatAttemptDateId(att.createdAt)}
                                  </td>
                                  <td className="py-2 pr-3 text-center font-mono font-bold text-cyan-300">
                                    {att.masteryScore}%
                                  </td>
                                  <td className="py-2 pr-3 text-center font-mono text-slate-200 whitespace-nowrap">
                                    {att.firstTryCorrectCount} / {att.multiTryCount}
                                  </td>
                                  <td className="py-2 pr-3 text-center font-mono text-slate-200">
                                    {att.totalAttempts}×
                                  </td>
                                  <td
                                    className={`py-2 text-center font-mono font-semibold whitespace-nowrap ${
                                      att.tabWarnings > 0 ? 'text-red-300' : 'text-emerald-300'
                                    }`}
                                  >
                                    {att.lockedByAntiCheat
                                      ? `${att.tabWarnings}× (Terkunci)`
                                      : `${att.tabWarnings}×`}
                                  </td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
