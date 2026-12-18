"use client";

import { api } from "@convex/_generated/api";
import { useMutation, useQuery } from "convex/react";
import type { FunctionReturnType } from "convex/server";
import { useState } from "react";
import { ToolForm } from "@/components/tool-form";
import { ToolTile } from "@/components/tool-icon";
import {
  AvailabilityBadge,
  Button,
  EmptyState,
  ErrorText,
  List,
  Notice,
  PageHeader,
} from "@/components/ui";
import { useToday } from "@/lib/dates";
import { CATEGORY_LABELS, CONDITION_LABELS } from "@/lib/labels";
import { useSubmit } from "@/lib/use-submit";

type Tool = FunctionReturnType<typeof api.tools.listMine>[number];

function ListingRow({ tool, onEdit }: { tool: Tool; onEdit: () => void }) {
  const remove = useMutation(api.tools.remove);
  const { submit, pending, error } = useSubmit();

  function onRemove() {
    const question = `Remove "${tool.name}"? Any pending requests for it will be declined.`;
    if (window.confirm(question)) {
      void submit(() => remove({ toolId: tool._id }));
    }
  }

  return (
    <li className="flex flex-wrap items-center justify-between gap-x-5 gap-y-4 py-5">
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
        <p className="mt-1 text-sm text-muted">
          {CATEGORY_LABELS[tool.category]} · {CONDITION_LABELS[tool.condition]}
        </p>
        <p className="mt-1 text-sm break-words text-muted">
          {tool.description}
        </p>
        <ErrorText>{error}</ErrorText>
      </div>
      <div className="flex gap-2">
        <Button
          variant="secondary"
          aria-label={`Edit ${tool.name}`}
          onClick={onEdit}
        >
          Edit
        </Button>
        <Button
          variant="danger"
          aria-label={`Remove ${tool.name}`}
          disabled={pending}
          onClick={onRemove}
        >
          Remove
        </Button>
      </div>
    </li>
  );
}

export default function MyListings() {
  const tools = useQuery(api.tools.listMine, { today: useToday() });
  const [form, setForm] = useState<{ tool?: Tool }>();

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="My listings"
        action={<Button onClick={() => setForm({})}>List a tool</Button>}
      />
      {tools === undefined ? (
        <Notice>Loading your listings…</Notice>
      ) : tools.length === 0 ? (
        <EmptyState>You haven&apos;t listed any tools yet.</EmptyState>
      ) : (
        <List>
          {tools.map((tool) => (
            <ListingRow
              key={tool._id}
              tool={tool}
              onEdit={() => setForm({ tool })}
            />
          ))}
        </List>
      )}
      {form && <ToolForm tool={form.tool} onClose={() => setForm(undefined)} />}
    </div>
  );
}
