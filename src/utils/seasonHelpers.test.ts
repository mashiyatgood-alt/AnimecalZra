import test from 'node:test';
import assert from 'node:assert/strict';
import {
  classifySeasonFormat,
  extractExplicitSeasonNumber,
  isEligibleFranchiseNode,
  sortAndLabelFranchiseSeasons,
  type RawRelationNode,
} from './seasonHelpers';
import type { MediaItem } from '../types/media';

function makeMedia(id: string, title: string, year: number, episodes: number, mediaType: MediaItem['mediaType'] = 'Anime'): MediaItem {
  return {
    id,
    title,
    mediaType,
    origin: 'Japanese',
    year,
    status: 'Completed',
    studioOrAuthor: 'MAPPA',
    rating: 8.6,
    ratingCount: 1000,
    popularity: 5000,
    genres: ['Action'],
    synopsis: title,
    coverUrl: '',
    bannerUrl: '',
    audioLanguages: ['Japanese', 'English'],
    subtitleLanguages: ['English'],
    resolutions: ['Auto', '1080p'],
    episodeCount: episodes,
    chapterCount: 0,
    sourceLabel: 'AniList Worldwide',
  };
}

test('sortAndLabelFranchiseSeasons orders Jujutsu Kaisen TV seasons chronologically before movie and marks current', () => {
  const nodes: RawRelationNode[] = [
    {
      anilistId: 131573,
      format: 'MOVIE',
      relationType: 'PREQUEL',
      startYear: 2021,
      startMonth: 12,
      mediaItem: makeMedia('jjk-0', 'JUJUTSU KAISEN 0', 2021, 1, 'Movie'),
    },
    {
      anilistId: 145064,
      format: 'TV',
      relationType: 'SEQUEL',
      startYear: 2023,
      startMonth: 7,
      mediaItem: makeMedia('jjk-s2', 'JUJUTSU KAISEN Season 2', 2023, 23),
    },
    {
      anilistId: 113415,
      format: 'TV',
      relationType: 'SELF',
      startYear: 2020,
      startMonth: 10,
      mediaItem: makeMedia('jjk-s1', 'JUJUTSU KAISEN', 2020, 24),
    },
    {
      anilistId: 172463,
      format: 'TV',
      relationType: 'SEQUEL',
      startYear: 2026,
      startMonth: 1,
      mediaItem: makeMedia('jjk-s3', 'JUJUTSU KAISEN Season 3', 2026, 12),
    },
  ];

  const result = sortAndLabelFranchiseSeasons(nodes, 'JUJUTSU KAISEN', 113415);
  assert.deepEqual(
    result.seasons.map((s) => ({ id: s.id, short: s.shortLabel, cat: s.category, cur: s.isCurrent })),
    [
      { id: 'jjk-s1', short: 'Season 1', cat: 'series', cur: true },
      { id: 'jjk-s2', short: 'Season 2', cat: 'series', cur: false },
      { id: 'jjk-s3', short: 'Season 3', cat: 'series', cur: false },
      { id: 'jjk-0', short: 'Movie', cat: 'movie', cur: false },
    ]
  );
  assert.equal(result.nextSeriesSeason?.id, 'jjk-s2');
});

test('isEligibleFranchiseNode blocks music/manga and enforces kidsMode adult filtering', () => {
  assert.equal(isEligibleFranchiseNode({ type: 'MANGA', format: 'MANGA', isAdult: false }, 'SOURCE', true), false);
  assert.equal(isEligibleFranchiseNode({ type: 'ANIME', format: 'MUSIC', isAdult: false }, 'OTHER', true), false);
  assert.equal(isEligibleFranchiseNode({ type: 'ANIME', format: 'TV', isAdult: true }, 'SEQUEL', false), false);
  assert.equal(isEligibleFranchiseNode({ type: 'ANIME', format: 'TV', isAdult: true }, 'SEQUEL', true), true);
  assert.equal(classifySeasonFormat('MOVIE'), 'movie');
  assert.equal(classifySeasonFormat('OVA'), 'special');
  assert.equal(classifySeasonFormat('TV_SHORT', 'SEQUEL'), 'special');
  assert.equal(classifySeasonFormat('TV', 'SPIN_OFF'), 'special');
  assert.equal(classifySeasonFormat('TV', 'SIDE_STORY'), 'special');
  assert.equal(classifySeasonFormat('ONA', 'SEQUEL'), 'series');
  assert.equal(extractExplicitSeasonNumber('Re:ZERO Season 4'), 4);
  assert.equal(extractExplicitSeasonNumber('Overlord III'), 3);
});
