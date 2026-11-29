/** Story card and pin states (BUILD_GUIDE §7.1, design Round 2 story cards). */
export type StoryBadge = 'completed' | 'early' | 'new' | null;

export const NEW_FOR_MS = 7 * 86_400_000;

/**
 * Completed wins (the child's own achievement); then Early access (Pro, before the public date);
 * then New for 7 days after the public release. The server decides visibility; this only labels.
 */
export function storyBadge(
  story: { releaseAt: number; proEarlyAccessAt: number },
  nowMs: number,
  reader: { completed: boolean; isPro: boolean },
): StoryBadge {
  if (reader.completed) return 'completed';
  if (nowMs < story.releaseAt) return reader.isPro && nowMs >= story.proEarlyAccessAt ? 'early' : null;
  return nowMs - story.releaseAt < NEW_FOR_MS ? 'new' : null;
}
