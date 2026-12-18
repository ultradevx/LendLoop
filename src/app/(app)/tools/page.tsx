"use client";

import { api } from "@convex/_generated/api";
import type { Doc, Id } from "@convex/_generated/dataModel";
import { usePaginatedQuery } from "convex/react";
import Link from "next/link";
import { useState } from "react";
import { RequestForm } from "@/components/request-form";
import { AvailabilityBadge, Button, Notice, PageHeader } from "@/components/ui";
import { useToday } from "@/lib/dates";
import { CATEGORIES, CATEGORY_LABELS, CONDITION_LABELS } from "@/lib/labels";

export default function BrowseTools() {
  const today = useToday();
  const [category, setCategory] = useState<Doc<"tools">["category"]>();
  const [requesting, setRequesting] = useState<{
    _id: Id<"tools">;
    name: string;
  }>();
  const [sentFor, setSentFor] = useState<string>();
  const { results, status, loadMore } = usePaginatedQuery(
    api.tools.list,
    { today, category },
    { initialNumItems: 30 },
  );

  const filters = [
    { value: undefined, label: "All" },
    ...CATEGORIES.map((value) => ({ value, label: CATEGORY_LABELS[value] })),
  ];

  return (
    <div className="flex flex-col gap-6">
      <PageHeader title="Browse tools" />
      <div role="group" aria-label="Category" className="flex flex-wrap gap-2">
        {filters.map(({ value, label }) => (
          <button
            key={label}
            type="button"
            aria-pressed={category === value}
            onClick={() => setCategory(value)}
            className="cursor-pointer rounded-full border border-stone-300 bg-white px-3.5 py-1.5 text-sm hover:border-stone-500 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-700 aria-pressed:border-emerald-700 aria-pressed:bg-emerald-700 aria-pressed:text-white"
          >
            {label}
          </button>
        ))}
      </div>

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
                <span className="min-w-0 text-sm break-words text-stone-600">
                  {tool.isMine ? "Your tool" : `Lent by ${tool.owner.name}`}
                </span>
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
      {(status === "CanLoadMore" || status === "LoadingMore") && (
        <Button
          variant="secondary"
          className="self-start"
          disabled={status === "LoadingMore"}
          onClick={() => loadMore(30)}
        >
          Show more
        </Button>
      )}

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
