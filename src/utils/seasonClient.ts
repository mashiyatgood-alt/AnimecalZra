import type { MediaItem } from '../types/media';
import type { FranchiseSeasonsResponse } from './seasonHelpers';

const clientSeasonsCache = new Map<string, { expiresAt: number; data: FranchiseSeasonsResponse }>();
const inflightRequests = new Map<string, Promise<FranchiseSeasonsResponse | null>>();

export function makeSeasonsCacheKey(title: string, isKidsMode: boolean): string {
  return `${title.trim().toLowerCase()}::kids=${isKidsMode ? '1' : '0'}`;
}

export function fetchAnimeSeasonsCached(
  item: Pick<MediaItem, 'id' | 'title' | 'nativeTitle' | 'malId' | 'mediaType'>,
  options?: { kidsMode?: boolean; includeAdult?: boolean }
): Promise<FranchiseSeasonsResponse | null> {
  const isKidsMode = Boolean(options?.kidsMode);
  const key = makeSeasonsCacheKey(item.title, isKidsMode);
  const hit = clientSeasonsCache.get(key);
  if (hit && Date.now() < hit.expiresAt) {
    return Promise.resolve(hit.data);
  }
  const existing = inflightRequests.get(key);
  if (existing) return existing;

  const params = new URLSearchParams({
    title: item.title,
    nativeTitle: item.nativeTitle || '',
    id: item.id,
    mediaType: item.mediaType,
  });
  if (item.malId) params.set('malId', String(item.malId));
  if (isKidsMode) {
    params.set('kidsMode', '1');
    params.set('includeAdult', '0');
  } else {
    params.set('includeAdult', options?.includeAdult === false ? '0' : '1');
  }

  const promise = fetch(`/api/anime/seasons?${params.toString()}`)
    .then((res) => (res.ok ? (res.json() as Promise<FranchiseSeasonsResponse>) : null))
    .then((data) => {
      if (data) {
        clientSeasonsCache.set(key, {
          expiresAt: Date.now() + (data.seasons.length > 0 ? 30 * 60 * 1000 : 5 * 60 * 1000),
          data,
        });
        // Cross-populate cache for every sibling season title so clicking Season 2 -> Season 3 is INSTANT!
        if (data.seasons.length > 1) {
          for (const s of data.seasons) {
            const sibKey = makeSeasonsCacheKey(s.title, isKidsMode);
            if (!clientSeasonsCache.has(sibKey)) {
              const sibSeasons = data.seasons.map((entry) => ({
                ...entry,
                isCurrent: entry.anilistId === s.anilistId,
              }));
              const curIdx = sibSeasons.findIndex((e) => e.isCurrent);
              let nextSeries = null;
              if (curIdx >= 0 && sibSeasons[curIdx].category === 'series') {
                for (let i = curIdx + 1; i < sibSeasons.length; i++) {
                  if (sibSeasons[i].category === 'series') {
                    nextSeries = sibSeasons[i];
                    break;
                  }
                }
              }
              clientSeasonsCache.set(sibKey, {
                expiresAt: Date.now() + 30 * 60 * 1000,
                data: {
                  ...data,
                  currentId: s.id,
                  currentAnilistId: s.anilistId,
                  seasons: sibSeasons,
                  nextSeriesSeason: nextSeries,
                },
              });
            }
          }
        }
      }
      return data;
    })
    .catch(() => null)
    .finally(() => {
      inflightRequests.delete(key);
    });

  inflightRequests.set(key, promise);
  return promise;
}
