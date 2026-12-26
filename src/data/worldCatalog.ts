/**
 * Katalog konseptual 6 dunia utama, 6 kompetensi literasi SMP,
 * aset ilustrasi lokal, serta fungsi pemetaan progres terpisah dari kompetensi.
 */
import type { Competency, GameSettings, WorldConfig } from '../types/litera';

export const LQ_ASSETS = {
  loginBg: '/src/assets/images/lq_login_bg_1798266383946.jpg',
  lyraOrb: '/src/assets/images/lq_lyra_orb_1798266381872.jpg',
  worldForest: '/src/assets/images/lq_world_forest_1798266383995.jpg',
  worldCity: '/src/assets/images/lq_world_city_1798266384322.jpg',
  worldValley: '/src/assets/images/lq_world_valley_1798266384707.jpg',
} as const;

export const BOOTSTRAPPED_ADMIN_EMAIL = 'indrawijayakusumaasli@gmail.com';

export interface WorldVisualMeta {
  image?: string;
  gradient: string;
  accentHex: string;
  crystalColor: string;
  mechanics: string[];
  competencies: string[];
  npcName: string;
  npcRole: string;
}

export const WORLD_VISUALS: Record<string, WorldVisualMeta> = {
  'world-1': {
    image: LQ_ASSETS.worldForest,
    gradient: 'from-[#0c2d2e] via-[#0e2235] to-[#0b1221]',
    accentHex: '#22d3ee',
    crystalColor: 'Cyan',
    mechanics: ['Hidden Evidence', 'Detective Mission'],
    competencies: ['Informasi Tersurat', 'Gagasan Utama', 'Kosakata Kontekstual'],
    npcName: 'Rimba Tua',
    npcRole: 'Penjaga Prasasti Hutan',
  },
  'world-2': {
    image: LQ_ASSETS.worldCity,
    gradient: 'from-[#1a1f4a] via-[#121e3b] to-[#0b1221]',
    accentHex: '#3b82f6',
    crystalColor: 'Electric Blue',
    mechanics: ['Escape the Library', 'Puzzle of Words'],
    competencies: ['Makna Ungkapan', 'Tujuan Penulis', 'Sebab-Akibat'],
    npcName: 'Pustakawan Sani',
    npcRole: 'Penjaga Arsip Kata',
  },
  'world-3': {
    image: LQ_ASSETS.worldValley,
    gradient: 'from-[#281a4b] via-[#151c3a] to-[#0b1221]',
    accentHex: '#a78bfa',
    crystalColor: 'Violet',
    mechanics: ['Detective Mission', 'Story Alchemist'],
    competencies: ['Inferensi', 'Prediksi', 'Keterkaitan Petunjuk'],
    npcName: 'Nara Kabut',
    npcRole: 'Pengamat Lembah',
  },
  'world-4': {
    gradient: 'from-[#10254c] via-[#1a193f] to-[#0b1221]',
    accentHex: '#60a5fa',
    crystalColor: 'Sapphire',
    mechanics: ['The Great Debate', 'Puzzle of Words'],
    competencies: ['Analisis Struktur', 'Bandingkan Dua Teks', 'Fakta vs Opini'],
    npcName: 'Arsitek Dharma',
    npcRole: 'Penguji Menara',
  },
  'world-5': {
    gradient: 'from-[#361c3d] via-[#1b1a3c] to-[#0b1221]',
    accentHex: '#f59e0b',
    crystalColor: 'Amber',
    mechanics: ['Truth or Hoax', 'The Great Debate'],
    competencies: ['Kredibilitas Sumber', 'Deteksi Bias', 'Evaluasi Bukti'],
    npcName: 'Ksatria Laila',
    npcRole: 'Komandan Benteng',
  },
  'world-6': {
    gradient: 'from-[#3b2f0e] via-[#1c2345] to-[#0b1221]',
    accentHex: '#eab308',
    crystalColor: 'Gold',
    mechanics: ['Kingdom Decision', 'Story Alchemist'],
    competencies: ['Integrasi Bukti', 'Pengambilan Keputusan', 'Argumentasi Logis'],
    npcName: 'Dewan Aksara',
    npcRole: 'Penjaga Istana',
  },
};

