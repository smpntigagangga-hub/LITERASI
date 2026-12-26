/**
 * Data misi perdana LITERA QUEST — Dunia 1 (The Secret Forest / Hutan Rahasia).
 * Mekanisme: Reading Arena + Hidden Evidence + Detective Mission.
 * Seluruh informasi penting hanya tersedia di dalam teks bacaan.
 */

export interface QuestDocument {
  id: string;
  label: string;
  title: string;
  subtitle: string;
  paragraphs: {
    id: string;
    heading: string;
    text: string;
  }[];
}

export interface QuestChoice {
  id: string;
  label: string;
  text: string;
  isCorrect: boolean;
  feedback: string;
}

export interface QuestStep {
  id: string;
  stageNumber: number;
  title: string;
  focusCompetency: string;
  prompt: string;
  relatedDocId: string;
  choices: QuestChoice[];
  lyraFallbackHint: string;
}

export interface PlayableQuest {
  id: string;
  worldId: string;
  title: string;
  subtitle: string;
  crystalName: string;
  mechanic: string;
  competencyId: string;
  xpReward: number;
  coinReward: number;
  openingNarration: string;
  closingNarration: string;
  documents: QuestDocument[];
  steps: QuestStep[];
}

export const WORLD1_MISSION_1: PlayableQuest = {
  id: 'quest-w1-m1',
  worldId: 'world-1',
  title: 'Misteri Prasasti Hutan',
  subtitle: 'Misi Perdana · Dunia 1: Hutan Rahasia',
  crystalName: 'Kristal Informasi',
  mechanic: 'Hidden Evidence · Detective Mission',
  competencyId: 'comp-info',
  xpReward: 150,
  coinReward: 60,
  openingNarration:
    'Kabut biru menyelimuti gerbang batu Hutan Rahasia. Penjaga hutan meninggalkan dua catatan kuno sebelum menghilang. Bacalah keduanya dengan teliti untuk membuka jalan menuju Kristal Informasi.',
  closingNarration:
    'Lentera batu menyala serempak membentuk jembatan cahaya! Ketelitianmu membaca prasasti dan catatan ekspedisi berhasil mengungkap ruang Kristal Informasi dan membuka jalur menuju Kota Kata.',
  documents: [
    {
      id: 'doc-prasasti',
      label: 'Prasasti Batu',
      title: 'Prasasti Gerbang Lumut',
      subtitle: 'Terukir di dekat pohon beringin kembar',
      paragraphs: [
        {
          id: 'p1',
          heading: 'Paragraf 1',
          text: 'Di balik beringin kembar berdiri tiga jalur: Jalur Utara menuju jurang kering, Jalur Timur dipenuhi rawa kabut, dan Jalur Barat menyusuri sungai bening. Penjaga selalu melarang penjelajah berjalan ke timur saat embun masih tebal.',
        },
        {
          id: 'p2',
          heading: 'Paragraf 2',
          text: 'Hanya penjelajah yang tiba sebelum matahari tepat di atas kepala yang dapat melihat tanda segitiga perak pada batang kayu tua. Tanda itu muncul ketika pantulan air sungai menyentuh batu datar di tepi barat.',
        },
        {
          id: 'p3',
          heading: 'Paragraf 3',
          text: 'Pintu ruang kristal tidak dibuka dengan kunci besi. Pintu itu akan bergeser bila tiga kata sandi dibacakan berurutan sesuai suara alam hutan: desir, gemericik, lalu hening.',
        },
      ],
    },
    {
      id: 'doc-catatan',
      label: 'Catatan Ekspedisi',
      title: 'Buku Saku Rimba Tua',
      subtitle: 'Ditemukan di bawah lentera padam',
      paragraphs: [
        {
          id: 'c1',
          heading: 'Hari Ke-4',
          text: 'Aku memeriksa kembali arah angin pagi ini. Kabut pekat masih menutupi rawa timur sehingga tidak aman dilewati. Sebaliknya, suara aliran air di sisi barat terdengar jelas dan udara di sana terang.',
        },
        {
          id: 'c2',
          heading: 'Hari Ke-5',
          text: 'Penjaga lama pernah berkata, kata "hening" bukan berarti tempat kosong, melainkan saat seluruh langkah berhenti tepat di depan altar batu selama lima detik. Banyak penjelajah gagal karena terlalu terburu-buru.',
        },
      ],
    },
  ],
  steps: [
    {
      id: 'step-1',
      stageNumber: 1,
      title: 'Memilih Jalur Aman',
      focusCompetency: 'Informasi Tersurat',
      prompt:
        'Berdasarkan Prasasti Gerbang Lumut dan Catatan Ekspedisi Rimba Tua, jalur mana yang aman untuk kamu pilih pagi ini?',
      relatedDocId: 'doc-prasasti',
      choices: [
        {
          id: 's1-a',
          label: 'A',
          text: 'Jalur Utara menuju jurang kering agar cepat sampai di tempat tinggi.',
          isCorrect: false,
          feedback:
            'Angin kencang menyapu jurang kering dan tidak ada tanda air maupun batu datar di sana. Coba periksa kembali Paragraf 1 dan Paragraf 2 pada Prasasti Batu.',
        },
        {
          id: 's1-b',
          label: 'B',
          text: 'Jalur Timur menembus rawa kabut supaya terhindar dari aliran air.',
          isCorrect: false,
          feedback:
            'Langkahmu nyaris terperosok ke lumpur! Baik prasasti maupun catatan Hari Ke-4 melarang melewati rawa timur saat kabut tebal. Baca lagi dua dokumen tersebut.',
        },
        {
          id: 's1-c',
          label: 'C',
          text: 'Jalur Barat menyusuri sungai bening sebelum tengah hari.',
          isCorrect: true,
          feedback:
            'Tepat! Udara terasa jernih di tepi sungai barat. Pantulan air yang mengenai batu datar memperlihatkan tanda segitiga perak di batang kayu tua.',
        },
      ],
      lyraFallbackHint:
        'Perhatikan bagian mana yang dilarang saat embun tebal, lalu cari jalur yang berhubungan dengan pantulan air sungai.',
    },
    {
      id: 'step-2',
      stageNumber: 2,
      title: 'Arti Tanda di Kayu Tua',
      focusCompetency: 'Gagasan Utama & Bukti',
      prompt:
        'Mengapa tanda segitiga perak hanya dapat dilihat sebelum matahari tepat di atas kepala?',
      relatedDocId: 'doc-prasasti',
      choices: [
        {
          id: 's2-a',
          label: 'A',
          text: 'Karena tanda itu terukir di bagian dalam pintu besi yang terkunci.',
          isCorrect: false,
          feedback:
            'Prasasti Batu justru menyebutkan pintu ruang kristal tidak memakai kunci besi. Periksa Paragraf 2 kembali.',
        },
        {
          id: 's2-b',
          label: 'B',
          text: 'Karena tanda tersebut hanya muncul saat pantulan air sungai menyentuh batu datar di tepi barat.',
          isCorrect: true,
          feedback:
            'Cermat sekali! Cahaya pagi dari sudut rendah membuat pantulan sungai mengenai batu datar dan menampakkan segitiga perak.',
        },
        {
          id: 's2-c',
          label: 'C',
          text: 'Karena penjaga hutan selalu menghapus tanda itu setiap sore.',
          isCorrect: false,
          feedback:
            'Tidak ada keterangan bahwa penjaga menghapus tanda setiap sore. Fokus pada hubungan antara air sungai dan batu datar di Paragraf 2.',
        },
      ],
      lyraFallbackHint:
        'Baca ulang kalimat terakhir pada Paragraf 2 Prasasti Batu. Benda apa yang memantulkan cahaya?',
    },
    {
      id: 'step-3',
      stageNumber: 3,
      title: 'Membuka Gerbang Kristal',
      focusCompetency: 'Menggabungkan Dua Dokumen & Kosakata Kontekstual',
      prompt:
        'Kamu sudah berdiri di depan pintu batu ruang kristal. Gabungkan petunjuk Paragraf 3 Prasasti Batu dengan Catatan Hari Ke-5. Tindakan mana yang membuka pintu?',
      relatedDocId: 'doc-catatan',
      choices: [
        {
          id: 's3-a',
          label: 'A',
          text: 'Mengucapkan "gemericik, desir, hening" sambil memukul altar batu.',
          isCorrect: false,
          feedback:
            'Pintu tetap bergeming! Urutan kata sandinya terbalik dan altar batu tidak boleh dipukul terburu-buru.',
        },
        {
          id: 's3-b',
          label: 'B',
          text: 'Mengucapkan "desir, gemericik, hening" lalu langsung berlari masuk.',
          isCorrect: false,
          feedback:
            'Urutan kata sudah benar, tetapi kamu melupakan makna kata "hening" di Catatan Hari Ke-5!',
        },
        {
          id: 's3-c',
          label: 'C',
          text: 'Mengucapkan "desir, gemericik, hening" lalu berhenti diam di depan altar batu selama lima detik.',
          isCorrect: true,
          feedback:
            'Gemuruh pelan menggema di Hutan Rahasia! Pintu batu bergeser terbuka dan memancarkan cahaya biru Kristal Informasi.',
        },
      ],
      lyraFallbackHint:
        'Urutkan tiga kata di Paragraf 3 Prasasti Batu, lalu cek apa arti kata terakhir itu menurut Catatan Hari Ke-5.',
    },
  ],
};
