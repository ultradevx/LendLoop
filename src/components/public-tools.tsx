"use client";

import { api } from "@convex/_generated/api";
import { usePaginatedQuery } from "convex/react";
import { useToday } from "@/lib/dates";
import { CATEGORY_LABELS } from "@/lib/labels";
import { LoadMore, PAGE_SIZE } from "./load-more";
import { ToolTile } from "./tool-icon";
import { EmptyState, Notice } from "./ui";

export function PublicTools() {
  const today = useToday();
  const { results, status, loadMore } = usePaginatedQuery(
    api.tools.listPublic,
    { today },
    { initialNumItems: PAGE_SIZE },
  );

  if (status === "LoadingFirstPage") return <Notice>Loading tools…</Notice>;
  if (results.length === 0 && status === "Exhausted") {
    return (
      <EmptyState>Nothing is available right now. Check back soon.</EmptyState>
    );
  }
  return (
    <div className="flex flex-col gap-4">
      <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4">
        {results.map((tool, index) => (
          // The public query returns no ids
          <li
            key={index}
            className="flex items-center gap-4 rounded-xl border border-line bg-page p-4"
          >
            <ToolTile category={tool.category} />
            <div className="min-w-0">
              <p className="font-semibold break-words">{tool.name}</p>
              <p className="text-sm text-muted">
                {CATEGORY_LABELS[tool.category]}
              </p>
            </div>
          </li>
        ))}
      </ul>
      <LoadMore status={status} loadMore={loadMore} />
    </div>
  );
}
