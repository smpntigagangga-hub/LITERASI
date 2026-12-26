/**
 * Generator PDF Laporan Hasil Literasi & Kejujuran Belajar ukuran F4 (210mm × 330mm).
 * Menggunakan jsPDF + jspdf-autotable langsung di sisi browser tanpa mengirim data ke pihak ketiga.
 */
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import type { LiteracyReportSummary } from './literaLogic';
import { sanitizeSlugId } from './literaLogic';
import { getQuestionTypeMeta } from './questionEval';
import type { MissionAttemptRecord, StudentProgress, UserProfile } from '../types/litera';

export interface StudentF4PdfInput {
  brandName: string;
  brandSubtitle?: string;
  profile: UserProfile;
  className?: string;
  progress: StudentProgress;
  report: LiteracyReportSummary;
  attempts: MissionAttemptRecord[];
}

export function formatAttemptDateId(ts: unknown): string {
  if (!ts) return '-';
  try {
    if (typeof (ts as { toDate?: () => Date }).toDate === 'function') {
      return (ts as { toDate: () => Date }).toDate().toLocaleDateString('id-ID', {
        day: '2-digit',
        month: 'short',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
      });
    }
    if (typeof (ts as { seconds?: number }).seconds === 'number') {
      return new Date((ts as { seconds: number }).seconds * 1000).toLocaleDateString('id-ID', {
        day: '2-digit',
        month: 'short',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
      });
    }
    if (ts instanceof Date) {
      return ts.toLocaleDateString('id-ID', {
        day: '2-digit',
        month: 'short',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
      });
    }
    if (typeof ts === 'string' || typeof ts === 'number') {
      const parsed = new Date(ts);
      if (!Number.isNaN(parsed.getTime())) {
        return parsed.toLocaleDateString('id-ID', {
          day: '2-digit',
          month: 'short',
          year: 'numeric',
          hour: '2-digit',
          minute: '2-digit',
        });
      }
    }
  } catch {
    return '-';
  }
  return '-';
}

export function summarizeHonestyMetrics(attempts: MissionAttemptRecord[]) {
  const totalMissions = attempts.length;
  const totalSteps = attempts.reduce((acc, a) => acc + (a.totalSteps || 0), 0);
  const firstTryTotal = attempts.reduce((acc, a) => acc + (a.firstTryCorrectCount || 0), 0);
  const multiTryTotal = attempts.reduce((acc, a) => acc + (a.multiTryCount || 0), 0);
  const totalAttemptsCount = attempts.reduce((acc, a) => acc + (a.totalAttempts || 0), 0);
  const totalWarnings = attempts.reduce((acc, a) => acc + (a.tabWarnings || 0), 0);
  const lockedCount = attempts.filter((a) => a.lockedByAntiCheat).length;
  const avgHonestyScore =
    totalMissions > 0
      ? Math.round(attempts.reduce((acc, a) => acc + (a.masteryScore || 0), 0) / totalMissions)
      : null;
  const firstTryPercent =
    totalSteps > 0 ? Math.round((firstTryTotal / totalSteps) * 100) : null;

  return {
    totalMissions,
    totalSteps,
    firstTryTotal,
    multiTryTotal,
    totalAttemptsCount,
    totalWarnings,
    lockedCount,
    avgHonestyScore,
    firstTryPercent,
  };
}

