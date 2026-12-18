"use client";

import { api } from "@convex/_generated/api";
import type { Doc } from "@convex/_generated/dataModel";
import { useMutation } from "convex/react";
import { useState, type FormEvent } from "react";
import {
  CATEGORIES,
  CATEGORY_LABELS,
  CONDITIONS,
  CONDITION_LABELS,
} from "@/lib/labels";
import { useSubmit } from "@/lib/use-submit";
import { IconPicker } from "./icon-picker";
import { Modal } from "./modal";
import { CATEGORY_ICON } from "./tool-icon";
import { Button, ErrorText, Field, inputClass } from "./ui";

type Tool = Pick<
  Doc<"tools">,
  "_id" | "name" | "category" | "icon" | "condition" | "description"
>;

export function ToolForm({
  tool,
  onClose,
}: {
  tool?: Tool;
  onClose: () => void;
}) {
  const create = useMutation(api.tools.create);
  const update = useMutation(api.tools.update);
  const { submit, pending, error } = useSubmit();
  const [category, setCategory] = useState(tool?.category ?? CATEGORIES[0]);
  const [pickedIcon, setPickedIcon] = useState(tool?.icon);
  const icon = pickedIcon ?? CATEGORY_ICON[category];

  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const input = {
      name: String(form.get("name")),
      category,
      icon,
      condition: form.get("condition") as Tool["condition"],
      description: String(form.get("description")),
    };
    void submit(
      () => (tool ? update({ toolId: tool._id, ...input }) : create(input)),
      onClose,
    );
  }

  return (
    <Modal title={tool ? "Edit tool" : "List a tool"} onClose={onClose}>
      <form onSubmit={onSubmit} className="flex flex-col gap-4">
        <Field label="Name">
          <input
            name="name"
            required
            maxLength={80}
            defaultValue={tool?.name}
            className={inputClass}
          />
        </Field>
        <Field label="Category">
          <select
            value={category}
            onChange={(event) =>
              setCategory(event.target.value as Tool["category"])
            }
            className={inputClass}
          >
            {CATEGORIES.map((value) => (
              <option key={value} value={value}>
                {CATEGORY_LABELS[value]}
              </option>
            ))}
          </select>
        </Field>
        <IconPicker
          category={category}
          value={icon}
          onChange={setPickedIcon}
        />
        <Field label="Condition">
          <select
            name="condition"
            defaultValue={tool?.condition ?? "good"}
            className={inputClass}
          >
            {CONDITIONS.map((value) => (
              <option key={value} value={value}>
                {CONDITION_LABELS[value]}
              </option>
            ))}
          </select>
        </Field>
        <Field label="Description">
          <textarea
            name="description"
            required
            maxLength={500}
            rows={3}
            defaultValue={tool?.description}
            className={inputClass}
          />
        </Field>
        <ErrorText>{error}</ErrorText>
        <div className="flex justify-end gap-2">
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" disabled={pending}>
            {tool ? "Save changes" : "List tool"}
          </Button>
        </div>
      </form>
    </Modal>
  );
}
