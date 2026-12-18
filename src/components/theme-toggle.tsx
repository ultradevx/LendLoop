"use client";

import { iconButtonClass, iconButtonColors } from "./ui";

function toggleTheme() {
  const { dataset } = document.documentElement;
  dataset.theme = dataset.theme === "dark" ? "light" : "dark";
  localStorage.setItem("theme", dataset.theme);
}

export function ThemeToggle() {
  return (
    <button
      type="button"
      aria-label="Switch between light and dark mode"
      title="Light / dark mode"
      onClick={toggleTheme}
      className={`${iconButtonClass} ${iconButtonColors}`}
    >
      <svg
        viewBox="0 0 24 24"
        aria-hidden
        className="size-5 fill-none stroke-current stroke-2 [stroke-linecap:round] [stroke-linejoin:round]"
      >
        <path
          className="dark:hidden"
          d="M20 14.5A8.5 8.5 0 0 1 9.5 4a8.5 8.5 0 1 0 10.5 10.5z"
        />
        <g className="hidden dark:block">
          <circle cx="12" cy="12" r="4" />
          <path d="M12 2v2M12 20v2M2 12h2M20 12h2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" />
        </g>
      </svg>
    </button>
  );
}