export function downloadStudentF4Pdf({
  brandName,
  brandSubtitle,
  profile,
  className,
  progress,
  report,
  attempts,
}: StudentF4PdfInput): string {
  // Ukuran kertas F4 / Folio standar Indonesia: 210mm × 330mm
  const doc = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: [210, 330],
  });

  const pageWidth = 210;
  const pageHeight = 330;
  const marginX = 15;
  const contentWidth = pageWidth - marginX * 2;
  const nowLabel = new Date().toLocaleDateString('id-ID', {
    day: '2-digit',
    month: 'long',
    year: 'numeric',
  });

  const honesty = summarizeHonestyMetrics(attempts);

  // Header Banner
  doc.setFillColor(11, 18, 33);
  doc.rect(0, 0, pageWidth, 34, 'F');
  doc.setFillColor(34, 211, 238);
  doc.rect(0, 34, pageWidth, 1.5, 'F');

  doc.setTextColor(34, 211, 238);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9.5);
  doc.text((brandName || 'LITERA QUEST').toUpperCase(), marginX, 12);

  doc.setTextColor(248, 250, 252);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(15.5);
  doc.text('LAPORAN HASIL LITERASI & KEJUJURAN BELAJAR', marginX, 21.5);

  doc.setTextColor(203, 213, 225);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.text(
    brandSubtitle || 'The Lost World of Knowledge — Format Laporan F4 (210 × 330 mm)',
    marginX,
    28.5
  );
  doc.text(`Dicetak: ${nowLabel}`, pageWidth - marginX, 28.5, { align: 'right' });

  let cursorY = 44;

  // Kotak Identitas Siswa
  doc.setFillColor(241, 245, 249);
  doc.setDrawColor(203, 213, 225);
  doc.roundedRect(marginX, cursorY, contentWidth, 24, 2, 2, 'FD');

  doc.setTextColor(15, 23, 42);
  doc.setFontSize(8.5);

  doc.setFont('helvetica', 'bold');
  doc.text('Nama Siswa', marginX + 4, cursorY + 7);
  doc.setFont('helvetica', 'normal');
  doc.text(`: ${profile.displayName}`, marginX + 28, cursorY + 7);

  doc.setFont('helvetica', 'bold');
  doc.text('Email', marginX + 4, cursorY + 13.5);
  doc.setFont('helvetica', 'normal');
  doc.text(`: ${profile.email}`, marginX + 28, cursorY + 13.5);

  doc.setFont('helvetica', 'bold');
  doc.text('Sekolah', marginX + 4, cursorY + 20);
  doc.setFont('helvetica', 'normal');
  doc.text(`: ${profile.schoolName || '-'}`, marginX + 28, cursorY + 20);

  doc.setFont('helvetica', 'bold');
  doc.text('Kelas / Tingkat', marginX + 105, cursorY + 7);
  doc.setFont('helvetica', 'normal');
  doc.text(`: ${className || profile.gradeLevel || '-'}`, marginX + 133, cursorY + 7);

  doc.setFont('helvetica', 'bold');
  doc.text('Level & XP', marginX + 105, cursorY + 13.5);
  doc.setFont('helvetica', 'normal');
  doc.text(`: Level ${progress.playerLevel} (${progress.xp} XP)`, marginX + 133, cursorY + 13.5);

  doc.setFont('helvetica', 'bold');
  doc.text('Kristal / Misi', marginX + 105, cursorY + 20);
  doc.setFont('helvetica', 'normal');
  doc.text(
    `: ${progress.crystalsFound.length}/6 Kristal · ${progress.completedQuestIds.length} Misi`,
    marginX + 133,
    cursorY + 20
  );

  cursorY += 30;

  // 4 Kartu KPI Ringkas (termasuk Kejujuran Percobaan & Anti-Cheating)
  const cardGap = 4;
  const cardW = (contentWidth - cardGap * 3) / 4;
  const kpiCards = [
    {
      label: 'Tahap Tercapai',
      value: `${report.masteredCount}/6`,
      sub: `Aktif: Tahap ${report.currentStageLevel}`,
      accent: [16, 185, 129] as [number, number, number],
    },
    {
      label: 'Rata-rata Skor Jujur',
      value: honesty.avgHonestyScore !== null ? `${honesty.avgHonestyScore}%` : '-',
      sub: `${honesty.totalMissions} riwayat misi`,
      accent: [14, 165, 233] as [number, number, number],
    },
    {
      label: 'Benar 1× vs >1×',
      value: `${honesty.firstTryTotal} / ${honesty.multiTryTotal}`,
      sub:
        honesty.firstTryPercent !== null
          ? `${honesty.firstTryPercent}% benar sekali jawab`
          : 'Belum ada data',
      accent: [99, 102, 241] as [number, number, number],
    },
    {
      label: 'Peringatan Fokus',
      value: `${honesty.totalWarnings}×`,
      sub:
        honesty.lockedCount > 0
          ? `${honesty.lockedCount}× sesi terkunci`
          : 'Aman tanpa penguncian',
      accent:
        honesty.totalWarnings > 0
          ? ([217, 119, 6] as [number, number, number])
          : ([16, 185, 129] as [number, number, number]),
    },
  ];

  kpiCards.forEach((card, idx) => {
    const x = marginX + idx * (cardW + cardGap);
    doc.setFillColor(255, 255, 255);
    doc.setDrawColor(203, 213, 225);
    doc.roundedRect(x, cursorY, cardW, 20, 2, 2, 'FD');
    doc.setFillColor(...card.accent);
    doc.rect(x, cursorY, cardW, 1.4, 'F');

    doc.setTextColor(71, 85, 105);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7.2);
    doc.text(card.label.toUpperCase(), x + 3, cursorY + 6.2);

    doc.setTextColor(15, 23, 42);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(12);
    doc.text(card.value, x + 3, cursorY + 12.6);

    doc.setTextColor(100, 116, 139);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(6.8);
    doc.text(card.sub, x + 3, cursorY + 17.2);
  });

  cursorY += 26;

  // Catatan Skema Penilaian Jujur
  doc.setFillColor(239, 246, 255);
  doc.setDrawColor(147, 197, 253);
  doc.roundedRect(marginX, cursorY, contentWidth, 12, 1.8, 1.8, 'FD');
  doc.setTextColor(30, 58, 138);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(7.5);
  doc.text('Skema Penilaian Berbasis Kejujuran Percobaan:', marginX + 3.5, cursorY + 4.8);
  doc.setFont('helvetica', 'normal');
  doc.setTextColor(30, 64, 175);
  doc.text(
    '1× jawab langsung benar = 100  ·  2× percobaan = 75  ·  3× percobaan = 55  ·  4× atau lebih = 40  |  Peringatan anti-cheating mencatat perpindahan tab/aplikasi.',
    marginX + 3.5,
    cursorY + 9.2
  );

  cursorY += 18;

  // Tabel 1: Analisis 6 Tahapan Literasi
  doc.setTextColor(15, 23, 42);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10.5);
  doc.text('A. Analisis 6 Tahapan Literasi & Rekomendasi Belajar', marginX, cursorY);
  cursorY += 3;

  autoTable(doc, {
    startY: cursorY,
    margin: { left: marginX, right: marginX },
    head: [['Tahap', 'Fokus Kompetensi', 'Skor', 'Target', 'Status', 'Saran Kemajuan']],
    body: report.entries.map((entry) => [
      entry.code,
      entry.shortLabel,
      entry.score !== null ? `${entry.score}%` : '-',
      `${entry.threshold}%`,
      entry.statusLabel,
      entry.adviceTip,
    ]),
    styles: {
      fontSize: 7.4,
      cellPadding: 2.5,
      textColor: [30, 41, 59],
      lineColor: [203, 213, 225],
      lineWidth: 0.2,
      valign: 'top',
    },
    headStyles: {
      fillColor: [15, 23, 42],
      textColor: [248, 250, 252],
      fontStyle: 'bold',
      fontSize: 7.5,
    },
    columnStyles: {
      0: { cellWidth: 15, fontStyle: 'bold' },
      1: { cellWidth: 34 },
      2: { cellWidth: 14, halign: 'center' },
      3: { cellWidth: 14, halign: 'center' },
      4: { cellWidth: 26, halign: 'center' },
      5: { cellWidth: 'auto' },
    },
    alternateRowStyles: { fillColor: [248, 250, 252] },
  });

  const afterTable1Y = ((doc as unknown as { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY || cursorY + 45) + 8;

  // Kotak Rekomendasi Utama
  const recLines = doc.splitTextToSize(report.primaryRecommendation, contentWidth - 8);
  const recBoxHeight = Math.max(14, 7 + recLines.length * 4);
  doc.setFillColor(236, 253, 245);
  doc.setDrawColor(110, 231, 183);
  doc.roundedRect(marginX, afterTable1Y, contentWidth, recBoxHeight, 1.8, 1.8, 'FD');
  doc.setTextColor(6, 95, 70);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8);
  doc.text('Rekomendasi Kemajuan Utama:', marginX + 4, afterTable1Y + 5);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.8);
  doc.text(recLines, marginX + 4, afterTable1Y + 9.5);

  let nextY = afterTable1Y + recBoxHeight + 8;
  if (nextY > pageHeight - 70) {
    doc.addPage([210, 330], 'portrait');
    nextY = 18;
  }

  // Tabel 2: Riwayat Misi & Kejujuran Percobaan
  doc.setTextColor(15, 23, 42);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10.5);
  doc.text('B. Riwayat Misi, Jumlah Percobaan & Peringatan Anti-Cheating', marginX, nextY);
  nextY += 3;

  if (attempts.length === 0) {
    autoTable(doc, {
      startY: nextY,
      margin: { left: marginX, right: marginX },
      head: [['Misi', 'Tanggal', 'Skor Jujur', '1× Benar', '>1× Coba', 'Total Coba', 'Peringatan']],
      body: [['Belum ada riwayat misi yang diselesaikan setelah sistem penilaian jujur aktif.', '-', '-', '-', '-', '-', '-']],
      styles: { fontSize: 7.5, cellPadding: 3, textColor: [71, 85, 105] },
      headStyles: { fillColor: [15, 23, 42], textColor: [248, 250, 252], fontSize: 7.5 },
    });
  } else {
    autoTable(doc, {
      startY: nextY,
      margin: { left: marginX, right: marginX },
      head: [['Misi', 'Tanggal', 'Skor Jujur', '1× Benar', '>1× Coba', 'Total Coba', 'Peringatan']],
      body: attempts.map((a) => [
        a.questTitle,
        formatAttemptDateId(a.createdAt),
        `${a.masteryScore}%`,
        `${a.firstTryCorrectCount}/${a.totalSteps}`,
        `${a.multiTryCount}`,
        `${a.totalAttempts}×`,
        a.lockedByAntiCheat ? `${a.tabWarnings}× (Terkunci)` : `${a.tabWarnings}×`,
      ]),
      styles: {
        fontSize: 7.2,
        cellPadding: 2.3,
        textColor: [30, 41, 59],
        lineColor: [203, 213, 225],
        lineWidth: 0.2,
      },
      headStyles: {
        fillColor: [15, 23, 42],
        textColor: [248, 250, 252],
        fontStyle: 'bold',
        fontSize: 7.3,
      },
      columnStyles: {
        0: { cellWidth: 52 },
        1: { cellWidth: 32 },
        2: { cellWidth: 18, halign: 'center', fontStyle: 'bold' },
        3: { cellWidth: 18, halign: 'center' },
        4: { cellWidth: 18, halign: 'center' },
        5: { cellWidth: 18, halign: 'center' },
        6: { cellWidth: 'auto', halign: 'center' },
      },
      alternateRowStyles: { fillColor: [248, 250, 252] },
    });

    // Rincian percobaan per soal dari 3 misi terbaru agar laporan transparan tapi tetap rapi di F4
    const recentWithDetails = attempts.filter((a) => Array.isArray(a.stepDetails) && a.stepDetails.length > 0).slice(0, 3);
    if (recentWithDetails.length > 0) {
      let detailY = ((doc as unknown as { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY || nextY + 30) + 8;
      if (detailY > pageHeight - 65) {
        doc.addPage([210, 330], 'portrait');
        detailY = 18;
      }

      doc.setTextColor(15, 23, 42);
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(10);
      doc.text('C. Rincian Percobaan per Tantangan (Misi Terbaru)', marginX, detailY);
      detailY += 3;

      const detailRows: string[][] = [];
      for (const att of recentWithDetails) {
        for (const sd of att.stepDetails) {
          const typeLabel = getQuestionTypeMeta(sd.questionType as Parameters<typeof getQuestionTypeMeta>[0]).shortLabel;
          detailRows.push([
            att.questTitle,
            `Tahap ${sd.stageNumber}`,
            typeLabel,
            `${sd.attempts}× percobaan`,
            `${sd.score}`,
          ]);
        }
      }

      autoTable(doc, {
        startY: detailY,
        margin: { left: marginX, right: marginX },
        head: [['Misi', 'Tahap', 'Model Soal', 'Jumlah Percobaan', 'Skor Tahap']],
        body: detailRows,
        styles: {
          fontSize: 7.1,
          cellPadding: 2,
          textColor: [30, 41, 59],
          lineColor: [203, 213, 225],
          lineWidth: 0.2,
        },
        headStyles: {
          fillColor: [30, 41, 59],
          textColor: [248, 250, 252],
          fontStyle: 'bold',
          fontSize: 7.2,
        },
        columnStyles: {
          0: { cellWidth: 68 },
          1: { cellWidth: 20, halign: 'center' },
          2: { cellWidth: 38 },
          3: { cellWidth: 30, halign: 'center' },
          4: { cellWidth: 'auto', halign: 'center', fontStyle: 'bold' },
        },
        alternateRowStyles: { fillColor: [248, 250, 252] },
      });
    }
  }

  // Blok Tanda Tangan di bagian bawah halaman terakhir
  let sigY = ((doc as unknown as { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY || nextY + 30) + 14;
  if (sigY > pageHeight - 40) {
    doc.addPage([210, 330], 'portrait');
    sigY = 26;
  }

  doc.setTextColor(51, 65, 85);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.text('Mengetahui,', marginX + 12, sigY);
  doc.text('Guru / Admin Literasi', marginX + 12, sigY + 4.5);
  doc.line(marginX + 4, sigY + 22, marginX + 64, sigY + 22);
  doc.setFontSize(7.8);
  doc.text('NIP / Tanda Tangan', marginX + 16, sigY + 26.5);

  doc.setFontSize(8.5);
  doc.text(nowLabel, pageWidth - marginX - 58, sigY);
  doc.text('Siswa / Pengguna', pageWidth - marginX - 58, sigY + 4.5);
  doc.line(pageWidth - marginX - 62, sigY + 22, pageWidth - marginX - 2, sigY + 22);
  doc.setFontSize(7.8);
  doc.text(profile.displayName.slice(0, 32), pageWidth - marginX - 58, sigY + 26.5);

  // Footer Nomor Halaman di setiap halaman F4
  const totalPages = doc.getNumberOfPages();
  for (let p = 1; p <= totalPages; p++) {
    doc.setPage(p);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.2);
    doc.setTextColor(100, 116, 139);
    doc.text(
      `${brandName || 'LITERA QUEST'} · Laporan Resmi Ukuran F4 (210 × 330 mm)`,
      marginX,
      pageHeight - 8
    );
    doc.text(`Halaman ${p} dari ${totalPages}`, pageWidth - marginX, pageHeight - 8, {
      align: 'right',
    });
  }

  const fileSlug = sanitizeSlugId(profile.displayName || 'pengguna', 'pengguna');
  const filename = `Laporan-Literasi-${fileSlug}-F4.pdf`;
  doc.save(filename);
  return filename;
}
