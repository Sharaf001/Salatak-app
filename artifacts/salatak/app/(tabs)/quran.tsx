import { Feather } from '@expo/vector-icons';
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Pressable,
  FlatList,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
  useWindowDimensions,
  Alert,
  Share,
  Animated,
  I18nManager,
  Platform,
  type LayoutChangeEvent,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import * as Haptics from 'expo-haptics';
import {
  setAudioModeAsync,
  setIsAudioActiveAsync,
  useAudioPlaylist,
  useAudioPlaylistStatus,
} from 'expo-audio';
import { useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useSurahs } from '@workspace/api-client-react';
import quranVerses from '@/data/quran-verses.json';
import quranPages from '@/data/quran-pages.json';
import { setQuranReaderActive } from '@/data/quran-reader-state';
import { getQuranPageForVerse } from '@/data/quran-verse-bookmarks';
import { useColors } from '@/hooks/useColors';
import { useSalatak } from '@/providers/SalatakProvider';

// Verse text lives in data/quran-verses.json and is generated from the
// validated Al Quran Cloud Uthmani edition by scripts/download-quran.mjs.
const QURAN_VERSES = quranVerses as Record<string, string[]>;
type QuranPageEntry = { surah: number; ayah: number; juz: number };
type QuranPageMetadata = {
  pageCount: number;
  juzCount: number;
  juzPages: number[];
  pages: Record<string, QuranPageEntry[]>;
};
const QURAN_PAGES = quranPages as QuranPageMetadata;
const MUSHAF_MIN_FONT_SIZE = 16;
const MUSHAF_MAX_FONT_SIZE = 24;
const MUSHAF_FIT_MIN_FONT_SIZE = 12;
const MUSHAF_REFERENCE_CHARACTERS = 2200;
const MUSHAF_REFERENCE_FONT_SIZE = 19;
const MUSHAF_BOTTOM_SAFETY_PX = 8;
const MUSHAF_LINE_HEIGHT_RATIO = 1.45;
const MUSHAF_PAGE_NUMBERS = Array.from({ length: QURAN_PAGES.pageCount }, (_, index) => index + 1);
const MUSHAF_PALETTES = {
  sepia: {
    background: '#F4F1E5',
    text: '#241F18',
    secondaryText: '#68756A',
    marker: '#6E8F67',
    footerBorder: '#78938D',
    footerText: '#315D59',
  },
  night: {
    background: '#171B1A',
    text: '#F2EADC',
    secondaryText: '#B4AA96',
    marker: '#B9D99B',
    footerBorder: '#45534D',
    footerText: '#C7D6C9',
  },
} as const;
const getMushafKey = (page: number) => `quran-page-${page}`;
const PLACEHOLDER_READER_VERSES = [
  'تعذر تحميل نص هذه السورة. تحقق من ملف بيانات القرآن.',
];
function versesFor(n: number): string[] {
  const list = QURAN_VERSES[String(n)];
  return list && list.length > 0 ? list : PLACEHOLDER_READER_VERSES;
}

