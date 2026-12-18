"use client";

import { api } from "@convex/_generated/api";
import {
  Authenticated,
  AuthLoading,
  Unauthenticated,
  useMutation,
  useQuery,
} from "convex/react";
import { useEffect, useState, type ReactNode } from "react";
import { SignInCta } from "./sign-in-cta";
import { Notice } from "./ui";

/** Waits until Convex has a user record, so pages inside can query right away. */
function SyncedUser({ children }: { children: ReactNode }) {
  const sync = useMutation(api.users.sync);
  const me = useQuery(api.users.me);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    sync().catch(() => setFailed(true));
  }, [sync]);

  if (me) return children;
  return (
    <Notice>
      {failed
        ? "We couldn't load your account. Refresh the page to try again."
        : "Loading your account…"}
    </Notice>
  );
}

/**
 * Shows pages only to signed-in users. This is for usability; the Convex
 * functions behind each page do their own checks.
 */
export function SignedIn({ children }: { children: ReactNode }) {
  return (
    <>
      <AuthLoading>
        <Notice>Checking your session…</Notice>
      </AuthLoading>
      <Unauthenticated>
        <div className="flex flex-col items-start gap-2">
          <Notice>You need an account to see this page.</Notice>
          <SignInCta />
        </div>
      </Unauthenticated>
      <Authenticated>
        <SyncedUser>{children}</SyncedUser>
      </Authenticated>
    </>
  );
}
