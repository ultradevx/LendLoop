"use client";

import { api } from "@convex/_generated/api";
import type { Id } from "@convex/_generated/dataModel";
import { useMutation } from "convex/react";
import { useState, type FormEvent } from "react";
import { useToday } from "@/lib/dates";
import { useSubmit } from "@/lib/use-submit";
import { Button, ErrorText, Field, inputClass, Modal } from "./ui";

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
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const request = useMutation(api.loans.request);
  const { submit, pending, error } = useSubmit();

  function onSubmit(event: FormEvent) {
    event.preventDefault();
    void submit(
      () => request({ toolId: tool._id, startDate, endDate }),
      onSent,
    );
  }

  return (
    <Modal title={`Request ${tool.name}`} onClose={onClose}>
      <form onSubmit={onSubmit} className="flex flex-col gap-4">
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="First day">
            <input
              name="startDate"
              type="date"
              required
              min={today}
              value={startDate}
              onChange={(event) => setStartDate(event.target.value)}
              className={inputClass}
            />
          </Field>
          <Field label="Last day">
            <input
              name="endDate"
              type="date"
              required
              min={startDate || today}
              value={endDate}
              onChange={(event) => setEndDate(event.target.value)}
              className={inputClass}
            />
          </Field>
        </div>
        <ErrorText>{error}</ErrorText>
        <div className="flex justify-end gap-2">
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" disabled={pending}>
            Send request
          </Button>
        </div>
      </form>
    </Modal>
  );
}
