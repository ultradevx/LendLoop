import { CATEGORY_ICON, CATEGORY_TEXT, ToolIcon } from "./tool-icon";
import { Badge } from "./ui";

const TOOLS = [
  { name: "Drill", category: "power_tools" },
  { name: "Trowel", category: "garden" },
  { name: "Big pot", category: "kitchen", isOut: true },
  { name: "Hammer", category: "other" },
  { name: "Tent", category: "camping" },
] as const;

export function HeroBoard() {
  return (
    <div
      aria-hidden
      className="pegboard flex flex-wrap justify-center gap-y-6 rounded-2xl border border-line px-3 py-7 shadow-sm sm:px-6"
    >
      {TOOLS.map(({ name, category, ...tool }, index) => {
        const isOut = "isOut" in tool;
        return (
          <div key={name} className="flex w-1/3 flex-col items-center">
            <span className="h-3 w-1.5 rounded-full bg-faint" />
            <div
              className="origin-top motion-safe:animate-settle"
              style={{ animationDelay: `${index * 90}ms` }}
            >
              <ToolIcon
                icon={CATEGORY_ICON[category]}
                isOut={isOut}
                className={`size-16 sm:size-20 ${isOut ? "text-muted" : CATEGORY_TEXT[category]}`}
              />
            </div>
            <div className="mt-3 rounded-lg border border-line bg-surface px-2.5 py-1.5 text-center">
              <p className="text-sm font-semibold">{name}</p>
              <Badge tone={isOut ? "amber" : "green"}>
                {isOut ? "On loan" : "Available"}
              </Badge>
            </div>
          </div>
        );
      })}
    </div>
  );
}
