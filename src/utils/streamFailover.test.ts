import test from 'node:test';
import assert from 'node:assert/strict';
import {
  evaluatePlaybackStallRecovery,
  normalizeProgressAdvance,
  scoreStreamHostReliability,
  shouldFailoverZeroVideoDimensions,
} from './streamFailover';
import { collectUntriedMirrors } from './episodeHelpers';

test('evaluatePlaybackStallRecovery ignores paused, ended, or healthy playing streams', () => {
  assert.equal(
    evaluatePlaybackStallRecovery({
      isStreamVideo: true,
      hasStreamUrl: true,
      isLoadingStream: false,
      isPaused: true,
      isEnded: false,
      isBuffering: true,
      readyState: 1,
      stallElapsedMs: 12000,
      recoveryAttempt: 0,
      isHls: false,
    }),
    'none'
  );

  assert.equal(
    evaluatePlaybackStallRecovery({
      isStreamVideo: true,
      hasStreamUrl: true,
      isLoadingStream: false,
      isPaused: false,
      isEnded: false,
      isBuffering: false,
      readyState: 4,
      stallElapsedMs: 10000,
      recoveryAttempt: 0,
      isHls: true,
    }),
    'none'
  );
});

test('evaluatePlaybackStallRecovery escalates HLS soft reload then fast mirror switch', () => {
  assert.equal(
    evaluatePlaybackStallRecovery({
      isStreamVideo: true,
      hasStreamUrl: true,
      isLoadingStream: false,
      isPaused: false,
      isEnded: false,
      isBuffering: true,
      readyState: 1,
      stallElapsedMs: 5000,
      recoveryAttempt: 0,
      isHls: true,
    }),
    'hls-restart-load'
  );

  assert.equal(
    evaluatePlaybackStallRecovery({
      isStreamVideo: true,
      hasStreamUrl: true,
      isLoadingStream: false,
      isPaused: false,
      isEnded: false,
      isBuffering: true,
      readyState: 1,
      stallElapsedMs: 9000,
      recoveryAttempt: 1,
      isHls: true,
    }),
    'switch-mirror'
  );
});

test('evaluatePlaybackStallRecovery switches direct MP4 mirror when stalled past threshold', () => {
  assert.equal(
    evaluatePlaybackStallRecovery({
      isStreamVideo: true,
      hasStreamUrl: true,
      isLoadingStream: false,
      isPaused: false,
      isEnded: false,
      isBuffering: true,
      readyState: 1,
      stallElapsedMs: 7800,
      recoveryAttempt: 0,
      isHls: false,
    }),
    'switch-mirror'
  );
});

test('scoreStreamHostReliability ranks HLS and fast CDNs ahead of throttled hosts and archive.org', () => {
  const hlsScore = scoreStreamHostReliability('https://hls.xtwap.top/video/index.m3u8', 'GDRIVE');
  const ahScore = scoreStreamHostReliability('https://rk.animeheaven.me/video.mp4?abc', 'Global HD');
  const mp4Score = scoreStreamHostReliability('https://mp4upload.com/embed.mp4', 'MP4');
  const pdScore = scoreStreamHostReliability('https://pixeldrain.com/api/file/vSeZ4dwc', '1080p');
  const archiveScore = scoreStreamHostReliability('https://archive.org/download/ep1.mp4', 'Archive HD Direct');

  assert.ok(hlsScore > ahScore);
  assert.ok(ahScore > mp4Score);
  assert.ok(mp4Score > pdScore);
  assert.ok(mp4Score > archiveScore);
});

test('shouldFailoverZeroVideoDimensions flags audio-only black-screen videos without blocking healthy playback', () => {
  assert.equal(
    shouldFailoverZeroVideoDimensions({
      isStreamVideo: true,
      isPaused: false,
      isEnded: false,
      readyState: 3,
      videoWidth: 0,
      videoHeight: 0,
      currentTime: 2.1,
      elapsedMs: 1200,
    }),
    true
  );
  assert.equal(
    shouldFailoverZeroVideoDimensions({
      isStreamVideo: true,
      isPaused: false,
      isEnded: false,
      readyState: 2,
      videoWidth: 0,
      videoHeight: 0,
      currentTime: 0,
      elapsedMs: 4200,
    }),
    true
  );
  assert.equal(
    shouldFailoverZeroVideoDimensions({
      isStreamVideo: true,
      isPaused: false,
      isEnded: false,
      readyState: 4,
      videoWidth: 1280,
      videoHeight: 720,
      currentTime: 5.0,
      elapsedMs: 6000,
    }),
    false
  );
  assert.equal(
    shouldFailoverZeroVideoDimensions({
      isStreamVideo: true,
      isPaused: true,
      isEnded: false,
      readyState: 3,
      videoWidth: 0,
      videoHeight: 0,
      currentTime: 3.0,
      elapsedMs: 5000,
    }),
    false
  );
  assert.equal(
    shouldFailoverZeroVideoDimensions({
      isStreamVideo: true,
      isPaused: false,
      isEnded: false,
      readyState: 1,
      videoWidth: 0,
      videoHeight: 0,
      currentTime: 0.2,
      elapsedMs: 5000,
    }),
    false
  );
});

test('normalizeProgressAdvance detects real forward frame progress', () => {
  assert.equal(normalizeProgressAdvance(-1, 0), false);
  assert.equal(normalizeProgressAdvance(-1, 0.2), true);
  assert.equal(normalizeProgressAdvance(12.0, 12.01), false);
  assert.equal(normalizeProgressAdvance(12.0, 12.25), true);
});

test('collectUntriedMirrors skips active server matched by bare serverTitle or full label', () => {
  const mirrors = collectUntriedMirrors(
    [
      {
        title: '1080p / 720p HD',
        serverList: [
          { title: 'Global HD · CC', serverId: 'url:https://cc.animeheaven.me/video.mp4' },
          { title: 'CEPAT', serverId: 'srv-cepat-1' },
        ],
      },
      {
        title: '720p',
        serverList: [{ title: 'BACKUP', serverId: 'srv-backup-1' }],
      },
    ],
    'Global HD · CC',
    new Set(['srv-backup-1'])
  );

  assert.deepEqual(
    mirrors.map((m) => m.serverId),
    ['srv-cepat-1']
  );
});
