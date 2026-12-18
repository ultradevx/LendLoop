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
import { ToolTile } from "@/components/tool-icon";
import {
  AvailabilityBadge,
  Badge,
  Button,
  ErrorText,
  List,
  Notice,
  PageHeader,
  TrustedBadge,
} from "@/components/ui";
import { useToday } from "@/lib/dates";
import { CATEGORY_LABELS } from "@/lib/labels";
import { useSubmit } from "@/lib/use-submit";

const rowClass =
  "flex flex-wrap items-center justify-between gap-x-6 gap-y-3 py-4";

type Listing = UsePaginatedQueryReturnType<
  typeof api.tools.list
>["results"][number];
type Person = UsePaginatedQueryReturnType<
  typeof api.admin.listUsers
>["results"][number];

type Section = (typeof SECTIONS)[number]["value"];

const STATS = [
  { key: "listed", label: "Tools listed", section: "listings" },
  { key: "onLoan", label: "On loan now", section: "loans" },
  { key: "overdue", label: "Overdue", section: "loans", isProblem: true },
  {
    key: "failed",
    label: "Failed notifications",
    section: "automation",
    isProblem: true,
  },
] as const;

function Overview({ onOpen }: { onOpen: (section: Section) => void }) {
  const overview = useQuery(api.admin.overview, { today: useToday() });
  return (
    <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
      {STATS.map(({ key, label, section, ...stat }) => {
        const count = overview?.[key];
        const isAlert = "isProblem" in stat && !!count;
        return (
          <button
            key={key}
            type="button"
            onClick={() => onOpen(section)}
            className="flex cursor-pointer flex-col rounded-xl border border-line bg-surface p-4 text-left hover:border-line-strong focus-visible:outline-2 focus-visible:outline-brand"
          >
            <span
              className={`text-3xl font-bold tabular-nums ${isAlert ? "text-danger" : "text-heading"}`}
            >
              {count ?? "–"}
            </span>
            <span className="text-sm text-muted">{label}</span>
          </button>
        );
      })}
    </div>
  );
}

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
      <ToolTile
        category={tool.category}
        icon={tool.icon}
        isOut={!tool.isAvailable}
      />
      <div className="min-w-0 flex-1 basis-48">
        <div className="flex flex-wrap items-center gap-2">
          <h2 className="min-w-0 font-semibold break-words">{tool.name}</h2>
          <AvailabilityBadge isAvailable={tool.isAvailable} />
        </div>
        <p className="mt-1 text-sm break-words text-muted">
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
      <List>
        {results.map((tool) => (
          <ListingRow key={tool._id} tool={tool} />
        ))}
      </List>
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
      <List>
        {results.map((loan) => (
          <LoanRow
            key={loan._id}
            loan={loan}
            person={`From ${loan.ownerName} to ${loan.borrowerName}`}
          />
        ))}
      </List>
      <LoadMore status={status} loadMore={loadMore} />
    </>
  );
}

function initials(name: string) {
  const words = name.split(/\s+/);
  return [words[0], words.length > 1 ? words[words.length - 1] : ""]
    .map((word) => word.charAt(0).toUpperCase())
    .join("");
}

function PersonRow({ person }: { person: Person }) {
  const setTrustedLender = useMutation(api.admin.setTrustedLender);
  const { submit, pending, error } = useSubmit();
  const { isTrustedLender, toolCount } = person;

  return (
    <li className={rowClass}>
      <span
        aria-hidden
        className="grid size-11 shrink-0 place-items-center rounded-full bg-subtle text-sm font-semibold"
      >
        {initials(person.name)}
      </span>
      <div className="min-w-0 flex-1 basis-48">
        <div className="flex flex-wrap items-center gap-2">
          <h2 className="min-w-0 font-semibold break-words">{person.name}</h2>
          {isTrustedLender && <TrustedBadge />}
          {person.isAdmin && <Badge tone="gray">Admin</Badge>}
        </div>
        <p className="mt-1 text-sm break-words text-muted">
          {person.email ?? "No email"} ·{" "}
          {toolCount === 0
            ? "No tools listed"
            : `${toolCount} ${toolCount === 1 ? "tool" : "tools"} listed`}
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
      <List>
        {results.map((person) => (
          <PersonRow key={person._id} person={person} />
        ))}
      </List>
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
  const [section, setSection] = useState<Section>("listings");

  if (!me) return <Notice>Loading…</Notice>;
  if (me.role !== "admin") {
    return <Notice>Only admins can see this page.</Notice>;
  }
  return (
    <div className="flex flex-col gap-6">
      <PageHeader title="Admin" />
      <Overview onOpen={setSection} />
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
