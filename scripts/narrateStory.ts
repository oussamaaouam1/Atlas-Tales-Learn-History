/**
 * Story narration with Gemini TTS (owner, BACKLOG #32, #123): one voice per story language, style for
 * listeners of all ages, AAC/M4A output (STORY_SPEC §10: audio/<lang>/<page>.m4a).
 *
 * Batch mode (default): consecutive pages of one chapter go in ONE request (up to --max-chars). The text
 * model (separate free quota) then locates where each page starts in the recording, cuts snap to the
 * nearest pause, and a transcript check compares every page's first and last words with its text; wrong
 * pages are redone one page per request. (Cutting at the longest pauses alone failed: the voice pauses as
 * long between sentences as between pages.) --batch page = one request per page.
 *
 * Free-tier friendly: paced requests, retries on 429 using the server's retry delay, skips files already
 * made, reuses downloaded audio, and stops cleanly on a daily quota so a later run resumes.
 *
 * Usage: pnpm story:narrate <folder> [--lang en,ar] [--pages 1-13] [--batch chapter|page] [--max-chars 4500]
 *          [--voice Name] [--voice-test Sulafat,Charon] [--check] [--redo 27,30] [--delay 7000] [--timings-only] [--check-fallback]
 *          [--tts-only] [--cuts cuts.json] [--start-key 2]
 *   Keys alternate per request and the rotation carries over between runs (content/_key-turns.json).
 *   --check: transcribe existing pages (text model, one request per ~14 pages) and redo, one page per
 *   request, any page that does not start and end like its text. Runs automatically after each batch.
 *   --check --dry: only report wrong pages (deletes nothing).
 *   --resplit --pages A-B: join existing pages A..B and cut them again (no TTS request).
 * Env (.env.local): GEMINI_API_KEY (+ GEMINI_API_KEY_2, … rotated on daily quota); optional GEMINI_CHECK_MODEL,
 *   (--check-fallback: also use FALLBACK_CHECK_MODEL when it is used up on every key),
 *   FFMPEG (path to ffmpeg). Models: MODEL_BY_LANG, locked per story-language in audio/<lang>/_narration.json.
 * --tts-only (owner, #146): Gemini only records. No transcript/alignment request, no automatic retake; batch
 *   recordings are kept as _wav/<lang>/b<A>-<B>.wav (pauses listed) for review, single pages are made directly.
 * _spoken.json (optional, #159): {"fr": {"36": "…"}} narrates those words instead of the page text.
 * --cuts cuts.json: cut kept recordings offline at reviewed page starts, snapped to pauses (see parseCuts).
 * Safe (owner, #136): never deletes a recording (rejected pages go to _rejected/, re-splits back up to
 *   _backup/), never prints a key.
 */
