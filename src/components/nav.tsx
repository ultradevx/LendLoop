"use client";

import { UserButton } from "@clerk/nextjs";
import { api } from "@convex/_generated/api";
import { useQuery } from "convex/react";
import Link from "next/link";
import { usePathname } from "next/navigation";

const LINKS = [
  { href: "/tools", label: "Browse tools" },
  { href: "/listings", label: "My listings" },
  { href: "/requests", label: "My requests" },
  { href: "/incoming", label: "Incoming requests" },
];

export function Nav() {
  const pathname = usePathname();
  const me = useQuery(api.users.me);
  const links =
    me?.role === "admin" ? [...LINKS, { href: "/admin", label: "Admin" }] : LINKS;
  return (
    <header className="border-b border-stone-200 bg-white">
      <div className="mx-auto flex w-full max-w-5xl flex-wrap items-center gap-x-8 px-4 sm:px-6">
        <Link href="/" className="py-4 font-semibold text-emerald-800">
          LendLoop
        </Link>
        <div className="ml-auto flex h-8 items-center md:order-last">
          <UserButton />
        </div>
        {/* On phones the links take their own row and scroll sideways. */}
        <nav
          aria-label="Main"
          className="flex w-full gap-6 overflow-x-auto md:w-auto"
        >
          {links.map(({ href, label }) => (
            <Link
              key={href}
              href={href}
              aria-current={pathname === href ? "page" : undefined}
              className="border-b-2 border-transparent py-3 text-sm whitespace-nowrap text-stone-600 hover:text-stone-900 aria-[current=page]:border-emerald-700 aria-[current=page]:font-medium aria-[current=page]:text-stone-900 md:py-4"
            >
              {label}
            </Link>
          ))}
        </nav>
      </div>
    </header>
  );
}
