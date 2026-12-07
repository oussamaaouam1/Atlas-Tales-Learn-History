import { ConvexError } from 'convex/values';

export type AccountErrorKey = 'email' | 'notSetUp' | 'wait' | 'tooMany' | 'sendFailed' | 'expired' | 'wrong' | 'locked' | 'generic';

/** Maps a server error (ConvexError message) or a verify result reason to a translation key. */
export function accountErrorKey(error: unknown): AccountErrorKey {
  const message = error instanceof ConvexError && typeof error.data === 'string' ? error.data : error instanceof Error ? error.message : '';
  if (/Invalid email/.test(message)) return 'email';
  if (/not set up/.test(message)) return 'notSetUp';
  if (/wait/.test(message)) return 'wait';
  if (/Too many codes/.test(message)) return 'tooMany';
  if (/Could not send/.test(message)) return 'sendFailed';
  return 'generic';
}
