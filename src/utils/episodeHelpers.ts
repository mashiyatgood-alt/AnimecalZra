import type { Episode, MediaItem } from '../types/media.ts';

export interface TimedLine {
  start: number;
  end: number;
  text: string;
}

export function buildYoutubeEmbedUrl(
  videoId: string,
  options?: { subtitleLang?: string; playbackQuality?: string }
): string {
  const cleanId = videoId.trim().replace(/[^a-zA-Z0-9_-]/g, '');
  if (!cleanId) return '';
  const params = new URLSearchParams({
    autoplay: '1',
    rel: '0',
    modestbranding: '1',
    playsinline: '1',
    enablejsapi: '1',
  });
  if (options?.subtitleLang && options.subtitleLang !== 'Off') {
    const langCodeMap: Record<string, string> = {
      English: 'en',
      Bangla: 'bn',
      Japanese: 'ja',
      Korean: 'ko',
      Spanish: 'es',
      French: 'fr',
    };
    const hl = langCodeMap[options.subtitleLang] || 'en';
    params.set('cc_load_policy', '1');
    params.set('cc_lang_pref', hl);
  }
  if (options?.playbackQuality) {
    const qMap: Record<string, string> = {
      '2160p': 'hd2160',
      '1080p': 'hd1080',
      '720p': 'hd720',
      '480p': 'large',
      '360p': 'medium',
    };
    const vq = qMap[options.playbackQuality];
    if (vq) params.set('vq', vq);
  }
  return `https://www.youtube.com/embed/${cleanId}?${params.toString()}`;
}

export function shouldShowSkipIntro(
  currentTime: number,
  introStartSeconds = 30,
  introEndSeconds = 105
): boolean {
  return currentTime >= introStartSeconds && currentTime <= introEndSeconds;
}

export function shouldShowSkipOutro(
  currentTime: number,
  durationSeconds: number
): boolean {
  if (!Number.isFinite(durationSeconds) || durationSeconds < 180) return false;
  const outroStart = Math.max(120, durationSeconds - 95);
  return currentTime >= outroStart && currentTime < durationSeconds - 3;
}

export interface MirrorMatchResult {
  quality: string;
  serverTitle: string;
  serverId: string;
}

export function findMirrorForResolution(
  qualities: Array<{ title: string; serverList: Array<{ title: string; serverId: string }> }>,
  resolution: string
): MirrorMatchResult | null {
  if (!qualities || qualities.length === 0) return null;
  const digits = resolution.replace(/\D/g, '');
  const pickServer = (q: { title: string; serverList: Array<{ title: string; serverId: string }> }) => {
    const list = q.serverList || [];
    const safe =
      list.find((s) => /mega|vidhide|filedon|blogger|ok\.ru|pixel|mp4|stream/i.test(s.title)) || list[0];
    return safe ? { quality: q.title, serverTitle: safe.title.trim(), serverId: safe.serverId } : null;
  };
  if (digits) {
    const exact = qualities.find((q) => q.title.toLowerCase().includes(digits));
    if (exact) {
      const hit = pickServer(exact);
      if (hit) return hit;
    }
  }
  for (const q of qualities) {
    const hit = pickServer(q);
    if (hit) return hit;
  }
  return null;
}

export function findMirrorForAudioLanguage(
  qualities: Array<{ title: string; serverList: Array<{ title: string; serverId: string }> }>,
  audioLang: string
): MirrorMatchResult | null {
  if (!qualities || qualities.length === 0) return null;
  const isEnglishOrDub = /english|bangla|hindi|spanish/i.test(audioLang);
  for (const q of qualities) {
    for (const s of q.serverList || []) {
      const name = s.title.toLowerCase();
      if (isEnglishOrDub && /\b(dub|eng|english|dual)\b/.test(name)) {
        return { quality: q.title, serverTitle: s.title.trim(), serverId: s.serverId };
      }
      if (!isEnglishOrDub && /\b(sub|raw|jp|orig)\b/.test(name)) {
        return { quality: q.title, serverTitle: s.title.trim(), serverId: s.serverId };
      }
    }
  }
  return null;
}

export interface JikanEpisodeMeta {
  number: number;
  title?: string;
  aired?: string;
}

