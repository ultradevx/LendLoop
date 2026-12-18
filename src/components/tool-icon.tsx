import type { Doc } from "@convex/_generated/dataModel";

type Category = Doc<"tools">["category"];

const SHAPES: Record<Category, string> = {
  power_tools:
    "M3 17h7v-3h5v-3h20a5 5 0 0 1 5 5v4a5 5 0 0 1-5 5h-1l1.5 10H38a1 1 0 0 1 1 1v5a1 1 0 0 1-1 1H22a1 1 0 0 1-1-1v-5a1 1 0 0 1 1-1h3.5L24 25h-9v-3h-5v-3H3z",
  garden:
    "M24 3a3.5 3.5 0 0 1 3.5 3.5v10a3.5 3.5 0 0 1-2 3.1V23H31a3 3 0 0 1 3 3c0 9-4 15-10 19-6-4-10-10-10-19a3 3 0 0 1 3-3h5.5v-3.4a3.5 3.5 0 0 1-2-3.1v-10A3.5 3.5 0 0 1 24 3z",
  kitchen:
    "M21 9a3 3 0 0 1 6 0v1.2c7 .8 12 4.4 13 8.8H8c1-4.4 6-8 13-8.8zM3 22h42v5h-4v10a5 5 0 0 1-5 5H12a5 5 0 0 1-5-5V27H3z",
  camping: "M24 7l20 34H30l-6-12-6 12H4z",
  other:
    "M14 7h17V6h5a1 1 0 0 1 1 1v9a1 1 0 0 1-1 1h-5v-1h-4v26a2 2 0 0 1-2 2h-3a2 2 0 0 1-2-2V16c-4 0-8 1-11 5 0-8 2-13 5-14z",
};

export const CATEGORY_TEXT: Record<Category, string> = {
  power_tools: "text-amber-600 dark:text-amber-400",
  garden: "text-emerald-600 dark:text-emerald-400",
  kitchen: "text-rose-600 dark:text-rose-400",
  camping: "text-sky-600 dark:text-sky-400",
  other: "text-stone-600 dark:text-stone-300",
};

const CATEGORY_TILE: Record<Category, string> = {
  power_tools: "bg-amber-100 dark:bg-amber-400/15",
  garden: "bg-emerald-100 dark:bg-emerald-400/15",
  kitchen: "bg-rose-100 dark:bg-rose-400/15",
  camping: "bg-sky-100 dark:bg-sky-400/15",
  other: "bg-stone-200 dark:bg-stone-400/15",
};

export function ToolIcon({
  category,
  isOut = false,
  className = "size-12",
}: {
  category: Category;
  isOut?: boolean;
  className?: string;
}) {
  return (
    <svg viewBox="0 0 48 48" aria-hidden className={`shrink-0 ${className}`}>
      <path
        d={SHAPES[category]}
        strokeWidth={1.5}
        strokeLinejoin="round"
        className={
          isOut
            ? "fill-none stroke-current [stroke-dasharray:3_2.5]"
            : "fill-current"
        }
      />
    </svg>
  );
}

export function ToolTile({
  category,
  isOut = false,
}: {
  category: Category;
  isOut?: boolean;
}) {
  return (
    <div
      className={`grid size-14 shrink-0 place-items-center rounded-lg ${
        isOut
          ? "bg-subtle text-muted"
          : `${CATEGORY_TILE[category]} ${CATEGORY_TEXT[category]}`
      }`}
    >
      <ToolIcon category={category} isOut={isOut} className="size-9" />
    </div>
  );
}
