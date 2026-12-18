"use client";

import { api } from "@convex/_generated/api";
import type { Doc, Id } from "@convex/_generated/dataModel";
import { usePaginatedQuery } from "convex/react";
import Link from "next/link";
import { useState } from "react";
import { LoadMore, PAGE_SIZE } from "@/components/load-more";
import { Pills } from "@/components/pills";
import { RequestForm } from "@/components/request-form";
import {
  AvailabilityBadge,
  Button,
  Notice,
  PageHeader,
  TrustedBadge,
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
          className="rounded-lg bg-emerald-100 px-4 py-3 text-sm text-emerald-900"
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
        <Notice>
          {category
            ? "No tools in this category yet."
            : "No tools yet. Add the first one from My listings."}
        </Notice>
      ) : (
        <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {results.map((tool) => (
            <li
              key={tool._id}
              className="flex flex-col gap-3 rounded-xl border border-stone-200 bg-white p-4"
            >
              <div className="flex items-start justify-between gap-3">
                <h2 className="min-w-0 font-medium break-words">{tool.name}</h2>
                <AvailabilityBadge isAvailable={tool.isAvailable} />
              </div>
              <p className="text-sm break-words text-stone-700">
                {tool.description}
              </p>
              <p className="text-sm text-stone-600">
                {CATEGORY_LABELS[tool.category]} ·{" "}
                {CONDITION_LABELS[tool.condition]}
              </p>
              <div className="mt-auto flex min-h-10 items-center justify-between gap-3">
                <div className="flex min-w-0 flex-col items-start gap-1 text-sm text-stone-600">
                  <span className="max-w-full break-words">
                    {tool.isMine ? "Your tool" : `Lent by ${tool.owner.name}`}
                  </span>
                  {tool.owner.isTrustedLender && <TrustedBadge />}
                </div>
                {!tool.isMine && (
                  // Still offered while on loan: later dates may be free.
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
