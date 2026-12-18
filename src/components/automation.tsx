"use client";

import { api } from "@convex/_generated/api";
import type { Doc } from "@convex/_generated/dataModel";
import {
  useMutation,
  usePaginatedQuery,
  type UsePaginatedQueryReturnType,
} from "convex/react";
import { timeAgo, useNow } from "@/lib/dates";
import { useSubmit } from "@/lib/use-submit";
import { LoadMore, PAGE_SIZE } from "./load-more";
import {
  Badge,
  Button,
  ErrorText,
  List,
  Notice,
  type BadgeTone,
} from "./ui";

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

export function LoanActivity({
  activity,
}: {
  activity: { type: EventType; status: EventStatus; at: number }[];
}) {
  const now = useNow();
  if (activity.length === 0) return null;
  return (
    <ul aria-label="Recent activity" className="mt-1 text-sm text-muted">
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
          <h2 className="font-semibold">{TITLE[event.type]}</h2>
          <Badge tone={tone}>{label}</Badge>
        </div>
        <p className="mt-1 text-sm break-words text-muted">
          {event.toolName && `${event.toolName} · `}
          {timeAgo(event.at, now)}
          {event.attempts > 1 && ` · ${event.attempts} attempts`}
        </p>
        {event.lastError && (
          <p className="mt-1 text-sm break-words text-muted">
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
      <List>
        {results.map((event) => (
          <EventRow key={event._id} event={event} />
        ))}
      </List>
      <LoadMore status={status} loadMore={loadMore} />
    </>
  );
}
