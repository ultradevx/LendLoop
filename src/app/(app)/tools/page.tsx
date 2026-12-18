"use client";

import { api } from "@convex/_generated/api";
import type { Doc, Id } from "@convex/_generated/dataModel";
import { usePaginatedQuery } from "convex/react";
import Link from "next/link";
import { useState } from "react";
import { LoadMore, PAGE_SIZE } from "@/components/load-more";
import { Pills } from "@/components/pills";
import { RequestForm } from "@/components/request-form";
import { ToolTile } from "@/components/tool-icon";
import {
  AvailabilityBadge,
  Button,
  EmptyState,
  Notice,
  PageHeader,
  TrustedBadge,
  buttonClass,
} from "@/components/ui";
import { useToday } from "@/lib/dates";
import { CATEGORIES, CATEGORY_LABELS, CONDITION_LABELS } from "@/lib/labels";

type Filter = Doc<"tools">["category"] | "all";

const FILTERS: { value: Filter; label: string }[] = [
  { value: "all", label: "All" },
  ...CATEGORIES.map((value) => ({ value, label: CATEGORY_LABELS[value] })),
];

export default function BrowseTools() {
  const today = useToday();
  const [filter, setFilter] = useState<Filter>("all");
  const category = filter === "all" ? undefined : filter;
  const [requesting, setRequesting] = useState<{
    _id: Id<"tools">;
    name: string;
  }>();
  const [sentFor, setSentFor] = useState<string>();
  const { results, status, loadMore } = usePaginatedQuery(
    api.tools.list,
    { today, category },
    { initialNumItems: PAGE_SIZE },
  );

  return (
    <div className="flex flex-col gap-6">
      <PageHeader title="Browse tools" />
      <Pills
        label="Category"
        options={FILTERS}
        value={filter}
        onChange={setFilter}
      />

      {sentFor && (
        <p
          role="status"
          className="rounded-lg bg-good px-4 py-3 text-sm text-good-ink"
        >
          Request sent for {sentFor}. Follow it in{" "}
          <Link href="/requests" className="font-medium underline">
            My requests
          </Link>
          .
        </p>
      )}

      {status === "LoadingFirstPage" ? (
        <Notice>Loading tools…</Notice>
      ) : results.length === 0 ? (
        <EmptyState
          action={
            <Link href="/listings" className={buttonClass("secondary")}>
              List a tool
            </Link>
          }
        >
          {category ? "No tools in this category yet." : "No tools yet."}
        </EmptyState>
      ) : (
        <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4">
          {results.map((tool) => (
            <li
              key={tool._id}
              className="flex flex-col gap-4 rounded-xl border border-line bg-surface p-5"
            >
              <div className="flex items-start justify-between gap-3">
                <ToolTile
                  category={tool.category}
                  icon={tool.icon}
                  isOut={!tool.isAvailable}
                />
                <AvailabilityBadge isAvailable={tool.isAvailable} />
              </div>
              <div>
                <h2 className="text-lg leading-snug font-semibold break-words">
                  {tool.name}
                </h2>
                <p className="text-sm text-muted">
                  {CATEGORY_LABELS[tool.category]} ·{" "}
                  {CONDITION_LABELS[tool.condition]}
                </p>
              </div>
              <p className="text-sm break-words text-muted">
                {tool.description}
              </p>
              <div className="mt-auto flex min-h-14 items-center justify-between gap-3 border-t border-line pt-4">
                <div className="flex min-w-0 flex-col items-start gap-1 text-sm text-muted">
                  <span className="max-w-full break-words">
                    {tool.isMine ? "Your tool" : `Lent by ${tool.owner.name}`}
                  </span>
                  {tool.owner.isTrustedLender && <TrustedBadge />}
                </div>
                {!tool.isMine && (
                  <Button
                    variant="secondary"
                    aria-label={`Request ${tool.name}`}
                    onClick={() => {
                      setSentFor(undefined);
                      setRequesting(tool);
                    }}
                  >
                    Request
                  </Button>
                )}
              </div>
            </li>
          ))}
        </ul>
      )}
      <LoadMore status={status} loadMore={loadMore} />

      {requesting && (
        <RequestForm
          tool={requesting}
          onClose={() => setRequesting(undefined)}
          onSent={() => {
            setSentFor(requesting.name);
            setRequesting(undefined);
          }}
        />
      )}
    </div>
  );
}
