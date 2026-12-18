"use client";

import { api } from "@convex/_generated/api";
import { useQuery } from "convex/react";
import Link from "next/link";
import { LoanRow, LoanSections } from "@/components/loan-row";
import {
  buttonClass,
  EmptyState,
  Notice,
  PageHeader,
} from "@/components/ui";

export default function MyRequests() {
  const loans = useQuery(api.loans.listMine);
  return (
    <div className="flex flex-col gap-6">
      <PageHeader title="My requests" />
      {loans === undefined ? (
        <Notice>Loading your requests…</Notice>
      ) : loans.length === 0 ? (
        <EmptyState
          action={
            <Link href="/tools" className={buttonClass()}>
              Browse tools
            </Link>
          }
        >
          You haven&apos;t asked to borrow anything yet.
        </EmptyState>
      ) : (
        <LoanSections loans={loans}>
          {(loan) => (
            <LoanRow
              key={loan._id}
              loan={loan}
              person={`From ${loan.otherPartyName}`}
            />
          )}
        </LoanSections>
      )}
    </div>
  );
}
