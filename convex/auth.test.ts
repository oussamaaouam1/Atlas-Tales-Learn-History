/// <reference types="vite/client" />
import { convexTest } from 'convex-test';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';

import { fixtureStory } from '../scripts/fixtureStory';
import { api } from './_generated/api';
import { EMAIL_COOLDOWN_MS, INSTALL_COOLDOWN_MS, MAX_CODE_ATTEMPTS } from './auth';
import schema from './schema';

const modules = import.meta.glob('./**/*.ts');
const PHONE_A = { ownerKey: 'install_123e4567-e89b-42d3-a456-426614174000', token: 'a'.repeat(64) };
const PHONE_B = { ownerKey: 'install_223e4567-e89b-42d3-a456-426614174000', token: 'b'.repeat(64) };
const EMAIL = 'Parent@Example.com';

function upload(slug: string) {
  const s = fixtureStory(slug);
  const audio = { url: 'https://example.com/a.m4a', durationSec: 2 };
  return {
    adminKey: 'test-admin',
    story: {
      slug: s.id, title: s.title, hook: s.hook, keyTakeaway: s.keyTakeaway, era: s.era, location: s.location,
      coverImageUrl: 'https://example.com/c.webp', chapters: s.chapters, didYouKnow: s.didYouKnow, quiz: s.quiz, sources: s.sources,
      durationSec: 64, pageCount: 32, releaseAt: 0, proEarlyAccessAt: 0, status: 'published' as const,
    },
    pages: s.pages.map((p) => ({ page: p.page, chapter: p.chapter, text: p.text, tag: p.tag, speaker: p.speaker, audio: { ar: audio, fr: audio, es: audio, en: audio } })),
    images: s.images.map((i) => ({ page: i.page, order: i.order, type: i.type, shot: i.shot, durationSec: i.durationSec, url: 'https://example.com/i.webp' })),
  };
}

let sentEmails: Array<{ to: string[]; text: string; subject: string }> = [];

beforeEach(() => {
  vi.stubEnv('CONVEX_ADMIN_KEY', 'test-admin');
  vi.stubEnv('RESEND_API_KEY', 're_test');
  vi.stubEnv('AUTH_EMAIL_FROM', 'Atlas Tales <hello@example.com>');
  sentEmails = [];
  vi.stubGlobal('fetch', vi.fn(async (_url: string, init: { body: string }) => {
    sentEmails.push(JSON.parse(init.body));
    return new Response('{}', { status: 200 });
  }));
});

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

// convex-test runs functions on the real clock, so time passing is simulated by moving stored timestamps back.
async function advance(t: ReturnType<typeof convexTest>, ms: number) {
  await t.run(async (ctx) => {
    for (const row of await ctx.db.query('emailCodes').take(20)) {
      await ctx.db.patch('emailCodes', row._id, {
        lastSentAtMs: row.lastSentAtMs - ms,
        sendWindowStartMs: row.sendWindowStartMs - ms,
        expiresAtMs: row.expiresAtMs === 0 ? 0 : row.expiresAtMs - ms,
      });
    }
    for (const row of await ctx.db.query('installs').take(20)) {
      if (row.lastEmailCodeAtMs !== undefined) await ctx.db.patch('installs', row._id, { lastEmailCodeAtMs: row.lastEmailCodeAtMs - ms });
    }
  });
}

async function setup() {
  const t = convexTest(schema, modules);
  await t.mutation(api.admin.upsertStory, upload('story-one'));
  await t.mutation(api.admin.upsertStory, upload('story-two'));
  for (const p of [PHONE_A, PHONE_B]) {
    await t.mutation(api.installs.register, { ownerKey: p.ownerKey, installToken: p.token, platform: 'android', appVersion: '0.1.0', locale: 'en' });
  }
  return t;
}

async function requestCode(t: ReturnType<typeof convexTest>, token: string, email = EMAIL): Promise<string> {
  await t.action(api.auth.requestEmailCode, { installToken: token, email, locale: 'en' });
  const code = sentEmails.at(-1)?.text.match(/\b\d{6}\b/)?.[0];
  if (!code) throw new Error('no code in email');
  return code;
}

