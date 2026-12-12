import test from 'node:test';
import assert from 'node:assert/strict';
import { getQuranPageForVerse, getQuranVerseBookmark } from '../data/quran-verse-bookmarks';

test('resolves saved Quran verses to their page and text', () => {
  const bookmark = getQuranVerseBookmark('quran-verse-2:286');

  assert.equal(bookmark?.surahNumber, 2);
  assert.equal(bookmark?.ayahNumber, 286);
  assert.equal(bookmark?.pageNumber, 49);
  assert.ok(bookmark?.verse);
});

test('ignores malformed and out-of-range Quran verse bookmarks', () => {
  assert.equal(getQuranVerseBookmark('quran-verse-2:287'), undefined);
  assert.equal(getQuranVerseBookmark('quran-verse-invalid'), undefined);
  assert.equal(getQuranPageForVerse(2, 287), undefined);
});