const SURAH_INDEX = [
  { n: 1, id: 'surah-1', number: "٠١", name: "الفاتحة", english: "Al-Fatihah", verses: 7, type: "مكية", excerpt: "الْحَمْدُ لِلَّهِ رَبِّ الْعَالَمِينَ" },
  { n: 2, id: 'surah-2', number: "٠٢", name: "البقرة", english: "Al-Baqarah", verses: 286, type: "مدنية", excerpt: "الم ۝ ذَٰلِكَ الْكِتَابُ لَا رَيْبَ فِيهِ" },
  { n: 3, id: 'surah-3', number: "٠٣", name: "آل عمران", english: "Aal-e-Imran", verses: 200, type: "مدنية", excerpt: "بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ" },
  { n: 4, id: 'surah-4', number: "٠٤", name: "النساء", english: "An-Nisa", verses: 176, type: "مدنية", excerpt: "بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ" },
  { n: 5, id: 'surah-5', number: "٠٥", name: "المائدة", english: "Al-Ma'idah", verses: 120, type: "مدنية", excerpt: "بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ" },
  { n: 6, id: 'surah-6', number: "٠٦", name: "الأنعام", english: "Al-An'am", verses: 165, type: "مكية", excerpt: "بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ" },
  { n: 7, id: 'surah-7', number: "٠٧", name: "الأعراف", english: "Al-A'raf", verses: 206, type: "مكية", excerpt: "بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ" },
  { n: 8, id: 'surah-8', number: "٠٨", name: "الأنفال", english: "Al-Anfal", verses: 75, type: "مدنية", excerpt: "بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ" },
  { n: 9, id: 'surah-9', number: "٠٩", name: "التوبة", english: "At-Tawbah", verses: 129, type: "مدنية", excerpt: "بَرَاءَةٌ مِنَ اللَّهِ وَرَسُولِهِ إِلَى الَّذِينَ عَاهَدْتُمْ مِنَ الْمُشْرِكِينَ" },
  { n: 10, id: 'surah-10', number: "١٠", name: "يونس", english: "Yunus", verses: 109, type: "مكية", excerpt: "بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ" },
  { n: 11, id: 'surah-11', number: "١١", name: "هود", english: "Hud", verses: 123, type: "مكية", excerpt: "بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ" },
  { n: 12, id: 'surah-12', number: "١٢", name: "يوسف", english: "Yusuf", verses: 111, type: "مكية", excerpt: "بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ" },
  { n: 13, id: 'surah-13', number: "١٣", name: "الرعد", english: "Ar-Ra'd", verses: 43, type: "مدنية", excerpt: "بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ" },
  { n: 14, id: 'surah-14', number: "١٤", name: "إبراهيم", english: "Ibrahim", verses: 52, type: "مكية", excerpt: "بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ" },
  { n: 15, id: 'surah-15', number: "١٥", name: "الحجر", english: "Al-Hijr", verses: 99, type: "مكية", excerpt: "بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ" },
  { n: 16, id: 'surah-16', number: "١٦", name: "النحل", english: "An-Nahl", verses: 128, type: "مكية", excerpt: "بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ" },
  { n: 17, id: 'surah-17', number: "١٧", name: "الإسراء", english: "Al-Isra", verses: 111, type: "مكية", excerpt: "بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ" },
  { n: 18, id: 'surah-18', number: "١٨", name: "الكهف", english: "Al-Kahf", verses: 110, type: "مكية", excerpt: "الْحَمْدُ لِلَّهِ الَّذِي أَنْزَلَ عَلَىٰ عَبْدِهِ الْكِتَابَ" },
  { n: 19, id: 'surah-19', number: "١٩", name: "مريم", english: "Maryam", verses: 98, type: "مكية", excerpt: "بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ" },
  { n: 20, id: 'surah-20', number: "٢٠", name: "طه", english: "Taha", verses: 135, type: "مكية", excerpt: "بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ" },
  { n: 21, id: 'surah-21', number: "٢١", name: "الأنبياء", english: "Al-Anbiya", verses: 112, type: "مكية", excerpt: "بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ" },
  { n: 22, id: 'surah-22', number: "٢٢", name: "الحج", english: "Al-Hajj", verses: 78, type: "مدنية", excerpt: "بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ" },
  { n: 23, id: 'surah-23', number: "٢٣", name: "المؤمنون", english: "Al-Mu'minun", verses: 118, type: "مكية", excerpt: "بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ" },
  { n: 24, id: 'surah-24', number: "٢٤", name: "النور", english: "An-Nur", verses: 64, type: "مدنية", excerpt: "بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ" },
  { n: 25, id: 'surah-25', number: "٢٥", name: "الفرقان", english: "Al-Furqan", verses: 77, type: "مكية", excerpt: "بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ" },
  { n: 26, id: 'surah-26', number: "٢٦", name: "الشعراء", english: "Ash-Shu'ara", verses: 227, type: "مكية", excerpt: "بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ" },
  { n: 27, id: 'surah-27', number: "٢٧", name: "النمل", english: "An-Naml", verses: 93, type: "مكية", excerpt: "بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ" },
  { n: 28, id: 'surah-28', number: "٢٨", name: "القصص", english: "Al-Qasas", verses: 88, type: "مكية", excerpt: "بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ" },
  { n: 29, id: 'surah-29', number: "٢٩", name: "العنكبوت", english: "Al-Ankabut", verses: 69, type: "مكية", excerpt: "بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ" },
  { n: 30, id: 'surah-30', number: "٣٠", name: "الروم", english: "Ar-Rum", verses: 60, type: "مكية", excerpt: "بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ" },
  { n: 31, id: 'surah-31', number: "٣١", name: "لقمان", english: "Luqman", verses: 34, type: "مكية", excerpt: "بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ" },
  { n: 32, id: 'surah-32', number: "٣٢", name: "السجدة", english: "As-Sajdah", verses: 30, type: "مكية", excerpt: "بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ" },
  { n: 33, id: 'surah-33', number: "٣٣", name: "الأحزاب", english: "Al-Ahzab", verses: 73, type: "مدنية", excerpt: "بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ" },
  { n: 34, id: 'surah-34', number: "٣٤", name: "سبأ", english: "Saba", verses: 54, type: "مكية", excerpt: "بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ" },
  { n: 35, id: 'surah-35', number: "٣٥", name: "فاطر", english: "Fatir", verses: 45, type: "مكية", excerpt: "بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ" },
  { n: 36, id: 'surah-36', number: "٣٦", name: "يس", english: "Ya-Sin", verses: 83, type: "مكية", excerpt: "يس ۝ وَالْقُرْآنِ الْحَكِيمِ" },
  { n: 37, id: 'surah-37', number: "٣٧", name: "الصافات", english: "As-Saffat", verses: 182, type: "مكية", excerpt: "بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ" },
  { n: 38, id: 'surah-38', number: "٣٨", name: "ص", english: "Sad", verses: 88, type: "مكية", excerpt: "بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ" },
  { n: 39, id: 'surah-39', number: "٣٩", name: "الزمر", english: "Az-Zumar", verses: 75, type: "مكية", excerpt: "بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ" },
  { n: 40, id: 'surah-40', number: "٤٠", name: "غافر", english: "Ghafir", verses: 85, type: "مكية", excerpt: "بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ" },
  { n: 41, id: 'surah-41', number: "٤١", name: "فصلت", english: "Fussilat", verses: 54, type: "مكية", excerpt: "بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ" },
  { n: 42, id: 'surah-42', number: "٤٢", name: "الشورى", english: "Ash-Shura", verses: 53, type: "مكية", excerpt: "بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ" },
  { n: 43, id: 'surah-43', number: "٤٣", name: "الزخرف", english: "Az-Zukhruf", verses: 89, type: "مكية", excerpt: "بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ" },
  { n: 44, id: 'surah-44', number: "٤٤", name: "الدخان", english: "Ad-Dukhan", verses: 59, type: "مكية", excerpt: "بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ" },
  { n: 45, id: 'surah-45', number: "٤٥", name: "الجاثية", english: "Al-Jathiyah", verses: 37, type: "مكية", excerpt: "بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ" },
  { n: 46, id: 'surah-46', number: "٤٦", name: "الأحقاف", english: "Al-Ahqaf", verses: 35, type: "مكية", excerpt: "بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ" },
  { n: 47, id: 'surah-47', number: "٤٧", name: "محمد", english: "Muhammad", verses: 38, type: "مدنية", excerpt: "بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ" },
  { n: 48, id: 'surah-48', number: "٤٨", name: "الفتح", english: "Al-Fath", verses: 29, type: "مدنية", excerpt: "بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ" },
  { n: 49, id: 'surah-49', number: "٤٩", name: "الحجرات", english: "Al-Hujurat", verses: 18, type: "مدنية", excerpt: "بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ" },
  { n: 50, id: 'surah-50', number: "٥٠", name: "ق", english: "Qaf", verses: 45, type: "مكية", excerpt: "بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ" },
  { n: 51, id: 'surah-51', number: "٥١", name: "الذاريات", english: "Adh-Dhariyat", verses: 60, type: "مكية", excerpt: "بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ" },
  { n: 52, id: 'surah-52', number: "٥٢", name: "الطور", english: "At-Tur", verses: 49, type: "مكية", excerpt: "بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ" },
  { n: 53, id: 'surah-53', number: "٥٣", name: "النجم", english: "An-Najm", verses: 62, type: "مكية", excerpt: "بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ" },
  { n: 54, id: 'surah-54', number: "٥٤", name: "القمر", english: "Al-Qamar", verses: 55, type: "مكية", excerpt: "بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ" },
  { n: 55, id: 'surah-55', number: "٥٥", name: "الرحمن", english: "Ar-Rahman", verses: 78, type: "مدنية", excerpt: "الرَّحْمَٰنُ ۝ عَلَّمَ الْقُرْآنَ" },
  { n: 56, id: 'surah-56', number: "٥٦", name: "الواقعة", english: "Al-Waqi'ah", verses: 96, type: "مكية", excerpt: "بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ" },
  { n: 57, id: 'surah-57', number: "٥٧", name: "الحديد", english: "Al-Hadid", verses: 29, type: "مدنية", excerpt: "بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ" },
  { n: 58, id: 'surah-58', number: "٥٨", name: "المجادلة", english: "Al-Mujadila", verses: 22, type: "مدنية", excerpt: "بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ" },
  { n: 59, id: 'surah-59', number: "٥٩", name: "الحشر", english: "Al-Hashr", verses: 24, type: "مدنية", excerpt: "بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ" },
  { n: 60, id: 'surah-60', number: "٦٠", name: "الممتحنة", english: "Al-Mumtahanah", verses: 13, type: "مدنية", excerpt: "بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ" },
  { n: 61, id: 'surah-61', number: "٦١", name: "الصف", english: "As-Saff", verses: 14, type: "مدنية", excerpt: "بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ" },
  { n: 62, id: 'surah-62', number: "٦٢", name: "الجمعة", english: "Al-Jumu'ah", verses: 11, type: "مدنية", excerpt: "بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ" },
  { n: 63, id: 'surah-63', number: "٦٣", name: "المنافقون", english: "Al-Munafiqun", verses: 11, type: "مدنية", excerpt: "بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ" },
  { n: 64, id: 'surah-64', number: "٦٤", name: "التغابن", english: "At-Taghabun", verses: 18, type: "مدنية", excerpt: "بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ" },
  { n: 65, id: 'surah-65', number: "٦٥", name: "الطلاق", english: "At-Talaq", verses: 12, type: "مدنية", excerpt: "بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ" },
  { n: 66, id: 'surah-66', number: "٦٦", name: "التحريم", english: "At-Tahrim", verses: 12, type: "مدنية", excerpt: "بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ" },
  { n: 67, id: 'surah-67', number: "٦٧", name: "الملك", english: "Al-Mulk", verses: 30, type: "مكية", excerpt: "تَبَارَكَ الَّذِي بِيَدِهِ الْمُلْكُ" },
  { n: 68, id: 'surah-68', number: "٦٨", name: "القلم", english: "Al-Qalam", verses: 52, type: "مكية", excerpt: "بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ" },
  { n: 69, id: 'surah-69', number: "٦٩", name: "الحاقة", english: "Al-Haqqah", verses: 52, type: "مكية", excerpt: "بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ" },
  { n: 70, id: 'surah-70', number: "٧٠", name: "المعارج", english: "Al-Ma'arij", verses: 44, type: "مكية", excerpt: "بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ" },
  { n: 71, id: 'surah-71', number: "٧١", name: "نوح", english: "Nuh", verses: 28, type: "مكية", excerpt: "بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ" },
  { n: 72, id: 'surah-72', number: "٧٢", name: "الجن", english: "Al-Jinn", verses: 28, type: "مكية", excerpt: "بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ" },
  { n: 73, id: 'surah-73', number: "٧٣", name: "المزمل", english: "Al-Muzzammil", verses: 20, type: "مكية", excerpt: "بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ" },
  { n: 74, id: 'surah-74', number: "٧٤", name: "المدثر", english: "Al-Muddaththir", verses: 56, type: "مكية", excerpt: "بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ" },
  { n: 75, id: 'surah-75', number: "٧٥", name: "القيامة", english: "Al-Qiyamah", verses: 40, type: "مكية", excerpt: "بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ" },
  { n: 76, id: 'surah-76', number: "٧٦", name: "الإنسان", english: "Al-Insan", verses: 31, type: "مدنية", excerpt: "بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ" },
  { n: 77, id: 'surah-77', number: "٧٧", name: "المرسلات", english: "Al-Mursalat", verses: 50, type: "مكية", excerpt: "بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ" },
  { n: 78, id: 'surah-78', number: "٧٨", name: "النبأ", english: "An-Naba", verses: 40, type: "مكية", excerpt: "بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ" },
  { n: 79, id: 'surah-79', number: "٧٩", name: "النازعات", english: "An-Nazi'at", verses: 46, type: "مكية", excerpt: "بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ" },
  { n: 80, id: 'surah-80', number: "٨٠", name: "عبس", english: "Abasa", verses: 42, type: "مكية", excerpt: "بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ" },
  { n: 81, id: 'surah-81', number: "٨١", name: "التكوير", english: "At-Takwir", verses: 29, type: "مكية", excerpt: "بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ" },
  { n: 82, id: 'surah-82', number: "٨٢", name: "الإنفطار", english: "Al-Infitar", verses: 19, type: "مكية", excerpt: "بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ" },
  { n: 83, id: 'surah-83', number: "٨٣", name: "المطففين", english: "Al-Mutaffifin", verses: 36, type: "مكية", excerpt: "بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ" },
  { n: 84, id: 'surah-84', number: "٨٤", name: "الإنشقاق", english: "Al-Inshiqaq", verses: 25, type: "مكية", excerpt: "بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ" },
  { n: 85, id: 'surah-85', number: "٨٥", name: "البروج", english: "Al-Buruj", verses: 22, type: "مكية", excerpt: "بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ" },
  { n: 86, id: 'surah-86', number: "٨٦", name: "الطارق", english: "At-Tariq", verses: 17, type: "مكية", excerpt: "بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ" },
  { n: 87, id: 'surah-87', number: "٨٧", name: "الأعلى", english: "Al-A'la", verses: 19, type: "مكية", excerpt: "بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ" },
  { n: 88, id: 'surah-88', number: "٨٨", name: "الغاشية", english: "Al-Ghashiyah", verses: 26, type: "مكية", excerpt: "بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ" },
  { n: 89, id: 'surah-89', number: "٨٩", name: "الفجر", english: "Al-Fajr", verses: 30, type: "مكية", excerpt: "بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ" },
  { n: 90, id: 'surah-90', number: "٩٠", name: "البلد", english: "Al-Balad", verses: 20, type: "مكية", excerpt: "بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ" },
  { n: 91, id: 'surah-91', number: "٩١", name: "الشمس", english: "Ash-Shams", verses: 15, type: "مكية", excerpt: "بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ" },
  { n: 92, id: 'surah-92', number: "٩٢", name: "الليل", english: "Al-Layl", verses: 21, type: "مكية", excerpt: "بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ" },
  { n: 93, id: 'surah-93', number: "٩٣", name: "الضحى", english: "Ad-Duha", verses: 11, type: "مكية", excerpt: "بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ" },
  { n: 94, id: 'surah-94', number: "٩٤", name: "الشرح", english: "Ash-Sharh", verses: 8, type: "مكية", excerpt: "بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ" },
  { n: 95, id: 'surah-95', number: "٩٥", name: "التين", english: "At-Tin", verses: 8, type: "مكية", excerpt: "بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ" },
  { n: 96, id: 'surah-96', number: "٩٦", name: "العلق", english: "Al-Alaq", verses: 19, type: "مكية", excerpt: "بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ" },
  { n: 97, id: 'surah-97', number: "٩٧", name: "القدر", english: "Al-Qadr", verses: 5, type: "مكية", excerpt: "بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ" },
  { n: 98, id: 'surah-98', number: "٩٨", name: "البينة", english: "Al-Bayyinah", verses: 8, type: "مدنية", excerpt: "بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ" },
  { n: 99, id: 'surah-99', number: "٩٩", name: "الزلزلة", english: "Az-Zalzalah", verses: 8, type: "مدنية", excerpt: "بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ" },
  { n: 100, id: 'surah-100', number: "١٠٠", name: "العاديات", english: "Al-Adiyat", verses: 11, type: "مكية", excerpt: "بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ" },
  { n: 101, id: 'surah-101', number: "١٠١", name: "القارعة", english: "Al-Qari'ah", verses: 11, type: "مكية", excerpt: "بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ" },
  { n: 102, id: 'surah-102', number: "١٠٢", name: "التكاثر", english: "At-Takathur", verses: 8, type: "مكية", excerpt: "بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ" },
  { n: 103, id: 'surah-103', number: "١٠٣", name: "العصر", english: "Al-Asr", verses: 3, type: "مكية", excerpt: "وَالْعَصْرِ" },
  { n: 104, id: 'surah-104', number: "١٠٤", name: "الهمزة", english: "Al-Humazah", verses: 9, type: "مكية", excerpt: "بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ" },
  { n: 105, id: 'surah-105', number: "١٠٥", name: "الفيل", english: "Al-Fil", verses: 5, type: "مكية", excerpt: "بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ" },
  { n: 106, id: 'surah-106', number: "١٠٦", name: "قريش", english: "Quraysh", verses: 4, type: "مكية", excerpt: "لِإِيلَافِ قُرَيْشٍ" },
  { n: 107, id: 'surah-107', number: "١٠٧", name: "الماعون", english: "Al-Ma'un", verses: 7, type: "مكية", excerpt: "بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ" },
  { n: 108, id: 'surah-108', number: "١٠٨", name: "الكوثر", english: "Al-Kawthar", verses: 3, type: "مكية", excerpt: "إِنَّا أَعْطَيْنَاكَ الْكَوْثَرَ" },
  { n: 109, id: 'surah-109', number: "١٠٩", name: "الكافرون", english: "Al-Kafirun", verses: 6, type: "مكية", excerpt: "بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ" },
  { n: 110, id: 'surah-110', number: "١١٠", name: "النصر", english: "An-Nasr", verses: 3, type: "مدنية", excerpt: "إِذَا جَاءَ نَصْرُ اللَّهِ وَالْفَتْحُ" },
  { n: 111, id: 'surah-111', number: "١١١", name: "المسد", english: "Al-Masad", verses: 5, type: "مكية", excerpt: "بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ" },
  { n: 112, id: 'surah-112', number: "١١٢", name: "الإخلاص", english: "Al-Ikhlas", verses: 4, type: "مكية", excerpt: "قُلْ هُوَ اللَّهُ أَحَدٌ" },
  { n: 113, id: 'surah-113', number: "١١٣", name: "الفلق", english: "Al-Falaq", verses: 5, type: "مكية", excerpt: "قُلْ أَعُوذُ بِرَبِّ الْفَلَقِ" },
  { n: 114, id: 'surah-114', number: "١١٤", name: "الناس", english: "An-Nas", verses: 6, type: "مكية", excerpt: "قُلْ أَعُوذُ بِرَبِّ النَّاسِ" },
];

