"use client";

import { api } from "@convex/_generated/api";
import { useQuery } from "convex/react";
import { LoanRow } from "@/components/loan-row";
import { Notice, PageHeader } from "@/components/ui";

export default function MyRequests() {
  const loans = useQuery(api.loans.listMine);
  return (
    <div className="flex flex-col gap-6">
      <PageHeader title="My requests" />
      {loans === undefined ? (
        <Notice>Loading your requests…</Notice>
      ) : loans.length === 0 ? (
        <Notice>You haven&apos;t asked to borrow anything yet.</Notice>
      ) : (
        <ul className="divide-y divide-stone-200 border-y border-stone-200">
          {loans.map((loan) => (
            <LoanRow
              key={loan._id}
              loan={loan}
              person={`From ${loan.otherPartyName}`}
            />
          ))}
        </ul>
      )}
    </div>
  );
}