export interface EpisodeSagaGroup {
  id: string;
  label: string;
  startEpisode: number;
  endEpisode: number;
  episodes: Episode[];
}

export function resolveMediaEpisodes(item: MediaItem): Episode[] {
  if (item.episodes && item.episodes.length > 0) {
    return item.episodes;
  }
  const count = Math.max(1, Math.min(2000, item.episodeCount || 1));
  return Array.from({ length: count }, (_, idx) => ({
    number: idx + 1,
    title: `${item.title} — Episode ${idx + 1}`,
    durationSeconds: 1440,
    synopsis: item.synopsis,
    stillUrl: item.bannerUrl || item.coverUrl,
    introStartSeconds: 30,
    introEndSeconds: 105,
    sceneTheme: 'kyoto-rain',
    youtubeVideoId: undefined,
  }));
}

export function buildFullEpisodeSequence(
  item: Pick<MediaItem, 'title' | 'synopsis' | 'bannerUrl' | 'coverUrl' | 'trailerYoutubeId' | 'episodeCount'>,
  scrapedEpisodes: Episode[] = [],
  jikanEpisodesMap: Map<number, JikanEpisodeMeta> = new Map(),
  knownTotalCount?: number
): Episode[] {
  const scrapedMap = new Map<number, Episode>();
  let maxScrapedNum = 0;
  for (const ep of scrapedEpisodes) {
    const num = Math.max(1, Math.floor(Number(ep.number) || 0));
    if (num > 0) {
      scrapedMap.set(num, { ...ep, number: num });
      if (num > maxScrapedNum) maxScrapedNum = num;
    }
  }

  let maxJikanNum = 0;
  for (const k of jikanEpisodesMap.keys()) {
    if (k > maxJikanNum) maxJikanNum = k;
  }

  const totalCount = Math.min(
    2500,
    Math.max(1, Number(knownTotalCount) || 0, Number(item.episodeCount) || 0, maxScrapedNum, maxJikanNum)
  );

  const fallbackStill = item.bannerUrl || item.coverUrl;
  const result: Episode[] = [];
  for (let num = 1; num <= totalCount; num++) {
    const scraped = scrapedMap.get(num);
    const jikan = jikanEpisodesMap.get(num);
    if (scraped) {
      result.push({
        ...scraped,
        title:
          jikan?.title && (!scraped.title || /^episode\s+\d+$/i.test(scraped.title.trim()))
            ? jikan.title
            : scraped.title,
        releasedAt: scraped.releasedAt || jikan?.aired,
        stillUrl: scraped.stillUrl || fallbackStill,
      });
    } else {
      result.push({
        number: num,
        title: jikan?.title || `${item.title} — Episode ${num}`,
        durationSeconds: 1440,
        synopsis: item.synopsis,
        stillUrl: fallbackStill,
        releasedAt: jikan?.aired,
        introStartSeconds: 30,
        introEndSeconds: 105,
        sceneTheme: 'kyoto-rain',
        youtubeVideoId: undefined,
      });
    }
  }
  return result;
}

interface ArcDefinition {
  id: string;
  label: string;
  start: number;
  end: number;
}

const ONE_PIECE_SAGAS: ArcDefinition[] = [
  { id: 'east-blue', label: 'East Blue Saga', start: 1, end: 61 },
  { id: 'alabasta', label: 'Alabasta Saga', start: 62, end: 135 },
  { id: 'sky-island', label: 'Sky Island Saga', start: 136, end: 206 },
  { id: 'water-7', label: 'Water 7 & Enies Lobby', start: 207, end: 325 },
  { id: 'thriller-bark', label: 'Thriller Bark Saga', start: 326, end: 384 },
  { id: 'summit-war', label: 'Summit War Saga', start: 385, end: 516 },
  { id: 'fishman-dressrosa', label: 'Fish-Man & Dressrosa', start: 517, end: 746 },
  { id: 'whole-cake', label: 'Zou & Whole Cake Island', start: 747, end: 891 },
  { id: 'wano', label: 'Wano Country Saga', start: 892, end: 1085 },
  { id: 'egghead', label: 'Egghead & Elbaph', start: 1086, end: 9999 },
];