// --- Reader preparation -----------------------------------------------------
// Bismillah is shown once as a header for every surah except Al-Fatiha (where it
// is verse 1) and At-Tawbah (which has none). Some data sources glue it onto
// verse 1 or add it as its own entry, so we strip any copy first and then
// number the real verses from 1.
const BASMALA_TEXT = 'بِسْمِ ٱللَّهِ ٱلرَّحْمَٰنِ ٱلرَّحِيمِ';
const BASMALA_WORDS = ['بسم', 'الله', 'الرحمن', 'الرحيم'];
function plainArabic(word: string): string {
  return word
    .replace(/[\u0640\u064B-\u065F\u0670\u06D6-\u06ED\u08D3-\u08FF]/g, '')
    .replace(/[ٱأإآ]/g, 'ا')
    .replace(/[یى]/g, 'ي');
}
function normalizeArabicForSearch(word: string): string {
  return plainArabic(word).replace(/[اٱأإآءؤئ]/g, '');
}
const READER_VIEWABILITY_CONFIG = { itemVisiblePercentThreshold: 60 };
function prepareReader(n: number, raw: string[]): { bismillah: boolean; verses: string[] } {
  if (n === 1 || raw === PLACEHOLDER_READER_VERSES || raw.length === 0) {
    return { bismillah: false, verses: raw };
  }
  const verses = raw.slice();
  const words = verses[0].trim().split(/\s+/);
  const startsWithBasmala = BASMALA_WORDS.every((w, i) => words[i] !== undefined && plainArabic(words[i]) === w);
  if (startsWithBasmala) {
    const rest = words.slice(4).join(' ').trim();
    if (rest) verses[0] = rest;
    else verses.shift();
  }
  return { bismillah: n !== 9, verses };
}

