import { ConvexError, v } from 'convex/values';

import { internal } from './_generated/api';
import type { Doc } from './_generated/dataModel';
import { action, env, internalMutation, mutation, query, type MutationCtx } from './_generated/server';
import { requireInstall } from './lib/installAuth';
import { deleteOwnerData, mergeInstallIntoUser } from './lib/merge';

// Optional parent login (BUILD_GUIDE §7.8): a 6-digit code sent by email links this install to a family account.
export const CODE_TTL_MS = 10 * 60 * 1000;
export const MAX_CODE_ATTEMPTS = 5;
export const EMAIL_COOLDOWN_MS = 60 * 1000;
export const INSTALL_COOLDOWN_MS = 30 * 1000;
const SEND_WINDOW_MS = 60 * 60 * 1000;
const MAX_SENDS_PER_WINDOW = 5;
const MAX_LINKED_INSTALLS = 100;

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const CODE_PATTERN = /^[0-9]{6}$/;

/** Lower-cases and trims an email, or throws if it does not look like one. */
export function normalizeEmail(raw: string): string {
  const email = raw.trim().toLowerCase();
  if (email.length > 254 || !EMAIL_PATTERN.test(email)) throw new ConvexError('Invalid email');
  return email;
}

async function sha256Hex(text: string): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
  return Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, '0')).join('');
}

function hashCode(email: string, code: string): Promise<string> {
  return sha256Hex(`${email}:${code}`);
}

function randomCode(): string {
  // Rejection sampling avoids modulo bias.
  const buf = new Uint32Array(1);
  for (;;) {
    crypto.getRandomValues(buf);
    const n = buf[0]!;
    if (n < 4_294_000_000) return String(n % 1_000_000).padStart(6, '0');
  }
}

function newUserKey(): string {
  const b = new Uint8Array(16);
  crypto.getRandomValues(b);
  b[6] = (b[6]! & 0x0f) | 0x40;
  b[8] = (b[8]! & 0x3f) | 0x80;
  const h = Array.from(b, (x) => x.toString(16).padStart(2, '0')).join('');
  return `user_${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`;
}

const accountValidator = v.union(
  v.object({ signedIn: v.literal(false) }),
  v.object({ signedIn: v.literal(true), email: v.string() }),
);

/** Whether this install is signed in to a parent account. */
export const account = query({
  args: { installToken: v.string() },
  returns: accountValidator,
  handler: async (ctx, args) => {
    const install = await requireInstall(ctx, args.installToken);
    if (!install.linkedUserKey) return { signedIn: false as const };
    const user = await ctx.db
      .query('users')
      .withIndex('by_ownerKey', (q) => q.eq('ownerKey', install.linkedUserKey!))
      .unique();
    if (!user) return { signedIn: false as const };
    return { signedIn: true as const, email: user.email };
  },
});

/** Creates (or replaces) the pending code for an email after the throttles pass. Returns the code for sending. */
export const prepareEmailCode = internalMutation({
  args: { installToken: v.string(), email: v.string() },
  returns: v.object({ code: v.string() }),
  handler: async (ctx, args) => {
    const install = await requireInstall(ctx, args.installToken);
    const email = normalizeEmail(args.email);
    const now = Date.now();
    if (install.lastEmailCodeAtMs !== undefined && now - install.lastEmailCodeAtMs < INSTALL_COOLDOWN_MS) {
      throw new ConvexError('Please wait before asking for another code');
    }
    const code = randomCode();
    const codeHash = await hashCode(email, code);
    const row = await ctx.db.query('emailCodes').withIndex('by_email', (q) => q.eq('email', email)).unique();
    if (row) {
      if (now - row.lastSentAtMs < EMAIL_COOLDOWN_MS) throw new ConvexError('Please wait before asking for another code');
      const inWindow = now - row.sendWindowStartMs < SEND_WINDOW_MS;
      if (inWindow && row.sendsInWindow >= MAX_SENDS_PER_WINDOW) throw new ConvexError('Too many codes, try again later');
      await ctx.db.patch('emailCodes', row._id, {
        codeHash,
        expiresAtMs: now + CODE_TTL_MS,
        attempts: 0,
        sendWindowStartMs: inWindow ? row.sendWindowStartMs : now,
        sendsInWindow: inWindow ? row.sendsInWindow + 1 : 1,
        lastSentAtMs: now,
      });
    } else {
      await ctx.db.insert('emailCodes', {
        email,
        codeHash,
        expiresAtMs: now + CODE_TTL_MS,
        attempts: 0,
        sendWindowStartMs: now,
        sendsInWindow: 1,
        lastSentAtMs: now,
      });
    }
    await ctx.db.patch('installs', install._id, { lastEmailCodeAtMs: now });
    return { code };
  },
});

const EMAIL_TEXT: Record<string, { subject: string; body: (code: string) => string }> = {
  en: { subject: 'Your Atlas Tales code', body: (c) => `Your Atlas Tales sign-in code is ${c}. It expires in 10 minutes. If you did not ask for it, you can ignore this email.` },
  fr: { subject: 'Votre code Atlas Tales', body: (c) => `Votre code de connexion Atlas Tales est ${c}. Il expire dans 10 minutes. Si vous ne l’avez pas demandé, ignorez cet e-mail.` },
  es: { subject: 'Tu código de Atlas Tales', body: (c) => `Tu código para iniciar sesión en Atlas Tales es ${c}. Caduca en 10 minutos. Si no lo has pedido, puedes ignorar este correo.` },
  ar: { subject: 'رمز Atlas Tales الخاص بك', body: (c) => `رمز تسجيل الدخول إلى Atlas Tales هو ${c}، وتنتهي صلاحيته بعد 10 دقائق. إن لم تطلبه فتجاهل هذه الرسالة.` },
};

