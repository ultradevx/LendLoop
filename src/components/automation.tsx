"use client";

import { api } from "@convex/_generated/api";
import type { Doc } from "@convex/_generated/dataModel";
import {
  useMutation,
  usePaginatedQuery,
  type UsePaginatedQueryReturnType,
} from "convex/react";
import { useNow } from "@/lib/dates";
import { useSubmit } from "@/lib/use-submit";
import { LoadMore, PAGE_SIZE } from "./load-more";
import { Badge, Button, ErrorText, Notice, type BadgeTone } from "./ui";

type EventType = Doc<"automationEvents">["type"];
type EventStatus = Doc<"automationEvents">["status"];

const TITLE: Record<EventType, string> = {
  loan_requested: "Request notification",
  loan_approved: "Approval notification",
  loan_declined: "Decline notification",
  loan_returned: "Return notification",
  overdue_reminder: "Overdue reminder",
  workflow_error: "Workflow error",
};

const STATUS: Record<EventStatus, { label: string; tone: BadgeTone }> = {
  pending: { label: "Sending", tone: "amber" },
  sent: { label: "Sent", tone: "green" },
  failed: { label: "Failed", tone: "red" },
};

const relative = new Intl.RelativeTimeFormat("en", { numeric: "auto" });

function timeAgo(at: number, now: number): string {
  const minutes = Math.round((at - now) / 60_000);
  if (minutes > -1) return "just now";
  if (minutes > -60) return relative.format(minutes, "minute");
  const hours = Math.round(minutes / 60);
  if (hours > -24) return relative.format(hours, "hour");
  return relative.format(Math.round(hours / 24), "day");
}

/** One line per event, e.g. "Overdue reminder sent 2 days ago". */
export function LoanActivity({
  activity,
}: {
  activity: { type: EventType; status: EventStatus; at: number }[];
}) {
  const now = useNow();
  if (activity.length === 0) return null;
  return (
    <ul aria-label="Recent activity" className="mt-1 text-sm text-stone-500">
      {activity.map(({ type, status, at }) => (
        <li key={`${type}-${at}`}>
          {TITLE[type]}{" "}
          {status === "pending" ? "sending…" : `${status} ${timeAgo(at, now)}`}
        </li>
      ))}
    </ul>
  );
}

type AutomationEvent = UsePaginatedQueryReturnType<
  typeof api.admin.listAutomationEvents
>["results"][number];

function EventRow({ event }: { event: AutomationEvent }) {
  const now = useNow();
  const retry = useMutation(api.admin.retryNotification);
  const { submit, pending, error } = useSubmit();
  const { label, tone } = STATUS[event.status];

  return (
    <li className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3 py-4">
      <div className="min-w-0">
        <div className="flex flex-wrap items-center gap-2">
          <h2 className="font-medium">{TITLE[event.type]}</h2>
          <Badge tone={tone}>{label}</Badge>
        </div>
        <p className="mt-1 text-sm break-words text-stone-600">
          {event.toolName && `${event.toolName} · `}
          {timeAgo(event.at, now)}
          {event.attempts > 1 && ` · ${event.attempts} attempts`}
        </p>
        {event.lastError && (
          <p className="mt-1 text-sm break-words text-stone-600">
            {event.lastError}
          </p>
        )}
        <ErrorText>{error}</ErrorText>
      </div>
      {event.canRetry && (
        <Button
          variant="secondary"
          disabled={pending}
          onClick={() => submit(() => retry({ eventId: event._id }))}
        >
          Retry
        </Button>
      )}
    </li>
  );
}

export function AutomationLog() {
  const { results, status, loadMore } = usePaginatedQuery(
    api.admin.listAutomationEvents,
    {},
    { initialNumItems: PAGE_SIZE },
  );
  if (status === "LoadingFirstPage") return <Notice>Loading activity…</Notice>;
  if (results.length === 0) return <Notice>No automation activity yet.</Notice>;
  return (
    <>
      <ul className="divide-y divide-stone-200 border-y border-stone-200">
        {results.map((event) => (
          <EventRow key={event._id} event={event} />
        ))}
      </ul>
      <LoadMore status={status} loadMore={loadMore} />
    </>
  );
}
