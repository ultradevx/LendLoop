import type { Doc } from "@convex/_generated/dataModel";

type Category = Doc<"tools">["category"];

export type Icon = NonNullable<Doc<"tools">["icon"]>;

const SHAPES: Record<Icon, string> = {
  drill:
    "M3 17h7v-3h5v-3h20a5 5 0 0 1 5 5v4a5 5 0 0 1-5 5h-1l1.5 10H38a1 1 0 0 1 1 1v5a1 1 0 0 1-1 1H22a1 1 0 0 1-1-1v-5a1 1 0 0 1 1-1h3.5L24 25h-9v-3h-5v-3H3z",
  saw:
    "M3 21l28-6h3v-2a3 3 0 0 1 3-3h4a4 4 0 0 1 4 4v18a4 4 0 0 1-4 4h-4a3 3 0 0 1-3-3v-2h-3l-3 3-3-3-3 3-3-3-3 3-3-3-3 3-3-3-4-3zM38 16v14h2a1 1 0 0 0 1-1V17a1 1 0 0 0-1-1z",
  sander:
    "M14 13a8 8 0 0 1 8-7h8a8 8 0 0 1 8 8v6h-4v8h4a3 3 0 0 1 3 3v3H7v-3a3 3 0 0 1 3-3h4zM7 37h34v3a2 2 0 0 1-2 2H9a2 2 0 0 1-2-2z",
  hammer:
    "M14 7h17V6h5a1 1 0 0 1 1 1v9a1 1 0 0 1-1 1h-5v-1h-4v26a2 2 0 0 1-2 2h-3a2 2 0 0 1-2-2V16c-4 0-8 1-11 5 0-8 2-13 5-14z",
  wrench:
    "M33 4a11 11 0 0 0-10 15L5 37a4 4 0 0 0 6 6l18-18a11 11 0 0 0 14.5-13.5L37 18l-6-1-1-6 6.5-6.5A11 11 0 0 0 33 4z",
  screwdriver:
    "M20 3h8a3 3 0 0 1 3 3v13a4 4 0 0 1-3 4v3h-2v15l-2 4-2-4V26h-2v-3a4 4 0 0 1-3-4V6a3 3 0 0 1 3-3z",
  paint_roller:
    "M6 5h30a2 2 0 0 1 2 2v2h5v13H26v5h1a2 2 0 0 1 2 2v13a3 3 0 0 1-3 3h-4a3 3 0 0 1-3-3V29a2 2 0 0 1 2-2h1v-9h17v-5h-1v2a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2z",
  ladder:
    "M13 4h4v6h14V4h4v40h-4V34H17v10h-4zM17 14v6h14v-6zM17 24v6h14v-6z",
  toolbox:
    "M17 9h14a3 3 0 0 1 3 3v4h8a3 3 0 0 1 3 3v8H28v-2h-8v2H3v-8a3 3 0 0 1 3-3h8v-4a3 3 0 0 1 3-3zM18 13v3h12v-3zM3 30h17v3h8v-3h17v8a3 3 0 0 1-3 3H6a3 3 0 0 1-3-3z",
  trowel:
    "M24 3a3.5 3.5 0 0 1 3.5 3.5v10a3.5 3.5 0 0 1-2 3.1V23H31a3 3 0 0 1 3 3c0 9-4 15-10 19-6-4-10-10-10-19a3 3 0 0 1 3-3h5.5v-3.4a3.5 3.5 0 0 1-2-3.1v-10A3.5 3.5 0 0 1 24 3z",
  shovel:
    "M19 3h10a2 2 0 0 1 2 2v2a2 2 0 0 1-2 2h-3v17h6a2 2 0 0 1 2 2v7c0 5-5 8-10 11-5-3-10-6-10-11v-7a2 2 0 0 1 2-2h6V9h-3a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2z",
  rake:
    "M22 3h4v24h12a3 3 0 0 1 3 3v13h-4V32h-5v11h-4V32h-8v11h-4V32h-5v11H7V30a3 3 0 0 1 3-3h12z",
  mower:
    "M4 6h7l7 18h15a7 7 0 0 1 7 7v3h-1.3a6 6 0 0 0-11.4 0h-7.6a6 6 0 0 0-11.4 0H7v-6a4 4 0 0 1 4-4h2.7L8.3 10H4zM14 31.5a4.5 4.5 0 1 1 0 9 4.5 4.5 0 0 1 0-9zM33 31.5a4.5 4.5 0 1 1 0 9 4.5 4.5 0 0 1 0-9z",
  hedge_trimmer:
    "M3 23h5l2-4 2 4h2l2-4 2 4h2l2-4 2 4h2v-3a4 4 0 0 1 4-4h9a6 6 0 0 1 6 6v6a6 6 0 0 1-6 6h-9a4 4 0 0 1-4-4v-1h-2l-2 4-2-4h-2l-2 4-2-4h-2l-2 4-2-4H3zM33 22v6h5a2 2 0 0 0 2-2v-2a2 2 0 0 0-2-2z",
  watering_can:
    "M16 17h18a2 2 0 0 1 2 2v3h2a7 7 0 0 1 0 14h-2v4a2 2 0 0 1-2 2H16a2 2 0 0 1-2-2v-6L6 19l-4 1-1-4 10-4 1 4-2 1 4 8v-6a2 2 0 0 1 2-2zM36 26v6h2a3 3 0 0 0 0-6z",
  wheelbarrow:
    "M2 12h6l2 4h34l-6 14H15L6.5 16H2zM14 33h4l-1 9h-4zM31 32a5.5 5.5 0 1 1 0 11 5.5 5.5 0 0 1 0-11z",
  pot:
    "M21 9a3 3 0 0 1 6 0v1.2c7 .8 12 4.4 13 8.8H8c1-4.4 6-8 13-8.8zM3 22h42v5h-4v10a5 5 0 0 1-5 5H12a5 5 0 0 1-5-5V27H3z",
  mixer:
    "M10 6h24a8 8 0 0 1 8 8v24h-8V20H21v4h-4v-4h-7a7 7 0 0 1 0-14zM8 25h22v3a9 9 0 0 1-6 8.5V38h-9v-1.5A9 9 0 0 1 8 28zM8 40h32a3 3 0 0 1 3 3v1H5v-1a3 3 0 0 1 3-3z",
  blender:
    "M12 4h24l-3.5 24h-17zM15 31h18l3 10a2 2 0 0 1-2 3H14a2 2 0 0 1-2-3zM24 35a2.5 2.5 0 1 0 0 5 2.5 2.5 0 0 0 0-5z",
  tent:
    "M24 7l20 34H30l-6-12-6 12H4z",
  stove:
    "M24 4c1 5 8 8 8 15a8 8 0 0 1-16 0c0-3 1.5-5 3-7 .5 2 1.5 3 3 3 1-3 0-7 2-11zM6 30h36a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2h-2v2h-4v-2H12v2H8v-2H6a2 2 0 0 1-2-2v-8a2 2 0 0 1 2-2zM14 33.5a2.5 2.5 0 1 0 0 5 2.5 2.5 0 0 0 0-5zM34 33.5a2.5 2.5 0 1 0 0 5 2.5 2.5 0 0 0 0-5z",
  lantern:
    "M16 12a8 8 0 0 1 16 0h3v5H13v-5zM20 12h8a4 4 0 0 0-8 0zM14 20h20v15H14zM24 22c3 3 4 4.5 4 6.5a4 4 0 0 1-8 0c0-2 1-3.5 4-6.5zM12 38h24v4a2 2 0 0 1-2 2H14a2 2 0 0 1-2-2z",
  backpack:
    "M18 8a6 6 0 0 1 12 0 11 11 0 0 1 8 11v22a3 3 0 0 1-3 3H13a3 3 0 0 1-3-3V19a11 11 0 0 1 8-11zM21 7.5h6a3 3 0 0 0-6 0zM16 18v3h16v-3zM16 28v9h16v-9z",
  cooler:
    "M11 15V8a3 3 0 0 1 3-3h20a3 3 0 0 1 3 3v7h5a2 2 0 0 1 2 2v5H4v-5a2 2 0 0 1 2-2zM15 9v6h18V9zM6 25h15v5h6v-5h15v15a3 3 0 0 1-3 3H9a3 3 0 0 1-3-3z",
};

export const ICONS = Object.keys(SHAPES) as Icon[];

export const CATEGORY_ICON: Record<Category, Icon> = {
  power_tools: "drill",
  garden: "trowel",
  kitchen: "pot",
  camping: "tent",
  other: "hammer",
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
  icon,
  isOut = false,
  className = "size-12",
}: {
  icon: Icon;
  isOut?: boolean;
  className?: string;
}) {
  return (
    <svg viewBox="0 0 48 48" aria-hidden className={`shrink-0 ${className}`}>
      <path
        d={SHAPES[icon]}
        fillRule="evenodd"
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
  icon = CATEGORY_ICON[category],
  isOut = false,
}: {
  category: Category;
  icon?: Icon;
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
      <ToolIcon icon={icon} isOut={isOut} className="size-9" />
    </div>
  );
}
