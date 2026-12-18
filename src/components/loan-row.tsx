"use client";

import type { Doc } from "@convex/_generated/dataModel";
import type { ComponentProps, ReactNode } from "react";
import { formatRange, relativeDay, useToday } from "@/lib/dates";
import { LoanActivity } from "./automation";
import { ToolTile, type Icon } from "./tool-icon";
import { Badge, List, type BadgeTone } from "./ui";

type LoanStatus = Doc<"loans">["status"];

const STATUS: Record<LoanStatus, { label: string; tone: BadgeTone }> = {
  pending: { label: "Pending", tone: "amber" },
  approved: { label: "Approved", tone: "green" },
  declined: { label: "Declined", tone: "gray" },
  returned: { label: "Returned", tone: "gray" },
};

const SECTIONS: { title: string; statuses: LoanStatus[] }[] = [
  { title: "Waiting for an answer", statuses: ["pending"] },
  { title: "Approved", statuses: ["approved"] },
  { title: "Past", statuses: ["declined", "returned"] },
];

export function LoanSections<T extends { status: LoanStatus }>({
  loans,
  children,
}: {
  loans: T[];
  children: (loan: T) => ReactNode;
}) {
  return SECTIONS.map(({ title, statuses }) => {
    const matching = loans.filter((loan) => statuses.includes(loan.status));
    if (matching.length === 0) return null;
    return (
      <section key={title} className="flex flex-col gap-3">
        <h2 className="font-semibold">
          {title}{" "}
          <span className="font-normal text-muted">{matching.length}</span>
        </h2>
        <List>{matching.map(children)}</List>
      </section>
    );
  });
}

export function LoanRow({
  loan,
  person,
  note,
  children,
}: {
  loan: {
    toolName: string;
    category: Doc<"tools">["category"];
    icon?: Icon;
    startDate: string;
    endDate: string;
    status: LoanStatus;
    activity: ComponentProps<typeof LoanActivity>["activity"];
  };
  person: string;
  note?: ReactNode;
  children?: ReactNode;
}) {
  const today = useToday();
  const isApproved = loan.status === "approved";
  const isOut = isApproved && loan.startDate <= today;
  const isOverdue = isApproved && loan.endDate < today;
  const { label, tone } = isOverdue
    ? { label: "Overdue", tone: "red" as const }
    : STATUS[loan.status];

  return (
    <li className="flex flex-wrap items-center justify-between gap-x-5 gap-y-3 py-4">
      <ToolTile category={loan.category} icon={loan.icon} isOut={isOut} />
      <div className="min-w-0 flex-1 basis-48">
        <div className="flex flex-wrap items-center gap-2">
          <h3 className="min-w-0 font-semibold break-words">{loan.toolName}</h3>
          <Badge tone={tone}>{label}</Badge>
        </div>
        <p className="mt-1 text-sm break-words text-muted">
          {person} · {formatRange(loan.startDate, loan.endDate)}
        </p>
        {isApproved && (
          <p
            className={`mt-1 text-sm font-medium ${isOverdue ? "text-danger" : ""}`}
          >
            {isOverdue
              ? `Was due ${relativeDay(loan.endDate, today)}`
              : isOut
                ? `Due back ${relativeDay(loan.endDate, today)}`
                : `Starts ${relativeDay(loan.startDate, today)}`}
          </p>
        )}
        {note ? (
          <div className="mt-1 text-sm text-warning">{note}</div>
        ) : (
          <LoanActivity activity={loan.activity} />
        )}
      </div>
      {children}
    </li>
  );
}