describe('email code sign-in', () => {
  test('sends a 6-digit code to the lower-cased email and stores only its hash', async () => {
    const t = await setup();
    const code = await requestCode(t, PHONE_A.token);
    expect(sentEmails[0]?.to).toEqual(['parent@example.com']);
    const rows = await t.run((ctx) => ctx.db.query('emailCodes').take(5));
    expect(rows).toHaveLength(1);
    expect(rows[0]?.codeHash).toMatch(/^[0-9a-f]{64}$/);
    expect(JSON.stringify(rows)).not.toContain(code);
  });

  test('the right code signs in; the account query shows the email', async () => {
    const t = await setup();
    expect(await t.query(api.auth.account, { installToken: PHONE_A.token })).toEqual({ signedIn: false });
    const code = await requestCode(t, PHONE_A.token);
    expect(await t.mutation(api.auth.verifyEmailCode, { installToken: PHONE_A.token, email: EMAIL, code })).toEqual({ ok: true, email: 'parent@example.com' });
    expect(await t.query(api.auth.account, { installToken: PHONE_A.token })).toEqual({ signedIn: true, email: 'parent@example.com' });
  });

  test('a code works only once', async () => {
    const t = await setup();
    const code = await requestCode(t, PHONE_A.token);
    await t.mutation(api.auth.verifyEmailCode, { installToken: PHONE_A.token, email: EMAIL, code });
    expect(await t.mutation(api.auth.verifyEmailCode, { installToken: PHONE_B.token, email: EMAIL, code })).toEqual({ ok: false, reason: 'expired' });
  });

  test('wrong codes are counted and lock the code after the limit, even if the right one comes later', async () => {
    const t = await setup();
    const code = await requestCode(t, PHONE_A.token);
    const wrong = code === '000000' ? '111111' : '000000';
    for (let i = 1; i < MAX_CODE_ATTEMPTS; i++) {
      expect(await t.mutation(api.auth.verifyEmailCode, { installToken: PHONE_A.token, email: EMAIL, code: wrong })).toEqual({ ok: false, reason: 'wrong' });
    }
    expect(await t.mutation(api.auth.verifyEmailCode, { installToken: PHONE_A.token, email: EMAIL, code: wrong })).toEqual({ ok: false, reason: 'locked' });
    expect(await t.mutation(api.auth.verifyEmailCode, { installToken: PHONE_A.token, email: EMAIL, code })).toEqual({ ok: false, reason: 'locked' });
    expect(await t.query(api.auth.account, { installToken: PHONE_A.token })).toEqual({ signedIn: false });
  });

  test('codes expire after 10 minutes', async () => {
    const t = await setup();
    const code = await requestCode(t, PHONE_A.token);
    await advance(t, 10 * 60 * 1000 + 1);
    expect(await t.mutation(api.auth.verifyEmailCode, { installToken: PHONE_A.token, email: EMAIL, code })).toEqual({ ok: false, reason: 'expired' });
  });

  test('asking again too soon is refused (per install and per email)', async () => {
    const t = await setup();
    await requestCode(t, PHONE_A.token);
    await expect(t.action(api.auth.requestEmailCode, { installToken: PHONE_A.token, email: 'other@example.com', locale: 'en' })).rejects.toThrow(/wait/);
    await advance(t, INSTALL_COOLDOWN_MS);
    await expect(t.action(api.auth.requestEmailCode, { installToken: PHONE_B.token, email: EMAIL, locale: 'en' })).rejects.toThrow(/wait/);
    await advance(t, EMAIL_COOLDOWN_MS);
    await requestCode(t, PHONE_B.token);
    expect(sentEmails).toHaveLength(2);
  });

  test('invalid emails and a missing email setup are refused', async () => {
    const t = await setup();
    await expect(t.action(api.auth.requestEmailCode, { installToken: PHONE_A.token, email: 'not-an-email', locale: 'en' })).rejects.toThrow(/Invalid email/);
    vi.stubEnv('RESEND_API_KEY', '');
    await expect(t.action(api.auth.requestEmailCode, { installToken: PHONE_A.token, email: EMAIL, locale: 'en' })).rejects.toThrow(/not set up/);
  });

  test('an unknown install token cannot ask for a code or sign in', async () => {
    const t = await setup();
    await expect(t.action(api.auth.requestEmailCode, { installToken: 'c'.repeat(64), email: EMAIL, locale: 'en' })).rejects.toThrow(/Unknown install/);
    await expect(t.mutation(api.auth.verifyEmailCode, { installToken: 'c'.repeat(64), email: EMAIL, code: '123456' })).rejects.toThrow(/Unknown install/);
  });
});