export const INITIAL_WORLDS: Omit<WorldConfig, 'updatedAt'>[] = [
  {
    id: 'world-1',
    order: 1,
    nameEn: 'The Secret Forest',
    nameId: 'Hutan Rahasia',
    crystalName: 'Kristal Informasi',
    theme: 'Hutan misterius dengan prasasti batu, surat ekspedisi, dan jejak bercahaya.',
    introStory:
      'Kabut biru menyelimuti gerbang Hutan Rahasia. Bacalah prasasti kuno dan catatan penjelajah untuk membuka jalan menuju Kristal Informasi.',
    unlockedByDefault: true,
    prerequisiteWorldId: '',
    status: 'active',
  },
  {
    id: 'world-2',
    order: 2,
    nameEn: 'The City of Words',
    nameId: 'Kota Kata',
    crystalName: 'Kristal Makna',
    theme: 'Kota perpustakaan kuno dengan pasar cerita, simbol, dan lorong bahasa.',
    introStory:
      'Lentera keemasan menerangi lorong-lorong Kota Kata. Tafsirkan ungkapan dan tujuan penulis agar pintu arsip kembali terbuka.',
    unlockedByDefault: false,
    prerequisiteWorldId: 'world-1',
    status: 'locked',
  },
  {
    id: 'world-3',
    order: 3,
    nameEn: 'The Mystery Valley',
    nameId: 'Lembah Misteri',
    crystalName: 'Kristal Inferensi',
    theme: 'Lembah berkabut penuh menara pengawas dan dokumen rahasia yang saling terhubung.',
    introStory:
      'Di antara kabut ungu Lembah Misteri, tak satu pun jawaban tertulis terang-terangan. Satukan petunjuk dari beberapa catatan untuk mengungkap kebenaran.',
    unlockedByDefault: false,
    prerequisiteWorldId: 'world-2',
    status: 'locked',
  },
  {
    id: 'world-4',
    order: 4,
    nameEn: 'The Tower of Analysis',
    nameId: 'Menara Analisis',
    crystalName: 'Kristal Analisis',
    theme: 'Menara tinggi dengan ruang perbandingan teks, argumen, serta pemilah fakta dan opini.',
    introStory:
      'Setiap lantai Menara Analisis menantang ketajamanmu memilah fakta dari opini serta membandingkan dua sudut pandang yang berbeda.',
    unlockedByDefault: false,
    prerequisiteWorldId: 'world-3',
    status: 'locked',
  },
  {
    id: 'world-5',
    order: 5,
    nameEn: 'The Fortress of Truth',
    nameId: 'Benteng Kebenaran',
    crystalName: 'Kristal Kebenaran',
    theme: 'Benteng besar yang dikepung klaim palsu dan sumber berita yang saling bertentangan.',
    introStory:
      'Kabar menyesatkan mencoba menembus dinding benteng. Uji kredibilitas sumber dan kenali bias sebelum mempercayai satu pun klaim.',
    unlockedByDefault: false,
    prerequisiteWorldId: 'world-4',
    status: 'locked',
  },
  {
    id: 'world-6',
    order: 6,
    nameEn: 'The Palace of Wisdom',
    nameId: 'Istana Kebijaksanaan',
    crystalName: 'Kristal Kebijaksanaan',
    theme: 'Istana pusat seluruh pengetahuan untuk mengintegrasikan bukti dan menyusun solusi.',
    introStory:
      'Seluruh cahaya enam kristal bermuara di Istana Kebijaksanaan. Ambil keputusan logis dengan argumentasi kuat demi memulihkan dunia pengetahuan.',
    unlockedByDefault: false,
    prerequisiteWorldId: 'world-5',
    status: 'locked',
  },
];

