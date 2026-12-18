import { defineApp } from "convex/server";
import { v } from "convex/values";

// Declared variables are checked at deploy time, so a missing one fails the
// deploy instead of failing later at runtime. Values live on the deployment.
export default defineApp({
  env: {
    CLERK_JWT_ISSUER_DOMAIN: v.string(),
  },
});