function toArabicDigits(value: number): string {
  return String(value).replace(/\d/g, (digit) => '٠١٢٣٤٥٦٧٨٩'[Number(digit)]);
}

function globalAyahNumber(surah: number, ayah: number): number {
  let total = 0;
  for (let surahNumber = 1; surahNumber < surah; surahNumber += 1) {
    total += QURAN_VERSES[String(surahNumber)]?.length ?? 0;
  }
  return total + ayah;
}

function stripBasmalaPrefix(text: string): string {
  const words = text.trim().split(/\s+/);
  const rest = words.slice(4).join(' ').trim();
  return rest || text;
}

type MushafPageViewProps = {
  page: number;
  entries: QuranPageEntry[];
  pageCount: number;
  width: number;
  height: number;
  surahs: Array<{ id: string; name: string }>;
  preferredTextSize: number;
  theme: keyof typeof MUSHAF_PALETTES;
  scrollX: Animated.Value;
  onVersePress: (surahNumber: number, ayahNumber: number, verse: string) => void;
};

const MushafPageView = React.memo(function MushafPageView({
  page,
  entries,
  pageCount,
  width,
  height,
  surahs,
  preferredTextSize,
  theme,
  scrollX,
  onVersePress,
}: MushafPageViewProps) {
  const colors = useColors();
  const palette = MUSHAF_PALETTES[theme];
  const pageCharacterCount = entries.reduce(
    (total, entry) => total + (QURAN_VERSES[String(entry.surah)]?.[entry.ayah - 1]?.length ?? 0),
    0,
  );
  const densityFontSize = Math.round(
    MUSHAF_REFERENCE_FONT_SIZE * Math.sqrt(MUSHAF_REFERENCE_CHARACTERS / Math.max(pageCharacterCount, 1)),
  );
  const baseFontSize = page === 1
    ? Math.max(22, Math.min(28, preferredTextSize + 4))
    : page === 2
      ? Math.max(18, Math.min(22, preferredTextSize - 2))
      : Math.max(
        MUSHAF_MIN_FONT_SIZE,
        Math.min(MUSHAF_MAX_FONT_SIZE, preferredTextSize + 2, densityFontSize),
      );
  const fitKey = `${page}:${width}:${height}:${preferredTextSize}`;
  const [fitResult, setFitResult] = useState<{ key: string; fontSize: number } | null>(null);
  const fontSize = fitResult?.key === fitKey ? fitResult.fontSize : baseFontSize;
  const fontSizeRef = useRef(fontSize);
  fontSizeRef.current = fontSize;
  const measurementsRef = useRef({
    key: fitKey,
    availableHeight: 0,
    contentHeight: 0,
    attempts: 0,
  });
  if (measurementsRef.current.key !== fitKey) {
    measurementsRef.current = { key: fitKey, availableHeight: 0, contentHeight: 0, attempts: 0 };
  }
  const fitTextToAvailableHeight = useCallback(() => {
    const measurements = measurementsRef.current;
    if (
      page === 1 ||
      measurements.attempts >= 2 ||
      measurements.availableHeight <= 0 ||
      measurements.contentHeight <= measurements.availableHeight - MUSHAF_BOTTOM_SAFETY_PX
    ) return;

    const currentFontSize = fontSizeRef.current;
    const usableHeight = Math.max(1, measurements.availableHeight - MUSHAF_BOTTOM_SAFETY_PX);
    const scaledFontSize = Math.floor(
      currentFontSize * Math.sqrt(usableHeight / measurements.contentHeight) * 0.98,
    );
    const nextFontSize = Math.max(
      MUSHAF_FIT_MIN_FONT_SIZE,
      Math.min(currentFontSize - 1, scaledFontSize),
    );
    if (nextFontSize >= currentFontSize) return;

    measurements.attempts += 1;
    setFitResult({ key: fitKey, fontSize: nextFontSize });
  }, [fitKey, page]);
  const onTextAreaLayout = useCallback((event: LayoutChangeEvent) => {
    if (measurementsRef.current.key !== fitKey) return;
    measurementsRef.current.availableHeight = event.nativeEvent.layout.height;
    fitTextToAvailableHeight();
  }, [fitKey, fitTextToAvailableHeight]);
  const onTextContentLayout = useCallback((event: LayoutChangeEvent) => {
    if (measurementsRef.current.key !== fitKey) return;
    measurementsRef.current.contentHeight = event.nativeEvent.layout.height;
    fitTextToAvailableHeight();
  }, [fitKey, fitTextToAvailableHeight]);
  const lineHeight = Math.round(fontSize * MUSHAF_LINE_HEIGHT_RATIO);
  const pageRotation = scrollX.interpolate({
    inputRange: [(page - 2) * width, (page - 1) * width, page * width],
    outputRange: ['12deg', '0deg', '-12deg'],
    extrapolate: 'clamp',
  });
  const pageScale = scrollX.interpolate({
    inputRange: [(page - 2) * width, (page - 1) * width, page * width],
    outputRange: [0.975, 1, 0.975],
    extrapolate: 'clamp',
  });
  const pageOpacity = scrollX.interpolate({
    inputRange: [(page - 2) * width, (page - 1) * width, page * width],
    outputRange: [0.84, 1, 0.84],
    extrapolate: 'clamp',
  });
  const segments = useMemo(() => {
    const result: QuranPageEntry[][] = [];
    entries.forEach((entry) => {
      const last = result[result.length - 1];
      if (last && last[0].surah === entry.surah) last.push(entry);
      else result.push([entry]);
    });
    return result;
  }, [entries]);

  const juz = entries[0]?.juz ?? 1;
  const nextPageFirstEntry = page < pageCount
    ? QURAN_PAGES.pages[String(page + 1)]?.[0]
    : undefined;
  const nextSurah = nextPageFirstEntry?.ayah === 1
    ? surahs.find((surah) => Number(surah.id.replace('surah-', '')) === nextPageFirstEntry.surah)
    : undefined;
  return (
    <Animated.View
      style={[
        styles.mushafPage,
        {
          width: width - 24,
          height,
          marginHorizontal: 12,
          backgroundColor: palette.background,
          borderWidth: 0,
          opacity: pageOpacity,
          transform: [{ perspective: 1200 }, { rotateY: pageRotation }, { scale: pageScale }],
        },
      ]}
    >
      <View style={[styles.mushafPageMeta, { borderBottomColor: colors.border }]}>
        <Text style={[styles.mushafMetaText, { color: palette.marker }]}>الجزء {toArabicDigits(juz)}</Text>
        <Text style={[styles.mushafMetaText, { color: palette.secondaryText }]}>صفحة {toArabicDigits(page)} / {toArabicDigits(pageCount)}</Text>
      </View>
      <View style={styles.mushafTextArea} onLayout={onTextAreaLayout}>
        <View
          style={page === 1 ? styles.mushafOpeningContent : undefined}
          onLayout={onTextContentLayout}
        >
          {segments.map((segment, segmentIndex) => {
            const surahNumber = segment[0].surah;
            const surah = surahs.find((item) => Number(item.id.replace('surah-', '')) === surahNumber);
            const startsSurah = segment[0].ayah === 1;
            return (
              <View key={`${page}-${surahNumber}-${segmentIndex}`}>
                {startsSurah ? (
                  <View style={styles.surahBanner}>
                    <Text style={[styles.surahBannerText, { color: palette.text }]}>{surah?.name ?? ''}</Text>
                  </View>
                ) : null}
                {startsSurah && surahNumber !== 9 && surahNumber !== 1 ? (
                  <Text style={[styles.basmalaOnPage, { color: palette.text }]}>{BASMALA_TEXT}</Text>
                ) : null}
                <Text
                  style={[
                    styles.mushafText,
                    page === 1 ? styles.mushafOpeningText : undefined,
                    {
                      color: palette.text,
                      fontSize,
                      lineHeight,
                    },
                  ]}
                >
                  {segment.map((entry, verseIndex) => {
                    let verse = QURAN_VERSES[String(surahNumber)]?.[entry.ayah - 1] ?? '';
                    if (entry.ayah === 1 && surahNumber !== 9 && surahNumber !== 1) {
                      verse = stripBasmalaPrefix(verse);
                    }
                    return (
                      <Text
                        key={`${surahNumber}:${entry.ayah}`}
                        onPress={() => onVersePress(surahNumber, entry.ayah, verse)}
                        style={{ color: palette.text }}
                      >
                        {verse.trim()} <Text style={{ color: palette.marker, fontWeight: '700' }}>﴿{toArabicDigits(entry.ayah)}﴾</Text>
                        {verseIndex < segment.length - 1 ? '  ' : ''}
                      </Text>
                    );
                  })}
                </Text>
              </View>
            );
          })}
        </View>
      </View>
      {nextSurah ? (
        <View style={[styles.mushafSurahFooter, { borderTopColor: palette.footerBorder }]}>
          <Text style={[styles.mushafSurahFooterText, { color: palette.footerText }]}>سورة {nextSurah.name}</Text>
        </View>
      ) : null}
    </Animated.View>
  );
});

