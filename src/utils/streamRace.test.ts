import assert from 'node:assert/strict';
import test from 'node:test';
import {
  buildCompactStreamQueryVariants,
  createInFlightDeduper,
  createProviderCircuitBreaker,
  decideStartupResolutionPlan,
  resolveFirstPlayable,
} from './streamRace.ts';

test('createInFlightDeduper shares a single promise for concurrent identical keys', async () => {
  const deduper = createInFlightDeduper<string>();
  let calls = 0;
  const work = async () => {
    calls += 1;
    await new Promise((r) => setTimeout(r, 25));
    return `ok-${calls}`;
  };
  const [a, b, c] = await Promise.all([
    deduper.run('ep1', work),
    deduper.run('ep1', work),
    deduper.run('ep1', work),
  ]);
  assert.equal(calls, 1);
  assert.equal(a, 'ok-1');
  assert.equal(b, 'ok-1');
  assert.equal(c, 'ok-1');
  assert.equal(deduper.size(), 0);
});

test('createProviderCircuitBreaker opens on immediate trip or consecutive failures and resets after cooldown', () => {
  let now = 1_000;
  const breaker = createProviderCircuitBreaker(10_000, 2, () => now);
  assert.equal(breaker.isOpen(), false);
  breaker.recordFailure();
  assert.equal(breaker.isOpen(), false);
  breaker.recordFailure();
  assert.equal(breaker.isOpen(), true);
  now += 10_001;
  assert.equal(breaker.isOpen(), false);

  breaker.recordFailure(true);
  assert.equal(breaker.isOpen(), true);
  breaker.recordSuccess();
  assert.equal(breaker.isOpen(), false);
});

test('resolveFirstPlayable returns fast direct video without waiting on slow hung providers', async () => {
  const start = Date.now();
  const fastDirect = new Promise<{ kind: string; score: number }>((r) =>
    setTimeout(() => r({ kind: 'video', score: 85 }), 30)
  );
  const hungTask = new Promise<{ kind: string; score: number } | null>((r) =>
    setTimeout(() => r(null), 5000)
  );
  const result = await resolveFirstPlayable([fastDirect, hungTask], {
    isPreferredDirect: (x) => x.kind === 'video',
    score: (x) => x.score,
    directGraceMs: 40,
    timeoutMs: 2000,
  });
  const elapsed = Date.now() - start;
  assert.deepEqual(result, { kind: 'video', score: 85 });
  assert.ok(elapsed < 400, `Expected fast resolve <400ms, got ${elapsed}ms`);
});

test('resolveFirstPlayable prefers higher-scored direct video arriving within grace window', async () => {
  const mp4 = new Promise<{ kind: string; score: number; id: string }>((r) =>
    setTimeout(() => r({ kind: 'video', score: 85, id: 'mp4' }), 20)
  );
  const hls = new Promise<{ kind: string; score: number; id: string }>((r) =>
    setTimeout(() => r({ kind: 'video', score: 100, id: 'hls' }), 55)
  );
  const result = await resolveFirstPlayable([mp4, hls], {
    isPreferredDirect: (x) => x.kind === 'video',
    score: (x) => x.score,
    directGraceMs: 120,
    timeoutMs: 1500,
  });
  assert.equal(result?.id, 'hls');
});

test('resolveFirstPlayable prefers direct video over an earlier iframe fallback', async () => {
  const earlyIframe = new Promise<{ kind: string; id: string }>((r) =>
    setTimeout(() => r({ kind: 'iframe', id: 'embed' }), 15)
  );
  const laterVideo = new Promise<{ kind: string; id: string }>((r) =>
    setTimeout(() => r({ kind: 'video', id: 'direct' }), 70)
  );
  const result = await resolveFirstPlayable([earlyIframe, laterVideo], {
    isPreferredDirect: (x) => x.kind === 'video',
    fallbackGraceMs: 250,
    directGraceMs: 20,
    timeoutMs: 1500,
  });
  assert.equal(result?.id, 'direct');
});

test('decideStartupResolutionPlan allows immediate title-race playback when episode IDs are missing', () => {
  assert.equal(
    decideStartupResolutionPlan({ hasDirectStreamUrl: false, hasSankaEpisodeId: false, isOfflineReady: false }),
    'title-race-immediate'
  );
  assert.equal(
    decideStartupResolutionPlan({ hasDirectStreamUrl: false, hasSankaEpisodeId: true, isOfflineReady: false }),
    'episode-id-first'
  );
  assert.equal(
    decideStartupResolutionPlan({ hasDirectStreamUrl: true, hasSankaEpisodeId: true, isOfflineReady: false }),
    'direct-ready'
  );
  assert.equal(
    decideStartupResolutionPlan({ hasDirectStreamUrl: false, hasSankaEpisodeId: false, isOfflineReady: true }),
    'offline-ready'
  );
});

test('buildCompactStreamQueryVariants deduplicates and includes short base title fallback', () => {
  const variants = buildCompactStreamQueryVariants(
    "Frieren: Beyond Journey’s End",
    ["Sousou no Frieren", "frieren: beyond journey's end"],
    '葬送のフリーレン',
    3
  );
  assert.deepEqual(variants, [
    "Frieren: Beyond Journey's End",
    'Frieren',
    'Sousou no Frieren',
  ]);
  const rezero = buildCompactStreamQueryVariants(
    'Re:ZERO -Starting Life in Another World- Season 4',
    [],
    '',
    3
  );
  assert.deepEqual(rezero, [
    'Re:ZERO -Starting Life in Another World- Season 4',
    'Re:ZERO',
  ]);
  const seasonStrip = buildCompactStreamQueryVariants('Jujutsu Kaisen Season 3', [], '', 3);
  assert.deepEqual(seasonStrip, [
    'Jujutsu Kaisen Season 3',
    'Jujutsu Kaisen',
    'JujutsuKaisen',
  ]);
  const spaced = buildCompactStreamQueryVariants('DAN DA DAN', [], '', 2);
  assert.deepEqual(spaced, ['DAN DA DAN', 'DANDADAN']);
});
