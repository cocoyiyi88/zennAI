'use client';

import { useEffect, useState } from 'react';
import { isAppHydrated } from './clientHydration';

const SETTINGS_STORAGE_KEY = 'zenn_ai_settings_v2';
const SETTINGS_EVENT_NAME = 'zenn-settings-updated';

export function resolveLanguage(code?: string): string {
  if (!code || code === 'system') {
    if (typeof navigator !== 'undefined') {
      const nav = (navigator.language || '').toLowerCase();
      if (nav.startsWith('id') || nav.startsWith('in')) return 'id';
      if (nav.startsWith('ko')) return 'ko';
      if (nav.startsWith('ja')) return 'ja';
      if (nav.startsWith('zh-tw') || nav.startsWith('zh-hk') || nav.startsWith('zh-hant')) return 'zh-Hant';
      if (nav.startsWith('zh')) return 'zh-Hans';
      if (nav.startsWith('es')) return 'es';
      if (nav.startsWith('fr')) return 'fr';
      if (nav.startsWith('de')) return 'de';
      if (nav.startsWith('th')) return 'th';
      if (nav.startsWith('ar')) return 'ar';
      if (nav.startsWith('vi')) return 'vi';
    }
    return 'en';
  }
  return code;
}

export function isIndonesian(code?: string): boolean {
  return resolveLanguage(code) === 'id';
}

export function readStoredLanguage(): string {
  if (typeof window === 'undefined') return 'system';
  try {
    const raw = localStorage.getItem(SETTINGS_STORAGE_KEY);
    if (!raw) return 'system';
    const parsed = JSON.parse(raw) as { language?: unknown };
    return typeof parsed.language === 'string' && parsed.language ? parsed.language : 'system';
  } catch {
    return 'system';
  }
}

export function useAppLanguage(): string {
  const [lang, setLang] = useState<string>(() =>
    isAppHydrated() ? resolveLanguage(readStoredLanguage()) : 'en',
  );

  useEffect(() => {
    const sync = () => setLang(resolveLanguage(readStoredLanguage()));
    sync();
    window.addEventListener(SETTINGS_EVENT_NAME, sync);
    window.addEventListener('storage', sync);
    return () => {
      window.removeEventListener(SETTINGS_EVENT_NAME, sync);
      window.removeEventListener('storage', sync);
    };
  }, []);

  return lang;
}

