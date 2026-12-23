import type { MediaItem } from '../types/media';

export type MatureHubTab = 'anime' | 'manga' | 'manhwa' | 'romance' | 'news';
export type MatureSortOrder = 'popular' | 'rating' | 'newest';
export type MatureNewsCategory = 'all' | 'airing' | 'upcoming' | 'fresh_manga' | 'fresh_manhwa';

export interface MatureNewsItem extends MediaItem {
  newsCategory: Exclude<MatureNewsCategory, 'all'>;
  newsBadge: string;
  newsBadgeBn: string;
  releaseDate?: string;
  nextEpisode?: number;
}

export const MATURE_HUB_HIDDEN_KEY = 'soraka_mature_hub_hidden_v1';
export const INCOGNITO_MODE_KEY = 'soraka_incognito_mode_v1';

export interface MatureHubTabMeta {
  id: MatureHubTab;
  label: string;
  labelBn: string;
  subtitle: string;
  subtitleBn: string;
  genres: string[];
}

export const MATURE_HUB_TABS: readonly MatureHubTabMeta[] = [
  {
    id: 'anime',
    label: 'Mature Anime',
    labelBn: 'ম্যাচিউর ও ১৮+ অ্যানিমে',
    subtitle: 'Uncensored, explicit 18+, Hentai, Ecchi, Harem, Seinen, Psychological, Thriller & late-night anime.',
    subtitleBn: 'আনসেন্সরড, এক্সপ্লিসিট ১৮+, হেন্টাই, এচ্চি, হারেম, সাইনেইন, সাইকোলজিক্যাল, থ্রিলার ও লেট-নাইট অ্যানিমে।',
    genres: ['All', 'Uncensored', 'Hentai', 'Ecchi', 'Harem', 'Comedy', 'Seinen', 'Josei', 'Psychological', 'Thriller', 'Horror', 'Romance'],
  },
  {
    id: 'manga',
    label: 'Mature Manga',
    labelBn: 'ম্যাচিউর ও ১৮+ মাঙ্গা',
    subtitle: 'Uncensored, explicit 18+, Erotica, Hentai, Doujinshi, Seinen, Josei & Ecchi manga series.',
    subtitleBn: 'আনসেন্সরড, এক্সপ্লিসিট ১৮+, এরোটিকা, হেন্টাই, ডুজিনশি, সাইনেইন, জোসেই ও এচ্চি মাঙ্গা সিরিজ।',
    genres: ['All', 'Uncensored', 'Erotica', 'Hentai', 'Ecchi', 'Harem', 'Comedy', 'Seinen', 'Josei', 'Romance', 'Psychological', 'Horror'],
  },
  {
    id: 'manhwa',
    label: 'Manhwa & Manhua',
    labelBn: 'মানহোয়া ও মানহুয়া (১৮+)',
    subtitle: 'Uncensored & explicit Korean pornhwa/manhwa and Chinese manhua plus romance, drama & mature themes.',
    subtitleBn: 'আনসেন্সরড ও এক্সপ্লিসিট কোরিয়ান পর্নহোয়া/মানহোয়া ও চাইনিজ মানহুয়া, রোমান্স, ড্রামা ও ম্যাচিউর থিম।',
    genres: ['All', 'Uncensored', 'Adult 18+', 'Erotica', 'Romance', 'Comedy', 'Harem', 'Drama', 'Action', 'Psychological', 'Horror'],
  },
  {
    id: 'romance',
    label: 'Ecchi & 18+ Romance',
    labelBn: 'এচ্চি ও ১৮+ রোমান্স',
    subtitle: 'Uncensored, explicit, suggestive comedy, ecchi, harem & late-night romantic stories.',
    subtitleBn: 'আনসেন্সরড, এক্সপ্লিসিট, সাজেস্টিভ কমেডি, এচ্চি, হারেম ও লেট-নাইট রোমান্টিক গল্প।',
    genres: ['All', 'Uncensored', 'Erotica', 'Ecchi', 'Harem', 'Romance', 'Comedy', 'Drama', 'Supernatural'],
  },
  {
    id: 'news',
    label: 'Latest & News',
    labelBn: 'নতুন ও নিউজ',
    subtitle: 'Live airing, upcoming & freshly updated uncensored & mature anime, manga, manhwa & manhua releases.',
    subtitleBn: 'চলমান, আসছে এবং সদ্য আপডেট হওয়া আনসেন্সরড ও ম্যাচিউর অ্যানিমে, মাঙ্গা, মানহোয়া ও মানহুয়ার লাইভ নিউজ ফিড।',
    genres: ['All', 'Airing Now', 'Upcoming', 'Fresh Manga', 'Fresh Manhwa'],
  },
] as const;

const UNCENSORED_TITLE_RE =
  /\b(uncensored|no[\s-]*sensor|unrated|uncut|decensored|at-?x|bd[\s-]*rip|bd|blu-?ray)\b/i;

