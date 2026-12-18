"use client";

import { Authenticated, Unauthenticated } from "convex/react";
import Link from "next/link";
import { SignInCta } from "./sign-in-cta";
import { buttonClass } from "./ui";

export function HomeActions() {
  return (
    <div className="min-h-10">
      <Unauthenticated>
        <SignInCta />
      </Unauthenticated>
      <Authenticated>
        <Link href="/tools" className={buttonClass()}>
          Browse tools
        </Link>
      </Authenticated>
    </div>
  );
}
