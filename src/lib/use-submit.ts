"use client";

import { ConvexError } from "convex/values";
import { useState } from "react";

function messageFrom(error: unknown): string {
  if (error instanceof ConvexError) {
    const { message } = error.data as { message?: unknown };
    if (typeof message === "string") return message;
  }
  return "Something went wrong. Please try again.";
}

/** Runs an action, tracks whether it is in progress, and keeps its error message. */
export function useSubmit() {
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit(action: () => Promise<unknown>, onSuccess?: () => void) {
    setPending(true);
    setError(null);
    try {
      await action();
      onSuccess?.();
    } catch (e) {
      setError(messageFrom(e));
    } finally {
      setPending(false);
    }
  }

  return { submit, pending, error };
}
