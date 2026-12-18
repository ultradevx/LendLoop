"use client";

import { api } from "@convex/_generated/api";
import { useQuery } from "convex/react";

export function PendingCount() {
  const count = useQuery(api.loans.countPending);
  if (!count) return null;
  return (
    <span className="relative ml-1.5 rounded-full bg-accent px-1.5 py-0.5 text-xs font-semibold text-white">
      {count}
      <span className="sr-only"> waiting for your answer</span>
    </span>
  );
}