export const INITIAL_COMPETENCIES: Omit<Competency, 'updatedAt'>[] = [
  {
    id: 'comp-info',
    name: 'Menemukan Informasi',
    description: 'Mengenali detail tersurat, gagasan utama, dan kosakata kontekstual.',
    masteryThreshold: 75,
    worldOrder: 1,
  },
  {
    id: 'comp-makna',
    name: 'Memahami Makna',
    description: 'Menafsirkan ungkapan, tujuan penulis, dan hubungan sebab-akibat.',
    masteryThreshold: 75,
    worldOrder: 2,
  },
  {
    id: 'comp-inferensi',
    name: 'Inferensi & Simpulan',
    description: 'Menghubungkan beberapa petunjuk tersirat untuk menarik kesimpulan logis.',
    masteryThreshold: 70,
    worldOrder: 3,
  },
  {
    id: 'comp-analisis',
    name: 'Analisis Teks',
    description: 'Membandingkan dua teks serta membedakan fakta dari opini secara cermat.',
    masteryThreshold: 70,
    worldOrder: 4,
  },
  {
    id: 'comp-evaluasi',
    name: 'Evaluasi Sumber',
    description: 'Menilai kredibilitas informasi, bias, dan kekuatan bukti argumen.',
    masteryThreshold: 70,
    worldOrder: 5,
  },
  {
    id: 'comp-penalaran',
    name: 'Penalaran Kritis',
    description: 'Mengintegrasikan bukti untuk mengambil keputusan dan menyusun argumentasi.',
    masteryThreshold: 75,
    worldOrder: 6,
  },
];

export const DEFAULT_GAME_SETTINGS: Omit<GameSettings, 'updatedAt'> = {
  leaderboardEnabled: false,
  xpMultiplier: 1,
  maxHintsPerQuest: 4,
  defaultHintLevel: 1,
  antiCheatEnabled: true,
  maxTabWarnings: 3,
  autoLockOnViolation: false,
  requireTeacherUnlock: false,
  sessionMode: 'latihan',
};

export const PLAYER_TITLES = [
  { minLevel: 1, title: 'New Explorer' },
  { minLevel: 3, title: 'Curious Reader' },
  { minLevel: 6, title: 'Clue Hunter' },
  { minLevel: 10, title: 'Mystery Solver' },
  { minLevel: 15, title: 'Master Analyst' },
  { minLevel: 22, title: 'Wisdom Guardian' },
];

export function getPlayerTitle(level: number): string {
  let current = PLAYER_TITLES[0].title;
  for (const item of PLAYER_TITLES) {
    if (level >= item.minLevel) current = item.title;
  }
  return current;
}

export const PHASE_ROADMAP_ITEMS = [
  {
    phase: 'Phase 2',
    name: 'Game Engine & 6 Dunia Penuh',
    items: ['Reading Arena & penanda bukti', 'Challenge Arena interaktif (8 mekanisme)', 'Transaksi XP/Coins/Inventory atomik'],
  },
  {
    phase: 'Phase 3',
    name: 'AI Companion Lyra (DeepSeek)',
    items: ['Bantuan bertingkat 1–4 penuh', 'Riwayat percakapan per misi', 'Pemantauan kemandirian siswa'],
  },
  {
    phase: 'Phase 4',
    name: 'Adaptive Literacy Engine',
    items: ['Diagnostic Quest awal', 'Rekomendasi misi remedial & tantangan', 'Mastery assessment per kompetensi'],
  },
  {
    phase: 'Phase 5',
    name: 'Quest Builder & Content Bank',
    items: ['Pembuat misi visual tanpa kode', 'Bank bacaan & bank tantangan', 'Draf konten berbantuan AI dengan persetujuan admin'],
  },
  {
    phase: 'Phase 6',
    name: 'Anti-Cheating & Pelaporan Kelas',
    items: ['Deteksi tab-switch & autosave sesi', 'Grafik kompetensi siswa & kelas', 'Ekspor laporan PDF / Excel'],
  },
];

