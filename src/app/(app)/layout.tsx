import type { ReactNode } from "react";
import { Nav } from "@/components/nav";
import { SignedIn } from "@/components/signed-in";

export default function AppLayout({ children }: { children: ReactNode }) {
  return (
    <>
      <Nav />
      <main className="mx-auto w-full max-w-5xl flex-1 px-4 py-8 sm:px-6">
        <SignedIn>{children}</SignedIn>
      </main>
    </>
  );
}