const FRANCHISE_ARC_MAPS: Array<{
  match: (title: string, total: number) => boolean;
  arcs: ArcDefinition[];
}> = [
  {
    match: (t, maxEp) => /\bone\s*piece\b/i.test(t) && maxEp > 61,
    arcs: ONE_PIECE_SAGAS,
  },
  {
    match: (t, maxEp) => /\bnaruto\b/i.test(t) && !/shipp?u?den/i.test(t) && maxEp > 60,
    arcs: [
      { id: 'land-of-waves', label: 'Land of Waves', start: 1, end: 19 },
      { id: 'chunin-exams', label: 'Chunin Exams', start: 20, end: 67 },
      { id: 'konoha-crush', label: 'Konoha Crush', start: 68, end: 80 },
      { id: 'search-tsunade', label: 'Search for Tsunade', start: 81, end: 100 },
      { id: 'sasuke-recovery', label: 'Sasuke Recovery Mission', start: 101, end: 135 },
      { id: 'naruto-post', label: 'Post-Recovery & Finale', start: 136, end: 999 },
    ],
  },
  {
    match: (t, maxEp) => /\bnaruto\s*shipp?u?den\b/i.test(t) && maxEp > 100,
    arcs: [
      { id: 'kazekage', label: 'Kazekage Rescue', start: 1, end: 32 },
      { id: 'tenchi-bridge', label: 'Tenchi Bridge', start: 33, end: 53 },
      { id: 'akatsuki-suppression', label: 'Akatsuki Suppression', start: 54, end: 88 },
      { id: 'itachi-pursuit', label: 'Itachi Pursuit & Jiraiya', start: 89, end: 151 },
      { id: 'pains-assault', label: "Pain's Assault", start: 152, end: 175 },
      { id: 'five-kage', label: 'Five Kage Summit', start: 176, end: 215 },
      { id: 'shinobi-war-1', label: 'Fourth Shinobi World War', start: 216, end: 348 },
      { id: 'shinobi-war-2', label: 'Ten-Tails & Infinite Tsukuyomi', start: 349, end: 458 },
      { id: 'kaguya-finale', label: 'Kaguya & Finale', start: 459, end: 999 },
    ],
  },
  {
    match: (t, maxEp) => /\bbleach\b/i.test(t) && !/thousand[\s-]*year|tybw/i.test(t) && maxEp > 63,
    arcs: [
      { id: 'agent-shinigami', label: 'Substitute Shinigami', start: 1, end: 20 },
      { id: 'soul-society', label: 'Soul Society Arc', start: 21, end: 63 },
      { id: 'bount', label: 'The Bount Arc', start: 64, end: 109 },
      { id: 'arrancar', label: 'Arrancar & Hueco Mundo', start: 110, end: 212 },
      { id: 'fake-karakura', label: 'Fake Karakura Town', start: 213, end: 316 },
      { id: 'lost-agent', label: 'Fullbring / Lost Agent', start: 317, end: 999 },
    ],
  },
  {
    match: (t, maxEp) => /\bhunter\s*[x×]\s*hunter\b/i.test(t) && maxEp > 75,
    arcs: [
      { id: 'hunter-exam', label: 'Hunter Exam', start: 1, end: 26 },
      { id: 'heavens-arena', label: 'Heavens Arena', start: 27, end: 38 },
      { id: 'yorknew', label: 'Yorknew City Arc', start: 39, end: 58 },
      { id: 'greed-island', label: 'Greed Island', start: 59, end: 75 },
      { id: 'chimera-ant', label: 'Chimera Ant Arc', start: 76, end: 136 },
      { id: 'election', label: 'Chairman Election', start: 137, end: 999 },
    ],
  },
  {
    match: (t, maxEp) => /\bdragon\s*ball\s*z\b/i.test(t) && maxEp > 100,
    arcs: [
      { id: 'saiyan-saga', label: 'Saiyan Saga', start: 1, end: 35 },
      { id: 'frieza-saga', label: 'Namek & Frieza Saga', start: 36, end: 117 },
      { id: 'cell-saga', label: 'Androids & Cell Saga', start: 118, end: 199 },
      { id: 'buu-saga', label: 'Majin Buu Saga', start: 200, end: 999 },
    ],
  },
  {
    match: (t, maxEp) => /\bblack\s*clover\b/i.test(t) && maxEp > 60,
    arcs: [
      { id: 'magic-knights', label: 'Magic Knights & Dungeon', start: 1, end: 27 },
      { id: 'eye-midnight', label: 'Eye of the Midnight Sun', start: 28, end: 50 },
      { id: 'royal-knights', label: 'Royal Knights Exam', start: 51, end: 84 },
      { id: 'elf-reincarnation', label: 'Elf Reincarnation', start: 85, end: 120 },
      { id: 'spade-kingdom', label: 'Spade Kingdom Raid', start: 121, end: 999 },
    ],
  },
  {
    match: (t, maxEp) => /\bjujutsu\s*kaisen\b/i.test(t) && /season\s*2|s2|2nd/i.test(t) && maxEp >= 10 && maxEp <= 30,
    arcs: [
      { id: 'hidden-inventory', label: 'Hidden Inventory / Premature Death', start: 1, end: 5 },
      { id: 'shibuya-incident', label: 'Shibuya Incident Arc', start: 6, end: 99 },
    ],
  },
  {
    match: (t, maxEp) => /\bjujutsu\s*kaisen\b/i.test(t) && !/season\s*[234]|0\b/i.test(t) && maxEp >= 18 && maxEp <= 26,
    arcs: [
      { id: 'fearsome-womb', label: 'Fearsome Womb & Vs. Mahito', start: 1, end: 13 },
      { id: 'kyoto-goodwill', label: 'Kyoto Goodwill Event', start: 14, end: 21 },
      { id: 'death-painting', label: 'Death Painting Arc', start: 22, end: 99 },
    ],
  },
  {
    match: (t, maxEp) =>
      /\b(demon\s*slayer|kimetsu\s*no\s*yaiba)\b/i.test(t) &&
      !/entertainment|swordsmith|hashira|mugen/i.test(t) &&
      maxEp >= 20 &&
      maxEp <= 28,
    arcs: [
      { id: 'final-selection', label: 'Final Selection & Asakusa', start: 1, end: 14 },
      { id: 'natagumo', label: 'Mt. Natagumo Arc', start: 15, end: 21 },
      { id: 'rehab-training', label: 'Rehabilitation Training', start: 22, end: 99 },
    ],
  },
  {
    match: (t, maxEp) => /\b(attack\s*on\s*titan|shingeki\s*no\s*kyojin)\b/i.test(t) && !/season\s*[234]|final/i.test(t) && maxEp >= 20 && maxEp <= 28,
    arcs: [
      { id: 'trost', label: 'Fall of Shiganshina & Trost', start: 1, end: 13 },
      { id: 'female-titan', label: 'Female Titan Arc', start: 14, end: 99 },
    ],
  },
];

