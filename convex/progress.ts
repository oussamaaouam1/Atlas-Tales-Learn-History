import { ConvexError, v } from 'convex/values';

import { mutation, query, type MutationCtx } from './_generated/server';
import { requireOwner, type Owner } from './lib/owner';
import { chapterForPage, requireReadableStory } from './lib/stories';
import { nextStreak, requireLocalDate } from './lib/streaks';

const progressValidator = v.object({
  currentPage: v.number(),
  currentChapter: v.number(),
  maxPageReached: v.number(),
  completed: v.boolean(),
});

/** Where this install stopped in a story (resume, §7.2), or null if never opened. */
export const get = query({
  args: { installToken: v.string(), slug: v.string() },
  returns: v.union(v.null(), progressValidator),
  handler: async (ctx, args) => {
    const owner = await requireOwner(ctx, args.installToken);
    const story = await requireReadableStory(ctx, args.slug);
    const row = await ctx.db
      .query('storyProgress')
      .withIndex('by_ownerKey_and_storyId', (q) => q.eq('ownerKey', owner.ownerKey).eq('storyId', story._id))
      .unique();
    if (!row) return null;
    return {
      currentPage: row.currentPage,
      currentChapter: row.currentChapter,
      maxPageReached: row.maxPageReached,
      completed: row.completedAtMs !== undefined,
    };
  },
});

/**
 * The story this install was reading most recently and has not finished (map redesign, BACKLOG #160:
 * the world map highlights it). Null when there is none or it is no longer available.
 */
export const continueReading = query({
  args: { installToken: v.string() },
  returns: v.union(v.null(), v.string()),
  handler: async (ctx, args) => {
    const owner = await requireOwner(ctx, args.installToken);
    // One row per story read; the library is small, so a bounded scan of this owner's rows is enough.
    const rows = await ctx.db
      .query('storyProgress')
      .withIndex('by_ownerKey_and_storyId', (q) => q.eq('ownerKey', owner.ownerKey))
      .take(500);
    const open = rows.filter((r) => r.completedAtMs === undefined).sort((a, b) => b.updatedAtMs - a.updatedAtMs);
    for (const row of open.slice(0, 5)) {
      const story = await ctx.db.get('stories', row.storyId);
      if (story && story.status === 'published' && story.available) return story.slug;
    }
    return null;
  },
});

/**
 * Saves the current page (called at each page, §7.2). maxPageReached never goes backwards.
 * `localDate` (the phone's calendar date) counts the day for the streak (§7.4); optional for older app builds.
 */
export const save = mutation({
  args: { installToken: v.string(), slug: v.string(), page: v.number(), localDate: v.optional(v.string()) },
  returns: v.null(),
  handler: async (ctx, args) => {
    const owner = await requireOwner(ctx, args.installToken);
    const story = await requireReadableStory(ctx, args.slug);
    if (!Number.isInteger(args.page) || args.page < 1 || args.page > story.pageCount) {
      throw new ConvexError('Page out of range');
    }
    const chapter = chapterForPage(story.chapters, args.page);
    const now = Date.now();
    if (args.localDate !== undefined) await recordListenDay(ctx, owner, requireLocalDate(args.localDate, now));
    const row = await ctx.db
      .query('storyProgress')
      .withIndex('by_ownerKey_and_storyId', (q) => q.eq('ownerKey', owner.ownerKey).eq('storyId', story._id))
      .unique();
    if (row) {
      await ctx.db.patch('storyProgress', row._id, {
        currentPage: args.page,
        currentChapter: chapter,
        maxPageReached: Math.max(row.maxPageReached, args.page),
        updatedAtMs: now,
      });
    } else {
      await ctx.db.insert('storyProgress', {
        ownerType: owner.ownerType,
        ownerKey: owner.ownerKey,
        storyId: story._id,
        currentPage: args.page,
        currentChapter: chapter,
        maxPageReached: args.page,
        updatedAtMs: now,
      });
    }
    return null;
  },
});

/**
 * Marks the story finished (after the last page) and awards its passport stamp in the same transaction (§7.4).
 * Idempotent: replaying never adds a second stamp. `newStamp` is true only the first time.
 */
export const complete = mutation({
  args: { installToken: v.string(), slug: v.string() },
  returns: v.object({ newStamp: v.boolean() }),
  handler: async (ctx, args) => {
    const owner = await requireOwner(ctx, args.installToken);
    const story = await requireReadableStory(ctx, args.slug);
    const now = Date.now();
    const last = story.pageCount;
    const row = await ctx.db
      .query('storyProgress')
      .withIndex('by_ownerKey_and_storyId', (q) => q.eq('ownerKey', owner.ownerKey).eq('storyId', story._id))
      .unique();
    const lastChapter = chapterForPage(story.chapters, last);
    if (!row) {
      await ctx.db.insert('storyProgress', {
        ownerType: owner.ownerType,
        ownerKey: owner.ownerKey,
        storyId: story._id,
        currentPage: last,
        currentChapter: lastChapter,
        maxPageReached: last,
        completedAtMs: now,
        updatedAtMs: now,
      });
    } else if (row.completedAtMs === undefined) {
      await ctx.db.patch('storyProgress', row._id, { maxPageReached: last, completedAtMs: now, updatedAtMs: now });
    }
    // Checked on the stamps table, not on completedAtMs, so stories finished before stamps existed still get one.
    const stamp = await ctx.db
      .query('stamps')
      .withIndex('by_ownerKey_and_storyId', (q) => q.eq('ownerKey', owner.ownerKey).eq('storyId', story._id))
      .unique();
    if (stamp) return { newStamp: false };
    await ctx.db.insert('stamps', { ownerType: owner.ownerType, ownerKey: owner.ownerKey, storyId: story._id, place: story.location.name, earnedAtMs: now });
    return { newStamp: true };
  },
});

async function recordListenDay(ctx: MutationCtx, owner: Owner, localDate: string): Promise<void> {
  const ownerKey = owner.ownerKey;
  const row = await ctx.db
    .query('streaks')
    .withIndex('by_ownerKey', (q) => q.eq('ownerKey', ownerKey))
    .unique();
  const next = nextStreak(row, localDate);
  if (!row) await ctx.db.insert('streaks', { ownerType: owner.ownerType, ownerKey, ...next });
  else if (next !== row) await ctx.db.patch('streaks', row._id, next);
}
