"use client";

import type { Doc } from "@convex/_generated/dataModel";
import type { ReactNode } from "react";
import { formatRange, useToday } from "@/lib/dates";
import { Badge, type BadgeTone } from "./ui";

type LoanStatus = Doc<"loans">["status"];

const STATUS: Record<LoanStatus, { label: string; tone: BadgeTone }> = {
  pending: { label: "Pending", tone: "amber" },
  approved: { label: "Approved", tone: "green" },
  declined: { label: "Declined", tone: "gray" },
  returned: { label: "Returned", tone: "gray" },
};

export function LoanRow({
  loan,
  person,
  children,
}: {
  loan: {
    toolName: string;
    startDate: string;
    endDate: string;
    status: LoanStatus;
  };
  person: string;
  children?: ReactNode;
}) {
  const today = useToday();
  const isOverdue = loan.status === "approved" && loan.endDate < today;
  const { label, tone } = isOverdue
    ? { label: "Overdue", tone: "red" as const }
    : STATUS[loan.status];

  return (
    <li className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3 py-4">
      <div className="min-w-0">
        <div className="flex flex-wrap items-center gap-2">
          <h2 className="min-w-0 font-medium break-words">{loan.toolName}</h2>
          <Badge tone={tone}>{label}</Badge>
        </div>
        <p className="mt-1 text-sm break-words text-stone-600">
          {person} · {formatRange(loan.startDate, loan.endDate)}
        </p>
      </div>
      {children}
    </li>
  );
}
