"use client";

import { api } from "@convex/_generated/api";
import { rangesOverlap } from "@convex/lib/dates";
import { useMutation, useQuery } from "convex/react";
import type { FunctionReturnType } from "convex/server";
import { LoanRow, LoanSections } from "@/components/loan-row";
import {
  Button,
  EmptyState,
  ErrorText,
  Notice,
  PageHeader,
} from "@/components/ui";
import { useToday } from "@/lib/dates";
import { useSubmit } from "@/lib/use-submit";

type Loan = FunctionReturnType<typeof api.loans.listIncoming>[number];

function whyNotApprovable(loan: Loan, loans: Loan[], today: string) {
  if (loan.status !== "pending") return null;
  if (loan.endDate < today) return "These dates have passed.";
  const booked = loans.find(
    ({ status, toolId, startDate, endDate }) =>
      status === "approved" &&
      toolId === loan.toolId &&
      // An overdue tool is still out
      rangesOverlap(loan, {
        startDate,
        endDate: endDate < today ? today : endDate,
      }),
  );
  return booked ? `Already lent to ${booked.otherPartyName}.` : null;
}

function IncomingRow({
  loan,
  blocked,
}: {
  loan: Loan;
  blocked: string | null;
}) {
  const approve = useMutation(api.loans.approve);
  const decline = useMutation(api.loans.decline);
  const markReturned = useMutation(api.loans.markReturned);
  const { submit, pending, error } = useSubmit();
  const loanId = loan._id;

  return (
    <LoanRow
      loan={loan}
      person={`For ${loan.otherPartyName}`}
      note={error ? <ErrorText>{error}</ErrorText> : blocked}
    >
      <div className="flex gap-2">
        {loan.status === "pending" && (
          <>
            <Button
              disabled={pending || blocked !== null}
              onClick={() => submit(() => approve({ loanId }))}
            >
              Approve
            </Button>
            <Button
              variant="secondary"
              disabled={pending}
              onClick={() => submit(() => decline({ loanId }))}
            >
              Decline
            </Button>
          </>
        )}
        {loan.status === "approved" && (
          <Button
            variant="secondary"
            disabled={pending}
            onClick={() => submit(() => markReturned({ loanId }))}
          >
            Mark as returned
          </Button>
        )}
      </div>
    </LoanRow>
  );
}

export default function IncomingRequests() {
  const loans = useQuery(api.loans.listIncoming);
  const today = useToday();
  return (
    <div className="flex flex-col gap-6">
      <PageHeader title="Incoming requests" />
      {loans === undefined ? (
        <Notice>Loading requests…</Notice>
      ) : loans.length === 0 ? (
        <EmptyState>No one has asked to borrow your tools yet.</EmptyState>
      ) : (
        <LoanSections loans={loans}>
          {(loan) => (
            <IncomingRow
              key={loan._id}
              loan={loan}
              blocked={whyNotApprovable(loan, loans, today)}
            />
          )}
        </LoanSections>
      )}
    </div>
  );
}
