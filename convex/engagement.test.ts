/// <reference types="vite/client" />
import { convexTest } from 'convex-test';
import { afterEach, describe, expect, test, vi } from 'vitest';

import { fixtureStory } from '../scripts/fixtureStory';
import { api } from './_generated/api';
import { nextStreak, requireLocalDate, visibleStreak } from './lib/streaks';
import schema from './schema';

const modules = import.meta.glob('./**/*.ts');
const OWNER = 'install_123e4567-e89b-42d3-a456-426614174000';
const OWNER2 = 'install_223e4567-e89b-42d3-a456-426614174000';
const TOKEN = 'a'.repeat(64);
const TOKEN2 = 'c'.repeat(64);

function upload(slug: string, releaseAt = 0) {
  const s = fixtureStory(slug);
  const audio = { url: 'https://example.com/a.m4a', durationSec: 2 };
  return {
    adminKey: 'test-admin',
    story: {
      slug: s.id, title: s.title, hook: s.hook, keyTakeaway: s.keyTakeaway, era: s.era, location: s.location,
      coverImageUrl: 'https://example.com/c.webp', chapters: s.chapters, didYouKnow: s.didYouKnow, quiz: s.quiz, sources: s.sources,
      durationSec: 64, pageCount: 32, releaseAt, proEarlyAccessAt: releaseAt - 259200000, status: 'published' as const,
    },
    pages: s.pages.map((p) => ({ page: p.page, chapter: p.chapter, text: p.text, tag: p.tag, speaker: p.speaker, audio: { ar: audio, fr: audio, es: audio, en: audio } })),
    images: s.images.map((i) => ({ page: i.page, order: i.order, type: i.type, shot: i.shot, durationSec: i.durationSec, url: 'https://example.com/i.webp' })),
  };
}

async function setup() {
  vi.stubEnv('CONVEX_ADMIN_KEY', 'test-admin');
  const t = convexTest(schema, modules);
  await t.mutation(api.admin.upsertStory, upload('story-one'));
  await t.mutation(api.admin.upsertStory, upload('story-two'));
  await t.mutation(api.installs.register, { ownerKey: OWNER, installToken: TOKEN, platform: 'android', appVersion: '0.1.0', locale: 'en' });
  await t.mutation(api.installs.register, { ownerKey: OWNER2, installToken: TOKEN2, platform: 'ios', appVersion: '0.1.0', locale: 'ar' });
  return t;
}

const today = () => new Date().toISOString().slice(0, 10);

afterEach(() => {
  vi.unstubAllEnvs();
  vi.useRealTimers();
});

describe('stamps', () => {
  test('completing a story adds exactly one stamp; replaying does not add another', async () => {
    const t = await setup();
    const args = { installToken: TOKEN, slug: 'story-one' };
    expect(await t.mutation(api.progress.complete, args)).toEqual({ newStamp: true });
    expect(await t.mutation(api.progress.complete, args)).toEqual({ newStamp: false });
    const rows = await t.run((ctx) => ctx.db.query('stamps').take(10));
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({ ownerKey: OWNER, ownerType: 'install' });
  });

  test('a story finished before stamps existed gets its stamp on the next completion', async () => {
    const t = await setup();
    const args = { installToken: TOKEN, slug: 'story-one' };
    await t.mutation(api.progress.complete, args);
    await t.run(async (ctx) => {
      for (const s of await ctx.db.query('stamps').take(10)) await ctx.db.delete('stamps', s._id);
    });
    expect(await t.mutation(api.progress.complete, args)).toEqual({ newStamp: true });
  });

  test('the passport lists only this reader’s stamps and unfinished stories', async () => {
    const t = await setup();
    await t.mutation(api.progress.complete, { installToken: TOKEN, slug: 'story-one' });
    await t.mutation(api.progress.save, { installToken: TOKEN, slug: 'story-two', page: 4 });
    await t.mutation(api.progress.complete, { installToken: TOKEN2, slug: 'story-two' });
    const mine = await t.query(api.engagement.passport, { installToken: TOKEN });
    expect(mine.stamps.map((s) => s.slug)).toEqual(['story-one']);
    expect(mine.inProgress).toEqual(['story-two']);
    const theirs = await t.query(api.engagement.passport, { installToken: TOKEN2 });
    expect(theirs).toMatchObject({ stamps: [{ slug: 'story-two' }], inProgress: [] });
  });
});

