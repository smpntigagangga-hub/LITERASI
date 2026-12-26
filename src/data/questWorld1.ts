/**
 * Data misi perdana LITERA QUEST — Dunia 1 (The Secret Forest / Hutan Rahasia).
 * Mekanisme: Reading Arena + Hidden Evidence + 6 Model Tantangan AKM Literasi:
 * 1. Pilihan Ganda (4 opsi)
 * 2. Mencocokkan
 * 3. Pilihan Ganda Kompleks (>1 jawaban benar)
 * 4. Benar / Salah
 * 5. Jawaban Diketik (Isian Singkat)
 * 6. Jawaban Panjang (Minimal 1 Kalimat Utuh)
 */
import type {
  MatchingPair,
  QuestChoiceItem,
  QuestionType,
  StoredWorldQuestStep,
  TrueFalseStatement,
} from '../types/litera';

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

export type QuestChoice = QuestChoiceItem;
export type QuestStep = StoredWorldQuestStep;
export type { MatchingPair, QuestionType, TrueFalseStatement };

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
  mechanic: 'Reading Arena · 6 Model Tantangan',
  competencyId: 'comp-info',
  xpReward: 150,
  coinReward: 60,
  openingNarration:
    'Kabut biru menyelimuti gerbang batu Hutan Rahasia. Penjaga hutan meninggalkan dua catatan kuno sebelum menghilang. Bacalah keduanya dengan teliti untuk menuntaskan enam model tantangan dan membuka jalan menuju Kristal Informasi.',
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
      type: 'multiple_choice',
      title: 'Memilih Jalur Aman',
      focusCompetency: 'Informasi Tersurat · Pilihan Ganda',
      prompt:
        'Berdasarkan Prasasti Gerbang Lumut dan Catatan Ekspedisi Rimba Tua, jalur mana yang paling aman untuk dipilih pagi ini?',
      relatedDocId: 'doc-prasasti',
      choices: [
        {
          id: 's1-a',
          label: 'A',
          text: 'Jalur Utara menuju jurang kering agar cepat sampai di dataran tinggi.',
          isCorrect: false,
          feedback:
            'Angin kencang menyapu jurang kering dan tidak ada tanda air maupun batu datar di sana. Periksa kembali Paragraf 1 dan 2 pada Prasasti Batu.',
        },
        {
          id: 's1-b',
          label: 'B',
          text: 'Jalur Timur menembus rawa kabut supaya terhindar dari aliran sungai.',
          isCorrect: false,
          feedback:
            'Langkahmu nyaris terperosok ke lumpur! Baik prasasti maupun catatan Hari Ke-4 melarang melewati rawa timur saat kabut tebal.',
        },
        {
          id: 's1-c',
          label: 'C',
          text: 'Jalur Barat menyusuri sungai bening sebelum matahari tepat di atas kepala.',
          isCorrect: true,
          feedback:
            'Tepat! Udara jernih di tepi sungai barat dan pantulan air pagi memperlihatkan tanda segitiga perak di batang kayu tua.',
        },
        {
          id: 's1-d',
          label: 'D',
          text: 'Jalur Tengah melewati pohon beringin kembar dengan kunci besi tua.',
          isCorrect: false,
          feedback:
            'Tidak ada Jalur Tengah dalam prasasti, dan pintu ruang kristal justru tidak dibuka memakai kunci besi.',
        },
      ],
      lyraFallbackHint:
        'Perhatikan jalur mana yang dilarang saat embun tebal, lalu cari jalur yang berhubungan dengan aliran sungai dan pantulan cahaya.',
    },
    {
      id: 'step-2',
      stageNumber: 2,
      type: 'matching',
      title: 'Memasangkan Petunjuk Hutan',
      focusCompetency: 'Pemetaan Informasi · Mencocokkan',
      prompt:
        'Cocokkan setiap lokasi atau istilah di sebelah kiri dengan keterangan yang tepat berdasarkan kedua dokumen.',
      relatedDocId: 'doc-prasasti',
      matchingPairs: [
        { id: 'm-1', left: 'Jalur Utara', right: 'Menuju jurang kering' },
        { id: 'm-2', left: 'Jalur Timur', right: 'Dipenuhi rawa berkabut' },
        { id: 'm-3', left: 'Kata "hening"', right: 'Berhenti lima detik di altar batu' },
      ],
      matchingOptions: [
        'Berhenti lima detik di altar batu',
        'Menuju jurang kering',
        'Dipenuhi rawa berkabut',
        'Gerbang besi terkunci rapat',
      ],
      successFeedback:
        'Cermat! Semua petunjuk lokasi dan makna istilah cocok tepat dengan bukti pada Prasasti Batu dan Buku Saku Rimba Tua.',
      retryFeedback:
        'Ada pasangan yang belum sesuai bukti teks. Periksa lagi Paragraf 1 Prasasti Batu dan Catatan Hari Ke-5.',
      lyraFallbackHint:
        'Baca Paragraf 1 untuk membedakan ciri Jalur Utara dan Timur, lalu periksa Hari Ke-5 untuk arti khusus kata "hening".',
    },
    {
      id: 'step-3',
      stageNumber: 3,
      type: 'complex_mc',
      title: 'Bukti Tanda Segitiga Perak',
      focusCompetency: 'Gagasan & Bukti Ganda · PG Kompleks',
      prompt:
        'Pilih SEMUA pernyataan yang tepat mengenai kemunculan tanda segitiga perak dan pembukaan gerbang kristal! (Jawaban lebih dari satu)',
      relatedDocId: 'doc-prasasti',
      choices: [
        {
          id: 's3-a',
          label: 'A',
          text: 'Tanda segitiga perak hanya tampak sebelum matahari tepat di atas kepala.',
          isCorrect: true,
          feedback: '',
        },
        {
          id: 's3-b',
          label: 'B',
          text: 'Pintu ruang kristal memerlukan kunci besi yang ditemukan di bawah lentera.',
          isCorrect: false,
          feedback: '',
        },
        {
          id: 's3-c',
          label: 'C',
          text: 'Pantulan air sungai mengenai batu datar di tepi barat agar tanda terlihat.',
          isCorrect: true,
          feedback: '',
        },
        {
          id: 's3-d',
          label: 'D',
          text: 'Penjaga hutan menghapus tanda segitiga perak setiap kali embun turun.',
          isCorrect: false,
          feedback: '',
        },
      ],
      successFeedback:
        'Luar biasa! Kamu berhasil memisahkan fakta yang didukung bacaan dari pernyataan pengecoh.',
      retryFeedback:
        'Belum semua bukti tepat atau masih ada pilihan pengecoh yang ikut dicentang. Fokus pada Paragraf 2 dan Paragraf 3 Prasasti Batu.',
      lyraFallbackHint:
        'Ada tepat dua bukti yang tertulis jelas di Paragraf 2 Prasasti Batu. Apakah teks menyebut kunci besi atau penghapusan tanda?',
    },
    {
      id: 'step-4',
      stageNumber: 4,
      type: 'true_false',
      title: 'Uji Fakta Dua Catatan',
      focusCompetency: 'Verifikasi Informasi · Benar / Salah',
      prompt:
        'Tentukan apakah setiap pernyataan berikut Benar atau Salah berdasarkan isi Prasasti Batu dan Catatan Ekspedisi.',
      relatedDocId: 'doc-catatan',
      trueFalseStatements: [
        {
          id: 'tf-1',
          statement:
            'Pada Hari Ke-4, udara di sisi barat terasa terang dan aliran airnya terdengar jelas.',
          isTrue: true,
          explanation: 'Tertulis langsung pada catatan Hari Ke-4.',
        },
        {
          id: 'tf-2',
          statement:
            'Menurut Catatan Hari Ke-5, "hening" berarti tempat yang benar-benar kosong tanpa pohon.',
          isTrue: false,
          explanation: 'Hari Ke-5 menegaskan "hening" berarti berhenti di depan altar batu selama lima detik.',
        },
        {
          id: 'tf-3',
          statement:
            'Urutan kata sandi di Prasasti Batu dimulai dari "desir", lalu "gemericik", dan diakhiri "hening".',
          isTrue: true,
          explanation: 'Sesuai urutan suara alam hutan di Paragraf 3.',
        },
      ],
      successFeedback:
        'Tajam sekali! Seluruh pernyataan berhasil kamu verifikasi sesuai bukti dari kedua catatan.',
      retryFeedback:
        'Periksa kembali salah satu pernyataan — bandingkan baik-baik dengan Catatan Hari Ke-4, Hari Ke-5, dan Paragraf 3.',
      lyraFallbackHint:
        'Telusuri apakah definisi kata "hening" di pernyataan kedua benar-benar sesuai kalimat pertama Hari Ke-5.',
    },
    {
      id: 'step-5',
      stageNumber: 5,
      type: 'short_answer',
      title: 'Kata Sandi Gerbang Kristal',
      focusCompetency: 'Sintesis Dua Dokumen · Jawaban Diketik',
      prompt:
        'Ketikkan tiga kata sandi pembuka pintu ruang kristal secara berurutan sesuai Paragraf 3 Prasasti Batu!',
      relatedDocId: 'doc-catatan',
      acceptedAnswers: [
        'desir gemericik hening',
        'desir, gemericik, hening',
        'desir, gemericik, lalu hening',
      ],
      matchMode: 'contains_all',
      shortAnswerPlaceholder: 'Contoh: kata1, kata2, kata3',
      successFeedback:
        'Gemuruh pelan menggema di Hutan Rahasia! Dengan mengucapkan "desir, gemericik, hening" lalu berhenti lima detik di depan altar batu, pintu kristal terbuka lebar!',
      retryFeedback:
        'Urutan atau salah satu kata sandinya belum lengkap. Periksa kalimat terakhir Paragraf 3 pada Prasasti Batu.',
      lyraFallbackHint:
        'Cari tiga kata yang menggambarkan suara alam hutan secara berurutan pada kalimat terakhir Paragraf 3.',
    },
    {
      id: 'step-6',
      stageNumber: 6,
      type: 'long_answer',
      title: 'Refleksi Bukti Hutan Rahasia',
      focusCompetency: 'Penjelasan Tertulis · Jawaban Panjang',
      prompt:
        'Jelaskan dalam minimal 1 kalimat utuh mengapa banyak penjelajah gagal membuka pintu kristal menurut Catatan Hari Ke-5 dan bagaimana cara yang benar agar berhasil!',
      relatedDocId: 'doc-catatan',
      minWords: 7,
      requiredKeywords: ['terburu', 'altar', 'lima', 'detik', 'hening', 'berhenti'],
      longAnswerPlaceholder:
        'Tulis minimal 1 kalimat utuh (contoh: Banyak penjelajah gagal karena ... sehingga cara yang benar adalah ...)',
      sampleAnswer:
        'Banyak penjelajah gagal karena terlalu terburu-buru, padahal mereka harus berhenti di depan altar batu selama lima detik.',
      successFeedback:
        'Penjelasan yang sangat utuh dan berbukti! Kamu berhasil merangkai sebab kegagalan sekaligus langkah tepat dari Catatan Hari Ke-5.',
      retryFeedback:
        'Pastikan kalimatmu menjelaskan penyebab kegagalan penjelajah (sikap terburu-buru) atau tindakan berhenti di depan altar batu selama lima detik sesuai Catatan Hari Ke-5.',
      lyraFallbackHint:
        'Perhatikan dua kalimat terakhir pada Catatan Hari Ke-5: sikap apa yang membuat penjelajah gagal dan berapa lama mereka harus berhenti?',
    },
  ],
};
