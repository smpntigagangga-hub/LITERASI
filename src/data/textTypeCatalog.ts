/**
 * Katalog 15 Jenis Teks Bahasa Indonesia (SMP) dengan 6 Dunia progresif
 * (Level 1 → Level 6) di setiap jenis teks.
 * Semakin tinggi level, target panjang bacaan dan kedalaman literasi meningkat.
 */
import type { WorldConfig } from '../types/litera';
import { LITERACY_STAGES, LQ_ASSETS } from './worldCatalog';

export type TextTypeCategory =
  | 'Faktual & Informatif'
  | 'Persuasif & Akademis'
  | 'Sastra & Visual';

export interface ReadingLengthSpec {
  level: number;
  minWords: number;
  maxWords: number;
  paragraphRange: string;
  paragraphCount: number;
  label: string;
  complexityNote: string;
}

export interface TextTypeDefinition {
  id: string;
  name: string;
  shortName: string;
  category: TextTypeCategory;
  accentHex: string;
  gradient: string;
  defaultImage: string;
  description: string;
  aiFormatGuide: string;
  worldTitles: [string, string, string, string, string, string];
}

export const READING_LENGTH_SPECS: ReadingLengthSpec[] = [
  {
    level: 1,
    minWords: 80,
    maxWords: 120,
    paragraphRange: '2 paragraf pendek',
    paragraphCount: 2,
    label: '80–120 kata / dokumen',
    complexityNote: 'Kalimat sederhana, kosakata akrab, informasi tersurat mudah ditemukan.',
  },
  {
    level: 2,
    minWords: 120,
    maxWords: 170,
    paragraphRange: '2–3 paragraf sedang',
    paragraphCount: 3,
    label: '120–170 kata / dokumen',
    complexityNote: 'Hubungan sebab-akibat dan gagasan tersirat sederhana antar kalimat.',
  },
  {
    level: 3,
    minWords: 170,
    maxWords: 230,
    paragraphRange: '3 paragraf rinci',
    paragraphCount: 3,
    label: '170–230 kata / dokumen',
    complexityNote: 'Membandingkan detail dan inferensi dari beberapa bagian teks.',
  },
  {
    level: 4,
    minWords: 230,
    maxWords: 300,
    paragraphRange: '3–4 paragraf kaya bukti',
    paragraphCount: 4,
    label: '230–300 kata / dokumen',
    complexityNote: 'Membedakan fakta, opini, klaim, serta menilai keandalan bukti.',
  },
  {
    level: 5,
    minWords: 300,
    maxWords: 380,
    paragraphRange: '4 paragraf mendalam',
    paragraphCount: 4,
    label: '300–380 kata / dokumen',
    complexityNote: 'Analisis struktur, sudut pandang, nada bahasa, dan kosakata akademis SMP.',
  },
  {
    level: 6,
    minWords: 380,
    maxWords: 480,
    paragraphRange: '4–5 paragraf utuh & kompleks',
    paragraphCount: 5,
    label: '380–480 kata / dokumen',
    complexityNote: 'Sintesis kritis dua teks panjang dan penalaran argumen tingkat tinggi.',
  },
];

export function getReadingLengthSpec(level: number): ReadingLengthSpec {
  const clamped = Math.min(6, Math.max(1, Math.round(level)));
  return READING_LENGTH_SPECS[clamped - 1];
}

export const TEXT_TYPE_CATEGORIES: TextTypeCategory[] = [
  'Faktual & Informatif',
  'Persuasif & Akademis',
  'Sastra & Visual',
];

