"use client";

import { api } from "@convex/_generated/api";
import { usePaginatedQuery } from "convex/react";
import { useToday } from "@/lib/dates";
import { CATEGORY_LABELS } from "@/lib/labels";
import { Button, Notice } from "./ui";

export function PublicTools() {
  const today = useToday();
  const { results, status, loadMore } = usePaginatedQuery(
    api.tools.listPublic,
    { today },
    { initialNumItems: 30 },
  );

  if (status === "LoadingFirstPage") return <Notice>Loading tools…</Notice>;
  if (results.length === 0 && status === "Exhausted") {
    return <Notice>Nothing is available right now. Check back soon.</Notice>;
  }
  return (
    <div className="flex flex-col items-start gap-4">
      <ul className="w-full divide-y divide-stone-200 border-y border-stone-200">
        {results.map((tool, index) => (
          // The public query returns no ids, so position is the only key.
          <li
            key={index}
            className="flex items-baseline justify-between gap-4 py-3"
          >
            <span className="min-w-0 font-medium break-words">{tool.name}</span>
            <span className="shrink-0 text-sm text-stone-600">
              {CATEGORY_LABELS[tool.category]}
            </span>
          </li>
        ))}
      </ul>
      {status !== "Exhausted" && (
        <Button
          variant="secondary"
          disabled={status === "LoadingMore"}
          onClick={() => loadMore(30)}
        >
          Show more
        </Button>
      )}
    </div>
  );
}
