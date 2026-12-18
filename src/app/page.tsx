import { HomeActions } from "@/components/home-actions";
import { PublicTools } from "@/components/public-tools";

export default function Home() {
  return (
    <main className="mx-auto flex w-full max-w-3xl flex-1 flex-col gap-16 px-4 py-16 sm:px-6 sm:py-24">
      <div className="flex flex-col gap-6">
        <p className="font-semibold text-emerald-800">LendLoop</p>
        <h1 className="text-4xl font-semibold tracking-tight text-balance sm:text-5xl">
          Borrow what you need. Lend what you don&apos;t.
        </h1>
        <HomeActions />
      </div>
      <section className="flex flex-col gap-4">
        <h2 className="text-lg font-semibold">Available in your neighborhood</h2>
        <PublicTools />
      </section>
    </main>
  );
}
