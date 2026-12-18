"use client";

import { DayPicker, labelDayButton, type DateRange } from "react-day-picker";
import { formatRange, fromDay, toDay, useToday } from "@/lib/dates";

const arrowClass =
  "grid size-9 cursor-pointer place-items-center rounded-lg hover:bg-subtle focus-visible:outline-2 focus-visible:outline-brand aria-disabled:cursor-default aria-disabled:opacity-30";

const classNames = {
  months: "relative",
  nav: "absolute top-0 right-0 flex gap-1",
  button_previous: arrowClass,
  button_next: arrowClass,
  chevron: "size-4 fill-current",
  month_caption: "flex h-9 items-center",
  dropdowns: "flex gap-1",
  dropdown_root:
    "relative -ml-2 rounded-lg px-2 py-1 hover:bg-subtle has-focus-visible:outline-2 has-focus-visible:outline-brand [&+&]:ml-0",
  dropdown:
    "absolute inset-0 w-full cursor-pointer bg-surface text-ink opacity-0",
  caption_label: "flex items-center gap-1 font-semibold",
  month_grid: "mt-2 w-full table-fixed border-separate border-spacing-y-0.5",
  weekday: "h-8 text-xs font-medium text-muted",
  week: "h-10",
  day: "p-0",
  day_button:
    "h-10 w-full cursor-pointer rounded-lg text-sm enabled:hover:bg-good-hover focus-visible:outline-2 focus-visible:outline-brand disabled:cursor-not-allowed",
  today: "font-bold",
  disabled: "text-faint",
  range_start: "rounded-l-lg bg-good",
  range_middle: "bg-good",
  range_end: "rounded-r-lg bg-good",
  footer: "mt-3 text-sm font-medium",
};

const modifiersClassNames = {
  booked: "[&>button]:line-through",
  requested:
    "[&>button]:border [&>button]:border-dashed [&>button]:border-line-strong",
  picked:
    "[&>button]:bg-accent [&>button]:text-white [&>button]:enabled:hover:bg-accent-hover",
};

type Dates = { startDate: string; endDate: string };

function toRange({ startDate, endDate }: Dates) {
  return { from: fromDay(startDate), to: fromDay(endDate) };
}

function describe(range: DateRange | undefined) {
  if (!range?.from) return "Pick your first day.";
  const days = formatRange(toDay(range.from), toDay(range.to ?? range.from));
  return range.to ? days : `${days}. Now pick your last day.`;
}

export function DateRangePicker({
  value,
  onChange,
  booked,
  requested,
}: {
  value: DateRange | undefined;
  onChange: (range: DateRange | undefined) => void;
  booked: Dates[];
  requested: Dates[];
}) {
  const today = fromDay(useToday());
  const endOfNextYear = new Date(today.getFullYear() + 1, 11, 31);
  const bookedRanges = booked.map(toRange);
  const requestedRanges = requested.map(toRange);
  const picked = [value?.from, value?.to].filter((date) => date !== undefined);

  return (
    <div>
      <DayPicker
        mode="range"
        resetOnSelect
        excludeDisabled
        fixedWeeks
        captionLayout="dropdown"
        selected={value}
        onSelect={onChange}
        today={today}
        startMonth={today}
        endMonth={endOfNextYear}
        disabled={[{ before: today }, ...bookedRanges, ...requestedRanges]}
        modifiers={{
          booked: bookedRanges,
          requested: requestedRanges,
          picked,
        }}
        modifiersClassNames={modifiersClassNames}
        labels={{
          labelDayButton: (date, modifiers, ...rest) =>
            labelDayButton(date, modifiers, ...rest) +
            (modifiers.booked ? ", booked" : "") +
            (modifiers.requested ? ", already requested by you" : ""),
        }}
        classNames={classNames}
        footer={describe(value)}
      />
      {booked.length > 0 && (
        <p className="mt-1 text-sm text-muted">
          Crossed-out days are already booked.
        </p>
      )}
      {requested.length > 0 && (
        <p className="mt-1 text-sm text-muted">
          Dashed days are in your pending request.
        </p>
      )}
    </div>
  );
}
