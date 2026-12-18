"use client";

import { SignInButton, UserButton } from "@clerk/nextjs";
import { Authenticated, AuthLoading, Unauthenticated } from "convex/react";

/**
 * Phase 1 wiring check, replaced by the real header in Phase 2.
 * These are Convex's auth components, so "Connected" appears only after the
 * Convex backend has verified the Clerk token, not merely after Clerk signs in.
 */
export function AuthStatus() {
  return (
    <div className="flex min-h-11 items-center gap-3">
      <AuthLoading>
        <p className="text-sm text-stone-500">Checking your session…</p>
      </AuthLoading>
      <Unauthenticated>
        <SignInButton mode="modal">
          <button
            type="button"
            className="cursor-pointer rounded-lg bg-emerald-700 px-5 py-2.5 text-sm font-medium text-white hover:bg-emerald-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-700"
          >
            Sign in to lend or borrow
          </button>
        </SignInButton>
      </Unauthenticated>
      <Authenticated>
        <UserButton />
        <p className="text-sm text-stone-700">
          Connected: Convex verified your Clerk session.
        </p>
      </Authenticated>
    </div>
  );
}
