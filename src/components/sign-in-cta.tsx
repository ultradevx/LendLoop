"use client";

import { SignInButton } from "@clerk/nextjs";
import { Button, type ButtonSize } from "./ui";

export function SignInCta({
  size,
  children = "Sign in to lend or borrow",
}: {
  size?: ButtonSize;
  children?: string;
}) {
  return (
    <SignInButton
      mode="modal"
      fallbackRedirectUrl="/tools"
      signUpFallbackRedirectUrl="/tools"
    >
      <Button size={size}>{children}</Button>
    </SignInButton>
  );
}
