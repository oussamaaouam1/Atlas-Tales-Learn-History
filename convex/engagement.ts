import { ConvexError, v } from 'convex/values';

import { query } from './_generated/server';
import { requireInstall } from './lib/installAuth';
import { dayNumber, visibleStreak } from './lib/streaks';

// Bounds: a reader collects at most one stamp per published story; the catalogue stays far below these.
const MAX_STAMPS = 500;
const MAX_PROGRESS = 500;

/**
 * Passport data (§6 PassportScreen): stamps earned and stories started but not finished, by slug.
 * Only released stories are listed; the app joins them with the map's story list for titles and continents.
 */
export const passport = query({
  args: { installToken: v.string() },
  returns: v.object({
    stamps: v.array(v.object({ slug: v.string(), place: v.string(), earnedAtMs: v.number() })),
    inProgress: v.array(v.string()),
  }),
  handler: async (ctx, args) => {
    const install = await requireInstall(ctx, args.installToken);
    const stamps = [];
    for (const row of await ctx.db
      .query('stamps')
      .withIndex('by_ownerKey_and_storyId', (q) => q.eq('ownerKey', install.ownerKey))
      .take(MAX_STAMPS)) {
      const story = await ctx.db.get('stories', row.storyId);
      if (story && story.status === 'published' && story.available) {
        stamps.push({ slug: story.slug, place: row.place, earnedAtMs: row.earnedAtMs });
      }
    }
    const inProgress: string[] = [];
    for (const row of await ctx.db
      .query('storyProgress')
      .withIndex('by_ownerKey_and_storyId', (q) => q.eq('ownerKey', install.ownerKey))
      .take(MAX_PROGRESS)) {
      if (row.completedAtMs !== undefined) continue;
      const story = await ctx.db.get('stories', row.storyId);
      if (story && story.status === 'published' && story.available) inProgress.push(story.slug);
    }
    return { stamps, inProgress };
  },
});

/** Streak to show today (§7.4). `localDate` is the phone's calendar date; queries never read the server clock. */
export const streak = query({
  args: { installToken: v.string(), localDate: v.string() },
  returns: v.object({ currentDays: v.number(), bestDays: v.number(), listenedToday: v.boolean() }),
  handler: async (ctx, args) => {
    const install = await requireInstall(ctx, args.installToken);
    if (dayNumber(args.localDate) === null) throw new ConvexError('Invalid local date');
    const row = await ctx.db
      .query('streaks')
      .withIndex('by_ownerKey', (q) => q.eq('ownerKey', install.ownerKey))
      .unique();
    return visibleStreak(row, args.localDate);
  },
});
