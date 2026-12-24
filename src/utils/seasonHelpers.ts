import type { MediaItem } from '../types/media.ts';

export type SeasonCategory = 'series' | 'movie' | 'special';

export interface FranchiseSeasonEntry {
  id: string;
  anilistId: number;
  title: string;
  label: string;
  shortLabel: string;
  subtitle?: string;
  category: SeasonCategory;
  format: string;
  year: number;
  sortDate: number;
  episodeCount: number;
  status: 'Ongoing' | 'Completed' | 'Upcoming';
  rating: number;
  coverUrl: string;
  bannerUrl: string;
  relationType: string;
  isCurrent: boolean;
  isAdult: boolean;
  mediaItem: MediaItem;
}

export interface FranchiseSeasonsResponse {
  found: boolean;
  currentId: string;
  currentAnilistId?: number;
  franchiseTitle: string;
  seasons: FranchiseSeasonEntry[];
  nextSeriesSeason?: FranchiseSeasonEntry | null;
}

export interface RawRelationNode {
  anilistId: number;
  format: string;
  relationType: string;
  startYear: number;
  startMonth?: number;
  startDay?: number;
  isAdult?: boolean;
  mediaItem: MediaItem;
}

const ALLOWED_ANIME_FORMATS = new Set(['TV', 'TV_SHORT', 'MOVIE', 'OVA', 'ONA', 'SPECIAL']);
const ALLOWED_RELATION_TYPES = new Set([
  'PREQUEL',
  'SEQUEL',
  'PARENT',
  'SIDE_STORY',
  'ALTERNATIVE',
  'SUMMARY',
  'SPIN_OFF',
]);

export function isEligibleFranchiseNode(
  node: { type?: string; format?: string; isAdult?: boolean } | null | undefined,
  relationType: string,
  includeAdult: boolean
): boolean {
  if (!node) return false;
  if (node.type && node.type !== 'ANIME') return false;
  const fmt = String(node.format || '').toUpperCase();
  if (!fmt || !ALLOWED_ANIME_FORMATS.has(fmt)) return false;
  if (relationType && relationType !== 'SELF' && !ALLOWED_RELATION_TYPES.has(relationType)) {
    return false;
  }
  if (!includeAdult && node.isAdult) return false;
  return true;
}

const MAIN_SERIES_RELATIONS = new Set(['SELF', 'PREQUEL', 'SEQUEL', 'PARENT']);

export function classifySeasonFormat(format: string, relationType = 'SELF'): SeasonCategory {
  const fmt = String(format || '').toUpperCase();
  const rel = String(relationType || 'SELF').toUpperCase();
  if (fmt === 'MOVIE') return 'movie';
  if (fmt === 'OVA' || fmt === 'SPECIAL' || fmt === 'TV_SHORT') return 'special';
  if (!MAIN_SERIES_RELATIONS.has(rel)) return 'special';
  return 'series';
}

export function extractExplicitSeasonNumber(title: string): number | null {
  const clean = String(title || '').trim();
  if (!clean) return null;
  const m =
    clean.match(/\bseason\s*(\d+)\b/i) ||
    clean.match(/\b(\d+)(?:st|nd|rd|th)\s+season\b/i) ||
    clean.match(/\bs(\d+)\b/i);
  if (m?.[1]) {
    const n = Number(m[1]);
    if (Number.isFinite(n) && n >= 1 && n <= 20) return n;
  }
  // Common Roman numeral sequel markers at end of title (e.g. "Overlord II", "Mob Psycho 100 III")
  const roman = clean.match(/\s+(II|III|IV|V|VI)$/i);
  if (roman?.[1]) {
    const map: Record<string, number> = { II: 2, III: 3, IV: 4, V: 5, VI: 6 };
    return map[roman[1].toUpperCase()] || null;
  }
  return null;
}

export function stripSeasonSuffix(title: string): string {
  return String(title || '')
    .replace(
      /\s*(?::\s*)?(?:the\s+)?(?:final\s+season(?:\s+part\s*\d+)?|season\s*\d+(?:\s+part\s*\d+)?|\d+(?:st|nd|rd|th)\s+season|part\s*\d+|cour\s*\d+|s\d+|(?:II|III|IV|V|VI))$/i,
      ''
    )
    .replace(/:\s*$/, '')
    .trim();
}