import { execFile } from 'node:child_process';
import { existsSync, statSync } from 'node:fs';
import { copyFile, mkdir, readdir, readFile, rename, rm, writeFile } from 'node:fs/promises';
import { basename, join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { promisify } from 'node:util';
import { parseFile } from 'music-metadata';

import { languages, type Story } from './storySchema';

const run = promisify(execFile);
const ENDPOINT = 'https://generativelanguage.googleapis.com/v1beta/interactions';
export const DEFAULT_MODEL = 'gemini-3.8-flash-tts';
export const FLASH_TTS = 'gemini-3.8-flash-tts';
export const FLASH_LITE_TTS = 'gemini-3.8-flash-lite-tts';

type Lang = (typeof languages)[number];

/** One voice per language for every story (owner, #123/#139: GPT-6.3-Astra's picks from the samples, accepted by the owner). */
/** Arabic is a male voice in new stories (owner, #155; Astra chose Schedar, backup Charon). Zheng He and Mansa Musa keep Gacrux via their locks. */
export const VOICE_BY_LANG: Record<Lang, string> = { en: 'Sulafat', fr: 'Vindemiatrix', es: 'Achird', ar: 'Schedar' };

/**
 * Model per language for a NEW story-language (owner, #136): Arabic on 3.8 Flash (better Arabic), the others on
 * 3.8 Flash Lite so the Flash quota stays for Arabic. 3.1 Flash TTS is not used: it shuts down on 18 Dec 2026
 * and a later redo could not match its voice. Once a story-language starts, its model and voice are locked.
 */
/**
 * Speaking speed for new recordings (owner, #137: voices were a little hurried; 85% chosen by ear). Applied
 * once, to the downloaded recording before it is cut into pages (pitch unchanged), so re-cuts never slow twice.
 */
export const NARRATION_TEMPO = 0.85;

/** ffmpeg filter for a speed (none at normal speed). */
export function tempoFilter(tempo: number): string[] {
  return tempo === 1 ? [] : ['-af', `atempo=${tempo}`];
}

export const MODEL_BY_LANG: Record<Lang, string> = { en: FLASH_LITE_TTS, fr: FLASH_LITE_TTS, es: FLASH_LITE_TTS, ar: FLASH_TTS };

/** Free-plan API keys from the environment: GEMINI_API_KEY first, then GEMINI_API_KEY_2, _3… (duplicates dropped). */
export function keysFromEnv(env: Record<string, string | undefined>): string[] {
  const names = Object.keys(env)
    .filter((n) => /^GEMINI_API_KEY(_\d+)?$/.test(n))
    .sort((a, b) => Number(a.split('_')[3] ?? 1) - Number(b.split('_')[3] ?? 1));
  return [...new Set(names.map((n) => env[n]?.trim()).filter((k): k is string => !!k))];
}

/**
 * Rotates the free keys (owner, #136). A key whose daily quota for a model is used up is skipped for that model
 * for the rest of the run; same model on another key = the same voice. Keys are never printed.
 */
export class KeyPool {
  private readonly spent = new Set<string>();
  private readonly turns = new Map<string, number>();
  /** `turns`: where each model's rotation stopped last run (Astra, #148: separate CLI runs all began at key 1). */
  constructor(private readonly keys: readonly string[], turns: Record<string, number> = {}) {
    if (!keys.length) throw new Error('Missing GEMINI_API_KEY in .env.local');
    for (const [model, turn] of Object.entries(turns)) if (Number.isInteger(turn) && turn >= 0) this.turns.set(model, turn);
  }
  /** Rotation state to save between runs (turn counters only; never keys). */
  turnState(): Record<string, number> {
    return Object.fromEntries(this.turns);
  }
  /** --start-key N: every model's next request starts on key N (1-based). */
  startAt(keyNumber: number, models: readonly string[]): void {
    if (!Number.isInteger(keyNumber) || keyNumber < 1 || keyNumber > this.keys.length) throw new Error(`--start-key must be 1-${this.keys.length}`);
    for (const m of models) this.turns.set(m, keyNumber - 1);
  }
  get size(): number {
    return this.keys.length;
  }
  /** Keys still usable for a model, in order (index is 0-based; logs say "key 1", "key 2"). */
  available(model: string): { key: string; index: number }[] {
    return this.keys.map((key, index) => ({ key, index })).filter((k) => !this.spent.has(`${k.index}:${model}`));
  }
  /**
   * Keys to try for the next request, taking turns (owner, #147: use both keys, not key 2 only once key 1 is
   * used up). Each call starts one key further on; keys out of daily quota are skipped.
   */
  inTurn(model: string): { key: string; index: number }[] {
    const turn = this.turns.get(model) ?? 0;
    this.turns.set(model, turn + 1);
    const start = turn % this.keys.length;
    return this.available(model).sort((a, b) => ((a.index - start + this.keys.length) % this.keys.length) - ((b.index - start + this.keys.length) % this.keys.length));
  }
  spend(index: number, model: string): void {
    this.spent.add(`${index}:${model}`);
  }
  /** Removes any key from a message before it is shown. */
  redact(text: string): string {
    return this.keys.reduce((t, k) => t.split(k).join('[key]'), text);
  }
}

/**
 * One short style note for every request of a story-language (owner, #139, after GPT-6.3-Astra and the docs:
 * short, reusable notes drift less; the same note for batches, redos and samples keeps retakes matching).
 */
export const STORY_STYLE = 'warm, clear storytelling, unhurried, quiet wonder';
/** The note used before #139; story-languages already recorded with it keep it for their redos. */
export const LEGACY_STYLE = 'warm, clear storyteller for all ages, unhurried; a long pause between paragraphs';

export function ttsRequest(text: string, voice: string, style: string, model = DEFAULT_MODEL, withStyle = true) {
  const annotations = withStyle ? [{ type: 'speech_metadata', style }] : [];
  return {
    model,
    input: [{ type: 'user_input', content: [{ type: 'text', text, annotations }] }],
    response_format: { type: 'audio' },
    generation_config: { speech_config: [{ voice }] },
  };
}

interface InteractionResponse {
  steps?: { type?: string; content?: { type?: string; data?: string }[] }[];
}

/** Base64 audio from an Interactions response: the last audio item of the model_output step. */
export function audioFromResponse(json: InteractionResponse): string | null {
  const items = (json.steps ?? [])
    .filter((s) => s.type === 'model_output')
    .flatMap((s) => s.content ?? [])
    .filter((c) => c.type === 'audio' && typeof c.data === 'string');
  return items.at(-1)?.data ?? null;
}

/** Seconds to wait from a 429 body (RetryInfo "30s") or Retry-After header; null if absent. */
export function retryDelaySeconds(body: string, retryAfter: string | null): number | null {
  if (retryAfter && Number.isFinite(Number(retryAfter))) return Number(retryAfter);
  const match = /"retryDelay"\s*:\s*"(\d+(?:\.\d+)?)s"/.exec(body);
  return match ? Number(match[1]) : null;
}

/** True when the error is a daily quota (stop for today) rather than a per-minute limit. */
export function isDailyQuota(body: string): boolean {
  return /PerDay|per day|daily/i.test(body);
}

/** Silent test placeholders (~1.5 KB) count as missing, so a later run replaces them with narration. */
export const PLACEHOLDER_MAX_BYTES = 5000;
export function hasNarration(file: string): boolean {
  return existsSync(file) && statSync(file).size > PLACEHOLDER_MAX_BYTES;
}

/** Splits a page's narration evenly across its images (image durationSec, STORY_SPEC §8). */
export function splitDuration(totalSec: number, imageCount: number): number[] {
  if (imageCount <= 0) return [];
  const each = Math.max(0.5, Math.round((totalSec / imageCount) * 10) / 10);
  return Array.from({ length: imageCount }, () => each);
}

/** Groups consecutive page numbers of the same chapter into requests of at most maxChars (≥ 1 page each). */
export function planBatches(pages: readonly { page: number; chapter: number; chars: number }[], maxChars: number): number[][] {
  const batches: number[][] = [];
  let current: number[] = [];
  let chars = 0;
  let last: { page: number; chapter: number } | null = null;
  for (const p of pages) {
    const breaks = last !== null && (p.chapter !== last.chapter || p.page !== last.page + 1 || chars + p.chars > maxChars);
    if (breaks && current.length) {
      batches.push(current);
      current = [];
      chars = 0;
    }
    current.push(p.page);
    chars += p.chars;
    last = p;
  }
  if (current.length) batches.push(current);
  return batches;
}

export interface Silence {
  start: number;
  end: number;
}

/** Silences from ffmpeg silencedetect output. */
export function parseSilences(log: string): Silence[] {
  const out: Silence[] = [];
  let start: number | null = null;
  for (const line of log.split(/\r?\n/)) {
    const s = /silence_start:\s*(-?\d+(?:\.\d+)?)/.exec(line);
    if (s) start = Math.max(0, Number(s[1]));
    const e = /silence_end:\s*(\d+(?:\.\d+)?)/.exec(line);
    if (e && start !== null) {
      out.push({ start, end: Number(e[1]) });
      start = null;
    }
  }
  return out;
}

/** Words for comparing a transcript with the page text: lower case, no accents/diacritics/punctuation. */
export function normalizeWords(text: string): string[] {
  return text
    .toLowerCase()
    .normalize('NFKD')
    .replace(/\p{M}/gu, '')
    .replace(/ـ/g, '') // Arabic tatweel
    .replace(/ة/g, 'ه') // ة → ه
    .replace(/ى/g, 'ي') // ى → ي
    .replace(/[^\p{L}\p{N}\s]/gu, ' ')
    .split(/\s+/)
    .filter(Boolean);
}

/** Length of the longest common subsequence of two word lists (order-aware, tolerant of a few errors). */
export function commonWords(a: readonly string[], b: readonly string[]): number {
  const dp = Array.from({ length: a.length + 1 }, () => new Array<number>(b.length + 1).fill(0));
  for (let i = 1; i <= a.length; i++)
    for (let j = 1; j <= b.length; j++) dp[i]![j] = a[i - 1] === b[j - 1] ? dp[i - 1]![j - 1]! + 1 : Math.max(dp[i - 1]![j]!, dp[i]![j - 1]!);
  return dp[a.length]![b.length]!;
}

/** The clip begins with the previous page's ending (a sentence that belongs there moved here). */
export function startsWithTailOf(prev: string, heard: readonly string[]): boolean {
  const tail = normalizeWords(prev).slice(-8);
  return tail.length >= 4 && commonWords(tail, heard.slice(0, 35)) >= Math.min(6, tail.length);
}

/** The clip ends with the next page's opening. */
export function endsWithHeadOf(next: string, heard: readonly string[]): boolean {
  const head = normalizeWords(next).slice(0, 8);
  return head.length >= 4 && commonWords(head, heard.slice(-35)) >= Math.min(6, head.length);
}

/**
 * True when a clip's transcript is this page and only this page (owner, #123: a cut one sentence off moves a
 * neighbour's sentence into the page). The first/last words must match, except where numbers are spoken
 * differently ("four hundred" vs "400"): then most of the page's words must be there and the clip must not
 * start with the previous page's last words or end with the next page's first words.
 */
export function transcriptMatches(expected: string, transcript: string, prev?: string, next?: string): boolean {
  const e = normalizeWords(expected);
  const t = normalizeWords(transcript);
  if (!e.length || !t.length) return false;
  const need = Math.min(4, e.length);
  const coverage = commonWords(e, t) / e.length;
  const startsLikePrev = prev ? startsWithTailOf(prev, t) : false;
  const endsLikeNext = next ? endsWithHeadOf(next, t) : false;
  const startOk = commonWords(e.slice(0, 6), t.slice(0, 9)) >= need || (coverage >= 0.75 && !startsLikePrev);
  const endOk = commonWords(e.slice(-6), t.slice(-9)) >= need || (coverage >= 0.75 && !endsLikeNext);
  return coverage >= 0.6 && startOk && endOk && startsWithFirstWords(e, t) && endsWithLastWords(e, t) && !startsLikePrev && !endsLikeNext;
}

/**
 * The page's very last words must be heard at the very end (Astra, Zheng He FR p27: "met le cap" without
 * "à l'ouest" passed the looser end test). At least 2 of the last 3 words within the last 5 heard. A page
 * ending with a number is exempt (numbers are spoken as words, so the transcript may write them out).
 */
/**
 * The page's first words must be heard at the very start (Astra, Zheng He ES p28 lost "En el cuarto viaje" and
 * passed). At least 2 of the first 3 words within the first 5 heard; a page starting with a number is exempt.
 */
export function startsWithFirstWords(expected: readonly string[], heard: readonly string[]): boolean {
  const head = expected.slice(0, 3);
  if (head.some((w) => /\d/.test(w))) return true;
  return commonWords(head, heard.slice(0, 5)) >= Math.min(2, head.length);
}

export function endsWithLastWords(expected: readonly string[], heard: readonly string[]): boolean {
  const tail = expected.slice(-3);
  if (tail.some((w) => /\d/.test(w))) return true;
  return commonWords(tail, heard.slice(-5)) >= Math.min(2, tail.length);
}

/** "27", "27,30" or "25-27,30" → page numbers within the story. */
export function parsePageList(arg: string, count: number): number[] {
  const pages = arg.split(',').flatMap((part) => parsePages(part.trim(), count));
  return [...new Set(pages)].sort((a, b) => a - b);
}

function parsePages(arg: string | undefined, count: number): number[] {
  if (!arg) return Array.from({ length: count }, (_, i) => i + 1);
  const [a, b] = arg.split('-').map(Number);
  const from = a ?? 1;
  const to = b ?? from;
  return Array.from({ length: to - from + 1 }, (_, i) => from + i).filter((p) => p >= 1 && p <= count);
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** WAV (RIFF header) or headerless 24 kHz mono 16-bit PCM, which some models return. */
export function isWav(audio: Buffer): boolean {
  return audio.subarray(0, 4).toString('ascii') === 'RIFF';
}

/** ffmpeg input arguments for the downloaded audio. */
export function ffmpegInput(audio: Buffer, path: string): string[] {
  return isWav(audio) ? ['-i', path] : ['-f', 's16le', '-ar', '24000', '-ac', '1', '-i', path];
}

/** Some models (e.g. 3.1 Flash TTS preview) reject style notes; then we send the plain transcript. */
export function rejectsStyle(status: number, body: string): boolean {
  return status === 400 && /speech (metadata|annotations) (is|are) not supported/i.test(body);
}

class DailyQuota extends Error {}

/** The error message from a Gemini error body (JSON {"error": {"message"}} or plain text), one line, short. */
export function errorMessage(body: string): string {
  let text = body;
  try {
    text = (JSON.parse(body) as { error?: { message?: string } }).error?.message ?? body;
  } catch {
    // plain text body
  }
  return text.replace(/\s+/g, ' ').trim().slice(0, 180);
}

/** Proof line for a daily limit (owner, #148): status, model, key number, UTC time and the API's own words. */
export function quotaLine(model: string, keyIndex: number, at: Date, message: string): string {
  return `HTTP 429 daily limit: ${model}, key ${keyIndex + 1}, ${at.toISOString().replace(/\.\d+Z$/, 'Z')}: ${message}`;
}

async function synthesizeWith(text: string, voice: string, style: string, key: string, model: string): Promise<Buffer> {
  let withStyle = true;
  for (let attempt = 1; attempt <= 8; attempt++) {
    const res = await fetch(ENDPOINT, {
      method: 'POST',
      headers: { 'x-goog-api-key': key, 'Content-Type': 'application/json' },
      body: JSON.stringify(ttsRequest(text, voice, style, model, withStyle)),
    });
    const body = await res.text();
    if (res.ok) {
      const data = audioFromResponse(JSON.parse(body) as InteractionResponse);
      if (!data) throw new Error(`No audio in response: ${body.slice(0, 300)}`);
      return Buffer.from(data, 'base64');
    }
    if (withStyle && rejectsStyle(res.status, body)) {
      console.log('  warning: this model refused the style note; recorded without it (listen to this one)');
      withStyle = false;
      continue;
    }
    if (res.status === 429 || res.status >= 500) {
      if (res.status === 429 && isDailyQuota(body)) throw new DailyQuota(errorMessage(body));
      const wait = retryDelaySeconds(body, res.headers.get('retry-after')) ?? Math.min(300, 10 * 2 ** attempt);
      console.log(`  ${res.status}: waiting ${Math.ceil(wait)} s (attempt ${attempt}/8)`);
      await sleep(Math.ceil(wait * 1000) + 500);
      continue;
    }
    throw new Error(`TTS failed (${res.status}): ${body.slice(0, 400)}`);
  }
  throw new Error('TTS kept failing after 8 attempts');
}

/** One TTS request on the first key that still has quota for the model; DailyQuota when every key is used up. */
async function synthesize(text: string, voice: string, style: string, pool: KeyPool, model: string): Promise<Buffer> {
  const order = pool.inTurn(model);
  await saveTurns(pool);
  for (const { key, index } of order) {
    try {
      console.log(`  key ${index + 1}`);
      return await synthesizeWith(text, voice, style, key, model);
    } catch (e) {
      if (!(e instanceof DailyQuota)) throw e;
      pool.spend(index, model);
      console.log(`  ${pool.redact(quotaLine(model, index, new Date(), e.message))}${pool.available(model).length ? '; switching key' : ''}`);
    }
  }
  throw new DailyQuota(`every key has used its daily ${model} quota`);
}

/** Where key rotation is kept between runs: content/_key-turns.json (git-ignored; turn counters only). */
let turnsFile: string | null = null;
async function saveTurns(pool: KeyPool): Promise<void> {
  if (turnsFile) await writeFile(turnsFile, JSON.stringify(pool.turnState(), null, 2));
}

interface Ctx {
  pool: KeyPool;
  model: string;
  /** Speed of the story-language being recorded (from its lock). */
  tempo: number;
  /** Style note of the story-language being recorded (from its lock). */
  style: string;
  /** Text models for transcripts and alignment, in order: the next one is used when every key has used the previous. */
  checkModels: readonly string[];
  /** Owner (#146): Gemini only records; no transcript or alignment request ever, no automatic retake. */
  ttsOnly: boolean;
  /** What the narrator reads where it differs from the page text (_spoken.json, #159). */
  spoken: Spoken;
  ffmpeg: string;
  delayMs: number;
  maxChars: number;
}

export const DEFAULT_CHECK_MODEL = 'gemini-3.8-flash';
/**
 * Backup text model with its own free quota, used with --check-fallback once the main one is used up on every key
 * (#145: GPT-6.3-Astra found it catches the FR 27 / ES 28 cut pages and passes good Arabic pages).
 */
export const FALLBACK_CHECK_MODEL = 'gemini-3.5-flash-lite';

/** First (model, key) that still has quota, models in order of preference; null when all are used up. */
export function checkSlot(pool: KeyPool, models: readonly string[]): { model: string; key: string; index: number } | null {
  for (const model of models) {
    const slot = pool.inTurn(model)[0];
    if (slot) return { model, ...slot };
  }
  return null;
}
const LANGUAGE_NAMES: Record<Lang, string> = { en: 'English', fr: 'French', es: 'Spanish', ar: 'Arabic' };

/**
 * One JSON request to the text model (its free quota is separate from TTS). `validate` turns the parsed
 * answer into a result or throws (then it retries). Returns null when the model is unavailable.
 */
async function askJson<T>(ctx: Ctx, parts: object[], validate: (answer: unknown) => T, what: string): Promise<T | null> {
  if (ctx.ttsOnly) {
    console.log(`  ${what}: skipped (TTS-only: no text-model request)`);
    return null;
  }
  for (let attempt = 1; attempt <= 4; attempt++) {
    const slot = checkSlot(ctx.pool, ctx.checkModels);
    if (!slot) {
      console.log(`  ${what}: daily quota of the text model(s) used up on every key; run again later`);
      return null;
    }
    if (slot.model !== ctx.checkModels[0]) console.log(`  ${what}: using backup text model ${slot.model}`);
    const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${slot.model}:generateContent`, {
      method: 'POST',
      headers: { 'x-goog-api-key': slot.key, 'Content-Type': 'application/json' },
      body: JSON.stringify({ contents: [{ role: 'user', parts }], generationConfig: { responseMimeType: 'application/json', temperature: 0 } }),
    });
    const body = await res.text();
    if (res.ok) {
      try {
        const json = JSON.parse(body) as { candidates?: { content?: { parts?: { text?: string }[] } }[] };
        return validate(JSON.parse(json.candidates?.[0]?.content?.parts?.map((p) => p.text ?? '').join('') ?? ''));
      } catch (e) {
        console.log(`  ${what}: unreadable answer (${e instanceof Error ? e.message : e}); attempt ${attempt}/4`);
        continue;
      }
    }
    if (res.status === 429 && isDailyQuota(body)) {
      console.log(`  ${ctx.pool.redact(quotaLine(slot.model, slot.index, new Date(), errorMessage(body)))}`);
      ctx.pool.spend(slot.index, slot.model);
      attempt--; // not a failed attempt: try the next key
      continue;
    }
    if (res.status === 429 || res.status >= 500) {
      await sleep(Math.ceil((retryDelaySeconds(body, res.headers.get('retry-after')) ?? 20) * 1000) + 500);
      continue;
    }
    console.log(`  ${what} failed (${res.status}): ${body.slice(0, 200)}`);
    return null;
  }
  return null;
}

/** Seconds from a model timestamp: 12.5, "12.5", "0:12.5" or "01:02:03". */
export function toSeconds(value: unknown): number {
  if (typeof value === 'number') return value;
  const parts = String(value).trim().split(':').map(Number);
  if (parts.some((p) => !Number.isFinite(p))) return Number.NaN;
  return parts.reduce((acc, p) => acc * 60 + p, 0);
}

/**
 * Page spans from the model's page start times (and the end of the last page), each snapped to the nearest
 * pause so cuts land in silence (owner, #123: cutting at the longest pauses put sentences on the wrong page;
 * the voice pauses as long between sentences as between pages). Null if the times are not in order.
 */
export function snapSpans(starts: readonly number[], end: number, silences: readonly Silence[], total: number, window = 1.5): { from: number; to: number }[] | null {
  const times = [...starts, end];
  if (times.some((t) => !Number.isFinite(t)) || times.some((t, i) => i > 0 && t <= times[i - 1]!)) return null;
  const near = (t: number, edge: 'start' | 'end') =>
    silences
      .filter((s) => Math.abs((edge === 'end' ? s.end : s.start) - t) <= window)
      .sort((a, b) => Math.abs((edge === 'end' ? a.end : a.start) - t) - Math.abs((edge === 'end' ? b.end : b.start) - t))[0];
  const spans: { from: number; to: number }[] = [];
  for (let i = 0; i < starts.length; i++) {
    // A page starts where speech resumes after a pause, and ends shortly into the next pause.
    // The first page starts at the very beginning of the audio (Astra, Zheng He ES p28: a late located start
    // cut "En el cuarto viaje"), mirroring the last page running to the real end.
    const s = i === 0 ? null : near(starts[i]!, 'end');
    const from = i === 0 ? 0 : s ? Math.max(s.start, s.end - 0.25) : Math.max(0, starts[i]! - 0.15);
    const nextT = i + 1 < starts.length ? starts[i + 1]! : end;
    const n = i + 1 < starts.length ? near(nextT, 'end') : null;
    // The last page keeps everything to the real end of the audio (Astra: a pause before the final words
    // was taken for the end, cutting "à l'ouest").
    const to = i + 1 < starts.length ? (n ? Math.min(n.end, n.start + 0.3) : nextT - 0.15) : total;
    if (to <= from) return null;
    spans.push({ from, to });
  }
  return spans;
}

async function pauses(ctx: Ctx, wav: string): Promise<{ total: number; silences: Silence[] }> {
  const total = (await parseFile(wav)).format.duration ?? 0;
  const { stderr } = await run(ctx.ffmpeg, ['-hide_banner', '-i', wav, '-af', 'silencedetect=noise=-38dB:d=0.2', '-f', 'null', '-']);
  return { total, silences: parseSilences(stderr) };
}

/** Per language and page, the words to speak instead of the displayed text (e.g. Roman numerals spelled out). */
export type Spoken = Partial<Record<Lang, Record<string, string>>>;

/**
 * Reads <story>/_spoken.json (Astra/owner, #159: TTS has no pronunciation control, so "LXXII" is fixed in the
 * words sent to it; the page text readers see is unchanged): {"fr": {"36": "…"}}.
 */
export function parseSpoken(json: unknown, pageCount: number): Spoken {
  if (typeof json !== 'object' || json === null || Array.isArray(json)) throw new Error('_spoken.json must be an object of languages');
  const out: Spoken = {};
  for (const [lang, pages] of Object.entries(json)) {
    if (!(languages as readonly string[]).includes(lang)) throw new Error(`_spoken.json: unknown language "${lang}"`);
    if (typeof pages !== 'object' || pages === null || Array.isArray(pages)) throw new Error(`_spoken.json ${lang}: expected {"page": "text"}`);
    for (const [page, text] of Object.entries(pages as Record<string, unknown>)) {
      const n = Number(page);
      if (!Number.isInteger(n) || n < 1 || n > pageCount) throw new Error(`_spoken.json ${lang}: page "${page}" is not 1-${pageCount}`);
      if (typeof text !== 'string' || !text.trim()) throw new Error(`_spoken.json ${lang} page ${page}: text is empty`);
    }
    out[lang as Lang] = pages as Record<string, string>;
  }
  return out;
}

/** The words to narrate for a page: the _spoken.json version if any, else the page text. */
export function spokenText(story: Story, spoken: Spoken, page: number, lang: Lang): string {
  return (spoken[lang]?.[String(page)] ?? story.pages[page - 1]!.text[lang]).trim();
}

/** One recording to cut offline (#146): its pages and where each starts, in seconds of _wav/<lang>/<recording>.wav. */
export interface CutPlan {
  recording: string;
  pages: number[];
  /** Omit (or leave empty) to only prepare the WAV and list its pauses. */
  starts?: number[];
  /** Where the last listed page ends (e.g. the next page's start, when later pages are re-recorded); default: the real end. */
  end?: number;
}

/** Reads a cuts file: {"lang": "ar", "batches": [{"recording": "b14-20", "pages": [14, …], "starts": [0, 41.2, …]}]}. */
export function parseCuts(json: unknown, pageCount: number): { lang: Lang; batches: CutPlan[] } {
  const j = json as { lang?: unknown; batches?: unknown };
  if (typeof j?.lang !== 'string' || !(languages as readonly string[]).includes(j.lang)) throw new Error('cuts: "lang" must be en, fr, es or ar');
  if (!Array.isArray(j.batches) || !j.batches.length) throw new Error('cuts: "batches" must be a non-empty list');
  const batches = j.batches.map((b: unknown, i): CutPlan => {
    const { recording, pages, starts, end } = (b ?? {}) as { recording?: unknown; pages?: unknown; starts?: unknown; end?: unknown };
    const where = `cuts batch ${i + 1}`;
    if (typeof recording !== 'string' || !/^[\w-]+$/.test(recording)) throw new Error(`${where}: "recording" must be a file name like "b14-20"`);
    if (!Array.isArray(pages) || !pages.length || pages.some((n) => !Number.isInteger(n) || n < 1 || n > pageCount))
      throw new Error(`${where}: "pages" must be page numbers 1-${pageCount}`);
    if (pages.some((n, k) => k > 0 && n !== pages[k - 1] + 1)) throw new Error(`${where}: "pages" must be consecutive`);
    if (starts === undefined || (Array.isArray(starts) && !starts.length)) return { recording, pages };
    if (!Array.isArray(starts) || starts.length !== pages.length) throw new Error(`${where}: "starts" needs one time per page (${pages.length})`);
    const secs = starts.map(toSeconds);
    if (secs.some((t, k) => !Number.isFinite(t) || t < 0 || (k > 0 && t <= secs[k - 1]!))) throw new Error(`${where}: "starts" must be increasing times in seconds`);
    if (end === undefined) return { recording, pages, starts: secs };
    const endSec = toSeconds(end);
    if (!Number.isFinite(endSec) || endSec <= secs.at(-1)!) throw new Error(`${where}: "end" must come after the last start`);
    return { recording, pages, starts: secs, end: endSec };
  });
  return { lang: j.lang as Lang, batches };
}

/** Asks the text model where each page starts in a recording, then snaps to pauses. Null if unavailable. */
async function alignSpans(ctx: Ctx, wav: string, texts: readonly string[], lang: Lang): Promise<{ from: number; to: number }[] | null> {
  if (ctx.ttsOnly) return null;
  const { total, silences } = await pauses(ctx, wav);
  const numbered = texts.map((t, i) => `[${i + 1}] ${t}`).join('\n\n');
  const prompt = `This ${LANGUAGE_NAMES[lang]} recording (${total.toFixed(1)} s) reads the ${texts.length} numbered passages below in order; it may start with a few extra words before passage 1. For each passage give the time in seconds where its FIRST word starts, and the time where the LAST word of passage ${texts.length} ends. Return JSON {"starts": [seconds, ...] (exactly ${texts.length} numbers), "end": seconds}.\n\n${numbered}`;
  const data = (await readFile(wav)).toString('base64');
  return askJson(
    ctx,
    [{ text: prompt }, { inline_data: { mime_type: 'audio/wav', data } }],
    (answer) => {
      const a = answer as { starts?: unknown[]; end?: unknown };
      if (!Array.isArray(a.starts) || a.starts.length !== texts.length) throw new Error(`expected ${texts.length} start times`);
      const spans = snapSpans(a.starts.map(toSeconds), toSeconds(a.end), silences, total);
      if (!spans) throw new Error('start times out of order');
      return spans;
    },
    'align',
  );
}

/**
 * Transcribes page clips in ONE request to the text model and returns the pages whose audio is not exactly
 * their own text. Each clip is preceded by a "Clip N:" label and the answer is keyed by N (unlabelled clips
 * got mixed up). Returns null if the check itself failed (then nothing is deleted).
 */
async function checkPages(ctx: Ctx, story: Story, folder: string, lang: Lang, pages: readonly number[]): Promise<number[] | null> {
  const parts: object[] = [
    {
      text: `Below are ${pages.length} audio clips, each after a label "Clip N:". Transcribe each clip verbatim in ${LANGUAGE_NAMES[lang]}. Return JSON {"clips": {"N": "transcript", ...}} with one entry per label: ${pages.join(', ')}.`,
    },
  ];
  for (const n of pages) {
    parts.push({ text: `Clip ${n}:` });
    parts.push({ inline_data: { mime_type: 'audio/mp4', data: (await readFile(join(folder, 'audio', lang, `${n}.m4a`))).toString('base64') } });
  }
  return askJson(
    ctx,
    parts,
    (answer) => {
      const clips = (answer as { clips?: Record<string, unknown> }).clips;
      const missing = pages.filter((n) => typeof clips?.[String(n)] !== 'string');
      if (!clips || missing.length) throw new Error(`no transcript for clip(s) ${missing.join(', ')}`);
      const text = (n: number) => story.pages[n - 1]?.text[lang];
      const bad = new Set<number>();
      for (const n of pages) {
        const heard = String(clips[String(n)]);
        if (transcriptMatches(text(n)!, heard, text(n - 1), text(n + 1))) continue;
        bad.add(n);
        // A sentence that moved here is missing from the neighbour: redo that neighbour too.
        const words = normalizeWords(heard);
        if (pages.includes(n - 1) && startsWithTailOf(text(n - 1) ?? '', words)) bad.add(n - 1);
        if (pages.includes(n + 1) && endsWithHeadOf(text(n + 1) ?? '', words)) bad.add(n + 1);
      }
      return [...bad].sort((x, y) => x - y);
    },
    'check',
  );
}

/** Checks pages in groups and regenerates the wrong ones one page per request (no cutting involved). */
async function checkAndRedo(ctx: Ctx, story: Story, folder: string, lang: Lang, voice: string, pages: readonly number[], dry = false): Promise<{ redone: number; verified: boolean }> {
  if (ctx.ttsOnly) return { redone: 0, verified: false };
  let redone = 0;
  let verified = true;
  for (let i = 0; i < pages.length; i += 8) {
    const group = pages.slice(i, i + 8).filter((n) => hasNarration(join(folder, 'audio', lang, `${n}.m4a`)));
    if (!group.length) continue;
    const bad = await checkPages(ctx, story, folder, lang, group);
    if (bad === null) {
      verified = false;
      continue;
    }
    // A real bad cut moves one sentence between two neighbours; many failures at once means the check
    // itself misread the clips (owner, #123: once it flagged a whole group). Never delete in that case.
    if (!dry && bad.length > Math.max(2, Math.floor(group.length / 3))) {
      console.log(`  check ${lang} pages ${group[0]}-${group.at(-1)}: ${bad.length}/${group.length} flagged, which looks like a failed check; nothing deleted`);
      verified = false;
      continue;
    }
    console.log(`  check ${lang} pages ${group[0]}-${group.at(-1)}: ${bad.length ? `wrong start/end on ${bad.join(', ')}${dry ? '' : '; redoing one by one'}` : 'all match their text'}`);
    if (dry) continue;
    for (const n of bad) {
      await setAside(folder, lang, n);
      redone += await narrateBatch(ctx, story, folder, lang, voice, [n], false);
    }
  }
  return { redone, verified };
}

/**
 * Targeted replacement (Astra, #142): for each page, archive the current clip to _rejected/, record the page
 * alone with the locked voice, model, speed and style, and check it (including its last words). The new
 * recording is kept in _wav/<lang> unless the check confirms it.
 */
async function redoPages(ctx: Ctx, story: Story, folder: string, lang: Lang, voice: string, pages: readonly number[]): Promise<number> {
  const tmp = join(folder, '_wav', lang);
  await mkdir(tmp, { recursive: true });
  let made = 0;
  for (const n of pages) {
    const file = join(folder, 'audio', lang, `${n}.m4a`);
    if (existsSync(file)) await setAside(folder, lang, n);
    console.log(`${lang} page ${n}: redo (previous clip archived in _rejected/${lang})…`);
    const raw = join(tmp, `redo-p${n}.raw`);
    // A redo always makes a fresh request (Astra, #149: the earlier take was silently reused); keep the old take.
    if (existsSync(raw)) await rename(raw, join(tmp, `redo-p${n}-${Date.now()}.raw`));
    const wav = await recording(ctx, raw, spokenText(story, ctx.spoken, n, lang), voice);
    await toM4a(ctx, wav, file);
    await rm(wav, { force: true });
    made++;
    if (ctx.ttsOnly) {
      console.log(`  page ${n}: recorded; not checked (TTS-only); recording kept in _wav/${lang} for review`);
      continue;
    }
    const bad = await checkPages(ctx, story, folder, lang, [n]);
    if (bad === null) console.log(`  page ${n}: check unavailable; recording kept in _wav/${lang}; listen or run --check later`);
    else if (bad.length) console.log(`  page ${n}: still does not match its text; listen to it (previous version in _rejected/${lang}); recording kept`);
    else {
      console.log(`  page ${n}: matches its text, including its last words`);
      await rm(raw, { force: true });
    }
  }
  return made;
}

/** Moves a rejected page out of the story into _rejected/<lang>/ (never deleted; owner, #136). */
async function setAside(folder: string, lang: Lang, page: number): Promise<void> {
  const dir = join(folder, '_rejected', lang);
  await mkdir(dir, { recursive: true });
  await rename(join(folder, 'audio', lang, `${page}.m4a`), join(dir, `${page}-${Date.now()}.m4a`));
}

/** Loudness target for narration: -18 LUFS, true peak at most -1.5 dBTP (owner, #139, GPT-6.3-Astra's mastering advice). */
export const LOUDNESS_FILTER = 'loudnorm=I=-18:TP=-1.5:LRA=11';

export interface LoudnormMeasure {
  input_i: string;
  input_tp: string;
  input_lra: string;
  input_thresh: string;
  target_offset: string;
}

/** Reads the JSON block ffmpeg's loudnorm prints in its first pass; null if absent or incomplete. */
export function parseLoudnorm(stderr: string): LoudnormMeasure | null {
  const match = stderr.match(/\{[^{}]*"input_i"[^{}]*\}/);
  if (!match) return null;
  try {
    const m = JSON.parse(match[0]) as Partial<LoudnormMeasure>;
    const keys = ['input_i', 'input_tp', 'input_lra', 'input_thresh', 'target_offset'] as const;
    if (keys.some((k) => !Number.isFinite(Number(m[k])))) return null;
    return m as LoudnormMeasure;
  } catch {
    return null;
  }
}

/** Second loudnorm pass with the measured values, linear (a plain gain, no pumping) whenever the peak allows. */
export function loudnormSecondPass(m: LoudnormMeasure): string {
  return `${LOUDNESS_FILTER}:measured_I=${m.input_i}:measured_TP=${m.input_tp}:measured_LRA=${m.input_lra}:measured_thresh=${m.input_thresh}:offset=${m.target_offset}:linear=true`;
}

/**
 * Last step before AAC: a limiter run at 4x the sample rate, so peaks between samples are caught too (a 24 kHz
 * limiter let them reach +1.9 dBTP after encoding; owner, #139). Limit -2.5 dB: AAC can still add about 1 dB (pages at -1.4 dBTP with -2 dB). No effect on quieter audio.
 */
export const PEAK_GUARD = 'aresample=96000,alimiter=limit=0.75:attack=1:release=50:level=false,aresample=24000';

/** Downloads (or reuses) a recording and returns the path of a clean mono WAV. */
async function recording(ctx: Ctx, rawPath: string, text: string, voice: string): Promise<string> {
  let audio: Buffer;
  if (existsSync(rawPath) && statSync(rawPath).size > PLACEHOLDER_MAX_BYTES) {
    console.log('  reusing downloaded audio');
    audio = await readFile(rawPath);
  } else {
    audio = await synthesize(text, voice, ctx.style, ctx.pool, ctx.model);
    await writeFile(rawPath, audio);
    await sleep(ctx.delayMs);
  }
  const slow = rawPath.replace(/\.raw$/, '-tempo.wav');
  await run(ctx.ffmpeg, ['-v', 'error', '-y', ...ffmpegInput(audio, rawPath), ...tempoFilter(ctx.tempo), '-ac', '1', '-ar', '24000', slow]);
  // Same loudness for every recording and language, with headroom for phone speakers (owner, #139).
  const wav = rawPath.replace(/\.raw$/, '.wav');
  const { stderr } = await run(ctx.ffmpeg, ['-hide_banner', '-nostats', '-i', slow, '-af', `${LOUDNESS_FILTER}:print_format=json`, '-f', 'null', '-']);
  const measured = parseLoudnorm(stderr);
  await run(ctx.ffmpeg, ['-v', 'error', '-y', '-i', slow, ...(measured ? ['-af', loudnormSecondPass(measured)] : []), '-ac', '1', '-ar', '24000', wav]);
  if (!measured) console.log('  loudness could not be measured; kept as recorded');
  await rm(slow, { force: true });
  return wav;
}

async function toM4a(ctx: Ctx, wav: string, out: string, span?: { from: number; to: number }) {
  const cut = span ? ['-ss', span.from.toFixed(3), '-to', span.to.toFixed(3)] : [];
  await run(ctx.ffmpeg, ['-v', 'error', '-y', '-i', wav, ...cut, '-af', PEAK_GUARD, '-ac', '1', '-c:a', 'aac', '-b:a', '80k', out]);
}

/** Cuts a multi-page recording into page files using the text model's page positions. */
async function splitRecording(ctx: Ctx, story: Story, folder: string, lang: Lang, wav: string, batch: readonly number[]): Promise<boolean> {
  const spans = await alignSpans(ctx, wav, batch.map((n) => story.pages[n - 1]!.text[lang].trim()), lang);
  if (!spans) return false;
  for (const [i, n] of batch.entries()) await toM4a(ctx, wav, join(folder, 'audio', lang, `${n}.m4a`), spans[i]);
  console.log(`  split into ${batch.length} pages: ${spans.map((s) => (s.to - s.from).toFixed(1)).join(' / ')} s`);
  return true;
}

/**
 * Re-cuts pages that were already made (e.g. a bad earlier split): joins pages from..to back into one
 * recording, locates the pages again and checks them. No TTS request.
 */
async function resplit(ctx: Ctx, story: Story, folder: string, lang: Lang, pages: readonly number[]): Promise<void> {
  const files = pages.map((n) => join(folder, 'audio', lang, `${n}.m4a`));
  const missing = pages.filter((_, i) => !hasNarration(files[i]!));
  if (missing.length) throw new Error(`resplit needs every page; missing ${missing.join(', ')}`);
  // Re-cutting overwrites the pages: keep a copy first (owner, #136).
  const backup = join(folder, '_backup', `${lang}-${Date.now()}`);
  await mkdir(backup, { recursive: true });
  for (const f of files) await copyFile(f, join(backup, f.split(/[\\/]/).pop()!));
  const dir = join(folder, '_wav', lang);
  await mkdir(dir, { recursive: true });
  const list = join(dir, 'concat.txt');
  await writeFile(list, files.map((f) => `file '${f.replace(/\\/g, '/').replace(/'/g, "'\\''")}'`).join('\n'));
  const wav = join(dir, `resplit-${pages[0]}-${pages.at(-1)}.wav`);
  await run(ctx.ffmpeg, ['-v', 'error', '-y', '-f', 'concat', '-safe', '0', '-i', list, '-ac', '1', '-ar', '24000', wav]);
  console.log(`${lang} re-splitting pages ${pages[0]}-${pages.at(-1)}…`);
  if (await splitRecording(ctx, story, folder, lang, wav, pages)) {
    const bad = await checkPages(ctx, story, folder, lang, pages);
    console.log(bad === null ? '  check unavailable' : bad.length ? `  still wrong: ${bad.join(', ')}` : '  check: all pages match their text');
  }
  await rm(list, { force: true });
  await rm(wav, { force: true });
}

/** Narrates a group of pages in one request and cuts it into pages at the located page starts. */
async function narrateBatch(ctx: Ctx, story: Story, folder: string, lang: Lang, voice: string, batch: number[], check = true): Promise<number> {
  const tmp = join(folder, '_wav', lang);
  const label = batch.length === 1 ? `page ${batch[0]}` : `pages ${batch[0]}-${batch.at(-1)}`;
  const texts = batch.map((n) => spokenText(story, ctx.spoken, n, lang));
  console.log(`${lang} ${label} (${batch.length === 1 ? 'single' : 'batch'}, ${texts.join(' ').length} chars)…`);

  if (batch.length === 1) {
    const n = batch[0]!;
    const wav = await recording(ctx, join(tmp, `p${n}.raw`), texts[0]!, voice);
    await toM4a(ctx, wav, join(folder, 'audio', lang, `${n}.m4a`));
    if (!ctx.ttsOnly) await rm(join(tmp, `p${n}.raw`), { force: true });
    await rm(wav, { force: true });
    if (ctx.ttsOnly) console.log(`  page ${n}: recorded; not checked (TTS-only); recording kept in _wav/${lang}`);
    return 1;
  }

  const raw = join(tmp, `b${batch[0]}-${batch.at(-1)}.raw`);
  const wav = await recording(ctx, raw, texts.join('\n\n'), voice);
  if (ctx.ttsOnly) {
    const { total, silences } = await pauses(ctx, wav);
    console.log(`  ${label}: recorded (${total.toFixed(1)} s); not cut (TTS-only). Review _wav/${lang}/${basename(wav)}, then cut with --cuts`);
    console.log(`  pauses: ${formatPauses(silences)}`);
    return 0;
  }
  if (!(await splitRecording(ctx, story, folder, lang, wav, batch))) {
    // Keep the downloaded recording: the next run reuses it (no new TTS request) and tries the split again.
    console.log(`  ${label}: could not locate the pages yet; recording kept, run again later`);
    return 0;
  }
  // Listen-check by transcript: a cut one sentence off is fixed by redoing those pages singly.
  // The batch recording is kept until the check confirms the pages (Astra): it can be re-cut without a new request.
  // Batch recordings are always kept (Astra: the automatic check once accepted a cut page and its recording
  // was gone). Kept for review and re-cutting without a new request; delete _wav/<lang>/b*.raw after listening.
  const verified = check ? (await checkAndRedo(ctx, story, folder, lang, voice, batch)).verified : false;
  await rm(wav, { force: true });
  console.log(`  ${label}: ${verified ? 'checks passed' : 'not fully verified'}; recording kept in _wav/${lang} for review`);
  return batch.length;
}

/**
 * Offline cutting (#146): cuts kept batch recordings at the given page starts, snapped to pauses (first page
 * from 0, last page to the real end). No API request. A batch without starts only prepares its WAV and lists
 * the pauses. Pages being replaced are backed up to _backup/ first.
 */
async function cutOffline(ctx: Ctx, story: Story, folder: string, cutsFile: string): Promise<number> {
  const plan = parseCuts(JSON.parse(await readFile(cutsFile, 'utf8')), story.pages.length);
  const lang = plan.lang;
  const lock = await narrationLock(folder, lang);
  ctx.model = lock.model;
  ctx.tempo = lock.tempo ?? 1;
  ctx.style = lock.style ?? LEGACY_STYLE;
  let made = 0;
  for (const b of plan.batches) {
    const dir = join(folder, '_wav', lang);
    const raw = join(dir, `${b.recording}.raw`);
    let wav = join(dir, `${b.recording}.wav`);
    if (!existsSync(wav)) {
      if (!existsSync(raw) || statSync(raw).size <= PLACEHOLDER_MAX_BYTES) throw new Error(`${lang} ${b.recording}: no recording in _wav/${lang} (never records in --cuts mode)`);
      wav = await recording(ctx, raw, '', lock.voice); // reuses the raw file; no request
    }
    const { total, silences } = await pauses(ctx, wav);
    if (!b.starts) {
      console.log(`${lang} ${b.recording}: ${total.toFixed(1)} s, ready at _wav/${lang}/${b.recording}.wav`);
      console.log(`  pauses: ${formatPauses(silences)}`);
      continue;
    }
    // An explicit end is snapped like a page start: the cut lands shortly into the pause before it.
    const p = b.end === undefined ? undefined : silences.filter((x) => Math.abs(x.end - b.end!) <= 1.5).sort((x, y) => Math.abs(x.end - b.end!) - Math.abs(y.end - b.end!))[0];
    const last = b.end === undefined ? total : Math.min(total, p ? Math.min(p.end, p.start + 0.3) : b.end - 0.15);
    const spans = snapSpans(b.starts, last, silences, last);
    if (!spans) throw new Error(`${lang} ${b.recording}: starts do not fit the recording (${total.toFixed(1)} s)`);
    const files = b.pages.map((n) => join(folder, 'audio', lang, `${n}.m4a`));
    const existing = files.filter((f) => hasNarration(f));
    if (existing.length) {
      const backup = join(folder, '_backup', `${lang}-${Date.now()}`);
      await mkdir(backup, { recursive: true });
      for (const f of existing) await copyFile(f, join(backup, basename(f)));
    }
    for (const [i, file] of files.entries()) await toM4a(ctx, wav, file, spans[i]);
    console.log(`${lang} ${b.recording}: cut pages ${b.pages[0]}-${b.pages.at(-1)}: ${spans.map((s) => `${s.from.toFixed(2)}–${s.to.toFixed(2)}`).join(' / ')} s`);
    made += b.pages.length;
  }
  return made;
}

/** Pauses for a human or reviewer to pick page starts: "12.31–13.05, …" (where speech stops and resumes). */
export function formatPauses(silences: readonly Silence[]): string {
  return silences.length ? silences.map((p) => `${p.start.toFixed(2)}–${p.end.toFixed(2)}`).join(', ') : 'none found';
}

async function updateTimings(folder: string, story: Story) {
  for (const page of story.pages) {
    const file = join(folder, 'audio', 'en', `${page.page}.m4a`);
    if (!hasNarration(file)) continue;
    const duration = (await parseFile(file)).format.duration ?? 0;
    const parts = splitDuration(duration, page.images.length);
    page.images.forEach((id, i) => {
      const image = story.images.find((im) => im.id === id);
      if (image) image.durationSec = parts[i] ?? image.durationSec;
    });
  }
  await writeFile(join(folder, 'story.json'), JSON.stringify(story, null, 2) + '\n');
  console.log('Image timings updated from English narration.');
}

/** Model and voice a story-language is recorded with; written once, reused for every page and redo. */
export interface NarrationLock {
  model: string;
  voice: string;
  /** Speaking speed; missing in locks written before #137 = normal speed. */
  tempo?: number;
  /** Style note; missing in locks written before #139 = LEGACY_STYLE. */
  style?: string;
}

/**
 * The lock for a new story-language: pages already recorded before locks existed were made with 3.8 Flash
 * and the default voice; otherwise the language's model and the chosen voice.
 */
export function newLock(lang: Lang, hasRecordedPages: boolean, voice?: string): NarrationLock {
  return hasRecordedPages
    ? { model: DEFAULT_MODEL, voice: 'Sulafat', tempo: 1, style: LEGACY_STYLE }
    : { model: MODEL_BY_LANG[lang], voice: voice ?? VOICE_BY_LANG[lang], tempo: NARRATION_TEMPO, style: STORY_STYLE };
}

/** Reads (or creates) audio/<lang>/_narration.json. A different --voice than the lock is refused: it would mix voices. */
async function narrationLock(folder: string, lang: Lang, voice?: string): Promise<NarrationLock> {
  const dir = join(folder, 'audio', lang);
  await mkdir(dir, { recursive: true });
  const file = join(dir, '_narration.json');
  if (existsSync(file)) {
    const lock = JSON.parse(await readFile(file, 'utf8')) as NarrationLock;
    if (voice && voice !== lock.voice) throw new Error(`${lang} is already recorded with ${lock.voice} (${lock.model}); a different voice would mix voices in one story`);
    return lock;
  }
  const recorded = (await readdir(dir)).some((f) => f.endsWith('.m4a') && hasNarration(join(dir, f)));
  const lock = newLock(lang, recorded, voice);
  await writeFile(file, JSON.stringify(lock, null, 2) + '\n');
  console.log(`${lang}: locked to ${lock.voice} on ${lock.model} at ${Math.round((lock.tempo ?? 1) * 100)}% speed`);
  return lock;
}

/** Same page in each language with each candidate voice, into _voicetest/, so the owner can choose by ear. */
async function voiceTest(ctx: Ctx, story: Story, folder: string, langs: Lang[], voices: string[], page: number) {
  const dir = join(folder, '_voicetest');
  await mkdir(dir, { recursive: true });
  const p = story.pages[page - 1]!;
  for (const lang of langs) {
    ctx.model = MODEL_BY_LANG[lang]; // samples use the model and speed the language will be recorded with
    ctx.tempo = NARRATION_TEMPO;
    ctx.style = STORY_STYLE;
    for (const voice of voices) {
      const out = join(dir, `${lang}-${voice}-p${page}.m4a`);
      if (hasNarration(out)) continue;
      console.log(`voice test: ${lang} ${voice} page ${page}…`);
      const wav = await recording(ctx, join(dir, `${lang}-${voice}.raw`), p.text[lang], voice);
      await toM4a(ctx, wav, out);
      await rm(join(dir, `${lang}-${voice}.raw`), { force: true });
      await rm(wav, { force: true });
    }
  }
  console.log(`Voice samples in ${dir}`);
}

export async function narrateStory(
  folder: string,
  opts: {
    langs: Lang[];
    pages?: string;
    delayMs: number;
    timingsOnly: boolean;
    batch: 'chapter' | 'page';
    maxChars: number;
    voice?: string;
    voiceTest?: string[];
    check?: boolean;
    resplit?: boolean;
    dry?: boolean;
    /** Pages to replace even though they exist, e.g. "27" or "27,30" or "25-27". */
    redo?: string;
    /** Also use FALLBACK_CHECK_MODEL when the main text model is used up. */
    checkFallback?: boolean;
    /** Owner (#146): Gemini only records; no text-model request, no automatic retake, recordings kept. */
    ttsOnly?: boolean;
    /** Cut kept recordings at given page starts (JSON file); no API request. */
    cuts?: string;
    /** Next request starts on this key (1-based); otherwise rotation continues from the last run. */
    startKey?: number;
  },
) {
  const story = JSON.parse(await readFile(join(folder, 'story.json'), 'utf8')) as Story;
  if (opts.timingsOnly) return updateTimings(folder, story);
  turnsFile = join(folder, '..', '_key-turns.json');
  const saved = existsSync(turnsFile) ? (JSON.parse(await readFile(turnsFile, 'utf8')) as Record<string, number>) : {};
  const pool = new KeyPool(keysFromEnv(process.env), saved);
  if (opts.startKey !== undefined) pool.startAt(opts.startKey, [FLASH_TTS, FLASH_LITE_TTS, DEFAULT_CHECK_MODEL, FALLBACK_CHECK_MODEL]);
  console.log(`${pool.size} API key(s)`);
  const ctx: Ctx = {
    pool,
    model: DEFAULT_MODEL,
    tempo: 1,
    style: STORY_STYLE,
    checkModels: [process.env.GEMINI_CHECK_MODEL?.trim() || DEFAULT_CHECK_MODEL, ...(opts.checkFallback ? [FALLBACK_CHECK_MODEL] : [])],
    ttsOnly: Boolean(opts.ttsOnly || opts.cuts),
    spoken: existsSync(join(folder, '_spoken.json')) ? parseSpoken(JSON.parse(await readFile(join(folder, '_spoken.json'), 'utf8')), story.pages.length) : {},
    ffmpeg: process.env.FFMPEG?.trim() || 'ffmpeg',
    delayMs: opts.delayMs,
    maxChars: opts.maxChars,
  };
  const pages = parsePages(opts.pages, story.pages.length);
  let made = 0;

  try {
    if (opts.cuts) {
      made = await cutOffline(ctx, story, folder, resolve(opts.cuts));
      console.log(`Cut ${made} page(s); no API request.`);
      if (made) await updateTimings(folder, story);
      return;
    }
    if (ctx.ttsOnly && (opts.check || opts.resplit)) throw new Error('--check and --resplit use the text model; not available with --tts-only (use --cuts)');
    if (opts.voiceTest?.length) return await voiceTest(ctx, story, folder, opts.langs, opts.voiceTest, pages[0] ?? 1);
    if (opts.resplit) {
      for (const lang of opts.langs) await resplit(ctx, story, folder, lang, pages);
      if (opts.langs.includes('en')) await updateTimings(folder, story);
      return;
    }
    if (opts.redo) {
      for (const lang of opts.langs) {
        const lock = await narrationLock(folder, lang, opts.voice);
        ctx.model = lock.model;
        ctx.tempo = lock.tempo ?? 1;
        ctx.style = lock.style ?? LEGACY_STYLE;
        made += await redoPages(ctx, story, folder, lang, lock.voice, parsePageList(opts.redo, story.pages.length));
      }
      console.log(`Redo done: ${made} page(s).`);
      if (made && opts.langs.includes('en')) await updateTimings(folder, story);
      return;
    }
    if (opts.check) {
      for (const lang of opts.langs) {
        await mkdir(join(folder, '_wav', lang), { recursive: true });
        const lock = await narrationLock(folder, lang, opts.voice);
        ctx.model = lock.model;
        ctx.tempo = lock.tempo ?? 1;
        ctx.style = lock.style ?? LEGACY_STYLE;
        made += (await checkAndRedo(ctx, story, folder, lang, lock.voice, pages, opts.dry)).redone;
      }
      console.log(`Check done: redid ${made} page(s).`);
      if (made && opts.langs.includes('en')) await updateTimings(folder, story);
      return;
    }
    for (const lang of opts.langs) {
      await mkdir(join(folder, '_wav', lang), { recursive: true });
      const lock = await narrationLock(folder, lang, opts.voice);
      ctx.model = lock.model;
      ctx.tempo = lock.tempo ?? 1;
      ctx.style = lock.style ?? LEGACY_STYLE;
      const voice = lock.voice;
      const missing = pages.filter((n) => !hasNarration(join(folder, 'audio', lang, `${n}.m4a`)));
      const info = missing.map((n) => ({ page: n, chapter: story.pages[n - 1]!.chapter, chars: story.pages[n - 1]!.text[lang].length }));
      const batches = opts.batch === 'page' ? missing.map((n) => [n]) : planBatches(info, ctx.maxChars);
      console.log(`${lang} (${voice}, ${lock.model}): ${missing.length} page(s) to make in ${batches.length} request(s)`);
      for (const batch of batches) made += await narrateBatch(ctx, story, folder, lang, voice, batch);
    }
  } catch (e) {
    if (e instanceof DailyQuota) {
      console.log(`Daily quota reached after ${made} page(s). Run again later to continue (it resumes where it stopped).`);
      return;
    }
    throw new Error(pool.redact(e instanceof Error ? e.message : String(e)));
  }
  console.log(`Done: made ${made} page(s).`);
  if (opts.langs.includes('en')) await updateTimings(folder, story);
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  const args = process.argv.slice(2);
  const value = (flag: string) => {
    const i = args.indexOf(flag);
    return i >= 0 ? args[i + 1] : undefined;
  };
  const folder = args.find((a, i) => !a.startsWith('--') && !args[i - 1]?.startsWith('--'));
  if (!folder) throw new Error('Usage: story:narrate <folder> [--lang en,ar] [--pages 1-13] [--batch chapter|page] [--max-chars 4500] [--voice Name] [--voice-test A,B] [--delay 7000] [--timings-only]');
  const langs = (value('--lang')?.split(',') ?? [...languages]).filter((l): l is Lang => (languages as readonly string[]).includes(l));
  narrateStory(resolve(folder), {
    langs,
    pages: value('--pages'),
    delayMs: Number(value('--delay') ?? 7000),
    timingsOnly: args.includes('--timings-only'),
    batch: value('--batch') === 'page' ? 'page' : 'chapter',
    maxChars: Number(value('--max-chars') ?? 4500),
    voice: value('--voice'),
    voiceTest: value('--voice-test')?.split(',').filter(Boolean),
    check: args.includes('--check'),
    resplit: args.includes('--resplit'),
    dry: args.includes('--dry'),
    redo: value('--redo'),
    checkFallback: args.includes('--check-fallback'),
    ttsOnly: args.includes('--tts-only'),
    cuts: value('--cuts'),
    startKey: value('--start-key') === undefined ? undefined : Number(value('--start-key')),
  }).catch((e: unknown) => {
    console.error(e instanceof Error ? e.message : e);
    process.exitCode = 1;
  });
}
