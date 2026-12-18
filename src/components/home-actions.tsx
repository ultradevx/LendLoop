"use client";

import { Authenticated, Unauthenticated } from "convex/react";
import Link from "next/link";
import { SignInCta } from "./sign-in-cta";
import { buttonClass, type ButtonSize } from "./ui";

export function HomeActions({
  size,
  signInLabel,
}: {
  size?: ButtonSize;
  signInLabel?: string;
}) {
  return (
    <div className={size === "large" ? "min-h-12" : "min-h-9"}>
      <Unauthenticated>
        <SignInCta size={size}>{signInLabel}</SignInCta>
      </Unauthenticated>
      <Authenticated>
        <Link href="/tools" className={buttonClass("primary", size)}>
          Browse tools
        </Link>
      </Authenticated>
    </div>
  );
}