export function getAnimeSagaGroups(title: string, episodes: Episode[]): EpisodeSagaGroup[] {
  if (!episodes || episodes.length === 0) return [];
  const sorted = [...episodes].sort((a, b) => a.number - b.number);
  const maxEp = sorted[sorted.length - 1].number;

  const matchedFranchise = FRANCHISE_ARC_MAPS.find((entry) => entry.match(title || '', maxEp));
  if (matchedFranchise) {
    const groups: EpisodeSagaGroup[] = [];
    for (const arc of matchedFranchise.arcs) {
      const eps = sorted.filter((ep) => ep.number >= arc.start && ep.number <= arc.end);
      if (eps.length > 0) {
        groups.push({
          id: arc.id,
          label: `${arc.label} (Ep ${eps[0].number}–${eps[eps.length - 1].number})`,
          startEpisode: eps[0].number,
          endEpisode: eps[eps.length - 1].number,
          episodes: eps,
        });
      }
    }
    if (groups.length > 0) return groups;
  }

  if (sorted.length <= 36) {
    return [
      {
        id: 'all-episodes',
        label: `All Episodes (${sorted[0].number}–${sorted[sorted.length - 1].number})`,
        startEpisode: sorted[0].number,
        endEpisode: sorted[sorted.length - 1].number,
        episodes: sorted,
      },
    ];
  }

  const chunkSize = sorted.length > 200 ? 100 : 50;
  const groups: EpisodeSagaGroup[] = [];
  for (let i = 0; i < sorted.length; i += chunkSize) {
    const slice = sorted.slice(i, i + chunkSize);
    const startEp = slice[0].number;
    const endEp = slice[slice.length - 1].number;
    const arcIdx = Math.floor(i / chunkSize) + 1;
    groups.push({
      id: `arc-${arcIdx}`,
      label: `Part ${arcIdx} · Ep ${startEp}–${endEp}`,
      startEpisode: startEp,
      endEpisode: endEp,
      episodes: slice,
    });
  }
  return groups;
}