export interface LiteracyStageMeta {
  level: number;
  code: string;
  label: string;
  shortLabel: string;
  competencyId: string;
  worldId: string;
  description: string;
  adviceTip: string;
}

export const LITERACY_STAGES: LiteracyStageMeta[] = [
  {
    level: 1,
    code: 'Tahap 1',
    label: 'Level 1 — Informasi Tersurat',
    shortLabel: 'Menemukan Info',
    competencyId: 'comp-info',
    worldId: 'world-1',
    description: 'Menemukan detail eksplisit, tokoh, tempat, dan gagasan utama langsung dari teks.',
    adviceTip: 'Biasakan menggarisbawahi kata kunci (siapa, di mana, kapan) sebelum memilih langkah.',
  },
  {
    level: 2,
    code: 'Tahap 2',
    label: 'Level 2 — Makna & Ungkapan',
    shortLabel: 'Memahami Makna',
    competencyId: 'comp-makna',
    worldId: 'world-2',
    description: 'Menafsirkan makna kosakata kontekstual, ungkapan, tujuan penulis, dan sebab-akibat.',
    adviceTip: 'Baca satu kalimat sebelum dan sesudah kata sulit untuk menebak maknanya dari konteks.',
  },
  {
    level: 3,
    code: 'Tahap 3',
    label: 'Level 3 — Inferensi & Simpulan',
    shortLabel: 'Inferensi',
    competencyId: 'comp-inferensi',
    worldId: 'world-3',
    description: 'Menghubungkan dua petunjuk tersirat dari paragraf berbeda untuk menarik simpulan.',
    adviceTip: 'Buat catatan kecil 1 kalimat dari tiap dokumen lalu cari bagian yang saling menguatkan.',
  },
  {
    level: 4,
    code: 'Tahap 4',
    label: 'Level 4 — Analisis & Perbandingan',
    shortLabel: 'Analisis Teks',
    competencyId: 'comp-analisis',
    worldId: 'world-4',
    description: 'Membandingkan dua teks serta membedakan fakta teruji dari opini pribadi.',
    adviceTip: 'Tanyakan: apakah pernyataan ini bisa dibuktikan dengan angka/catatan, atau hanya pendapat?',
  },
  {
    level: 5,
    code: 'Tahap 5',
    label: 'Level 5 — Evaluasi Sumber',
    shortLabel: 'Evaluasi Sumber',
    competencyId: 'comp-evaluasi',
    worldId: 'world-5',
    description: 'Menilai kredibilitas informasi, bias sudut pandang, dan kekuatan bukti argumen.',
    adviceTip: 'Selalu cek siapa penulis pesan, dari mana buktinya, dan apakah ada kepentingan tersembunyi.',
  },
  {
    level: 6,
    code: 'Tahap 6',
    label: 'Level 6 — Penalaran Kritis',
    shortLabel: 'Penalaran Kritis',
    competencyId: 'comp-penalaran',
    worldId: 'world-6',
    description: 'Mengintegrasikan beberapa bukti untuk mengambil keputusan dan menyusun alasan logis.',
    adviceTip: 'Latih menulis 2 kalimat alasan: sebutkan keputusanmu diikuti satu bukti kuat dari teks.',
  },
];

export const WORLD_IMAGE_PRESETS = [
  { id: 'forest', label: 'Hutan Rahasia', url: LQ_ASSETS.worldForest },
  { id: 'city', label: 'Kota Kata', url: LQ_ASSETS.worldCity },
  { id: 'valley', label: 'Lembah Misteri', url: LQ_ASSETS.worldValley },
  { id: 'library', label: 'Perpustakaan Kristal', url: LQ_ASSETS.loginBg },
];

export function getStageByWorldOrder(order: number): LiteracyStageMeta {
  return LITERACY_STAGES.find((s) => s.level === order) || LITERACY_STAGES[0];
}

