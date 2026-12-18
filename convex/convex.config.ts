import { defineApp } from "convex/server";
import { v } from "convex/values";

// Declared variables are checked at deploy time, so a missing one fails the
// deploy instead of failing later at runtime. Values live on the deployment.
export default defineApp({
  env: {
    CLERK_JWT_ISSUER_DOMAIN: v.string(),
    // One secret per direction; see lib/hmac.ts.
    CONVEX_TO_N8N_SECRET: v.string(),
    N8N_TO_CONVEX_SECRET: v.string(),
    // Optional so the app also works without n8n. Notifications then show up as
    // failed on the admin page instead of disappearing.
    N8N_WEBHOOK_URL: v.optional(v.string()),
  },
});