describe('streaks (server)', () => {
  test('saving pages counts the local day once and shows the streak', async () => {
    const t = await setup();
    const date = today();
    await t.mutation(api.progress.save, { installToken: TOKEN, slug: 'story-one', page: 1, localDate: date });
    await t.mutation(api.progress.save, { installToken: TOKEN, slug: 'story-one', page: 2, localDate: date });
    expect(await t.query(api.engagement.streak, { installToken: TOKEN, localDate: date })).toEqual({ currentDays: 1, bestDays: 1, listenedToday: true });
    expect(await t.query(api.engagement.streak, { installToken: TOKEN2, localDate: date })).toEqual({ currentDays: 0, bestDays: 0, listenedToday: false });
  });

  test('consecutive days add up (yesterday then today, relative to the real clock)', async () => {
    // convex-test runs functions on the real clock, so use dates around today (accepted within ±1 day).
    const t = await setup();
    const day = (offset: number) => new Date(Date.now() + offset * 86_400_000).toISOString().slice(0, 10);
    await t.mutation(api.progress.save, { installToken: TOKEN, slug: 'story-one', page: 1, localDate: day(-1) });
    await t.mutation(api.progress.save, { installToken: TOKEN, slug: 'story-one', page: 2, localDate: day(0) });
    expect(await t.query(api.engagement.streak, { installToken: TOKEN, localDate: day(0) })).toMatchObject({ currentDays: 2, bestDays: 2 });
    // Two days later without listening, the shown streak is back to 0 and the best is kept.
    expect(await t.query(api.engagement.streak, { installToken: TOKEN, localDate: day(2) })).toMatchObject({ currentDays: 0, bestDays: 2 });
  });

  test('a local date far from the server clock is refused (a wrong clock cannot add days)', async () => {
    const t = await setup();
    await expect(t.mutation(api.progress.save, { installToken: TOKEN, slug: 'story-one', page: 1, localDate: '2001-01-01' })).rejects.toThrow(/Invalid local date/);
    await expect(t.mutation(api.progress.save, { installToken: TOKEN, slug: 'story-one', page: 1, localDate: 'yesterday' })).rejects.toThrow(/Invalid local date/);
  });

  test('older app builds without a local date still save progress', async () => {
    const t = await setup();
    await t.mutation(api.progress.save, { installToken: TOKEN, slug: 'story-one', page: 3 });
    expect(await t.run((ctx) => ctx.db.query('streaks').take(5))).toHaveLength(0);
  });
});

describe('streak rules', () => {
  const s = (currentDays: number, bestDays: number, lastListenDate: string) => ({ currentDays, bestDays, lastListenDate });

  test('first day starts at 1; same day counts once; next day adds one', () => {
    const d1 = nextStreak(null, '2026-12-01');
    expect(d1).toEqual(s(1, 1, '2026-12-01'));
    expect(nextStreak(d1, '2026-12-01')).toBe(d1);
    expect(nextStreak(d1, '2026-12-02')).toEqual(s(2, 2, '2026-12-02'));
  });

  test('a missed day starts again at 1 and keeps the best streak', () => {
    expect(nextStreak(s(5, 5, '2026-12-05'), '2026-12-07')).toEqual(s(1, 5, '2026-12-07'));
  });

  test('crosses months and years', () => {
    expect(nextStreak(s(3, 3, '2026-12-31'), '2027-01-01')).toEqual(s(4, 4, '2027-01-01'));
    expect(nextStreak(s(1, 1, '2028-02-28'), '2028-02-29')).toEqual(s(2, 2, '2028-02-29'));
  });

  test('a date before the last one (flying west) changes nothing', () => {
    const prev = s(4, 4, '2026-12-10');
    expect(nextStreak(prev, '2026-12-09')).toBe(prev);
  });

  test('shown streak: alive today and yesterday, 0 after a missed day', () => {
    const prev = s(3, 6, '2026-12-10');
    expect(visibleStreak(prev, '2026-12-10')).toEqual({ currentDays: 3, bestDays: 6, listenedToday: true });
    expect(visibleStreak(prev, '2026-12-11')).toEqual({ currentDays: 3, bestDays: 6, listenedToday: false });
    expect(visibleStreak(prev, '2026-12-12')).toEqual({ currentDays: 0, bestDays: 6, listenedToday: false });
  });

  test('local dates: UTC-12 to UTC+14 accepted, impossible dates refused', () => {
    const now = Date.parse('2026-12-10T12:00:00Z');
    expect(requireLocalDate('2026-12-09', now)).toBe('2026-12-09');
    expect(requireLocalDate('2026-12-11', now)).toBe('2026-12-11');
    expect(() => requireLocalDate('2026-12-12', now)).toThrow();
    expect(() => requireLocalDate('2026-02-30', now)).toThrow();
  });
});