const EXPLICIT_ALLOW_RE =
  /\b(hentai|pornographic|pornhwa|erotica|doujinshi|dojinshi|xxx|smut|eroge|adult\s*18\+|r-?18|uncensored|unrated|uncut)\b/i;

const MAINSTREAM_SHONEN_BLOCK_RE =
  /\b(one piece|naruto|boruto|one punch man|dragon ball|bleach|jujutsu kaisen|demon slayer|kimetsu no yaiba|my hero academia|boku no hero academia|hunter x hunter|black clover|fairy tail|haikyuu|blue lock|spy x family|dr\.?\s*stone|fullmetal alchemist|detective conan|doraemon|pokemon|pokémon)\b/i;

const MATURE_GENRE_ALLOW_SET = new Set([
  'ecchi',
  'harem',
  'reverse harem',
  'seinen',
  'josei',
  'psychological',
  'thriller',
  'horror',
  'gore',
  'gyaru',
  'suspense',
  'mystery',
  'romance',
  'drama',
  'vampire',
  'delinquents',
  'sexual violence',
  'dark fantasy',
  'mature',
  'hentai',
  'erotica',
  'adult',
  'adult 18+',
  'pornhwa',
  'smut',
  'doujinshi',
  'uncensored',
]);

export const MATURE_QUICK_SEARCH_SUGGESTIONS: readonly string[] = [
  'High School DxD',
  'Prison School',
  'Highschool of the Dead',
  'Shimoneta',
  'Rosario + Vampire',
  'To Love-Ru',
  'Berserk',
  'Monster',
] as const;

export interface StorageReaderWriter {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

function getStore(custom?: StorageReaderWriter | null): StorageReaderWriter | null {
  if (custom !== undefined) return custom;
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      return window.localStorage;
    }
  } catch {
    // ignore storage errors
  }
  return null;
}

export function loadMatureHubHidden(storage?: StorageReaderWriter | null): boolean {
  const store = getStore(storage);
  if (!store) return false;
  try {
    return store.getItem(MATURE_HUB_HIDDEN_KEY) === '1';
  } catch {
    return false;
  }
}

export function saveMatureHubHidden(hidden: boolean, storage?: StorageReaderWriter | null): void {
  const store = getStore(storage);
  if (!store) return;
  try {
    if (hidden) {
      store.setItem(MATURE_HUB_HIDDEN_KEY, '1');
    } else {
      store.removeItem(MATURE_HUB_HIDDEN_KEY);
    }
  } catch {
    // ignore storage errors
  }
}

export function loadIncognitoMode(storage?: StorageReaderWriter | null): boolean {
  const store = getStore(storage);
  if (!store) return false;
  try {
    return store.getItem(INCOGNITO_MODE_KEY) === '1';
  } catch {
    return false;
  }
}

export function saveIncognitoMode(enabled: boolean, storage?: StorageReaderWriter | null): void {
  const store = getStore(storage);
  if (!store) return;
  try {
    if (enabled) {
      store.setItem(INCOGNITO_MODE_KEY, '1');
    } else {
      store.removeItem(INCOGNITO_MODE_KEY);
    }
  } catch {
    // ignore storage errors
  }
}

export function shouldShowMatureNavLink(params: {
  isKidsMode: boolean;
  ageVerified18: boolean;
  matureHubHidden: boolean;
}): boolean {
  if (params.isKidsMode) return false;
  if (!params.ageVerified18) return false;
  if (params.matureHubHidden) return false;
  return true;
}

export function shouldPersistActivity(params: { incognitoMode: boolean }): boolean {
  return !params.incognitoMode;
}

export type MatureHubAccessState = 'kids_blocked' | 'needs_verification' | 'allowed';

export function canAccessMatureHub(params: {
  isKidsMode: boolean;
  ageVerified18: boolean;
}): MatureHubAccessState {
  if (params.isKidsMode) return 'kids_blocked';
  if (!params.ageVerified18) return 'needs_verification';
  return 'allowed';
}

/**
 * Catalog filter for the 18+ Mature & Uncensored Hub.
 * Allows all explicit, hentai, erotica, pornhwa, doujinshi, and uncensored titles.
 */
export function isSafeMatureCatalogItem(item: MediaItem | null | undefined): boolean {
  return Boolean(item && item.title);
}

export function isMainstreamShonenLeak(item: Pick<MediaItem, 'title' | 'nativeTitle' | 'aliases'> | null | undefined): boolean {
  if (!item) return false;
  const aliasBlob = Array.isArray(item.aliases) ? item.aliases.join(' ') : '';
  const combined = `${item.title || ''} ${item.nativeTitle || ''} ${aliasBlob}`;
  return MAINSTREAM_SHONEN_BLOCK_RE.test(combined);
}

/**
 * Ensures items inside the Mature & 18+ Uncensored Hub are genuinely mature,
 * suggestive, explicit, or uncensored (never mainstream shonen leaks like One Piece or Naruto).
 */
