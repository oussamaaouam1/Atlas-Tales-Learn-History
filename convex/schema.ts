import { defineSchema, defineTable } from 'convex/server';
import { v } from 'convex/values';
import { storyFields, pageFields, imageFields, localized } from './contentValidators';

export const ageBandValidator = v.union(
  v.literal('child'),
  v.literal('teen'),
  v.literal('adult'),
  v.literal('unknown'),
);

export const platformValidator = v.union(v.literal('ios'), v.literal('android'), v.literal('web'));

// Content and identity tables.
export default defineSchema({
  stories: defineTable(storyFields).index('by_slug', ['slug']).index('by_status_and_available', ['status', 'available']),
  storyPages: defineTable({ storyId: v.id('stories'), ...pageFields }).index('by_storyId_and_page', ['storyId', 'page']),
  storyImages: defineTable({ storyId: v.id('stories'), ...imageFields }).index('by_storyId_and_page_and_order', ['storyId', 'page', 'order']),
  releases: defineTable({ date: v.string(), storyId: v.id('stories') }).index('by_storyId', ['storyId']).index('by_date', ['date']),
  series: defineTable({ slug: v.string(), title: localized, coverImageUrl: v.string(), storyIds: v.array(v.id('stories')) }).index('by_slug', ['slug']),
  // Progress and engagement (BUILD_GUIDE §5), keyed by owner (install now; user after parent login).
  storyProgress: defineTable({
    ownerType: v.union(v.literal('install'), v.literal('user')),
    ownerKey: v.string(),
    storyId: v.id('stories'),
    currentPage: v.number(),
    currentChapter: v.number(),
    maxPageReached: v.number(),
    completedAtMs: v.optional(v.number()),
    updatedAtMs: v.number(),
  }).index('by_ownerKey_and_storyId', ['ownerKey', 'storyId']),
  quizResults: defineTable({
    ownerType: v.union(v.literal('install'), v.literal('user')),
    ownerKey: v.string(),
    storyId: v.id('stories'),
    score: v.number(),
    total: v.number(),
    answeredAtMs: v.number(),
  }).index('by_ownerKey_and_storyId', ['ownerKey', 'storyId']),
  // One stamp per owner and story, added in the same mutation that marks the story finished (§7.4).
  stamps: defineTable({
    ownerType: v.union(v.literal('install'), v.literal('user')),
    ownerKey: v.string(),
    storyId: v.id('stories'),
    place: v.string(),
    earnedAtMs: v.number(),
  }).index('by_ownerKey_and_storyId', ['ownerKey', 'storyId']),
  // One row per owner; dates are the reader's local calendar date (YYYY-MM-DD).
  streaks: defineTable({
    ownerType: v.union(v.literal('install'), v.literal('user')),
    ownerKey: v.string(),
    currentDays: v.number(),
    bestDays: v.number(),
    lastListenDate: v.string(),
  }).index('by_ownerKey', ['ownerKey']),
  // Identity: one row per app install (anonymous first).
  // The raw install token never leaves the device's SecureStore; only its SHA-256 hash is stored.
  installs: defineTable({
    ownerKey: v.string(),
    installTokenHash: v.string(),
    platform: platformValidator,
    appVersion: v.string(),
    locale: v.string(),
    // Set while a parent account is signed in on this install (§7.8); progress then belongs to that user.
    linkedUserKey: v.optional(v.string()),
    // Throttle for email-code requests from this install.
    lastEmailCodeAtMs: v.optional(v.number()),
    ageBand: ageBandValidator,
    firstSeenAtMs: v.number(),
    lastSeenAtMs: v.number(),
  })
    .index('by_ownerKey', ['ownerKey'])
    .index('by_installTokenHash', ['installTokenHash'])
    .index('by_linkedUserKey', ['linkedUserKey']),
  // Optional parent accounts (§7.8). `ownerKey` is `user_<uuid>`; emails are stored lower-cased.
  users: defineTable({
    ownerKey: v.string(),
    email: v.string(),
    createdAtMs: v.number(),
    lastSignInAtMs: v.number(),
  })
    .index('by_ownerKey', ['ownerKey'])
    .index('by_email', ['email']),
  // One pending 6-digit sign-in code per email; only a hash of the code is stored.
  emailCodes: defineTable({
    email: v.string(),
    codeHash: v.string(),
    expiresAtMs: v.number(),
    attempts: v.number(),
    sendWindowStartMs: v.number(),
    sendsInWindow: v.number(),
    lastSentAtMs: v.number(),
  }).index('by_email', ['email']),
});
