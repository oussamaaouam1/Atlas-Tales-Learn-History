import { readFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { createHash } from 'node:crypto';
import { setDefaultResultOrder } from 'node:dns';
import { DeleteObjectsCommand, ListObjectsV2Command, PutObjectCommand, S3Client } from '@aws-sdk/client-s3';
import { parseFile } from 'music-metadata';
import { ConvexHttpClient } from 'convex/browser';
import { api } from '../convex/_generated/api';
import { validateStory, mediaPaths } from './validateStory';
import { languages } from './storySchema';
import { imageNumbers, r2Key, staleKeys, versionedUrl } from './r2Layout';
setDefaultResultOrder('ipv4first');
function required(name: string) { const value = process.env[name]?.trim(); if (!value) throw new Error(`Missing ${name}`); return value; }
/**
 * Release dates for an upload: --release wins (Pro early access 3 days before); otherwise a story already
 * uploaded keeps its dates (BACKLOG #48/#154: re-uploading Zheng He reset it to "today"); a new story is today.
 */
export function releaseDates(chosen: number | null, existing: { releaseAt: number; proEarlyAccessAt: number } | null, now: number): { releaseAt: number; proEarlyAccessAt: number; kept: boolean } {
  if (chosen !== null) return { releaseAt: chosen, proEarlyAccessAt: chosen - 3 * 86400000, kept: false };
  if (existing) return { ...existing, kept: true };
  return { releaseAt: now, proEarlyAccessAt: now - 3 * 86400000, kept: false };
}
export async function uploadStory(folder: string, release?: string, options: { test?: boolean } = {}) {
  const story = await validateStory(folder, options);
  const chosen = release ? Date.parse(`${release}T00:00:00Z`) : null;
  if (release && (!/^\d{4}-\d{2}-\d{2}$/.test(release) || !Number.isFinite(chosen) || new Date(chosen!).toISOString().slice(0, 10) !== release)) throw new Error('Release must be a valid YYYY-MM-DD');
  const adminKey = required('CONVEX_ADMIN_KEY');
  const client = new ConvexHttpClient(required('EXPO_PUBLIC_CONVEX_URL'));
  const dates = releaseDates(chosen, await client.query(api.admin.storyRelease, { adminKey, slug: story.id }), Date.now());
  if (!release) console.log(`Release: ${new Date(dates.releaseAt).toISOString().slice(0, 10)} (${dates.kept ? 'kept from the live story' : 'today, new story'})`);
  const { releaseAt, proEarlyAccessAt } = dates;
  const base = required('R2_PUBLIC_URL').replace(/\/$/, '');
  if (!base.startsWith('https://')) throw new Error('R2_PUBLIC_URL must use HTTPS');
  const bucket = required('R2_BUCKET_NAME');
  const s3 = new S3Client({ region: 'auto', endpoint: required('R2_ENDPOINT'), credentials: { accessKeyId: required('R2_ACCESS_KEY_ID'), secretAccessKey: required('R2_SECRET_ACCESS_KEY') } });
  const files = mediaPaths(story);
  // R2 layout (owner, BACKLOG #47): stories/<slug>/cover.webp, images/1..N.webp, audio/AR|FR|ES|EN/<page>.m4a.
  const numbers = imageNumbers(story);
  const written = new Set<string>();
  const urls: Record<string, string> = {};
  const durations: Record<string, number> = {};
  for (const file of files) if (file.endsWith('.m4a')) {
    const duration = (await parseFile(join(folder, file))).format.duration;
    if (!duration || !Number.isFinite(duration)) throw new Error(`Unreadable audio duration: ${file}`);
    durations[file] = duration;
  }
  for (const file of files) {
    const body = await readFile(join(folder, file));
    const hash = createHash('sha256').update(body).digest('hex').slice(0, 24);
    const key = r2Key(story.id, file, numbers);
    // Names stay stable; the ?v= version in the stored URL makes updated files load fresh.
    await s3.send(new PutObjectCommand({ Bucket: bucket, Key: key, Body: body, ContentType: file.endsWith('.webp') ? 'image/webp' : 'audio/mp4', CacheControl: 'public, max-age=31536000' }));
    urls[file] = versionedUrl(base, key, hash);
    written.add(key);
  }
  const pages = story.pages.map(p => {
    const audio = (lang: typeof languages[number]) => ({ url: urls[`audio/${lang}/${p.page}.m4a`]!, durationSec: durations[`audio/${lang}/${p.page}.m4a`]! });
    return { page: p.page, chapter: p.chapter, text: p.text, tag: p.tag, speaker: p.speaker, audio: { ar: audio('ar'), fr: audio('fr'), es: audio('es'), en: audio('en') } };
  });
  const storyId = await client.mutation(api.admin.upsertStory, { adminKey, story: {
    slug: story.id, title: story.title, hook: story.hook, keyTakeaway: story.keyTakeaway, era: story.era, location: story.location,
    coverImageUrl: urls['cover.webp']!, chapters: story.chapters, didYouKnow: story.didYouKnow, quiz: story.quiz, sources: story.sources,
    durationSec: pages.reduce((sum, p) => sum + p.audio[story.masterLanguage].durationSec, 0), pageCount: pages.length,
    releaseAt, proEarlyAccessAt, status: 'published',
  }, pages, images: story.images.map(im => ({ page: im.page, order: im.order, url: urls[`images/${im.id}.webp`]!, type: im.type, shot: im.shot, durationSec: im.durationSec })) });
  console.log(`Uploaded ${story.id}: ${storyId} (${pages.length} pages, ${story.images.length} images)`);
  // After Convex points at the new files, remove this story's old objects (e.g. the former hash folders).
  const existing: string[] = [];
  let token: string | undefined;
  do {
    const page = await s3.send(new ListObjectsV2Command({ Bucket: bucket, Prefix: `stories/${story.id}/`, ContinuationToken: token }));
    for (const item of page.Contents ?? []) if (item.Key) existing.push(item.Key);
    token = page.IsTruncated ? page.NextContinuationToken : undefined;
  } while (token);
  const stale = staleKeys(existing, written, story.id);
  for (let i = 0; i < stale.length; i += 1000) {
    await s3.send(new DeleteObjectsCommand({ Bucket: bucket, Delete: { Objects: stale.slice(i, i + 1000).map((Key) => ({ Key })) } }));
  }
  if (stale.length) console.log(`Removed ${stale.length} old objects from R2.`);
  return storyId;
}
if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  const args = process.argv.slice(2);
  const test = args.includes('--test');
  const rest = args.filter((a) => a !== '--test');
  if (!rest[0] || (rest.length > 1 && (rest[1] !== '--release' || !rest[2] || rest.length !== 3))) throw new Error('Usage: story:upload <folder> [--release YYYY-MM-DD] [--test]');
  uploadStory(resolve(rest[0]), rest[2], { test }).catch(e => { console.error(e.message); process.exitCode = 1; });
}
