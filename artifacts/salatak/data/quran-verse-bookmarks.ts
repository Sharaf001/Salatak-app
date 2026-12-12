import quranPages from './quran-pages.json';
import quranVerses from './quran-verses.json';

type QuranPageEntry = { surah: number; ayah: number };
type QuranPageMetadata = { pages: Record<string, QuranPageEntry[]> };

const QURAN_PAGES = quranPages as QuranPageMetadata;
const QURAN_VERSES = quranVerses as Record<string, string[]>;

export type QuranVerseBookmark = {
  surahNumber: number;
  ayahNumber: number;
  verse: string;
  pageNumber: number;
};

export function getQuranPageForVerse(surahNumber: number, ayahNumber: number): number | undefined {
  const page = Object.entries(QURAN_PAGES.pages).find(([, entries]) =>
    entries.some((entry) => entry.surah === surahNumber && entry.ayah === ayahNumber),
  );
  return page ? Number(page[0]) : undefined;
}

export function getQuranVerseBookmark(id: string): QuranVerseBookmark | undefined {
  const match = id.match(/^quran-verse-(\d+):(\d+)$/);
  if (!match) return undefined;

  const surahNumber = Number(match[1]);
  const ayahNumber = Number(match[2]);
  const verse = QURAN_VERSES[String(surahNumber)]?.[ayahNumber - 1];
  const pageNumber = getQuranPageForVerse(surahNumber, ayahNumber);
  if (!verse || !pageNumber) return undefined;

  return { surahNumber, ayahNumber, verse, pageNumber };
}
