import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { setDefaultResultOrder } from 'node:dns';
import { DeleteObjectsCommand, ListObjectsV2Command, S3Client } from '@aws-sdk/client-s3';
import { ConvexHttpClient } from 'convex/browser';
import { api } from '../convex/_generated/api';

setDefaultResultOrder('ipv4first');
function required(name: string) { const value = process.env[name]?.trim(); if (!value) throw new Error(`Missing ${name}`); return value; }

/** Removes a story from Convex and its files from R2 (stories/<slug>/). Local content/ is not touched. */
export async function removeStory(slug: string) {
  if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug)) throw new Error('Invalid slug');
  const client = new ConvexHttpClient(required('EXPO_PUBLIC_CONVEX_URL'));
  const removed = await client.mutation(api.admin.removeStory, { adminKey: required('CONVEX_ADMIN_KEY'), slug });
  console.log(removed ? `Removed ${slug} from Convex.` : `${slug} was not in Convex.`);
  const bucket = required('R2_BUCKET_NAME');
  const s3 = new S3Client({ region: 'auto', endpoint: required('R2_ENDPOINT'), credentials: { accessKeyId: required('R2_ACCESS_KEY_ID'), secretAccessKey: required('R2_SECRET_ACCESS_KEY') } });
  const keys: string[] = [];
  let token: string | undefined;
  do {
    const page = await s3.send(new ListObjectsV2Command({ Bucket: bucket, Prefix: `stories/${slug}/`, ContinuationToken: token }));
    for (const item of page.Contents ?? []) if (item.Key) keys.push(item.Key);
    token = page.IsTruncated ? page.NextContinuationToken : undefined;
  } while (token);
  for (let i = 0; i < keys.length; i += 1000) {
    await s3.send(new DeleteObjectsCommand({ Bucket: bucket, Delete: { Objects: keys.slice(i, i + 1000).map((Key) => ({ Key })) } }));
  }
  console.log(`Removed ${keys.length} files from R2.`);
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  const slugs = process.argv.slice(2);
  if (!slugs.length) throw new Error('Usage: story:remove <slug> [<slug> …]');
  (async () => { for (const slug of slugs) await removeStory(slug); })().catch((e) => { console.error(e.message); process.exitCode = 1; });
}