const UI_STRINGS = {
  en: {
    home: 'Home',
    store: 'Store',
    chat: 'Chat',
    seeAll: 'See all',
    profile: 'Profile',
    offer: 'Offer',
    noChats: 'No chats yet',
    loading: 'Loading...',
    featured: 'Featured',
    rankings: 'Rankings',
    newTab: 'New',
    genres: 'Genres',
    tags: '#Tags',
    searchPlaceholder: 'Search stories...',
    trendingSearches: 'Trending searches',
    popularStories: 'Popular stories',
    matchingStories: 'Matching stories',
    noInstantMatch: 'No instant match.',
    searchAllFor: 'Search all results for',
    chatForFree: 'Chat for free',
    about: 'About',
    sampleChat: 'Sample chat',
    details: 'Details',
    sampleConversation: 'Sample conversation',
    modelDefault: 'Model Default: Gemini 3.1 Flash Lite',
    cloudSyncSupport: 'Support Cloud Sync',
    sampleDetailsNote: 'Start an interactive AI conversation with second-person narration, 3 dynamic choices, affection tracking, and automatic scene illustrations. Progress saves automatically when signed in.',
    sampleIntroPrefix: 'Dim light sets the mood as',
    sampleIntroSuffix: 'begins. They turn toward you with a lingering gaze, waiting for your first move...',
    sampleChoiceA: 'A. Step closer and greet them calmly',
    sampleChoiceB: 'B. Observe the surroundings before speaking',
    sampleChoiceC: 'C. Break the ice with a bold remark',
    safeOn: 'Safe Mode is currently on',
    safeOff: 'Safe Mode is currently off (21+)',
    change: 'Change',
    edit: 'Edit',
    feed: 'Feed',
    newReleases: 'New Releases',
    weekly: 'Weekly',
    monthly: 'Monthly',
    mensChoice: "Men's Choice",
    womensChoice: "Women's Choice",
    all: 'All',
    mensLatest: "Men's Latest",
    womensLatest: "Women's Latest",
    allLatest: 'All Latest',
    popular: 'Popular',
    latest: 'Latest',
    mostScenes: 'Most Scenes',
    popularTags: 'Popular tags',
    popularStoriesTitle: 'Popular stories',
    noStoriesMatch: 'No stories match this filter.',
    affection: 'Affection',
    outfitLabel: 'Outfit:',
    scheduleLabel: "Today's Schedule:",
    msgPlaceholder: 'Message · Enter to send',
    suggest: 'Suggest',
    suggestReply: 'Suggest a reply',
    generatingScene: 'Generating scene & dialogue...',
    offlineFallback: '· Offline fallback',
    noChatsTitle: 'No chats yet',
    noChatsSub: 'Pick any story on Home or create your own story to begin interactive AI chat.',
    exploreHome: 'Explore Home',
    createStory: 'Create Story',
    createCustomStory: '+ Create Custom Story',
    searchMessages: 'Search messages',
    branchFromHere: 'Start new chat from here',
    branchSub: 'Start a new chat up to this message',
    copyText: 'Copy text',
    regenerateReply: 'Regenerate reply',
    deleteLabel: 'Delete',
    deleteSub: 'Delete this and replies below',
    favorite: 'Favorite',
    collectionAlbum: 'Collection album',
    storyDescription: 'Story description',
    chatDisplaySettings: 'Chat display settings',
    startNewChat: 'Start new chat',
    createOwnStory: 'Create your own story',
    createStorySubtitle: 'Design your own world setting, detailed characters, and content rating.',
    restartCurrentStory: 'Restart current story',
    storyTitleLabel: 'Story title',
    storyTitlePlaceholder: 'e.g. Midnight Rooftop Confession',
    premiseLabel: 'Premise / opening hook',
    premisePlaceholder: 'e.g. Meeting your rival on the rainy rooftop after midnight',
    storySettingLabel: 'Story setting & atmosphere',
    storySettingPlaceholder: 'e.g. Rainy Seoul apartment penthouse at 11:30 PM, neon lights outside the glass window',
    charactersSectionLabel: 'Characters & detailed traits',
    addCharacterBtn: '+ Add character',
    characterNamePlaceholder: 'Character name (e.g. Serin)',
    characterRolePlaceholder: 'Role / relation (e.g. Childhood rival)',
    characterDetailsPlaceholder: 'Appearance, outfit, personality, speech style, secret desires...',
    worldRulesLabel: 'World rules / narrative tone (optional)',
    worldRulesPlaceholder: 'e.g. Slow-burn psychological tension, dramatic dialogue, status cards track honesty & jealousy',
    contentRatingLabel: 'Content rating for this story',
    safeModeOptionTitle: 'Safe Mode (SFW)',
    safeModeOptionDesc: 'Clean romantic, drama, or adventure scenes without explicit adult content.',
    matureOptionTitle: '21+ Mature (Explicit)',
    matureOptionDesc: 'Allows intense sensual, adult, and explicit themes directed by your choices.',
    resetStoryConfirmPrefix: 'Reset',
    resetStoryConfirmSuffix: 'back to Turn 0 with a brand-new opening scene and dialogue?',
    resetAndStartFresh: 'Reset & Start Fresh',
    removeCharacter: 'Remove character',
    editDetails: 'Edit details',
    closeLabel: 'Close',
    saveLabel: 'Save',
    generateAndStart: 'Generate Cover & Start',
    cancel: 'Cancel',
    report: 'Report',
    deleteChat: 'Delete chat',
    confirmDeleteChat: 'Click again to confirm delete',
    signIn: 'Sign In',
    chatProfiles: 'Chat profiles',
    safeMode: 'Safe Mode',
    storyPreference: 'Story preference',
    chatDisplay: 'Chat display',
    languageLabel: 'Language',
    displayTheme: 'Display theme',
    notice: 'Notice',
    faq: 'FAQ',
    contactUs: 'Contact Us',
    termsPolicies: 'Terms & Policies',
    aboutZennAi: 'About zennAI',
    pickItem: 'Pick an item on the left to open it here',
    signInSignUp: 'Sign in · Sign up',
    signUpPrompt: 'Sign up to use more features.',
  },
  id: {
    home: 'Beranda',
    store: 'Toko',
    chat: 'Obrolan',
    seeAll: 'Lihat semua',
    profile: 'Profil',
    offer: 'Promo',
    noChats: 'Belum ada obrolan',
    loading: 'Memuat...',
    featured: 'Unggulan',
    rankings: 'Peringkat',
    newTab: 'Terbaru',
    genres: 'Genre',
    tags: '#Tag',
    searchPlaceholder: 'Cari cerita...',
    trendingSearches: 'Pencarian populer',
    popularStories: 'Cerita populer',
    matchingStories: 'Cerita cocok',
    noInstantMatch: 'Belum ada kecocokan langsung.',
    searchAllFor: 'Lihat semua hasil untuk',
    chatForFree: 'Mulai chat gratis',
    about: 'Tentang',
    sampleChat: 'Contoh chat',
    details: 'Detail',
    sampleConversation: 'Contoh percakapan',
    modelDefault: 'Model Utama: Gemini 3.1 Flash Lite',
    cloudSyncSupport: 'Mendukung Cloud Sync',
    sampleDetailsNote: 'Mulai percakapan AI interaktif berbahasa Indonesia dengan narasi orang kedua, 3 pilihan alur dinamis, kartu status & afeksi RPG, serta ilustrasi adegan otomatis.',
    sampleIntroPrefix: 'Cahaya redup menyorot ruangan saat kisah',
    sampleIntroSuffix: 'dimulai. Ia menoleh dengan tatapan penuh arti, menantikan langkah pertamamu...',
    sampleChoiceA: 'A. Dekati perlahan dan sapa dengan tenang',
    sampleChoiceB: 'B. Amati suasana sekitar terlebih dahulu',
    sampleChoiceC: 'C. Cairkan suasana dengan ucapan berani',
    safeOn: 'Safe Mode sedang aktif',
    safeOff: 'Safe Mode sedang nonaktif (21+)',
    change: 'Ubah',
    edit: 'Atur',
    feed: 'Feed',
    newReleases: 'Rilis Baru',
    weekly: 'Mingguan',
    monthly: 'Bulanan',
    mensChoice: 'Pilihan Pria',
    womensChoice: 'Pilihan Wanita',
    all: 'Semua',
    mensLatest: 'Terbaru (Pria)',
    womensLatest: 'Terbaru (Wanita)',
    allLatest: 'Semua Terbaru',
    popular: 'Populer',
    latest: 'Terbaru',
    mostScenes: 'Adegan Terbanyak',
    popularTags: 'Tag populer',
    popularStoriesTitle: 'Cerita populer',
    noStoriesMatch: 'Tidak ada cerita yang sesuai filter ini.',
    affection: 'Afeksi',
    outfitLabel: 'Pakaian:',
    scheduleLabel: 'Jadwal Hari Ini:',
    msgPlaceholder: 'Ketik pesan · Enter untuk kirim',
    suggest: 'Saran',
    suggestReply: 'Sarankan balasan AI',
    generatingScene: 'Merangkai adegan & dialog...',
    offlineFallback: '· Mode cadangan lokal',
    noChatsTitle: 'Belum ada obrolan',
    noChatsSub: 'Pilih cerita di Beranda atau buat ceritamu sendiri untuk memulai chat AI interaktif.',
    exploreHome: 'Jelajahi Beranda',
    createStory: 'Buat Cerita',
    createCustomStory: '+ Buat Cerita Kustom',
    searchMessages: 'Cari pesan dalam chat',
    branchFromHere: 'Mulai chat baru dari sini',
    branchSub: 'Buat cabang cerita baru hingga pesan ini',
    copyText: 'Salin teks',
    regenerateReply: 'Buat ulang balasan',
    deleteLabel: 'Hapus',
    deleteSub: 'Hapus pesan ini dan balasan di bawahnya',
    favorite: 'Favorit',
    collectionAlbum: 'Album koleksi',
    storyDescription: 'Deskripsi cerita',
    chatDisplaySettings: 'Pengaturan tampilan chat',
    startNewChat: 'Mulai chat baru',
    createOwnStory: 'Buat cerita sendiri',
    createStorySubtitle: 'Atur latar dunia, tokoh beserta detail karakternya, dan mode konten sesuai seleramu.',
    restartCurrentStory: 'Ulangi cerita ini',
    storyTitleLabel: 'Judul cerita',
    storyTitlePlaceholder: 'cth. Pengakuan di Rooftop Tengah Malam',
    premiseLabel: 'Premis / konflik awal',
    premisePlaceholder: 'cth. Bertemu rival lamamu di atap gedung yang diguyur hujan tengah malam',
    storySettingLabel: 'Latar cerita (tempat, waktu & suasana)',
    storySettingPlaceholder: 'cth. Penthouse apartemen Jakarta Selatan pukul 23:30, hujan deras dan lampu kota temaram',
    charactersSectionLabel: 'Tokoh & penggambaran detail karakter',
    addCharacterBtn: '+ Tambah tokoh',
    characterNamePlaceholder: 'Nama tokoh (cth. Rania)',
    characterRolePlaceholder: 'Peran / hubungan (cth. Rival kantor)',
    characterDetailsPlaceholder: 'Penampilan fisik, pakaian, sifat, cara bicara, kebiasaan, hingga motivasi tersembunyi...',
    worldRulesLabel: 'Aturan dunia / gaya penceritaan (opsional)',
    worldRulesPlaceholder: 'cth. Alur intens penuh tensi emosional, dialog tajam, status card melacak ketertarikan karakter',
    contentRatingLabel: 'Checklist mode konten cerita ini',
    safeModeOptionTitle: 'Safe Mode (Aman)',
    safeModeOptionDesc: 'Cerita drama, romansa, atau aksi tetap bersih tanpa adegan dewasa eksplisit.',
    matureOptionTitle: 'Dibuat untuk 21+ (Eksplisit)',
    matureOptionDesc: 'Membuka narasi dewasa, sensual, dan adegan eksplisit sesuai arahanmu di chat.',
    resetStoryConfirmPrefix: 'Ulang',
    resetStoryConfirmSuffix: 'kembali ke Giliran 0 dengan adegan pembuka yang benar-benar baru?',
    resetAndStartFresh: 'Reset & Mulai Ulang',
    removeCharacter: 'Hapus tokoh',
    editDetails: 'Ubah detail',
    closeLabel: 'Tutup',
    saveLabel: 'Simpan',
    generateAndStart: 'Buat Cover & Mulai Cerita',
    cancel: 'Batal',
    report: 'Laporkan',
    deleteChat: 'Hapus chat',
    confirmDeleteChat: 'Klik sekali lagi untuk hapus permanen',
    signIn: 'Masuk',
    chatProfiles: 'Profil chat',
    safeMode: 'Mode Aman',
    storyPreference: 'Preferensi cerita',
    chatDisplay: 'Tampilan chat',
    languageLabel: 'Bahasa',
    displayTheme: 'Tema tampilan',
    notice: 'Pengumuman',
    faq: 'FAQ',
    contactUs: 'Hubungi Kami',
    termsPolicies: 'Syarat & Kebijakan',
    aboutZennAi: 'Tentang zennAI',
    pickItem: 'Pilih menu di sebelah kiri untuk membukanya di sini',
    signInSignUp: 'Masuk · Daftar',
    signUpPrompt: 'Daftar untuk menikmati lebih banyak fitur & Cloud Sync.',
  },
} as const;

