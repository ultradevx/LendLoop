"use client";

import { UserButton } from "@clerk/nextjs";
import { api } from "@convex/_generated/api";
import { Authenticated, useQuery } from "convex/react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Logo } from "./logo";
import { NotificationBell } from "./notification-bell";
import { PendingCount } from "./pending-count";
import { ThemeToggle } from "./theme-toggle";

const LINKS = [
  { href: "/tools", label: "Browse tools" },
  { href: "/listings", label: "My listings" },
  { href: "/requests", label: "My requests" },
  { href: "/incoming", label: "Incoming requests" },
];

function centerInNav(link: HTMLAnchorElement | null) {
  const nav = link?.parentElement;
  if (!nav) return;
  nav.scrollLeft =
    link.offsetLeft -
    nav.offsetLeft -
    (nav.clientWidth - link.clientWidth) / 2;
}

export function Nav() {
  const pathname = usePathname();
  const me = useQuery(api.users.me);
  const links =
    me?.role === "admin" ? [...LINKS, { href: "/admin", label: "Admin" }] : LINKS;
  return (
    <header className="border-b border-line bg-surface">
      <div className="page-width flex flex-wrap items-center gap-x-8">
        <div className="py-3.5">
          <Logo />
        </div>
        <div className="ml-auto flex h-8 items-center gap-1 md:order-last">
          <Authenticated>{me && <NotificationBell />}</Authenticated>
          <ThemeToggle />
          <span className="w-2" />
          <UserButton />
        </div>
        <nav
          aria-label="Main"
          className="flex w-full gap-6 overflow-x-auto md:w-auto"
        >
          {links.map(({ href, label }) => (
            <Link
              key={href}
              href={href}
              ref={pathname === href ? centerInNav : undefined}
              aria-current={pathname === href ? "page" : undefined}
              className="border-b-2 border-transparent py-3 text-sm whitespace-nowrap text-muted hover:text-ink aria-[current=page]:border-amber-500 aria-[current=page]:font-semibold aria-[current=page]:text-heading md:py-4"
            >
              {label}
              {href === "/incoming" && (
                <Authenticated>{me && <PendingCount />}</Authenticated>
              )}
            </Link>
          ))}
        </nav>
      </div>
    </header>
  );
}
