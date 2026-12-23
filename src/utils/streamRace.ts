export interface StreamCandidatePayload {
  found?: boolean;
  defaultStreamingUrl?: string;
  streamKind?: 'video' | 'iframe' | 'blocked';
  activeServerLabel?: string;
  provider?: string;
  [key: string]: unknown;
}

/**
 * Deduplicates concurrent async operations for the same cache key so React StrictMode,
 * double taps, or parallel requests share a single upstream network call.
 */
export function createInFlightDeduper<T>() {
  const inflight = new Map<string, Promise<T>>();
  return {
    run(key: string, fn: () => Promise<T>): Promise<T> {
      const existing = inflight.get(key);
      if (existing) return existing;
      const promise = fn().finally(() => {
        if (inflight.get(key) === promise) {
          inflight.delete(key);
        }
      });
      inflight.set(key, promise);
      return promise;
    },
    size(): number {
      return inflight.size;
    },
  };
}

/**
 * Lightweight cooldown circuit breaker for flaky/blocked upstream APIs (e.g. HTML challenge pages).
 * Avoids paying multi-second timeouts on every request while an upstream host is unhealthy.
 */
export function createProviderCircuitBreaker(
  cooldownMs = 90_000,
  failureThreshold = 2,
  nowFn: () => number = () => Date.now()
) {
  let consecutiveFailures = 0;
  let openUntil = 0;

  return {
    isOpen(): boolean {
      return nowFn() < openUntil;
    },
    recordSuccess(): void {
      consecutiveFailures = 0;
      openUntil = 0;
    },
    recordFailure(tripImmediately = false): void {
      if (tripImmediately) {
        consecutiveFailures = failureThreshold;
        openUntil = nowFn() + cooldownMs;
        return;
      }
      consecutiveFailures += 1;
      if (consecutiveFailures >= failureThreshold) {
        openUntil = nowFn() + cooldownMs;
      }
    },
    reset(): void {
      consecutiveFailures = 0;
      openUntil = 0;
    },
  };
}

export interface RaceStreamOptions<T> {
  /** Return true when a candidate is a preferred direct video stream (MP4/HLS). */
  isPreferredDirect: (item: T) => boolean;
  /** Score two candidates; higher wins. */
  score?: (item: T) => number;
  /**
   * Once the FIRST preferred direct video arrives, wait up to this many ms for any
   * faster/better-scored sibling (0 = return immediately on the very first direct hit).
   */
  directGraceMs?: number;
  /**
   * Once only a fallback (iframe) arrives, keep waiting up to this many ms for remaining
   * tasks to deliver a direct video stream before returning the fallback.
   */
  fallbackGraceMs?: number;
  /** Hard outer timeout across all tasks (ms). */
  timeoutMs?: number;
}

/**
 * Races multiple stream-resolution promises without blocking on slow/dead providers.
 * - Resolves fast as soon as a preferred direct video stream arrives.
 * - Still prefers direct video over iframe fallbacks within the grace window.
 */
export function resolveFirstPlayable<T>(
  tasks: Array<Promise<T | null | undefined>>,
  options: RaceStreamOptions<T>
): Promise<T | null> {
  if (tasks.length === 0) return Promise.resolve(null);

  const scoreFn = options.score ?? (() => 0);
  const directGraceMs = Math.max(0, options.directGraceMs ?? 120);
  const fallbackGraceMs = Math.max(0, options.fallbackGraceMs ?? 1800);
  const timeoutMs = Math.max(100, options.timeoutMs ?? 6500);

  return new Promise<T | null>((resolve) => {
    let settled = false;
    let remaining = tasks.length;
    let bestDirect: T | null = null;
    let bestFallback: T | null = null;
    let directTimer: ReturnType<typeof setTimeout> | null = null;
    let fallbackTimer: ReturnType<typeof setTimeout> | null = null;

    const cleanup = () => {
      if (directTimer) {
        clearTimeout(directTimer);
        directTimer = null;
      }
      if (fallbackTimer) {
        clearTimeout(fallbackTimer);
        fallbackTimer = null;
      }
      clearTimeout(hardTimer);
    };

    const finish = () => {
      if (settled) return;
      settled = true;
      cleanup();
      resolve(bestDirect ?? bestFallback ?? null);
    };

    const hardTimer = setTimeout(finish, timeoutMs);

    const onTaskSettled = (value: T | null | undefined) => {
      if (settled) return;
      remaining -= 1;

      if (value != null) {
        if (options.isPreferredDirect(value)) {
          if (!bestDirect || scoreFn(value) > scoreFn(bestDirect)) {
            bestDirect = value;
          }
          if (directGraceMs === 0) {
            finish();
            return;
          }
          if (!directTimer) {
            directTimer = setTimeout(finish, directGraceMs);
          }
        } else {
          if (!bestFallback || scoreFn(value) > scoreFn(bestFallback)) {
            bestFallback = value;
          }
          if (!fallbackTimer && !bestDirect) {
            fallbackTimer = setTimeout(finish, fallbackGraceMs);
          }
        }
      }

      if (remaining <= 0) {
        finish();
      }
    };

    for (const task of tasks) {
      Promise.resolve(task)
        .then(onTaskSettled)
        .catch(() => onTaskSettled(null));
    }
  });
}