export type UiKey = keyof typeof UI_STRINGS.en;

export function ui(lang: string, key: UiKey): string {
  const dict = isIndonesian(lang) ? UI_STRINGS.id : UI_STRINGS.en;
  return dict[key] || UI_STRINGS.en[key];
}

const SHELF_TITLES_ID: Record<string, string> = {
  'The New Arrivals': 'Rilis Terbaru',
  'NEW & HOT': 'BARU & POPULER',
  '#Training #Survival': '#Latihan #BertahanHidup',
  'Too Many Good Choices': 'Terlalu Banyak Pilihan Menarik',
  'Everything About Taebeom Gu': 'Semua Tentang Taebeom Gu',
  'Harsh to Everyone, Soft for Me': 'Dingin ke Semua, Lembut Padaku',
  'The Steady Sellers: Always Trending': 'Favorit Sepanjang Masa',
  'The Ultimate Harem': 'Harem Terpopuler',
  'Younger but Bolder': 'Lebih Muda, Lebih Berani',
  'Off the Field, Into Your Heart': 'Dari Lapangan ke Hatimu',
  'The Hottest Guys': 'Pria Paling Memikat',
  'Whispers from the Woman Next Door': 'Bisikan Tetangga Sebelah',
  'Everyone Has a Crush on Me?': 'Semua Orang Naksir Aku?',
  '#Strategy #Fantasy': '#Strategi #Fantasi',
  'Into the Fantasy Romance': 'Masuk ke Romansa Fantasi',
  'Cinematic Stories in Every Chat': 'Cerita Sinematik di Setiap Chat',
  'Does He Feel the Same?': 'Apakah Dia Merasakan Hal yang Sama?',
  'Limited Time · Trending Spotlight': 'Waktu Terbatas · Sorotan Tren',
  'Bad Boy Club': 'Klub Cowok Nakal',
  'Editor Spotlight': 'Pilihan Editor',
};

