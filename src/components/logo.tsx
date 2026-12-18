import Link from "next/link";

export function Logo() {
  return (
    <Link
      href="/"
      className="inline-flex items-center gap-2 text-lg font-bold tracking-tight text-heading"
    >
      <svg
        viewBox="0 0 28 18"
        aria-hidden
        className="h-4.5 fill-none stroke-current stroke-3"
      >
        <circle cx="9" cy="9" r="7" />
        <circle cx="19" cy="9" r="7" className="stroke-amber-500" />
      </svg>
      LendLoop
    </Link>
  );
}