export function buildShortSubtitle(title: string, franchiseBase: string): string | undefined {
  const cleanTitle = String(title || '').trim();
  const base = String(franchiseBase || '').trim();
  if (!cleanTitle || !base) return undefined;
  if (cleanTitle.toLowerCase() === base.toLowerCase()) return undefined;
  const lower = cleanTitle.toLowerCase();
  const baseLower = base.toLowerCase();
  if (lower.startsWith(baseLower)) {
    const rest = cleanTitle
      .slice(base.length)
      .replace(/^[\s:\-–—]+/, '')
      .trim();
    if (rest.length >= 2 && rest.length <= 44) return rest;
  }
  const colonIdx = cleanTitle.indexOf(':');
  if (colonIdx > 0) {
    const after = cleanTitle.slice(colonIdx + 1).trim();
    if (after.length >= 2 && after.length <= 44) return after;
  }
  if (cleanTitle.length <= 42) return cleanTitle;
  return `${cleanTitle.slice(0, 39)}...`;
}

function makeSortDate(year?: number, month?: number, day?: number): number {
  const y = Number.isFinite(Number(year)) && Number(year) > 1900 ? Number(year) : 9999;
  const m = Number.isFinite(Number(month)) && Number(month) >= 1 && Number(month) <= 12 ? Number(month) : 1;
  const d = Number.isFinite(Number(day)) && Number(day) >= 1 && Number(day) <= 31 ? Number(day) : 1;
  return y * 10000 + m * 100 + d;
}

