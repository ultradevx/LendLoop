"use client";

import { api } from "@convex/_generated/api";
import { useMutation, useQuery } from "convex/react";
import type { FunctionReturnType } from "convex/server";
import { LoanRow } from "@/components/loan-row";
import { Button, ErrorText, Notice, PageHeader } from "@/components/ui";
import { useSubmit } from "@/lib/use-submit";

type Loan = FunctionReturnType<typeof api.loans.listIncoming>[number];

function IncomingRow({ loan }: { loan: Loan }) {
  const approve = useMutation(api.loans.approve);
  const decline = useMutation(api.loans.decline);
  const markReturned = useMutation(api.loans.markReturned);
  const { submit, pending, error } = useSubmit();
  const loanId = loan._id;

  return (
    <LoanRow loan={loan} person={`For ${loan.otherPartyName}`}>
      <div className="flex flex-col gap-2">
        <div className="flex gap-2">
          {loan.status === "pending" && (
            <>
              <Button
                disabled={pending}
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
        <ErrorText>{error}</ErrorText>
      </div>
    </LoanRow>
  );
}

export default function IncomingRequests() {
  const loans = useQuery(api.loans.listIncoming);
  return (
    <div className="flex flex-col gap-6">
      <PageHeader title="Incoming requests" />
      {loans === undefined ? (
        <Notice>Loading requests…</Notice>
      ) : loans.length === 0 ? (
        <Notice>No one has asked to borrow your tools yet.</Notice>
      ) : (
        <ul className="divide-y divide-stone-200 border-y border-stone-200">
          {loans.map((loan) => (
            <IncomingRow key={loan._id} loan={loan} />
          ))}
        </ul>
      )}
    </div>
  );
}