export const TEXT_TYPES: TextTypeDefinition[] = [
  {
    id: 'deskripsi',
    name: 'Teks Deskripsi',
    shortName: 'Deskripsi',
    category: 'Faktual & Informatif',
    accentHex: '#22D3EE',
    gradient: 'from-cyan-950 via-slate-900 to-blue-950',
    defaultImage: LQ_ASSETS.worldForest,
    description: 'Melukiskan objek, tempat, atau suasana dengan rincian pancaindra yang hidup.',
    aiFormatGuide:
      'Gunakan struktur identifikasi dan deskripsi bagian. Sertakan rincian pancaindra (penglihatan, suara, aroma, rasa, sentuhan) dan majas yang sesuai tingkat level.',
    worldTitles: [
      'Gerbang Taman Cahaya',
      'Lorong Aroma Nusantara',
      'Menara Lonceng Senja',
      'Galeri Mozaik Pesisir',
      'Arsip Lembah Berkabus',
      'Kastil Cermin Inderawi',
    ],
  },
  {
    id: 'prosedur',
    name: 'Teks Prosedur',
    shortName: 'Prosedur',
    category: 'Faktual & Informatif',
    accentHex: '#38BDF8',
    gradient: 'from-sky-950 via-slate-900 to-cyan-950',
    defaultImage: LQ_ASSETS.worldCity,
    description: 'Memuat tujuan, alat/bahan, dan langkah-langkah berurutan untuk membuat atau melakukan sesuatu.',
    aiFormatGuide:
      'Sertakan tujuan, daftar alat/bahan (bila sesuai), dan langkah bernomor menggunakan baris baru serta kalimat perintah/kata hubung temporal (pertama, lalu, setelah itu).',
    worldTitles: [
      'Bengkel Kompas Dasar',
      'Dapur Ramuan Herbal',
      'Studio Perakitan Lentera',
      'Laboratorium Filter Air',
      'Menara Protokol Navigasi',
      'Kubah Rekayasa Utama',
    ],
  },
  {
    id: 'berita',
    name: 'Teks Berita',
    shortName: 'Berita',
    category: 'Faktual & Informatif',
    accentHex: '#60A5FA',
    gradient: 'from-blue-950 via-slate-900 to-indigo-950',
    defaultImage: LQ_ASSETS.worldCity,
    description: 'Menyajikan peristiwa aktual dengan unsur 5W+1H (ADiKSiMBa) secara faktual.',
    aiFormatGuide:
      'Tulis bergaya berita jurnalistik SMP lengkap dengan kepala berita, teras berita (5W+1H), kutipan narasumber, dan verifikasi fakta antar dua laporan.',
    worldTitles: [
      'Pos Warta Pagi',
      'Redaksi Dermaga Kota',
      'Menara Sinyal Fakta',
      'Biro Investigasi Arsip',
      'Kantor Pers Nasional',
      'Sidang Verifikasi Agung',
    ],
  },
  {
    id: 'tanggapan',
    name: 'Teks Tanggapan',
    shortName: 'Tanggapan',
    category: 'Persuasif & Akademis',
    accentHex: '#A78BFA',
    gradient: 'from-violet-950 via-slate-900 to-indigo-950',
    defaultImage: LQ_ASSETS.worldValley,
    description: 'Menilai sebuah karya atau fenomena secara kritis, santun, dan beralasan.',
    aiFormatGuide:
      'Gunakan struktur konteks, deskripsi, dan penilaian (pujian maupun kritik membangun) disertai bukti objektif.',
    worldTitles: [
      'Panggung Kesan Pertama',
      'Ruang Apresiasi Karya',
      'Balai Kritik Santun',
      'Mimbar Uji Sudut Pandang',
      'Forum Evaluasi Budaya',
      'Mahkamah Argumentasi',
    ],
  },
  {
    id: 'lho',
    name: 'Teks Laporan Hasil Observasi',
    shortName: 'Laporan Observasi',
    category: 'Faktual & Informatif',
    accentHex: '#34D399',
    gradient: 'from-emerald-950 via-slate-900 to-teal-950',
    defaultImage: LQ_ASSETS.worldForest,
    description: 'Menyampaikan hasil pengamatan ilmiah secara objektif, sistematis, dan faktual.',
    aiFormatGuide:
      'Gunakan struktur pernyataan umum/definisi umum, deskripsi bagian, dan deskripsi manfaat dengan data atau fakta pengamatan yang jelas.',
    worldTitles: [
      'Pos Pengamatan Flora',
      'Rawa Keanekaragaman',
      'Stasiun Ekologi Bukit',
      'Observatorium Terumbu',
      'Arsip Bioma Tropis',
      'Kubah Riset Ekosistem',
    ],
  },
  {
    id: 'iklan',
    name: 'Teks Iklan',
    shortName: 'Iklan',
    category: 'Persuasif & Akademis',
    accentHex: '#FBBF24',
    gradient: 'from-amber-950 via-slate-900 to-orange-950',
    defaultImage: LQ_ASSETS.worldCity,
    description: 'Pesan persuasif berupa iklan komersial, layanan masyarakat, slogan, atau poster.',
    aiFormatGuide:
      'Sajikan materi iklan, slogan, keunggulan/klaim, sasaran pembaca, syarat tersembunyi (catatan kecil), dan ajakan bertindak.',
    worldTitles: [
      'Pasar Papan Pesan',
      'Galeri Slogan Kreatif',
      'Jalan Poster Kampanye',
      'Studio Uji Klaim Iklan',
      'Menara Strategi Media',
      'Pusat Literasi Konsumen',
    ],
  },
  {
    id: 'resensi',
    name: 'Teks Resensi Buku Fiksi dan Nonfiksi',
    shortName: 'Resensi Buku',
    category: 'Persuasif & Akademis',
    accentHex: '#F472B6',
    gradient: 'from-pink-950 via-slate-900 to-violet-950',
    defaultImage: LQ_ASSETS.loginBg,
    description: 'Mengulas identitas, sinopsis, keunggulan, kekurangan, dan rekomendasi buku.',
    aiFormatGuide:
      'Bandingkan atau bahas buku fiksi dan nonfiksi lengkap dengan identitas buku, garis besar isi, kelebihan, kekurangan, dan simpulan rekomendasi.',
    worldTitles: [
      'Rak Ulasan Pemula',
      'Perpustakaan Fiksi',
      'Lorong Buku Nonfiksi',
      'Meja Banding Pustaka',
      'Balai Kurator Buku',
      'Aula Kritik Sastra',
    ],
  },
  {
    id: 'pidato',
    name: 'Teks Pidato',
    shortName: 'Pidato',
    category: 'Persuasif & Akademis',
    accentHex: '#F59E0B',
    gradient: 'from-orange-950 via-slate-900 to-slate-900',
    defaultImage: LQ_ASSETS.loginBg,
    description: 'Gagasan persuasif di depan umum dengan pembukaan, isi argumen, dan penutup.',
    aiFormatGuide:
      'Gunakan salam pembuka, sapaan, isi pidato dengan bukti/contoh nyata dan kalimat ajakan (persuasif), serta kalimat penutup.',
    worldTitles: [
      'Podium Suara Muda',
      'Balai Inspirasi Sekolah',
      'Alun-Alun Gagasan',
      'Mimbar Bukti & Retorika',
      'Dewan Orasi Nusantara',
      'Gedung Kongres Utama',
    ],
  },
  {
    id: 'artikel-ilmiah',
    name: 'Artikel Ilmiah Populer',
    shortName: 'Artikel Ilmiah',
    category: 'Faktual & Informatif',
    accentHex: '#2DD4BF',
    gradient: 'from-teal-950 via-slate-900 to-cyan-950',
    defaultImage: LQ_ASSETS.worldValley,
    description: 'Tulisan berbasis riset dan data ilmiah yang dikemas ringan untuk pembaca umum.',
    aiFormatGuide:
      'Sertakan fakta, data persentase/temuan penelitian sederhana, analogi mudah dipahami, dan simpulan berbasis bukti tanpa bahasa kaku.',
    worldTitles: [
      'Jurnal Fakta Ringan',
      'Laboratorium Data Populer',
      'Observatorium Sains Kota',
      'Jembatan Riset & Opini',
      'Arsip Analisis Ilmiah',
      'Kubah Sintesis Pengetahuan',
    ],
  },
  {
    id: 'cerpen',
    name: 'Cerpen',
    shortName: 'Cerpen',
    category: 'Sastra & Visual',
    accentHex: '#818CF8',
    gradient: 'from-indigo-950 via-slate-900 to-purple-950',
    defaultImage: LQ_ASSETS.worldForest,
    description: 'Cerita pendek fiksi dengan tokoh, latar, konflik tajam, dan amanat.',
    aiFormatGuide:
      'Bangun alur orientasi, rangkaian peristiwa, komplikasi, dan resolusi dengan dialog singkat, watak tokoh tersirat, dan konflik bermakna.',
    worldTitles: [
      'Hutan Kisah Singkat',
      'Persimpangan Tokoh',
      'Lembah Konflik Tersirat',
      'Jembatan Titik Balik',
      'Menara Amanat Ganda',
      'Kastil Narasi Kompleks',
    ],
  },
  {
    id: 'drama',
    name: 'Drama',
    shortName: 'Drama',
    category: 'Sastra & Visual',
    accentHex: '#FB7185',
    gradient: 'from-rose-950 via-slate-900 to-indigo-950',
    defaultImage: LQ_ASSETS.worldCity,
    description: 'Naskah pertunjukan berisi dialog antartokoh, kramagung, dan konflik panggung.',
    aiFormatGuide:
      'Tulis dalam format NASKAH DRAMA memakai baris baru: nama tokoh huruf kapital diikuti titik dua (contoh "RINA: ...") dan petunjuk laku/kramagung di dalam tanda kurung.',
    worldTitles: [
      'Panggung Latihan Babak 1',
      'Ruang Dialog & Mimik',
      'Tirai Konflik Sahabat',
      'Lampu Sorot Penyelidikan',
      'Teater Dilema Panggung',
      'Pementasan Akbar',
    ],
  },
  {
    id: 'puisi-rakyat',
    name: 'Puisi Rakyat (Pantun, Gurindam, Syair)',
    shortName: 'Puisi Rakyat',
    category: 'Sastra & Visual',
    accentHex: '#FCD34D',
    gradient: 'from-yellow-950 via-slate-900 to-emerald-950',
    defaultImage: LQ_ASSETS.worldForest,
    description: 'Warisan sastra Nusantara berisi pantun, gurindam, dan syair kaya rima serta nasihat.',
    aiFormatGuide:
      'Gunakan format BAIT dengan baris baru (\\n). Pastikan doc-1 dan doc-2 memuat kombinasi nyata PANTUN (4 baris a-b-a-b), GURINDAM (2 baris a-a berisi syarat-jawaban), dan SYAIR (4 baris a-a-a-a isi utuh). Pada level lebih tinggi sertakan lebih banyak bait dan konteks budaya.',
    worldTitles: [
      'Balai Pantun Ceria',
      'Taman Gurindam Nasihat',
      'Dermaga Syair Klasik',
      'Istana Rima & Makna',
      'Pustaka Sastra Lama',
      'Puncak Kearifan Rakyat',
    ],
  },
  {
    id: 'legenda',
    name: 'Legenda',
    shortName: 'Legenda',
    category: 'Sastra & Visual',
    accentHex: '#4ADE80',
    gradient: 'from-green-950 via-slate-900 to-slate-900',
    defaultImage: LQ_ASSETS.worldValley,
    description: 'Cerita rakyat Nusantara tentang asal-usul tempat, danau, gunung, atau tradisi.',
    aiFormatGuide:
      'Gaya narasi tradisi lisan Nusantara tentang asal-usul tempat/alam dengan pesan moral, konflik tokoh, dan perbandingan dua versi legenda.',
    worldTitles: [
      'Pesisir Asal-Usul',
      'Lembah Sungai Batu',
      'Bukit Sumpah Tua',
      'Danau Dua Versi',
      'Rimbo Hikayat Leluhur',
      'Puncak Mitologi Nusantara',
    ],
  },
  {
    id: 'komik',
    name: 'Komik',
    shortName: 'Komik',
    category: 'Sastra & Visual',
    accentHex: '#C084FC',
    gradient: 'from-purple-950 via-slate-900 to-cyan-950',
    defaultImage: LQ_ASSETS.worldCity,
    description: 'Cerita bergambar dalam panel-panel berurutan, narasi singkat, dan balon dialog.',
    aiFormatGuide:
      'Tulis dalam format PANEL KOMIK berurutan dengan baris baru (\\n), misalnya: "[Panel 1 — Visual: ...]\nNARASI: ...\nTOKOH: \"...\"" sehingga siswa dapat membayangkan adegan visual sekaligus membaca dialog tersirat.',
    worldTitles: [
      'Panel Strip Pertama',
      'Gang Balon Dialog',
      'Halaman Ekspresi Wajah',
      'Arc Misteri Visual',
      'Babak Plot Twist Komik',
      'Edisi Kolektor Kompleks',
    ],
  },
  {
    id: 'puisi',
    name: 'Puisi',
    shortName: 'Puisi',
    category: 'Sastra & Visual',
    accentHex: '#67E8F9',
    gradient: 'from-cyan-950 via-slate-900 to-violet-950',
    defaultImage: LQ_ASSETS.loginBg,
    description: 'Ungkapan perasaan dan gagasan melalui diksi, imaji, majas, dan irama bait.',
    aiFormatGuide:
      'Tulis dalam format BAIT PUISI modern dengan pemisah baris baru (\\n). Gunakan diksi padat, imaji indrawi, dan majas (personifikasi, metafora, simile). Semakin tinggi level, tambahkan lebih banyak bait dan lapisan makna simbolik.',
    worldTitles: [
      'Taman Diksi Pagi',
      'Sungai Imaji & Rasa',
      'Jembatan Metafora',
      'Bukit Nada & Suasana',
      'Menara Simbolisme',
      'Kubah Makna Tersirat',
    ],
  },
];

