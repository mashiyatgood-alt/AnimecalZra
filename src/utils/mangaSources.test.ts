import test from 'node:test';
import assert from 'node:assert/strict';
import {
  extractComickPaginationLastPage,
  getComickChapterPagesToFetch,
  matchChapterByNumber,
  pickBestMangaMatch,
} from './mangaMapper';
import { mapComickChapterList } from './globalProviders';
import { scoreCandidateAgainstVariants } from './titleResolver';

test('ComicK pagination helpers detect last_page and prioritize Chapter 1 tail pages', () => {
  assert.equal(extractComickPaginationLastPage({ pagination: { last_page: 3 } }), 3);
  assert.equal(extractComickPaginationLastPage({}), 1);
  assert.equal(extractComickPaginationLastPage({ pagination: { last_page: 99 } }), 25);

  assert.deepEqual(getComickChapterPagesToFetch({ pagination: { last_page: 1 } }), []);
  assert.deepEqual(getComickChapterPagesToFetch({ pagination: { last_page: 3 } }), [2, 3]);

  const longPages = getComickChapterPagesToFetch({ pagination: { last_page: 20 } }, 6);
  assert.equal(longPages.length, 6);
  assert.ok(longPages.includes(20), 'must include final page containing Chapter 1');
  assert.ok(longPages.includes(19));
});

test('pickBestMangaMatch accepts both official and unofficial titles while rejecting unrelated noise', () => {
  const match = pickBestMangaMatch(
    ['The Hole is Open'],
    [
      { item: 'noise', titles: ['Gloomy Neighbor at the Standing Bar'] },
      { item: 'unofficial-doujin', titles: ['The Hole is Open (Doujinshi)'] },
      { item: 'exact', titles: ['The Hole is Open'] },
    ],
    scoreCandidateAgainstVariants,
    54
  );
  assert.ok(match);
  assert.equal(match?.item, 'exact');

  const doujinOnly = pickBestMangaMatch(
    ['The Hole is Open'],
    [
      { item: 'noise', titles: ['Seitokai ni mo Ana wa Aru!'] },
      { item: 'unofficial', titles: ['The Hole is Open (Doujinshi)'] },
    ],
    scoreCandidateAgainstVariants,
    54
  );
  assert.ok(doujinOnly, 'unofficial/doujin title must not be artificially dropped');
  assert.equal(doujinOnly?.item, 'unofficial');

  const none = pickBestMangaMatch(
    ['The Hole is Open'],
    [
      { item: 'noise-1', titles: ['Gloomy Neighbor at the Standing Bar'] },
      { item: 'noise-2', titles: ['Fairy Tail: 100 Years Quest'] },
    ],
    scoreCandidateAgainstVariants,
    54
  );
  assert.equal(none, null);
});

test('matchChapterByNumber matches exact/floored chapter and never substitutes Chapter 152 for Chapter 1', () => {
  const chs = [
    { number: 94, id: 'c94' },
    { number: 152, id: 'c152' },
  ];
  assert.equal(matchChapterByNumber(chs, 1), null);
  assert.equal(matchChapterByNumber(chs, 94)?.id, 'c94');

  const decimal = [
    { number: 1.1, id: 'c1-1' },
    { number: 2, id: 'c2' },
  ];
  assert.equal(matchChapterByNumber(decimal, 1)?.id, 'c1-1');

  assert.equal(matchChapterByNumber([{ number: 0, id: 'oneshot' }], 1)?.id, 'oneshot');
});

test('mapComickChapterList supports anyLang fallback while preferring English when both exist', () => {
  const mapped = mapComickChapterList(
    [
      { hid: 'h1-fr', chap: '1', lang: 'fr', up_count: 100 },
      { hid: 'h1-en', chap: '1', lang: 'en', up_count: 5 },
      { hid: 'h2-id', chap: '2', lang: 'id', up_count: 20 },
    ],
    'ck-test',
    'test-slug',
    { anyLang: true }
  );
  assert.equal(mapped.length, 2);
  assert.equal(mapped[0].externalChapterId, 'ck:test-slug:h1-en:1');
  assert.equal(mapped[0].language, 'English');
  assert.equal(mapped[1].externalChapterId, 'ck:test-slug:h2-id:2');
  assert.equal(mapped[1].language, 'ID');
});

test('pickBestMangaMatch prioritizes uncensored and unrated editions over regular editions', () => {
  const best = pickBestMangaMatch(
    ['High School DxD'],
    [
      { item: 'regular', titles: ['High School DxD'] },
      { item: 'uncensored', titles: ['High School DxD (Uncensored)'] },
    ],
    scoreCandidateAgainstVariants,
    54
  );
  assert.ok(best);
  assert.equal(best?.item, 'uncensored');
});