describe('data follows the account across phones', () => {
  test('progress and stamps from phone A appear on phone B after signing in on both', async () => {
    const t = await setup();
    await t.mutation(api.progress.save, { installToken: PHONE_A.token, slug: 'story-one', page: 7 });
    await t.mutation(api.progress.complete, { installToken: PHONE_A.token, slug: 'story-two' });
    await t.mutation(api.auth.verifyEmailCode, { installToken: PHONE_A.token, email: EMAIL, code: await requestCode(t, PHONE_A.token) });

    await advance(t, EMAIL_COOLDOWN_MS);
    await t.mutation(api.auth.verifyEmailCode, { installToken: PHONE_B.token, email: EMAIL, code: await requestCode(t, PHONE_B.token) });

    expect(await t.query(api.progress.get, { installToken: PHONE_B.token, slug: 'story-one' })).toMatchObject({ currentPage: 7, maxPageReached: 7 });
    expect((await t.query(api.engagement.passport, { installToken: PHONE_B.token })).stamps.map((s) => s.slug)).toEqual(['story-two']);
  });

  test('merging keeps the furthest page, one stamp per story and the best streak', async () => {
    const t = await setup();
    const today = new Date().toISOString().slice(0, 10);
    // Phone A: page 20 of story one, stamp for story two, signed in.
    await t.mutation(api.progress.save, { installToken: PHONE_A.token, slug: 'story-one', page: 20, localDate: today });
    await t.mutation(api.progress.complete, { installToken: PHONE_A.token, slug: 'story-two' });
    await t.mutation(api.auth.verifyEmailCode, { installToken: PHONE_A.token, email: EMAIL, code: await requestCode(t, PHONE_A.token) });
    // Phone B (anonymous): page 5 of story one, also a stamp for story two.
    await advance(t, EMAIL_COOLDOWN_MS);
    await t.mutation(api.progress.save, { installToken: PHONE_B.token, slug: 'story-one', page: 5, localDate: today });
    await t.mutation(api.progress.complete, { installToken: PHONE_B.token, slug: 'story-two' });
    await t.mutation(api.auth.verifyEmailCode, { installToken: PHONE_B.token, email: EMAIL, code: await requestCode(t, PHONE_B.token) });

    expect(await t.query(api.progress.get, { installToken: PHONE_A.token, slug: 'story-one' })).toMatchObject({ currentPage: 5, maxPageReached: 20 });
    const stamps = await t.run((ctx) => ctx.db.query('stamps').take(10));
    expect(stamps).toHaveLength(1);
    expect(stamps[0]?.ownerType).toBe('user');
    const streaks = await t.run((ctx) => ctx.db.query('streaks').take(10));
    expect(streaks).toHaveLength(1);
    expect(streaks[0]).toMatchObject({ ownerType: 'user', currentDays: 1, bestDays: 1 });
  });

  test('new progress while signed in is saved to the account', async () => {
    const t = await setup();
    await t.mutation(api.auth.verifyEmailCode, { installToken: PHONE_A.token, email: EMAIL, code: await requestCode(t, PHONE_A.token) });
    await t.mutation(api.progress.save, { installToken: PHONE_A.token, slug: 'story-one', page: 3 });
    const rows = await t.run((ctx) => ctx.db.query('storyProgress').take(5));
    expect(rows[0]).toMatchObject({ ownerType: 'user' });
    expect(rows[0]?.ownerKey).toMatch(/^user_/);
  });
});

describe('sign out and delete account', () => {
  test('signing out returns the phone to an empty anonymous state; signing in again brings the data back', async () => {
    const t = await setup();
    await t.mutation(api.progress.complete, { installToken: PHONE_A.token, slug: 'story-one' });
    await t.mutation(api.auth.verifyEmailCode, { installToken: PHONE_A.token, email: EMAIL, code: await requestCode(t, PHONE_A.token) });
    await t.mutation(api.auth.signOut, { installToken: PHONE_A.token });
    expect(await t.query(api.auth.account, { installToken: PHONE_A.token })).toEqual({ signedIn: false });
    expect((await t.query(api.engagement.passport, { installToken: PHONE_A.token })).stamps).toEqual([]);
    await advance(t, EMAIL_COOLDOWN_MS);
    await t.mutation(api.auth.verifyEmailCode, { installToken: PHONE_A.token, email: EMAIL, code: await requestCode(t, PHONE_A.token) });
    expect((await t.query(api.engagement.passport, { installToken: PHONE_A.token })).stamps.map((s) => s.slug)).toEqual(['story-one']);
  });

  test('deleting the account needs a fresh code, removes all its data and signs out every phone', async () => {
    const t = await setup();
    await t.mutation(api.progress.save, { installToken: PHONE_A.token, slug: 'story-one', page: 4, localDate: new Date().toISOString().slice(0, 10) });
    await t.mutation(api.progress.complete, { installToken: PHONE_A.token, slug: 'story-two' });
    await t.mutation(api.auth.verifyEmailCode, { installToken: PHONE_A.token, email: EMAIL, code: await requestCode(t, PHONE_A.token) });
    await advance(t, EMAIL_COOLDOWN_MS);
    await t.mutation(api.auth.verifyEmailCode, { installToken: PHONE_B.token, email: EMAIL, code: await requestCode(t, PHONE_B.token) });

    expect(await t.mutation(api.auth.deleteAccount, { installToken: PHONE_A.token, code: '000000' })).toMatchObject({ ok: false });
    await advance(t, EMAIL_COOLDOWN_MS);
    const code = await requestCode(t, PHONE_A.token);
    expect(await t.mutation(api.auth.deleteAccount, { installToken: PHONE_A.token, code })).toEqual({ ok: true });

    const left = await t.run(async (ctx) => ({
      users: await ctx.db.query('users').take(5),
      progress: await ctx.db.query('storyProgress').take(5),
      stamps: await ctx.db.query('stamps').take(5),
      streaks: await ctx.db.query('streaks').take(5),
      codes: await ctx.db.query('emailCodes').take(5),
    }));
    expect(left).toEqual({ users: [], progress: [], stamps: [], streaks: [], codes: [] });
    expect(await t.query(api.auth.account, { installToken: PHONE_B.token })).toEqual({ signedIn: false });
  });

  test('deleting requires being signed in', async () => {
    const t = await setup();
    await expect(t.mutation(api.auth.deleteAccount, { installToken: PHONE_A.token, code: '123456' })).rejects.toThrow(/Not signed in/);
  });
});
