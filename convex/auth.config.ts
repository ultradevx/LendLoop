import type { AuthConfig } from "convex/server";
import { env } from "./_generated/server";

// Convex verifies every Clerk JWT itself, using the issuer's public keys.
// CLERK_JWT_ISSUER_DOMAIN is set on the Convex deployment, not in .env.local.
export default {
  providers: [
    {
      domain: env.CLERK_JWT_ISSUER_DOMAIN,
      applicationID: "convex",
    },
  ],
} satisfies AuthConfig;