/**
 * Pure helper deciding whether the player can immediately resolve an episode stream
 * by title without waiting for full-series metadata lookup (/api/resolve-anime).
 */
export function decideStartupResolutionPlan(input: {
  hasDirectStreamUrl: boolean;
  hasSankaEpisodeId: boolean;
  isOfflineReady: boolean;
}): 'direct-ready' | 'offline-ready' | 'episode-id-first' | 'title-race-immediate' {
  if (input.isOfflineReady) return 'offline-ready';
  if (input.hasDirectStreamUrl) return 'direct-ready';
  if (input.hasSankaEpisodeId) return 'episode-id-first';
  return 'title-race-immediate';
}

/**
 * Builds a concise, deduplicated list of query strings for fast Tier-1 stream lookup.
 */
export function buildCompactStreamQueryVariants(
  title: string,
  aliases: string[] = [],
  nativeTitle = '',
  maxCount = 2
): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  const normalize = (raw: string) =>
    String(raw || '')
      .replace(/[’‘`]/g, "'")
      .replace(/[“”]/g, '"')
      .replace(/[–—]/g, '-')
      .replace(/\s+/g, ' ')
      .trim();

  const push = (raw: string) => {
    const cleaned = normalize(raw);
    if (cleaned.length < 2) return;
    const key = cleaned.toLowerCase();
    if (seen.has(key)) return;
    seen.add(key);
    out.push(cleaned);
  };

  const normalizedTitle = normalize(title);
  push(normalizedTitle);

  // Strip common subtitle decorations like ": Beyond Journey's End" or " -Starting Life..."
  // while preserving colon-compound prefixes like "Re:ZERO" (only split on ": " or " -")
  const shortTitle = normalizedTitle.split(/:\s+|\s+-/)[0]?.trim() || '';
  if (shortTitle.length >= 4 && shortTitle.toLowerCase() !== normalizedTitle.toLowerCase()) {
    push(shortTitle);
  }

  // Strip trailing sequel/edition tags like "Season 4", "Part 2", "Cour 1", "Final Season", "The Movie", "(2011)"
  const strippedBase = (shortTitle || normalizedTitle)
    .replace(/\s*\(\d{4}\)\s*$/i, '')
    .replace(/\s+(?:the\s+movie|final\s+season|season\s*\d+|part\s*\d+|cour\s*\d+|\d+(?:st|nd|rd|th)\s+season|s\d+)$/i, '')
    .trim();
  if (strippedBase.length >= 4 && strippedBase.toLowerCase() !== normalizedTitle.toLowerCase()) {
    push(strippedBase);
  }

  // Handle stylized spaced titles like "DAN DA DAN" -> "DANDADAN"
  const compactBase = (strippedBase || shortTitle || normalizedTitle).trim();
  const compactWords = compactBase.split(/\s+/).filter(Boolean);
  if (compactWords.length >= 2 && compactWords.length <= 4 && compactBase.length <= 16) {
    const joined = compactWords.join('');
    if (joined.length >= 4) push(joined);
  }

  for (const al of aliases) push(al);
  if (nativeTitle) push(nativeTitle);
  return out.slice(0, Math.max(1, maxCount));
}
