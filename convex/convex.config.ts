import { defineApp } from "convex/server";
import { v } from "convex/values";

export default defineApp({
  env: {
    CLERK_JWT_ISSUER_DOMAIN: v.string(),
    CONVEX_TO_N8N_SECRET: v.string(),
    N8N_TO_CONVEX_SECRET: v.string(),
    N8N_WEBHOOK_URL: v.optional(v.string()),
    EMAIL_NOTIFICATIONS: v.optional(v.string()),
    SEED_OWNERS: v.optional(v.string()),
  },
});
