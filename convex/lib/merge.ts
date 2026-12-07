import type { MutationCtx } from '../_generated/server';

// Bounds: one row per story at most for progress and stamps; the catalogue stays far below these.
const MAX_ROWS = 500;

/**
 * Moves everything owned by an install into a user account when a parent signs in on it (§7.8).
 * - progress: the furthest page wins, the earliest completion is kept, the current page comes from the latest update;
 * - stamps: one per story (the earlier one is kept);
 * - quiz results: all kept;
 * - streak: best streak kept; the current streak comes from the most recent listening day.
 * Idempotent: running it again finds nothing left to move.
 */
export async function mergeInstallIntoUser(ctx: MutationCtx, installKey: string, userKey: string): Promise<void> {
  for (const row of await ctx.db
    .query('storyProgress')
    .withIndex('by_ownerKey_and_storyId', (q) => q.eq('ownerKey', installKey))
    .take(MAX_ROWS)) {
    const existing = await ctx.db
      .query('storyProgress')
      .withIndex('by_ownerKey_and_storyId', (q) => q.eq('ownerKey', userKey).eq('storyId', row.storyId))
      .unique();
    if (!existing) {
      await ctx.db.patch('storyProgress', row._id, { ownerType: 'user', ownerKey: userKey });
      continue;
    }
    const latest = row.updatedAtMs > existing.updatedAtMs ? row : existing;
    const completions = [row.completedAtMs, existing.completedAtMs].filter((x): x is number => x !== undefined);
    await ctx.db.patch('storyProgress', existing._id, {
      currentPage: latest.currentPage,
      currentChapter: latest.currentChapter,
      maxPageReached: Math.max(row.maxPageReached, existing.maxPageReached),
      completedAtMs: completions.length ? Math.min(...completions) : undefined,
      updatedAtMs: Math.max(row.updatedAtMs, existing.updatedAtMs),
    });
    await ctx.db.delete('storyProgress', row._id);
  }

  for (const row of await ctx.db
    .query('stamps')
    .withIndex('by_ownerKey_and_storyId', (q) => q.eq('ownerKey', installKey))
    .take(MAX_ROWS)) {
    const existing = await ctx.db
      .query('stamps')
      .withIndex('by_ownerKey_and_storyId', (q) => q.eq('ownerKey', userKey).eq('storyId', row.storyId))
      .unique();
    if (!existing) {
      await ctx.db.patch('stamps', row._id, { ownerType: 'user', ownerKey: userKey });
    } else {
      if (row.earnedAtMs < existing.earnedAtMs) await ctx.db.patch('stamps', existing._id, { earnedAtMs: row.earnedAtMs });
      await ctx.db.delete('stamps', row._id);
    }
  }

  for (const row of await ctx.db
    .query('quizResults')
    .withIndex('by_ownerKey_and_storyId', (q) => q.eq('ownerKey', installKey))
    .take(MAX_ROWS)) {
    await ctx.db.patch('quizResults', row._id, { ownerType: 'user', ownerKey: userKey });
  }

  const from = await ctx.db.query('streaks').withIndex('by_ownerKey', (q) => q.eq('ownerKey', installKey)).unique();
  if (from) {
    const to = await ctx.db.query('streaks').withIndex('by_ownerKey', (q) => q.eq('ownerKey', userKey)).unique();
    if (!to) {
      await ctx.db.patch('streaks', from._id, { ownerType: 'user', ownerKey: userKey });
    } else {
      const bestDays = Math.max(from.bestDays, to.bestDays);
      // YYYY-MM-DD strings compare in date order.
      const recent = from.lastListenDate > to.lastListenDate ? from : to;
      const currentDays =
        from.lastListenDate === to.lastListenDate ? Math.max(from.currentDays, to.currentDays) : recent.currentDays;
      await ctx.db.patch('streaks', to._id, { currentDays, bestDays, lastListenDate: recent.lastListenDate });
      await ctx.db.delete('streaks', from._id);
    }
  }
}

/** Deletes every progress, stamp, quiz and streak row of an owner (account deletion, §7.8). */
export async function deleteOwnerData(ctx: MutationCtx, ownerKey: string): Promise<void> {
  for (const row of await ctx.db
    .query('storyProgress')
    .withIndex('by_ownerKey_and_storyId', (q) => q.eq('ownerKey', ownerKey))
    .take(MAX_ROWS)) {
    await ctx.db.delete('storyProgress', row._id);
  }
  for (const row of await ctx.db
    .query('stamps')
    .withIndex('by_ownerKey_and_storyId', (q) => q.eq('ownerKey', ownerKey))
    .take(MAX_ROWS)) {
    await ctx.db.delete('stamps', row._id);
  }
  for (const row of await ctx.db
    .query('quizResults')
    .withIndex('by_ownerKey_and_storyId', (q) => q.eq('ownerKey', ownerKey))
    .take(MAX_ROWS)) {
    await ctx.db.delete('quizResults', row._id);
  }
  const streak = await ctx.db.query('streaks').withIndex('by_ownerKey', (q) => q.eq('ownerKey', ownerKey)).unique();
  if (streak) await ctx.db.delete('streaks', streak._id);
}
