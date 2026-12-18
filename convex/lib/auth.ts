import type { UserIdentity } from "convex/server";
import type { Doc, Id } from "../_generated/dataModel";
import type { MutationCtx, QueryCtx } from "../_generated/server";
import { appError } from "./errors";

type Ctx = QueryCtx | MutationCtx;

export function roleFromIdentity(identity: UserIdentity): Doc<"users">["role"] {
  return identity.role === "admin" ? "admin" : "user";
}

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

// Checks the token too, so someone demoted in Clerk loses access right away
// instead of at their next sync.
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
