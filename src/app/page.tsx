import { DemoSignIn } from "@/components/demo-sign-in";
import { HeroBoard } from "@/components/hero-board";
import { HomeActions } from "@/components/home-actions";
import { HowItWorks } from "@/components/how-it-works";
import { Logo } from "@/components/logo";
import { PublicTools } from "@/components/public-tools";
import { ThemeToggle } from "@/components/theme-toggle";
import { buttonClass } from "@/components/ui";

const PROMISES = [
  {
    title: "Nothing leaves without your yes",
    text: "Every request waits for you. Approve the ones that suit you and decline the rest.",
  },
  {
    title: "Your details stay private",
    text: "Visitors only see a tool's name and category. Neighbors see your name once they sign in, and never your email.",
  },
  {
    title: "No double bookings",
    text: "Once you approve a loan, those days are blocked for everyone else.",
  },
  {
    title: "Late tools get chased for you",
    text: "The borrower is reminded when the return date has passed, so you don't have to ask.",
  },
];

const headingClass = "text-3xl font-bold tracking-tight text-heading";

export default function Home() {
  return (
    <>
      <header className="page-width flex items-center justify-between py-4">
        <Logo />
        <div className="flex items-center gap-2">
          <ThemeToggle />
          <HomeActions signInLabel="Sign in" />
        </div>
      </header>

      <main className="flex-1">
        <section className="page-width grid items-center gap-10 pt-8 pb-14 lg:grid-cols-[auto_minmax(0,1fr)] lg:gap-14 lg:pt-12 lg:pb-20">
          <div className="flex flex-col items-start gap-6">
            <h1 className="text-3xl leading-[1.08] font-bold tracking-tight text-heading sm:text-5xl 2xl:text-6xl">
              Borrow what you need.
              <br />
              Lend what you don&apos;t.
            </h1>
            <p className="max-w-lg text-lg text-pretty text-muted 2xl:text-xl">
              LendLoop is a shared tool shed for your neighborhood. Find a drill,
              a tent or a ladder nearby, ask for the days you need it, and lend
              out the things that sit unused at home.
            </p>
            <div className="flex flex-wrap gap-3">
              <HomeActions size="large" />
              <a href="#tools" className={buttonClass("secondary", "large")}>
                See the tools
              </a>
            </div>
            <DemoSignIn />
          </div>
          <HeroBoard />
        </section>

        <section id="tools" className="border-y border-line bg-surface">
          <div className="page-width flex flex-col gap-8 py-14 lg:py-16">
            <div>
              <h2 className={headingClass}>Available in your neighborhood</h2>
              <p className="mt-2 text-muted">
                Free to borrow today. Sign in to see who lends each one and ask
                for your dates.
              </p>
            </div>
            <PublicTools />
          </div>
        </section>

        <section className="page-width flex flex-col gap-8 py-14 lg:py-20">
          <h2 className={headingClass}>How borrowing works</h2>
          <HowItWorks />
        </section>

        <section className="border-y border-line bg-surface">
          <div className="page-width grid gap-8 py-14 lg:grid-cols-[1fr_2fr] lg:gap-14 lg:py-20">
            <h2 className={headingClass}>Lend without the worry</h2>
            <dl className="grid gap-x-10 gap-y-8 sm:grid-cols-2">
              {PROMISES.map(({ title, text }) => (
                <div key={title}>
                  <dt className="text-lg font-semibold">{title}</dt>
                  <dd className="mt-1 text-muted">{text}</dd>
                </div>
              ))}
            </dl>
          </div>
        </section>

        <section className="page-width flex flex-col items-center gap-6 py-16 text-center lg:py-24">
          <h2 className={`text-balance ${headingClass}`}>
            Got a drill you use twice a year?
          </h2>
          <p className="max-w-lg text-lg text-balance text-muted">
            Someone on your street could use it this weekend. Listing a tool
            takes a minute.
          </p>
          <HomeActions size="large" />
        </section>
      </main>

      <footer className="border-t border-line">
        <div className="page-width flex flex-wrap items-center justify-between gap-3 py-6 text-sm text-muted">
          <Logo />
          <p>Borrow what you need. Lend what you don&apos;t.</p>
        </div>
      </footer>
    </>
  );
}