function normalizeCmpTitle(t: string): string {
  return String(t || '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

/**
 * Sorts and labels an anime franchise's related entries into clean Seasons, Movies, and OVAs/Specials.
 * Series seasons come first chronologically (Season 1, Season 2, Season 3...), followed by Movies, then Specials/OVAs.
 */
export function sortAndLabelFranchiseSeasons(
  nodes: RawRelationNode[],
  currentTitle: string,
  currentAnilistId?: number
): { franchiseTitle: string; seasons: FranchiseSeasonEntry[]; nextSeriesSeason: FranchiseSeasonEntry | null } {
  const dedup = new Map<number, RawRelationNode>();
  for (const n of nodes) {
    if (!n || !Number.isFinite(n.anilistId) || n.anilistId <= 0) continue;
    const prev = dedup.get(n.anilistId);
    if (!prev || (prev.relationType !== 'SELF' && n.relationType === 'SELF')) {
      dedup.set(n.anilistId, n);
    }
  }

  const allNodes = Array.from(dedup.values());
  if (allNodes.length === 0) {
    return { franchiseTitle: currentTitle, seasons: [], nextSeriesSeason: null };
  }

  const catRank: Record<SeasonCategory, number> = {
    series: 0,
    movie: 1,
    special: 2,
  };

  allNodes.sort((a, b) => {
    const ca = catRank[classifySeasonFormat(a.format, a.relationType)];
    const cb = catRank[classifySeasonFormat(b.format, b.relationType)];
    if (ca !== cb) return ca - cb;
    const da = makeSortDate(a.startYear, a.startMonth, a.startDay);
    const db = makeSortDate(b.startYear, b.startMonth, b.startDay);
    if (da !== db) return da - db;
    // Prefer TV over ONA/TV_SHORT if same release date
    const fa = String(a.format).toUpperCase() === 'TV' ? 0 : 1;
    const fb = String(b.format).toUpperCase() === 'TV' ? 0 : 1;
    if (fa !== fb) return fa - fb;
    return a.anilistId - b.anilistId;
  });

  // Determine canonical franchise name from the earliest TV/series entry
  const earliestSeries = allNodes.find((n) => classifySeasonFormat(n.format, n.relationType) === 'series') || allNodes[0];
  const rawFranchise = stripSeasonSuffix(earliestSeries.mediaItem.title || currentTitle) || currentTitle;
  const franchiseTitle = rawFranchise.split(/:\s+/)[0]?.trim().length >= 3
    ? (earliestSeries.mediaItem.title.toLowerCase().includes('season')
        ? rawFranchise
        : rawFranchise.split(/:\s+/)[0].trim())
    : rawFranchise;

  const normCurrent = normalizeCmpTitle(currentTitle);
  const usedSeriesNums = new Set<number>();
  let seriesCounter = 0;
  let movieCounter = 0;
  let specialCounter = 0;

  const hasExactIdMatch =
    typeof currentAnilistId === 'number' &&
    currentAnilistId > 0 &&
    allNodes.some((n) => n.anilistId === currentAnilistId);

  const seasons: FranchiseSeasonEntry[] = allNodes.map((n) => {
    const category = classifySeasonFormat(n.format, n.relationType);
    const title = n.mediaItem.title || currentTitle;
    const subtitle = buildShortSubtitle(title, franchiseTitle);
    const sortDate = makeSortDate(n.startYear, n.startMonth, n.startDay);

    let shortLabel = '';
    let label = '';

    if (category === 'series') {
      const explicit = extractExplicitSeasonNumber(title);
      if (/\bfinal\s+season\b/i.test(title)) {
        seriesCounter += 1;
        shortLabel = 'Final Season';
        label = `Final Season${subtitle && !/final season/i.test(subtitle) ? ` · ${subtitle}` : ''}`;
      } else if (explicit && !usedSeriesNums.has(explicit) && explicit <= seriesCounter + 2) {
        usedSeriesNums.add(explicit);
        seriesCounter = Math.max(seriesCounter, explicit);
        shortLabel = `Season ${explicit}`;
        label = `Season ${explicit}`;
      } else {
        seriesCounter += 1;
        while (usedSeriesNums.has(seriesCounter)) seriesCounter += 1;
        usedSeriesNums.add(seriesCounter);
        shortLabel = `Season ${seriesCounter}`;
        label = `Season ${seriesCounter}`;
      }
      if (subtitle && !new RegExp(`^season\\s*\\d+$`, 'i').test(subtitle) && !/final season/i.test(subtitle)) {
        const cleanedSub = subtitle
          .replace(/\bseason\s*\d+\b/i, '')
          .replace(/^\s*[-:·•]\s*/, '')
          .replace(/\s*[-:·•]\s*$/, '')
          .trim();
        if (cleanedSub.length >= 2 && cleanedSub.toLowerCase() !== label.toLowerCase()) {
          label = `${label} · ${cleanedSub}`;
        }
      }
    } else if (category === 'movie') {
      movieCounter += 1;
      shortLabel = movieCounter === 1 ? 'Movie' : `Movie ${movieCounter}`;
      label = subtitle ? `${shortLabel} · ${subtitle}` : title;
    } else {
      specialCounter += 1;
      const fmtUpper = String(n.format || 'SPECIAL').toUpperCase();
      const baseTag = fmtUpper === 'OVA' ? 'OVA' : 'Special';
      shortLabel = specialCounter === 1 ? baseTag : `${baseTag} ${specialCounter}`;
      label = subtitle ? `${shortLabel} · ${subtitle}` : title;
    }

    const isCurrent = hasExactIdMatch
      ? n.anilistId === currentAnilistId
      : n.relationType === 'SELF' || normalizeCmpTitle(title) === normCurrent;

    return {
      id: n.mediaItem.id,
      anilistId: n.anilistId,
      title,
      label,
      shortLabel,
      subtitle,
      category,
      format: String(n.format || 'TV').toUpperCase(),
      year: n.startYear || n.mediaItem.year || 0,
      sortDate,
      episodeCount: n.mediaItem.episodeCount || 1,
      status: n.mediaItem.status,
      rating: n.mediaItem.rating,
      coverUrl: n.mediaItem.coverUrl,
      bannerUrl: n.mediaItem.bannerUrl,
      relationType: n.relationType,
      isCurrent,
      isAdult: Boolean(n.isAdult || n.mediaItem.isAdult),
      mediaItem: n.mediaItem,
    };
  });

  // Find the next chronological series season after the currently active entry
  let nextSeriesSeason: FranchiseSeasonEntry | null = null;
  const currentIdx = seasons.findIndex((s) => s.isCurrent);
  if (currentIdx >= 0 && seasons[currentIdx].category === 'series') {
    for (let i = currentIdx + 1; i < seasons.length; i++) {
      if (seasons[i].category === 'series') {
        nextSeriesSeason = seasons[i];
        break;
      }
    }
  }

  return { franchiseTitle, seasons, nextSeriesSeason };
}
