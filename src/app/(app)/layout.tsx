import type { ReactNode } from "react";
import { Nav } from "@/components/nav";
import { SignedIn } from "@/components/signed-in";

export default function AppLayout({ children }: { children: ReactNode }) {
  return (
    <>
      <Nav />
      <main className="page-width flex-1 py-8">
        <SignedIn>{children}</SignedIn>
      </main>
    </>
  );
}
