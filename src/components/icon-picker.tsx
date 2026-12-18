import type { Doc } from "@convex/_generated/dataModel";
import { CATEGORY_TEXT, ICONS, ToolIcon, type Icon } from "./tool-icon";

export function IconPicker({
  category,
  value,
  onChange,
}: {
  category: Doc<"tools">["category"];
  value: Icon;
  onChange: (icon: Icon) => void;
}) {
  return (
    <fieldset>
      <legend className="mb-1.5 text-sm font-medium">Icon</legend>
      <div className="grid grid-cols-6 gap-1 sm:grid-cols-8">
        {ICONS.map((icon) => {
          const label = icon.replace("_", " ");
          return (
            <label
              key={icon}
              title={label}
              className={`relative grid aspect-square cursor-pointer place-items-center rounded-lg hover:bg-subtle has-checked:bg-subtle has-checked:outline-2 has-checked:outline-brand has-focus-visible:outline-3 ${
                icon === value ? CATEGORY_TEXT[category] : "text-muted"
              }`}
            >
              <input
                type="radio"
                name="icon"
                checked={icon === value}
                onChange={() => onChange(icon)}
                aria-label={label}
                className="sr-only"
              />
              <ToolIcon icon={icon} className="size-7" />
            </label>
          );
        })}
      </div>
    </fieldset>
  );
}
