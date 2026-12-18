"use client";

import { SignInButton } from "@clerk/nextjs";
import { Button } from "./ui";

export function SignInCta() {
  return (
    <SignInButton
      mode="modal"
      fallbackRedirectUrl="/tools"
      signUpFallbackRedirectUrl="/tools"
    >
      <Button>Sign in to lend or borrow</Button>
    </SignInButton>
  );
}