export function localizeShelfTitle(title: string, lang: string): string {
  if (!isIndonesian(lang)) return title;
  return SHELF_TITLES_ID[title] || title;
}

const STORY_DESC_ID: Record<string, string> = {
  'Into the Apocalypse': 'Bertahan di tengah wabah zombie—pimpin tempat perlindungan terakhir sebelum kota runtuh.',
  'Castaway Island: Stranded with Three': 'Kapal pesiar tenggelam. Bertahan hidup bersama di pulau terpencil tak berpenghuni.',
  'The Heavenly Oracle, Myunghee Baek': 'Setiap bisikan ramalannya berubah menjadi takdir saat tatapan kalian bertemu.',
  'Divine Company': 'Rebut hati sang dewa di tengah romansa kantor yang menyimpan rahasia supranatural.',
  'Surviving Joseon': 'Terlahir sebagai budak, panjat tembok kasta dan intrik istana Joseon.',
  'Ryokan Crime Romance': 'Penginapan pemandian air panas bersalju tempat para lajang berbahaya saling berhadapan setiap malam.',
  'Deserted Island: Survival': 'Terdampar di pulau misterius bersama enam pendamping yang sulit ditebak.',
  'Doyoung Woo': 'Bolehkah menyukai pacar sahabatku sendiri?',
  'Heart Island': 'Kamu resmi bergabung ke acara kencan realitas penuh intrik.',
  'Ihyun Cha': 'Sahabat masa kecil yang terasa jauh lebih melindungi daripada pasangan sebenarnya.',
  'Bad Girl Signal': 'Tinggal serumah dalam acara kencan bersama tiga mantan perundung sekolah.',
  'Hanseong Choi': 'Kupikir kita cuma berteman... lalu kenapa jantungku berdebar?',
  'Villain Haven Gym': 'Gym tersembunyi yang diambil alih para pelatih nakal nan menawan.',
  "The Secret Housewives' Lounge": 'Ibu rumah tangga anggun di siang hari, namun penuh rahasia ketika malam tiba...',
  'Zombie Campus': 'Kelas tidak diliburkan—justru wabah zombie yang datang lebih dulu.',
  'Yigeon Seo': 'Sahabat masa kecil yang bersikap dingin ke semua orang kecuali padamu.',
  'Country Village Story': 'Kehidupan desa yang tenang dimulai dari hujan deras yang mendadak turun.',
  'A Drifter Becomes a Knight': 'Meniti jalan dari lorong belakang kumuh menuju kehormatan ksatria.',
  'Love on the Line': 'Pilih pasanganmu. Berbagi kamar setiap malam di bawah sorotan kamera.',
  'Taeha Seong': 'Pria nekat yang menyatakan perasaannya saat bermain Truth or Dare.',
  'Transit X Romance 2': 'Lima tahun sia-sia karena pengkhianatan? Saksikan aku melangkah pergi di depan matamu.',
  'Operation: LOVE': 'Para veteran pasukan khusus mempertaruhkan segalanya demi satu orang: kamu.',
  'I Became the Dating Show Villain': 'Saatnya memerankan tokoh antagonis untuk mencuri semua hati di acara kencan.',
  '[BL] Logan Kim': 'Mengira aku bakal mundur cuma karena kita berdua rival?',
  'The International Dorm': 'Kesalahan sistem menempatkanmu di asrama berisi penghuni dari berbagai negara.',
  'Jihoon Cha': 'Kau terlihat... sedikit berbeda dari fotomu sebelumnya.',
  'Random Weapon Battle Royale': 'Bertahan hidup dengan senjata acak yang terus berubah setiap beberapa menit.',
  '82nd Fighter Wing': 'Semua ucapanmu terdengar di radio kokpit, Chickie. Sekarang jelaskan maksudmu.',
  'Minwoo Song': 'Sahabat kakakku sendiri memaksa menjagaku malam ini?!',
  'Zaddy House': 'Pria yang menyelamatkan nyawamu adalah salah satu dari mereka.',
  'Taeho Geum': 'Anak laki-laki yang dulu bersandar padamu kini kembali sebagai pria dewasa.',
  'Love or Money': 'Pria yang mengaku mencintaimu ternyata hanya mengincar hadiah seratus ribu dolar.',
  'Game of Chicken': 'Jadilah regu terakhir yang bertahan hidup di antara seratus peserta.',
  'Geonhyuk Park': 'Ayah sahabatku salah mengenaliku di lorong gelap apartemen.',
  'Seojin Kim': 'Mungkinkah ada kesepakatan yang lebih menguntungkan selain berada di sisinya?',
  'My Plump Live-in Girlfriend': 'Haruskah menemaninya berolahraga atau justru memanjakannya dengan camilan malam?',
  'Muwon Jin': 'Atasanku terus memanggilku istrinya di hadapan para tamu.',
  'Ryokan Crime Romance 2': 'Pertemuan berbahaya di penginapan salju terpencil.',
  'Taehyuk Kwon': 'Pelanggan tetap penuh misteri yang selalu mengamatimu di kafe.',
  "Singles' Island": 'Selamat datang di Pulau Lajang. Datang untuk matahari, bertahan demi debar hati.',
  'Ihyeon Beom': 'Aku menolong musuh lama yang dulu menghancurkan hidupku di tengah hujan.',
  'Campus House': 'Acara realitas serumah bersama anak-anak satu jurusan?!',
  'Their Secret Hideout 2': 'Tiga berandalan sebaya yang hanya terpisah oleh satu dinding tipis.',
  'Jaejun Park': '"Hei tetangga sebelah, tutup tiraimu sebelum berganti baju."',
  '[BL] Hyunjae Moon': 'Berapa harga untuk menukar harga dirimu yang keras itu?',
  'Taeheon Joo': '"Sekali ini saja. Biarkan aku tinggal di balik pintu ini malam ini."',
  'Picked Up a Sly Blonde': 'Menemukan gadis licik yang sedang kabur di tengah hujan malam.',
  'My Stepbrother Beomgyu Crosses the Line': 'Ketegangan terlarang di bawah satu atap yang sama.',
  'Campus Heartthrob': 'Pesona tak terduga di balik reputasi dinginnya.',
  'Arise of the Dead': 'Menyusuri jalanan kota yang hancur bersama sekutu tangguh.',
  'Underground Idols': 'Memproduseri grup idola bawah tanah menjelang panggung final.',
  'A Killer Lives Upstairs': 'Langkah kaki di lantai atas—dan sepucuk catatan misterius di bawah pintu.',
  'The Bully vs. The Sweetheart': 'Dua kepribadian bertolak belakang tinggal satu atap bersamamu.',
};

export function localizeStoryDescription(title: string, description: string, lang: string): string {
  if (!isIndonesian(lang)) return description;
  return STORY_DESC_ID[title] || description;
}