export default function QuranScreen() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const { toggleBookmark, isBookmarked, lastReadSurah, lastReadVerse, setLastReadSurah, setLastReadVerse, quranTextSize } = useSalatak();
  const { surah: requestedSurah, ayah: requestedAyah } = useLocalSearchParams<{ surah?: string; ayah?: string }>();
  const [query, setQuery] = useState('');
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [currentPage, setCurrentPage] = useState(1);
  const [mushafTheme, setMushafTheme] = useState<keyof typeof MUSHAF_PALETTES>('sepia');
  const [readerHeight, setReaderHeight] = useState(0);
  const readerListRef = useRef<FlatList<number>>(null);
  const pendingPageRef = useRef<number | null>(null);
  const readerScrollX = useRef(new Animated.Value(0)).current;
  const { width: windowWidth } = useWindowDimensions();
  const onMushafScroll = useMemo(() => Animated.event(
    [{ nativeEvent: { contentOffset: { x: readerScrollX } } }],
    { useNativeDriver: Platform.OS !== 'web' },
  ), [readerScrollX]);
  const onReaderLayout = useCallback((event: LayoutChangeEvent) => {
    setReaderHeight(event.nativeEvent.layout.height);
  }, []);
  const saveVerseTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const setLastReadVerseRef = useRef(setLastReadVerse);
  setLastReadVerseRef.current = setLastReadVerse;
  const setLastReadSurahRef = useRef(setLastReadSurah);
  setLastReadSurahRef.current = setLastReadSurah;
  const isBookmarkedRef = useRef(isBookmarked);
  isBookmarkedRef.current = isBookmarked;
  const toggleBookmarkRef = useRef(toggleBookmark);
  toggleBookmarkRef.current = toggleBookmark;
  const { data } = useSurahs();
  const surahs = useMemo(() => {
    const items = Array.isArray(data) && data.length > 0
      ? data.map((s) => ({
          id: s.slug,
          number: s.number,
          name: s.name,
          english: s.english,
          verses: s.verseCount,
          type: s.revelationType,
          excerpt: s.excerpt,
          readerVerses: versesFor(Number(s.slug.replace('surah-', ''))),
        }))
      : SURAH_INDEX.map((s) => ({ ...s, readerVerses: versesFor(s.n) }));

    return items.map((surah) => ({
      ...surah,
      searchText: normalizeArabicForSearch(`${surah.name} ${surah.english} ${surah.excerpt} ${surah.readerVerses.join(' ')}`).toLowerCase(),
      normalizedVerses: surah.readerVerses.map((text) => normalizeArabicForSearch(text).toLowerCase()),
    }));
  }, [data]);
  const surahsRef = useRef(surahs);
  surahsRef.current = surahs;
  const filtered = useMemo(
    () => {
      const needle = normalizeArabicForSearch(query.trim()).toLowerCase();
      return surahs
        .filter((surah) => !needle || surah.searchText.includes(needle))
        .map((surah) => ({
          ...surah,
          matchingVerses: needle
            ? surah.readerVerses
              .map((text, index) => ({ text, index, normalizedText: surah.normalizedVerses[index] }))
              .filter(({ normalizedText }) => normalizedText.includes(needle))
            : [],
        }));
    },
    [query, surahs],
  );
  const selected = surahs.find((surah) => surah.id === selectedId);
  useFocusEffect(useCallback(() => {
    setQuranReaderActive(Boolean(selectedId));
    return () => setQuranReaderActive(false);
  }, [selectedId]));
  useEffect(() => {
    if (typeof requestedSurah === 'string' && surahs.some((surah) => surah.id === requestedSurah)) {
      setSelectedId(requestedSurah);
    }
  }, [requestedSurah, surahs]);
  useEffect(() => {
    if (!selectedId) return;
    const resumeVerse = selectedId === lastReadSurah ? lastReadVerse : 0;
    if (selectedId !== lastReadSurah) setLastReadSurah(selectedId);
    pendingPageRef.current = null;
    const surahNumber = Number(selectedId.replace('surah-', ''));
    const firstPage = Object.keys(QURAN_PAGES.pages)
      .map(Number)
      .find((page) => QURAN_PAGES.pages[String(page)].some((entry) => entry.surah === surahNumber));
    let targetPage = firstPage ?? 1;
    const requestedAyahNumber = Number(requestedAyah);
    if (Number.isInteger(requestedAyahNumber) && requestedAyahNumber > 0) {
      const requestedPage = getQuranPageForVerse(surahNumber, requestedAyahNumber);
      if (requestedPage) targetPage = requestedPage;
    } else if (resumeVerse > 0) {
      const resumePage = Object.keys(QURAN_PAGES.pages)
        .map(Number)
        .find((page) => QURAN_PAGES.pages[String(page)].some((entry) =>
          entry.surah === surahNumber && entry.ayah - 1 === resumeVerse,
        ));
      if (resumePage) targetPage = resumePage;
    }
    setCurrentPage(targetPage);
    requestAnimationFrame(() => {
      readerListRef.current?.scrollToIndex({ index: targetPage - 1, animated: false });
    });
  }, [requestedAyah, selectedId]);
  const onViewableItemsChanged = useCallback(({ viewableItems }: {
    viewableItems: Array<{ index?: number | null; item?: number }>;
    changed: Array<{ index?: number | null }>;
  }) => {
    const firstVisible = viewableItems[0]?.index;
    const firstPage = viewableItems[0]?.item;
    if (typeof firstVisible !== 'number' || typeof firstPage !== 'number') return;
    if (saveVerseTimeoutRef.current) clearTimeout(saveVerseTimeoutRef.current);
    saveVerseTimeoutRef.current = setTimeout(() => {
      const pageNumber = firstPage;
      if (pendingPageRef.current === pageNumber) pendingPageRef.current = null;
      setCurrentPage(pageNumber);
      const entries = QURAN_PAGES.pages[String(pageNumber)] ?? [];
      const firstEntry = entries[0];
      if (firstEntry) {
        setLastReadSurahRef.current(`surah-${firstEntry.surah}`);
        setLastReadVerseRef.current(firstEntry.ayah - 1);
      }
    }, 250);
  }, []);
  useEffect(() => () => {
    if (saveVerseTimeoutRef.current) clearTimeout(saveVerseTimeoutRef.current);
  }, []);
  const pageAudioSources = useMemo(
    () => (QURAN_PAGES.pages[String(currentPage)] ?? []).map((entry) => ({
      uri: `https://cdn.islamic.network/quran/audio/128/ar.alafasy/${globalAyahNumber(entry.surah, entry.ayah)}.mp3`,
      name: `صفحة ${toArabicDigits(currentPage)} · آية ${toArabicDigits(entry.ayah)}`,
    })),
    [currentPage],
  );
  const [audioRequested, setAudioRequested] = useState(false);
  const audioPlaylist = useAudioPlaylist({
    sources: pageAudioSources,
    loop: 'none',
    updateInterval: 250,
  });
  const audioStatus = useAudioPlaylistStatus(audioPlaylist);
  const audioLoading = audioRequested && !audioStatus.playing && (audioStatus.isBuffering || !audioStatus.isLoaded);
  useEffect(() => {
    if (!selectedId) {
      audioPlaylist.pause();
      setAudioRequested(false);
    }
  }, [selectedId, audioPlaylist]);
  useFocusEffect(useCallback(() => () => {
    audioPlaylist.pause();
  }, [audioPlaylist]));
  useEffect(() => {
    setAudioRequested(false);
  }, [currentPage]);
  const playRecitation = async () => {
    setAudioRequested(true);
    try {
      await setAudioModeAsync({
        playsInSilentMode: true,
        allowsRecording: false,
        shouldPlayInBackground: true,
        interruptionMode: 'doNotMix',
      });
      await setIsAudioActiveAsync(true);
      audioPlaylist.play();
    } catch (error) {
      setAudioRequested(false);
      console.warn('Quran audio playback failed:', error);
    }
  };
  const currentPageEntries = QURAN_PAGES.pages[String(currentPage)] ?? [];
  const currentPageSurahNumber = currentPageEntries[0]?.surah;
  const currentPageSurah = surahs.find((item) => Number(item.id.replace('surah-', '')) === currentPageSurahNumber);
  const navigateToPage = (direction: -1 | 1) => {
    const currentTarget = pendingPageRef.current ?? currentPage;
    const target = Math.max(1, Math.min(QURAN_PAGES.pageCount, currentTarget + direction));
    if (target === currentTarget) return;
    pendingPageRef.current = target;
    readerListRef.current?.scrollToIndex({ index: target - 1, animated: true });
  };
  const onMushafScrollBeginDrag = useCallback(() => {
    pendingPageRef.current = null;
  }, []);
  const openVerseActions = useCallback((surahNumber: number, ayahNumber: number, verse: string) => {
    const key = `quran-verse-${surahNumber}:${ayahNumber}`;
    const surahName = surahsRef.current.find((item) => Number(item.id.replace('surah-', '')) === surahNumber)?.name ?? '';
    const bookmarked = isBookmarkedRef.current(key);
    Alert.alert(
      `سورة ${surahName} · آية ${toArabicDigits(ayahNumber)}`,
      verse,
      [
        { text: bookmarked ? 'إزالة العلامة' : 'حفظ الآية', onPress: () => toggleBookmarkRef.current(key) },
        { text: 'مشاركة الآية', onPress: () => void Share.share({ message: `${verse}\n— سورة ${surahName}، الآية ${toArabicDigits(ayahNumber)}\nصلاتك` }) },
        { text: 'إلغاء', style: 'cancel' },
      ],
    );
  }, []);
  const renderMushafPage = useCallback(({ item: page }: { item: number }) => (
    <MushafPageView
      page={page}
      entries={QURAN_PAGES.pages[String(page)] ?? []}
      pageCount={QURAN_PAGES.pageCount}
      width={windowWidth}
      height={Math.max(readerHeight - 24, 360)}
      surahs={surahs}
      preferredTextSize={quranTextSize}
      theme={mushafTheme}
      scrollX={readerScrollX}
      onVersePress={openVerseActions}
    />
  ), [mushafTheme, openVerseActions, quranTextSize, readerHeight, readerScrollX, surahs, windowWidth]);
  const getMushafItemLayout = useCallback((_data: Readonly<ArrayLike<number>> | undefined, index: number) => ({
    length: windowWidth,
    offset: index * windowWidth,
    index,
  }), [windowWidth]);
  const onMushafScrollToIndexFailed = useCallback(({
    index,
    averageItemLength,
  }: { index: number; averageItemLength: number }) => {
    readerListRef.current?.scrollToOffset({ offset: index * averageItemLength, animated: false });
    setTimeout(() => readerListRef.current?.scrollToIndex({ index, animated: false }), 50);
  }, []);
  const mushafContentContainerStyle = useMemo(
    () => ({ paddingBottom: insets.bottom + 16 }),
    [insets.bottom],
  );
  const exitReader = () => {
    setQuranReaderActive(false);
    setSelectedId(null);
  };
  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: colors.background }]} edges={['top']}>
      {selected ? (
        <View style={[styles.reader, { backgroundColor: colors.background }]}>
          <View style={[styles.readerCard, { backgroundColor: colors.strongSurface }]}>
            <View style={styles.readerHeader}>
              <Pressable accessibilityRole="button" accessibilityLabel="العودة إلى قائمة السور" onPress={exitReader} hitSlop={12} style={styles.backButton}>
                <Feather name="chevron-right" size={18} color={colors.primaryForeground} />
                <Text style={[styles.backButtonText, { color: colors.primaryForeground }]}>رجوع</Text>
              </Pressable>
              <View style={styles.readerTitle}>
                <Text style={[styles.readerSurah, { color: colors.primaryForeground }]}>{currentPageSurah?.name ?? selected.name}</Text>
                <Text style={[styles.readerMeta, { color: colors.deepMuted }]}>صفحة {toArabicDigits(currentPage)} · {currentPageSurah?.english ?? selected.english}</Text>
              </View>
              <View style={styles.readerActions}>
                <Pressable accessibilityRole="button" accessibilityLabel="الصفحة السابقة" disabled={currentPage <= 1} onPress={() => navigateToPage(-1)} hitSlop={8} style={styles.pageNavButton}><Feather name="chevron-right" size={17} color={currentPage <= 1 ? colors.deepMuted : colors.gold} /></Pressable>
                <Pressable accessibilityRole="button" accessibilityLabel={audioStatus.playing ? 'إيقاف تلاوة الصفحة' : audioLoading ? 'جارٍ تحميل التلاوة' : 'تشغيل تلاوة الصفحة'} onPress={() => { if (audioStatus.playing) audioPlaylist.pause(); else void playRecitation(); }} hitSlop={8}><Feather name={audioStatus.playing ? 'pause' : audioLoading ? 'loader' : 'volume-2'} size={19} color={colors.gold} /></Pressable>
                <Pressable accessibilityRole="button" accessibilityLabel="الصفحة التالية" disabled={currentPage >= QURAN_PAGES.pageCount} onPress={() => navigateToPage(1)} hitSlop={8} style={styles.pageNavButton}><Feather name="chevron-left" size={17} color={currentPage >= QURAN_PAGES.pageCount ? colors.deepMuted : colors.gold} /></Pressable>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={mushafTheme === 'night' ? 'التبديل إلى الوضع الفاتح' : 'التبديل إلى الوضع الليلي'}
                  onPress={() => setMushafTheme((theme) => theme === 'night' ? 'sepia' : 'night')}
                  hitSlop={8}
                  style={styles.pageNavButton}
                >
                  <Feather name={mushafTheme === 'night' ? 'sun' : 'moon'} size={17} color={colors.gold} />
                </Pressable>
              </View>
            </View>
          </View>
          <Animated.FlatList<number>
            ref={readerListRef}
            onLayout={onReaderLayout}
            data={MUSHAF_PAGE_NUMBERS}
            horizontal
            inverted={!I18nManager.isRTL}
            pagingEnabled
            disableIntervalMomentum
            showsHorizontalScrollIndicator={false}
            snapToInterval={windowWidth}
            decelerationRate="normal"
            onScroll={onMushafScroll}
            onScrollBeginDrag={onMushafScrollBeginDrag}
            scrollEventThrottle={16}
            initialScrollIndex={0}
            getItemLayout={getMushafItemLayout}
            initialNumToRender={2}
            maxToRenderPerBatch={2}
            windowSize={3}
            removeClippedSubviews
            style={styles.mushafSlider}
            contentContainerStyle={mushafContentContainerStyle}
            onViewableItemsChanged={onViewableItemsChanged}
            viewabilityConfig={READER_VIEWABILITY_CONFIG}
            onScrollToIndexFailed={onMushafScrollToIndexFailed}
            keyExtractor={getMushafKey}
            renderItem={renderMushafPage}
          />
        </View>
      ) : <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + 100 }]}>
        <View style={styles.header}>
          <View>
            <Text style={[styles.eyebrow, { color: colors.deepMuted }]}>القراءة والتدبر</Text>
            <Text style={[styles.title, { color: colors.deep }]}>القرآن الكريم</Text>
          </View>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="حفظ السورة الحالية"
            style={[styles.headerIcon, { backgroundColor: colors.secondary }]}
            onPress={() => {
              const target = selectedId ?? lastReadSurah ?? surahs[0]?.id;
              if (target) toggleBookmark(target);
            }}
          >
            <Feather name="bookmark" size={19} color={isBookmarked(selectedId ?? lastReadSurah ?? '') ? colors.gold : colors.primary} />
          </Pressable>
        </View>

        <View style={[styles.search, { backgroundColor: colors.card, borderColor: colors.border }]}>
          <Feather name="search" size={18} color={colors.mutedForeground} />
          <TextInput
            value={query}
            onChangeText={setQuery}
            placeholder="ابحث عن سورة أو آية"
            placeholderTextColor={colors.mutedForeground}
            style={[styles.searchInput, { color: colors.deep }]}
            textAlign="right"
          />
        </View>

            <Pressable accessibilityRole="button" accessibilityLabel="متابعة قراءة القرآن" onPress={() => setSelectedId(lastReadSurah ?? surahs[0]?.id ?? null)} style={[styles.continueCard, { backgroundColor: colors.cream, borderColor: colors.accent }]}>
              <View style={[styles.continueIcon, { backgroundColor: colors.accent }]}><Feather name="play" size={16} color={colors.accentForeground} /></View>
              <View style={styles.continueCopy}>
                <Text style={[styles.continueLabel, { color: colors.deepMuted }]}>متابعة القراءة</Text>
                <Text style={[styles.continueTitle, { color: colors.deep }]}>{surahs.find((surah) => surah.id === lastReadSurah)?.name ?? 'ابدأ القراءة'}</Text>
                <Text style={[styles.continueMeta, { color: colors.deepMuted }]}>{surahs.find((surah) => surah.id === lastReadSurah)?.verses ?? 0} آية</Text>
              </View>
              <Text style={[styles.continueProgress, { color: colors.accentForeground }]}>افتح</Text>
            </Pressable>

            <View style={styles.sectionLine}>
              <Text style={[styles.sectionTitle, { color: colors.deep }]}>فهرس السور</Text>
              <Text style={[styles.sectionMeta, { color: colors.mutedForeground }]}>{filtered.length} سور</Text>
            </View>
            <View style={styles.surahList}>
              {filtered.map((surah) => (
                <Pressable
                  key={surah.id}
                  accessibilityRole="button"
                  accessibilityLabel={`فتح سورة ${surah.name}`}
                  onPress={() => setSelectedId(surah.id)}
                  style={({ pressed }) => [styles.surahRow, { backgroundColor: colors.card, borderColor: colors.border }, pressed && { opacity: 0.72 }]}
                >
                  <View style={[styles.numberBadge, { backgroundColor: colors.secondary }]}><Text style={[styles.numberText, { color: colors.primary }]}>{surah.number}</Text></View>
                  <View style={styles.surahCopy}>
                    <Text style={[styles.surahName, { color: colors.deep }]}>{surah.name}</Text>
                    <Text style={[styles.surahMeta, { color: colors.mutedForeground }]}>{surah.english} · {surah.type} · {surah.verses} آيات</Text>
                    {surah.matchingVerses.length > 0
                      ? surah.matchingVerses.map(({ text, index }) => (
                        <Text key={`${surah.id}-match-${index}`} style={[styles.matchingVerses, { color: colors.deepMuted }]} numberOfLines={2}>
                          {index + 1}. {text}
                        </Text>
                      ))
                      : <Text style={[styles.excerpt, { color: colors.deepMuted }]} numberOfLines={1}>{surah.excerpt}</Text>}
                  </View>
                  <Feather name={isBookmarked(surah.id) ? 'bookmark' : 'chevron-left'} size={18} color={isBookmarked(surah.id) ? colors.gold : colors.mutedForeground} />
                </Pressable>
              ))}
            </View>
      </ScrollView>}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  content: { paddingHorizontal: 20, paddingTop: 14 },
  header: { direction: 'ltr', flexDirection: 'row-reverse', justifyContent: 'space-between', alignItems: 'center', marginBottom: 18 },
  eyebrow: { textAlign: 'right', fontSize: 12 },
  title: { fontSize: 28, fontWeight: '700', textAlign: 'right', marginTop: 6 },
  headerIcon: { width: 42, height: 42, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  search: { height: 48, borderRadius: 14, borderWidth: 1, flexDirection: 'row', alignItems: 'center', paddingHorizontal: 13, marginBottom: 17 },
  searchInput: { flex: 1, fontSize: 13, marginLeft: 10 },
  continueCard: { borderRadius: 18, borderWidth: 1, padding: 14, flexDirection: 'row', alignItems: 'center' },
  continueIcon: { width: 38, height: 38, borderRadius: 13, alignItems: 'center', justifyContent: 'center' },
  continueCopy: { flex: 1, marginLeft: 11 },
  continueLabel: { fontSize: 11, textAlign: 'right' },
  continueTitle: { fontSize: 17, fontWeight: '700', textAlign: 'right', marginTop: 3 },
  continueMeta: { fontSize: 11, textAlign: 'right', marginTop: 2 },
  continueProgress: { fontSize: 13, fontWeight: '700' },
  sectionLine: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 25, marginBottom: 10 },
  sectionTitle: { fontSize: 18, fontWeight: '700', textAlign: 'right' },
  sectionMeta: { fontSize: 12 },
  surahList: { gap: 9 },
  surahRow: { minHeight: 84, borderRadius: 17, borderWidth: 1, padding: 12, flexDirection: 'row', alignItems: 'center' },
  numberBadge: { width: 38, height: 38, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  numberText: { fontSize: 12, fontWeight: '700' },
  surahCopy: { flex: 1, marginLeft: 11 },
  surahName: { fontSize: 17, fontWeight: '700', textAlign: 'right' },
  surahMeta: { fontSize: 10, textAlign: 'right', marginTop: 2 },
  excerpt: { fontSize: 12, textAlign: 'right', marginTop: 5 },
  matchingVerses: { fontSize: 12, textAlign: 'right', marginTop: 5 },
  readerCard: { borderRadius: 14, padding: 6 },
  reader: { flex: 1 },
  backButton: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  backButtonText: { fontSize: 13, fontWeight: '700' },
  readerHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  readerActions: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  pageNavButton: { width: 30, height: 30, alignItems: 'center', justifyContent: 'center' },
  readerTitle: { flex: 1, alignItems: 'stretch', marginHorizontal: 8 },
  readerSurah: { alignSelf: 'stretch', fontSize: 15, lineHeight: 20, fontWeight: '700', fontFamily: 'Amiri_400Regular', textAlign: 'right' },
  readerMeta: { alignSelf: 'stretch', fontSize: 10, lineHeight: 14, marginTop: 1, textAlign: 'right' },
  audioNote: { fontSize: 11, textAlign: 'right', marginTop: 10 },
  mushafSlider: { flex: 1 },
  mushafPage: { marginTop: 8, borderRadius: 14, borderWidth: 0, paddingHorizontal: 8, paddingVertical: 10 },
  mushafTextArea: { flex: 1, minHeight: 0 },
  mushafOpeningContent: { flex: 1, justifyContent: 'center' },
  mushafOpeningText: { textAlign: 'center' },
  mushafSurahFooter: { minHeight: 34, justifyContent: 'center', alignItems: 'center', marginTop: 6, borderTopWidth: 1, borderTopColor: '#78938D' },
  mushafSurahFooterText: { color: '#315D59', fontSize: 14, fontWeight: '700', fontFamily: 'Amiri_400Regular' },
  mushafPageContent: { paddingBottom: 18 },
  mushafPageMeta: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', borderBottomWidth: 0, paddingBottom: 8 },
  mushafMetaText: { fontSize: 11, textAlign: 'center', minWidth: 70 },
  mushafPageTitle: { fontSize: 12, fontWeight: '700', textAlign: 'center', fontFamily: 'Amiri_400Regular' },
  surahBanner: { alignSelf: 'center', marginTop: 4, borderWidth: 0, paddingHorizontal: 24, paddingVertical: 1 },
  surahBannerText: { fontSize: 16, lineHeight: 24, fontWeight: '700', textAlign: 'center', fontFamily: 'Amiri_400Regular' },
  basmalaOnPage: { fontSize: 21, lineHeight: 36, textAlign: 'center', paddingTop: 4, fontFamily: 'Amiri_400Regular' },
  mushafText: { textAlign: 'justify', writingDirection: 'rtl', fontFamily: 'Amiri_400Regular', paddingTop: 6 },
  mushafPageFooter: { alignItems: 'center', marginTop: 16, paddingTop: 8 },
  mushafFooterText: { fontSize: 11 },
  readerFooter: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 16 },
  readerFooterText: { fontSize: 11 },
});