export function getTextTypeById(id: string): TextTypeDefinition | undefined {
  return TEXT_TYPES.find((t) => t.id === id);
}

export function buildGenreWorldId(textTypeId: string, level: number): string {
  const safeLevel = Math.min(6, Math.max(1, Math.round(level)));
  return `${textTypeId}-w${safeLevel}`;
}

export function parseGenreWorldId(
  worldId: string
): { textTypeId: string; level: number } | null {
  const match = /^([a-z0-9-]+)-w([1-6])$/.exec(worldId);
  if (!match) return null;
  if (!getTextTypeById(match[1])) return null;
  return { textTypeId: match[1], level: Number(match[2]) };
}

export function canonicalCrystalWorldId(worldId: string): string {
  const parsed = parseGenreWorldId(worldId);
  if (parsed) return `world-${parsed.level}`;
  return worldId;
}

export function buildWorldsForTextType(
  textType: TextTypeDefinition,
  overrides: Record<string, WorldConfig> = {}
): WorldConfig[] {
  return textType.worldTitles.map((title, idx) => {
    const level = idx + 1;
    const id = buildGenreWorldId(textType.id, level);
    const stage = LITERACY_STAGES[idx];
    const lengthSpec = getReadingLengthSpec(level);
    const override = overrides[id];

    const base: WorldConfig = {
      id,
      order: level,
      nameEn: `Level ${level} · ${textType.shortName}`,
      nameId: title,
      crystalName: `Kristal ${textType.shortName} ${level}`,
      theme: `${textType.name} — ${lengthSpec.label}. ${lengthSpec.complexityNote}`,
      introStory: `Di ${title}, kamu menelusuri ${textType.name.toLowerCase()} pada tahap ${stage.shortLabel.toLowerCase()} (${lengthSpec.label}). Baca setiap bagian dengan teliti untuk membuka Kristal Level ${level}.`,
      unlockedByDefault: level === 1,
      prerequisiteWorldId: level > 1 ? buildGenreWorldId(textType.id, level - 1) : '',
      status: 'active',
      literacyLevel: stage.label,
      imageUrl: textType.defaultImage,
    };

    if (!override) return base;
    return {
      ...base,
      ...override,
      id,
      order: level,
      imageUrl: override.imageUrl || base.imageUrl,
      literacyLevel: override.literacyLevel || base.literacyLevel,
    };
  });
}

export function countWordsInDocuments(
  documents: { paragraphs: { text: string }[] }[]
): number {
  let total = 0;
  for (const doc of documents) {
    for (const p of doc.paragraphs) {
      const words = p.text
        .trim()
        .split(/\s+/)
        .filter(Boolean);
      total += words.length;
    }
  }
  return total;
}
