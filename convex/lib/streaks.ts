import { ConvexError } from 'convex/values';

/** Streak rules (BUILD_GUIDE §7.4): a day counts when at least one page is listened to on the reader's local date. */

export type StreakState = { currentDays: number; bestDays: number; lastListenDate: string };

const DAY_MS = 86_400_000;
const DATE_RE = /^(\d{4})-(\d{2})-(\d{2})$/;

/** Day number for a calendar date `YYYY-MM-DD`, or null if the string is not a real date. */
export function dayNumber(date: string): number | null {
  const m = DATE_RE.exec(date);
  if (!m) return null;
  const ms = Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
  if (new Date(ms).toISOString().slice(0, 10) !== date) return null;
  return ms / DAY_MS;
}

/**
 * Checks a local date sent by the phone. Time zones run from UTC-12 to UTC+14, so a real local date is
 * yesterday, today or tomorrow in UTC terms; anything else is refused (a wrong clock cannot add days).
 */
export function requireLocalDate(date: string, nowMs: number): string {
  const day = dayNumber(date);
  const utcDay = Math.floor(nowMs / DAY_MS);
  if (day === null || Math.abs(day - utcDay) > 1) throw new ConvexError('Invalid local date');
  return date;
}

/** Streak after listening on `date`. Same day counts once; the next day adds one; a gap starts again at 1. */
export function nextStreak(prev: StreakState | null, date: string): StreakState {
  const day = dayNumber(date);
  if (day === null) throw new ConvexError('Invalid local date');
  if (!prev) return { currentDays: 1, bestDays: 1, lastListenDate: date };
  const last = dayNumber(prev.lastListenDate) ?? -Infinity;
  if (day <= last) return prev; // same day, or a date before the last one (time zone change): no change
  const currentDays = day === last + 1 ? prev.currentDays + 1 : 1;
  return { currentDays, bestDays: Math.max(prev.bestDays, currentDays), lastListenDate: date };
}

/** Streak to show on `today`: still alive if the last listening day was today or yesterday, otherwise 0. */
export function visibleStreak(prev: StreakState | null, today: string): { currentDays: number; bestDays: number; listenedToday: boolean } {
  if (!prev) return { currentDays: 0, bestDays: 0, listenedToday: false };
  const day = dayNumber(today);
  const last = dayNumber(prev.lastListenDate);
  if (day === null || last === null) return { currentDays: 0, bestDays: prev.bestDays, listenedToday: false };
  const alive = day - last <= 1;
  return { currentDays: alive ? prev.currentDays : 0, bestDays: prev.bestDays, listenedToday: day === last };
}
