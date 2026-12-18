import { v } from "convex/values";
import { mutation, query } from "./_generated/server";
import { getCurrentUser, roleFromIdentity } from "./lib/auth";
import { appError } from "./lib/errors";
import { roleValidator } from "./schema";

/**
 * Copies the signed-in Clerk identity into the users table. Takes no arguments
 * on purpose: name, email and role can only come from the verified token.
 */
export const sync = mutation({
  args: {},
  returns: v.null(),
  handler: async (ctx) => {
    const identity = await ctx.auth.getUserIdentity();
    if (!identity) {
      throw appError("UNAUTHENTICATED", "Please sign in to continue.");
    }
    const profile = {
      // Never fall back to the email: names are visible to other users.
      name: identity.name?.trim() || "Neighbor",
      email: identity.email,
      role: roleFromIdentity(identity),
    };

    const existing = await getCurrentUser(ctx);
    if (!existing) {
      await ctx.db.insert("users", {
        ...profile,
        tokenIdentifier: identity.tokenIdentifier,
        isTrustedLender: false,
      });
    } else if (
      existing.name !== profile.name ||
      existing.email !== profile.email ||
      existing.role !== profile.role
    ) {
      await ctx.db.patch("users", existing._id, profile);
    }
    return null;
  },
});

/** The caller's own profile, or null if they are signed out or not synced yet. */
export const me = query({
  args: {},
  returns: v.union(
    v.null(),
    v.object({
      name: v.string(),
      role: roleValidator,
      isTrustedLender: v.boolean(),
    }),
  ),
  handler: async (ctx) => {
    const user = await getCurrentUser(ctx);
    if (!user) return null;
    return {
      name: user.name,
      role: user.role,
      isTrustedLender: user.isTrustedLender,
    };
  },
});
