import type { UserIdentity } from "convex/server";
import type { Doc, Id } from "../_generated/dataModel";
import type { MutationCtx, QueryCtx } from "../_generated/server";
import { appError } from "./errors";

/*
 * Every authorization decision goes through this file. The caller is always
 * taken from the verified Clerk token, never from a function argument.
 */

type Ctx = QueryCtx | MutationCtx;

/** The role in the signed token. Comes from Clerk public metadata, which users can't edit. */
export function roleFromIdentity(identity: UserIdentity): Doc<"users">["role"] {
  return identity.role === "admin" ? "admin" : "user";
}

/** The caller's user record, or null when signed out or not synced yet. */
export async function getCurrentUser(ctx: Ctx): Promise<Doc<"users"> | null> {
  const identity = await ctx.auth.getUserIdentity();
  if (!identity) return null;
  return await ctx.db
    .query("users")
    .withIndex("by_token_identifier", (q) =>
      q.eq("tokenIdentifier", identity.tokenIdentifier),
    )
    .unique();
}

export async function requireUser(ctx: Ctx): Promise<Doc<"users">> {
  const user = await getCurrentUser(ctx);
  if (!user) throw appError("UNAUTHENTICATED", "Please sign in to continue.");
  return user;
}

/**
 * The stored role and the role in the current token must both be admin. The
 * stored role alone could be stale: someone demoted in Clerk would stay admin
 * until their next sync. Tokens last about a minute, so this closes that gap.
 */
export async function requireAdmin(ctx: Ctx): Promise<Doc<"users">> {
  const user = await requireUser(ctx);
  const identity = await ctx.auth.getUserIdentity();
  if (
    user.role !== "admin" ||
    !identity ||
    roleFromIdentity(identity) !== "admin"
  ) {
    throw appError("FORBIDDEN", "Only admins can do that.");
  }
  return user;
}

/** Works for anything with an ownerId: tools, and loans of the caller's tools. */
export async function requireOwner(
  ctx: Ctx,
  resource: { ownerId: Id<"users"> },
): Promise<Doc<"users">> {
  const user = await requireUser(ctx);
  if (resource.ownerId !== user._id) {
    throw appError("FORBIDDEN", "Only the owner can do that.");
  }
  return user;
}