export function buildEpisodeSubtitleLines(
  item: MediaItem,
  episode: Episode,
  language: string
): TimedLine[] {
  if (language === 'Bangla') {
    const cleanSynopsis = (episode.synopsis || item.synopsis || '').replace(/\s+/g, ' ').trim();
    const sentences = cleanSynopsis.split(/(?<=[.!?])\s+/).map((s) => s.trim()).filter((s) => s.length > 5);
    return [
      { start: 0, end: 12, text: `${item.title} — পর্ব ${episode.number}: ${episode.title}` },
      { start: 12, end: 30, text: `${item.origin} ${item.mediaType} (${item.year}) · স্টুডিও: ${item.studioOrAuthor}` },
      { start: 30, end: 70, text: sentences[0] ? `চরিত্র সংলাপ: ${sentences[0]}` : `${item.title}: এই বিশেষ পর্বে রোমাঞ্চকর ঘটনা ঘটছে।` },
      { start: 70, end: 130, text: sentences[1] ? `দৃশ্যপট: ${sentences[1]}` : `শক্তি ও কৌশলের লড়াইয়ে নতুন মোড়!` },
      { start: 130, end: 350, text: sentences[2] ? `কাহিনী: ${sentences[2]}` : `পরবর্তী দৃশ্যে রহস্যের উন্মোচন হচ্ছে।` },
      { start: 350, end: 1800, text: `${item.title} — পর্ব ${episode.number} সাবটাইটেল সহ soraka.tv-তে চলছে।` },
    ];
  }

  // English (default)
  const cleanSynopsis = (episode.synopsis || item.synopsis || '').replace(/\s+/g, ' ').trim();
  const sentences = cleanSynopsis.split(/(?<=[.!?])\s+/).map((s) => s.trim()).filter((s) => s.length > 5);
  return [
    { start: 0, end: 12, text: `${item.title} — Episode ${episode.number}: ${episode.title}` },
    { start: 12, end: 30, text: `${item.origin} ${item.mediaType} (${item.year}) · Studio: ${item.studioOrAuthor}` },
    { start: 30, end: 70, text: sentences[0] ? `Dialog: "${sentences[0]}"` : `"${item.title}: Unfolding new secrets in this thrilling episode."` },
    { start: 70, end: 130, text: sentences[1] ? `Narrator: "${sentences[1]}"` : `"The stakes are rising as power awakens."` },
    { start: 130, end: 350, text: sentences[2] ? `Plot: "${sentences[2]}"` : `"An unexpected encounter changes everything."` },
    { start: 350, end: 1800, text: `${item.title} — Episode ${episode.number} continuing live on soraka.tv.` },
  ];
}

export function collectUntriedMirrors(
  qualities: Array<{ title: string; serverList: Array<{ title: string; serverId: string }> }>,
  activeServerLabel: string,
  failedServerIds: ReadonlySet<string>
): Array<MirrorMatchResult & { label: string }> {
  const result: Array<MirrorMatchResult & { label: string }> = [];
  for (const q of qualities || []) {
    for (const srv of q.serverList || []) {
      const serverTitle = String(srv.title || '').trim();
      const label = `${q.title} · ${serverTitle}`;
      if (
        !srv.serverId ||
        label === activeServerLabel ||
        serverTitle === activeServerLabel ||
        failedServerIds.has(srv.serverId)
      ) {
        continue;
      }
      result.push({
        quality: q.title,
        serverTitle,
        serverId: srv.serverId,
        label,
      });
    }
  }
  return result;
}

export function buildExcludeProviderParam(failedProviders: Iterable<string>): string {
  const normalized = new Set<string>();
  for (const raw of failedProviders) {
    const clean = String(raw || '').trim().toLowerCase();
    if (clean) normalized.add(clean);
  }
  return Array.from(normalized).join(',');
}

