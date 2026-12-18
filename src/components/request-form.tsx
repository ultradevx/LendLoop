"use client";

import { api } from "@convex/_generated/api";
import type { Id } from "@convex/_generated/dataModel";
import { useMutation, useQuery } from "convex/react";
import { useState, type FormEvent } from "react";
import type { DateRange } from "react-day-picker";
import { toDay, useToday } from "@/lib/dates";
import { useSubmit } from "@/lib/use-submit";
import { DateRangePicker } from "./date-range-picker";
import { Modal } from "./modal";
import { Button, ErrorText } from "./ui";

export function RequestForm({
  tool,
  onClose,
  onSent,
}: {
  tool: { _id: Id<"tools">; name: string };
  onClose: () => void;
  onSent: () => void;
}) {
  const today = useToday();
  const booked =
    useQuery(api.loans.bookedDates, { toolId: tool._id, today }) ?? [];
  const requested =
    useQuery(api.loans.requestedDates, { toolId: tool._id }) ?? [];
  const [range, setRange] = useState<DateRange>();
  const request = useMutation(api.loans.request);
  const { submit, pending, error } = useSubmit();

  function onSubmit(event: FormEvent) {
    event.preventDefault();
    if (!range?.from || !range.to) return;
    const startDate = toDay(range.from);
    const endDate = toDay(range.to);
    void submit(
      () => request({ toolId: tool._id, startDate, endDate }),
      onSent,
    );
  }

  return (
    <Modal title={`Request ${tool.name}`} onClose={onClose}>
      <form onSubmit={onSubmit} className="flex flex-col gap-4">
        <DateRangePicker
          value={range}
          onChange={setRange}
          booked={booked}
          requested={requested}
        />
        <ErrorText>{error}</ErrorText>
        <div className="flex justify-end gap-2">
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" disabled={pending || !range?.to}>
            Send request
          </Button>
        </div>
      </form>
    </Modal>
  );
}
