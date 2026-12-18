"use client";

import type { PaginationStatus } from "convex/react";
import { Button } from "./ui";

export const PAGE_SIZE = 30;

/** Goes under a paginated list; shows nothing when there is no more to load. */
export function LoadMore({
  status,
  loadMore,
}: {
  status: PaginationStatus;
  loadMore: (numItems: number) => void;
}) {
  if (status !== "CanLoadMore" && status !== "LoadingMore") return null;
  return (
    <Button
      variant="secondary"
      className="self-start"
      disabled={status === "LoadingMore"}
      onClick={() => loadMore(PAGE_SIZE)}
    >
      Show more
    </Button>
  );
}
