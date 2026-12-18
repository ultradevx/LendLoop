import type { ReactNode } from "react";
import { ToolTile } from "./tool-icon";
import { AvailabilityBadge, buttonClass } from "./ui";

const DAYS = [12, 13, 14, 15, 16, 17, 18];

function PickDays() {
  return (
    <div className="grid w-full grid-cols-7 text-center text-sm">
      {DAYS.map((day) => {
        const isEnd = day === 13 || day === 15;
        return (
          <span
            key={day}
            className={`py-2 ${
              isEnd
                ? "rounded-lg bg-accent text-white"
                : day === 14
                  ? "bg-good text-good-ink"
                  : day > 16
                    ? "text-muted line-through"
                    : ""
            }`}
          >
            {day}
          </span>
        );
      })}
    </div>
  );
}

function Approve() {
  return (
    <div className="flex flex-col gap-3">
      <p className="text-sm">
        <span className="font-semibold">Priya</span> wants to borrow your drill
      </p>
      <div className="flex gap-2">
        <span className={buttonClass("primary")}>Approve</span>
        <span className={buttonClass("secondary")}>Decline</span>
      </div>
    </div>
  );
}

function Returned() {
  return (
    <div className="flex items-center gap-4">
      <ToolTile category="power_tools" />
      <div>
        <p className="font-semibold">Drill</p>
        <AvailabilityBadge isAvailable />
      </div>
    </div>
  );
}

const STEPS: { title: string; text: string; example: ReactNode }[] = [
  {
    title: "Pick a tool and your days",
    text: "The calendar shows when a tool is already booked, so you only ask for days it is free.",
    example: <PickDays />,
  },
  {
    title: "The owner decides",
    text: "They see who is asking and for how long, then approve or decline. You get a notification either way.",
    example: <Approve />,
  },
  {
    title: "Use it, then bring it back",
    text: "The owner marks it returned and the next neighbor can ask. If you run late, you get a reminder.",
    example: <Returned />,
  },
];

export function HowItWorks() {
  return (
    <ol className="grid gap-x-6 gap-y-10 md:grid-cols-3">
      {STEPS.map(({ title, text, example }, index) => (
        <li key={title} className="flex flex-col gap-4">
          <div
            aria-hidden
            className="flex h-36 items-center justify-center rounded-xl border border-line bg-page px-4"
          >
            {example}
          </div>
          <div>
            <h3 className="text-lg font-semibold">
              {index + 1}. {title}
            </h3>
            <p className="mt-1 text-muted">{text}</p>
          </div>
        </li>
      ))}
    </ol>
  );
}
