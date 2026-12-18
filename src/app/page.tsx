import { AuthStatus } from "@/components/auth-status";

export default function Home() {
  return (
    <main className="mx-auto flex w-full max-w-3xl flex-1 flex-col justify-center gap-8 px-6 py-16">
      <div className="flex flex-col gap-3">
        <p className="font-medium text-emerald-800">LendLoop</p>
        <h1 className="text-4xl font-semibold tracking-tight text-balance">
          Borrow what you need. Lend what you don&apos;t.
        </h1>
      </div>
      <AuthStatus />
    </main>
  );
}
