import { defineApp } from 'convex/server';
import { v } from 'convex/values';
export default defineApp({
  env: {
    CONVEX_ADMIN_KEY: v.optional(v.string()),
    // Parent login by email code (§7.8): Resend API key and the verified sender, e.g. "Atlas Tales <hello@example.com>".
    RESEND_API_KEY: v.optional(v.string()),
    AUTH_EMAIL_FROM: v.optional(v.string()),
  },
});
