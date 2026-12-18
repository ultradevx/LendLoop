"use client";

import { useSignIn } from "@clerk/nextjs";
import { Unauthenticated } from "convex/react";
import { useRouter } from "next/navigation";
import { DEMO } from "@/lib/demo";
import { useSubmit } from "@/lib/use-submit";
import { ErrorText } from "./ui";

async function unwrap(result: Promise<{ error: unknown }>) {
  const { error } = await result;
  if (error) throw error;
}

function DemoButton({ email, code }: { email: string; code: string }) {
  const { signIn } = useSignIn();
  const router = useRouter();
  const { submit, pending, error } = useSubmit();

  async function signInAsDemo() {
    await unwrap(signIn.emailCode.sendCode({ emailAddress: email }));
    await unwrap(signIn.emailCode.verifyCode({ code }));
    await unwrap(signIn.finalize({ navigate: () => router.push("/tools") }));
  }

  return (
    <div className="flex flex-col gap-1 text-sm text-muted">
      <p>
        Just looking?{" "}
        <button
          type="button"
          disabled={pending}
          onClick={() => submit(signInAsDemo)}
          className="cursor-pointer rounded font-semibold text-brand underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-brand disabled:cursor-wait"
        >
          {pending ? "Signing you in…" : "Use the demo account"}
        </button>
      </p>
      <ErrorText>{error}</ErrorText>
    </div>
  );
}

export function DemoSignIn() {
  if (!DEMO) return null;
  return (
    <Unauthenticated>
      <DemoButton {...DEMO} />
    </Unauthenticated>
  );
}