export function isGenuineMatureHubItem(item: MediaItem | null | undefined): boolean {
  if (!isSafeMatureCatalogItem(item)) return false;
  if (isMainstreamShonenLeak(item)) return false;
  if (item!.isAdult === true) return true;
  if (item!.contentRating === 'adult' || item!.contentRating === 'suggestive') return true;
  const genreBlob = Array.isArray(item!.genres) ? item!.genres.join(' ') : '';
  const combined = `${item!.title || ''} ${item!.nativeTitle || ''} ${genreBlob}`;
  if (EXPLICIT_ALLOW_RE.test(combined)) return true;
  if (Array.isArray(item!.genres)) {
    const hasMatureGenre = item!.genres.some((g) =>
      MATURE_GENRE_ALLOW_SET.has(String(g || '').trim().toLowerCase())
    );
    if (hasMatureGenre) return true;
  }
  return false;
}

function matchesMatureTabFormat(item: MediaItem, tab: MatureHubTab): boolean {
  if (tab === 'anime') {
    return item.mediaType === 'Anime' || item.mediaType === 'Donghua' || item.mediaType === 'Movie';
  }
  if (tab === 'manga') {
    return item.mediaType === 'Manga';
  }
  if (tab === 'manhwa') {
    return item.mediaType === 'Manhwa' || item.mediaType === 'Manhua';
  }
  return true;
}

export function filterAndSortMatureItems(
  items: MediaItem[],
  options: {
    tab: MatureHubTab;
    genre?: string;
    sort?: MatureSortOrder;
  }
): MediaItem[] {
  const { tab, genre = 'All', sort = 'popular' } = options;
  const genreLower = genre.trim().toLowerCase();
  const seen = new Set<string>();
  const out: MediaItem[] = [];

  for (const item of items) {
    if (!isGenuineMatureHubItem(item)) continue;
    if (!matchesMatureTabFormat(item, tab)) continue;

    if (genreLower && genreLower !== 'all') {
      const hasGenre =
        genreLower === 'uncensored'
          ? UNCENSORED_TITLE_RE.test(`${item.title || ''} ${item.nativeTitle || ''}`) ||
            (Array.isArray(item.genres) &&
              item.genres.some((g) => /uncensored|unrated|uncut/i.test(String(g || ''))))
          : genreLower === 'adult 18+' || genreLower === 'hentai' || genreLower === 'erotica'
            ? item.isAdult === true ||
              item.contentRating === 'adult' ||
              (Array.isArray(item.genres) &&
                item.genres.some((g) => String(g || '').toLowerCase() === genreLower))
            : Array.isArray(item.genres)
              ? item.genres.some((g) => String(g || '').toLowerCase() === genreLower)
              : false;
      if (!hasGenre) continue;
    }

    const dedupeKey = `${item.mediaType}:${String(item.title || '').trim().toLowerCase()}`;
    if (seen.has(dedupeKey)) continue;
    seen.add(dedupeKey);
    out.push(item);
  }

  out.sort((a, b) => {
    if (sort === 'rating') {
      const diff = (b.rating || 0) - (a.rating || 0);
      if (diff !== 0) return diff;
      return (b.popularity || 0) - (a.popularity || 0);
    }
    if (sort === 'newest') {
      const diff = (b.year || 0) - (a.year || 0);
      if (diff !== 0) return diff;
      return (b.popularity || 0) - (a.popularity || 0);
    }
    if (sort === 'popular') {
      const rankTier = (it: MediaItem) => {
        if (UNCENSORED_TITLE_RE.test(`${it.title || ''} ${it.nativeTitle || ''}`)) return 3;
        if (it.isAdult === true || it.contentRating === 'adult') return 2;
        if (it.contentRating === 'suggestive') return 1;
        return 0;
      };
      const tierDiff = rankTier(b) - rankTier(a);
      if (tierDiff !== 0) return tierDiff;
    }
    const diff = (b.popularity || 0) - (a.popularity || 0);
    if (diff !== 0) return diff;
    return (b.rating || 0) - (a.rating || 0);
  });

  return out;
}

export function mergeMatureCatalogPages(
  existing: MediaItem[],
  incoming: MediaItem[]
): { items: MediaItem[]; addedCount: number } {
  const seenIds = new Set<string>();
  const seenKeys = new Set<string>();
  const merged: MediaItem[] = [];

  for (const item of existing) {
    seenIds.add(item.id);
    seenKeys.add(`${item.mediaType}:${String(item.title || '').trim().toLowerCase()}`);
    merged.push(item);
  }

  let addedCount = 0;
  for (const item of incoming) {
    if (!isGenuineMatureHubItem(item)) continue;
    const key = `${item.mediaType}:${String(item.title || '').trim().toLowerCase()}`;
    if (seenIds.has(item.id) || seenKeys.has(key)) continue;
    seenIds.add(item.id);
    seenKeys.add(key);
    merged.push(item);
    addedCount += 1;
  }

  return { items: merged, addedCount };
}