/** Sends a 6-digit sign-in code by email (Resend). */
export const requestEmailCode = action({
  args: { installToken: v.string(), email: v.string(), locale: v.string() },
  returns: v.null(),
  handler: async (ctx, args) => {
    if (!env.RESEND_API_KEY || !env.AUTH_EMAIL_FROM) throw new ConvexError('Email sign-in is not set up yet');
    const email = normalizeEmail(args.email);
    const { code } = await ctx.runMutation(internal.auth.prepareEmailCode, { installToken: args.installToken, email });
    const text = EMAIL_TEXT[args.locale] ?? EMAIL_TEXT.en!;
    const res = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: { Authorization: `Bearer ${env.RESEND_API_KEY}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ from: env.AUTH_EMAIL_FROM, to: [email], subject: text.subject, text: text.body(code) }),
    });
    if (!res.ok) throw new ConvexError('Could not send the email, please try again');
    return null;
  },
});

type CodeCheck = { ok: true } | { ok: false; reason: 'expired' | 'wrong' | 'locked' };

/** Checks a code; a wrong guess is counted (and kept, because this returns instead of throwing). */
async function checkCode(ctx: MutationCtx, email: string, code: string): Promise<CodeCheck> {
  const row = await ctx.db.query('emailCodes').withIndex('by_email', (q) => q.eq('email', email)).unique();
  if (!row || row.codeHash === '' || Date.now() > row.expiresAtMs) return { ok: false, reason: 'expired' };
  if (row.attempts >= MAX_CODE_ATTEMPTS) return { ok: false, reason: 'locked' };
  if (!CODE_PATTERN.test(code) || (await hashCode(email, code)) !== row.codeHash) {
    await ctx.db.patch('emailCodes', row._id, { attempts: row.attempts + 1 });
    return { ok: false, reason: row.attempts + 1 >= MAX_CODE_ATTEMPTS ? 'locked' : 'wrong' };
  }
  // Single use: clear the code but keep the row for the send throttle.
  await ctx.db.patch('emailCodes', row._id, { codeHash: '', expiresAtMs: 0 });
  return { ok: true };
}

const verifyResultValidator = v.union(
  v.object({ ok: v.literal(true), email: v.string() }),
  v.object({ ok: v.literal(false), reason: v.union(v.literal('expired'), v.literal('wrong'), v.literal('locked')) }),
);

/** Signs this install in with the emailed code; its progress, stamps and streak move into the account. */
export const verifyEmailCode = mutation({
  args: { installToken: v.string(), email: v.string(), code: v.string() },
  returns: verifyResultValidator,
  handler: async (ctx, args) => {
    const install = await requireInstall(ctx, args.installToken);
    const email = normalizeEmail(args.email);
    const check = await checkCode(ctx, email, args.code.trim());
    if (!check.ok) return check;
    const now = Date.now();
    let user: Doc<'users'> | null = await ctx.db.query('users').withIndex('by_email', (q) => q.eq('email', email)).unique();
    if (!user) {
      const id = await ctx.db.insert('users', { ownerKey: newUserKey(), email, createdAtMs: now, lastSignInAtMs: now });
      user = await ctx.db.get('users', id);
      if (!user) throw new ConvexError('Could not create the account');
    } else {
      await ctx.db.patch('users', user._id, { lastSignInAtMs: now });
    }
    // Switching accounts on the same phone: the phone's own data is merged only when coming from anonymous mode.
    if (!install.linkedUserKey) await mergeInstallIntoUser(ctx, install.ownerKey, user.ownerKey);
    await ctx.db.patch('installs', install._id, { linkedUserKey: user.ownerKey, lastSeenAtMs: now });
    return { ok: true as const, email };
  },
});

/** Signs this install out; it goes back to anonymous mode (the account keeps its data). */
export const signOut = mutation({
  args: { installToken: v.string() },
  returns: v.null(),
  handler: async (ctx, args) => {
    const install = await requireInstall(ctx, args.installToken);
    if (install.linkedUserKey) await ctx.db.patch('installs', install._id, { linkedUserKey: undefined });
    return null;
  },
});

/**
 * Deletes the signed-in account and all its data (required by both stores and GDPR, §7.8).
 * Needs a fresh code sent to the account's email; every linked install goes back to anonymous mode.
 */
export const deleteAccount = mutation({
  args: { installToken: v.string(), code: v.string() },
  returns: v.union(v.object({ ok: v.literal(true) }), v.object({ ok: v.literal(false), reason: v.union(v.literal('expired'), v.literal('wrong'), v.literal('locked')) })),
  handler: async (ctx, args) => {
    const install = await requireInstall(ctx, args.installToken);
    if (!install.linkedUserKey) throw new ConvexError('Not signed in');
    const userKey = install.linkedUserKey;
    const user = await ctx.db.query('users').withIndex('by_ownerKey', (q) => q.eq('ownerKey', userKey)).unique();
    if (!user) throw new ConvexError('Not signed in');
    const check = await checkCode(ctx, user.email, args.code.trim());
    if (!check.ok) return check;
    await deleteOwnerData(ctx, userKey);
    for (const linked of await ctx.db
      .query('installs')
      .withIndex('by_linkedUserKey', (q) => q.eq('linkedUserKey', userKey))
      .take(MAX_LINKED_INSTALLS)) {
      await ctx.db.patch('installs', linked._id, { linkedUserKey: undefined });
    }
    const codeRow = await ctx.db.query('emailCodes').withIndex('by_email', (q) => q.eq('email', user.email)).unique();
    if (codeRow) await ctx.db.delete('emailCodes', codeRow._id);
    await ctx.db.delete('users', user._id);
    return { ok: true as const };
  },
});
