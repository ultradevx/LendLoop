"use client";

import { api } from "@convex/_generated/api";
import type { Doc } from "@convex/_generated/dataModel";
import { useMutation, useQuery } from "convex/react";
import Link from "next/link";
import { useRef } from "react";
import { timeAgo, useNow } from "@/lib/dates";
import { iconButtonClass, iconButtonColors } from "./ui";

type Type = Doc<"notifications">["type"];

function message(type: Type, person: string, tool: string) {
  switch (type) {
    case "loan_requested":
      return `${person} wants to borrow your ${tool}.`;
    case "loan_approved":
      return `${person} approved your request for ${tool}.`;
    case "loan_declined":
      return `${person} declined your request for ${tool}.`;
    case "loan_returned":
      return `${person} marked ${tool} as returned.`;
    case "overdue_reminder":
      return `${tool} is overdue. Please return it to ${person}.`;
  }
}

export function NotificationBell() {
  const notifications = useQuery(api.inbox.list);
  const markAllRead = useMutation(api.inbox.markAllRead);
  const now = useNow();
  const panel = useRef<HTMLDivElement>(null);
  const unread = notifications?.filter(({ isRead }) => !isRead).length ?? 0;

  return (
    <>
      <button
        type="button"
        popoverTarget="notifications"
        aria-label={
          unread > 0 ? `Notifications, ${unread} unread` : "Notifications"
        }
        className={`relative ${iconButtonClass} ${iconButtonColors}`}
      >
        <svg
          viewBox="0 0 24 24"
          aria-hidden
          className="size-5 fill-none stroke-current stroke-2 [stroke-linecap:round] [stroke-linejoin:round]"
        >
          <path d="M6 9a6 6 0 0 1 12 0c0 6 2 7 2 8H4c0-1 2-2 2-8zM10 21h4" />
        </svg>
        {unread > 0 && (
          <span
            aria-hidden
            className="absolute top-0.5 right-0 min-w-4 rounded-full bg-red-700 px-1 text-center text-[0.625rem] leading-4 font-bold text-white"
          >
            {unread}
          </span>
        )}
      </button>
      <div
        ref={panel}
        id="notifications"
        popover="auto"
        role="region"
        aria-label="Notifications"
        onToggle={(event) => {
          if (event.newState === "closed" && unread > 0) void markAllRead();
        }}
        className="inset-auto top-12 right-4 m-0 mt-2 max-h-[70vh] w-88 max-w-[calc(100vw-2rem)] overflow-y-auto rounded-xl border border-line bg-surface text-ink shadow-xl sm:inset-auto sm:[position-area:block-end_span-inline-start]"
      >
        <h2 className="px-4 pt-4 pb-2 font-semibold">Notifications</h2>
        {notifications?.length ? (
          <ul className="divide-y divide-line">
            {notifications.map(
              ({ _id, type, otherPartyName, toolName, isRead, at }) => (
                <li key={_id}>
                  <Link
                    href={type === "loan_requested" ? "/incoming" : "/requests"}
                    onClick={() => panel.current?.hidePopover()}
                    className="flex gap-3 px-4 py-3 text-sm hover:bg-subtle focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-brand"
                  >
                    <span
                      aria-hidden
                      className={`mt-1.5 size-2 shrink-0 rounded-full ${isRead ? "" : "bg-amber-500"}`}
                    />
                    <span className="min-w-0">
                      <span
                        className={`block break-words ${isRead ? "" : "font-semibold"}`}
                      >
                        {message(type, otherPartyName, toolName)}
                      </span>
                      <span className="text-muted">{timeAgo(at, now)}</span>
                    </span>
                  </Link>
                </li>
              ),
            )}
          </ul>
        ) : (
          <p className="px-4 pb-5 text-sm text-muted">
            Nothing yet. You&apos;ll see requests and answers here.
          </p>
        )}
      </div>
    </>
  );
}
