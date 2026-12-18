"use client";

import { api } from "@convex/_generated/api";
import {
  useMutation,
  usePaginatedQuery,
  useQuery,
  type UsePaginatedQueryReturnType,
} from "convex/react";
import { useState } from "react";
import { AutomationLog } from "@/components/automation";
import { LoadMore, PAGE_SIZE } from "@/components/load-more";
import { LoanRow } from "@/components/loan-row";
import { Pills } from "@/components/pills";
import {
  AvailabilityBadge,
  Badge,
  Button,
  ErrorText,
  Notice,
  PageHeader,
  TrustedBadge,
} from "@/components/ui";
import { useToday } from "@/lib/dates";
import { CATEGORY_LABELS } from "@/lib/labels";
import { useSubmit } from "@/lib/use-submit";

const listClass = "divide-y divide-stone-200 border-y border-stone-200";
const rowClass =
  "flex flex-wrap items-center justify-between gap-x-6 gap-y-3 py-4";

type Listing = UsePaginatedQueryReturnType<
  typeof api.tools.list
>["results"][number];
type Person = UsePaginatedQueryReturnType<
  typeof api.admin.listUsers
>["results"][number];

function ListingRow({ tool }: { tool: Listing }) {
  const removeTool = useMutation(api.admin.removeTool);
  const { submit, pending, error } = useSubmit();

  function onRemove() {
    const question = `Remove "${tool.name}" by ${tool.owner.name}? Any pending requests for it will be declined.`;
    if (window.confirm(question)) {
      void submit(() => removeTool({ toolId: tool._id }));
    }
  }

  return (
    <li className={rowClass}>
      <div className="min-w-0">
        <div className="flex flex-wrap items-center gap-2">
          <h2 className="min-w-0 font-medium break-words">{tool.name}</h2>
          <AvailabilityBadge isAvailable={tool.isAvailable} />
        </div>
        <p className="mt-1 text-sm break-words text-stone-600">
          {CATEGORY_LABELS[tool.category]} · Lent by {tool.owner.name}
        </p>
        <ErrorText>{error}</ErrorText>
      </div>
      <Button
        variant="danger"
        aria-label={`Remove ${tool.name}`}
        disabled={pending}
        onClick={onRemove}
      >
        Remove
      </Button>
    </li>
  );
}

function Listings() {
  const { results, status, loadMore } = usePaginatedQuery(
    api.tools.list,
    { today: useToday() },
    { initialNumItems: PAGE_SIZE },
  );
  if (status === "LoadingFirstPage") return <Notice>Loading listings…</Notice>;
  if (results.length === 0) return <Notice>No tools are listed.</Notice>;
  return (
    <>
      <ul className={listClass}>
        {results.map((tool) => (
          <ListingRow key={tool._id} tool={tool} />
        ))}
      </ul>
      <LoadMore status={status} loadMore={loadMore} />
    </>
  );
}

function Loans() {
  const { results, status, loadMore } = usePaginatedQuery(
    api.admin.listLoans,
    {},
    { initialNumItems: PAGE_SIZE },
  );
  if (status === "LoadingFirstPage") return <Notice>Loading loans…</Notice>;
  if (results.length === 0) return <Notice>No loans or requests yet.</Notice>;
  return (
    <>
      <ul className={listClass}>
        {results.map((loan) => (
          <LoanRow
            key={loan._id}
            loan={loan}
            person={`From ${loan.ownerName} to ${loan.borrowerName}`}
          />
        ))}
      </ul>
      <LoadMore status={status} loadMore={loadMore} />
    </>
  );
}

function PersonRow({ person }: { person: Person }) {
  const setTrustedLender = useMutation(api.admin.setTrustedLender);
  const { submit, pending, error } = useSubmit();
  const { isTrustedLender } = person;

  return (
    <li className={rowClass}>
      <div className="min-w-0">
        <div className="flex flex-wrap items-center gap-2">
          <h2 className="min-w-0 font-medium break-words">{person.name}</h2>
          {isTrustedLender && <TrustedBadge />}
          {person.isAdmin && <Badge tone="gray">Admin</Badge>}
        </div>
        <p className="mt-1 text-sm break-words text-stone-600">
          {person.email ?? "No email"} ·{" "}
          {person.isLender ? "Has tools listed" : "No tools listed"}
        </p>
        <ErrorText>{error}</ErrorText>
      </div>
      <Button
        variant="secondary"
        aria-label={
          isTrustedLender
            ? `Remove trusted status from ${person.name}`
            : `Mark ${person.name} as trusted`
        }
        disabled={pending}
        onClick={() =>
          submit(() =>
            setTrustedLender({
              userId: person._id,
              isTrustedLender: !isTrustedLender,
            }),
          )
        }
      >
        {isTrustedLender ? "Remove trusted status" : "Mark as trusted"}
      </Button>
    </li>
  );
}

function People() {
  const { results, status, loadMore } = usePaginatedQuery(
    api.admin.listUsers,
    {},
    { initialNumItems: PAGE_SIZE },
  );
  if (status === "LoadingFirstPage") return <Notice>Loading people…</Notice>;
  return (
    <>
      <ul className={listClass}>
        {results.map((person) => (
          <PersonRow key={person._id} person={person} />
        ))}
      </ul>
      <LoadMore status={status} loadMore={loadMore} />
    </>
  );
}

const SECTIONS = [
  { value: "listings", label: "Listings" },
  { value: "loans", label: "Loans" },
  { value: "people", label: "People" },
  { value: "automation", label: "Automation" },
] as const;

export default function Admin() {
  const me = useQuery(api.users.me);
  const [section, setSection] =
    useState<(typeof SECTIONS)[number]["value"]>("listings");

  if (!me) return <Notice>Loading…</Notice>;
  if (me.role !== "admin") {
    return <Notice>Only admins can see this page.</Notice>;
  }
  return (
    <div className="flex flex-col gap-6">
      <PageHeader title="Admin" />
      <Pills
        label="Section"
        options={SECTIONS}
        value={section}
        onChange={setSection}
      />
      {section === "listings" && <Listings />}
      {section === "loans" && <Loans />}
      {section === "people" && <People />}
      {section === "automation" && <AutomationLog />}
    </div>
  );
}
