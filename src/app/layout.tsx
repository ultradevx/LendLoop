import { ClerkProvider } from "@clerk/nextjs";
import type { Metadata } from "next";
import { Schibsted_Grotesk } from "next/font/google";
import { ConvexClientProvider } from "@/components/providers";
import { DEMO } from "@/lib/demo";
import "./globals.css";

const schibstedGrotesk = Schibsted_Grotesk({
  variable: "--font-schibsted-grotesk",
  subsets: ["latin"],
});

// Runs before the first paint, so the page never flashes in the wrong theme
const setTheme = `try {
  document.documentElement.dataset.theme =
    localStorage.getItem("theme") ??
    (matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light");
} catch {}`;

const demoBox = {
  marginTop: "0.75rem",
  padding: "0.75rem 1rem",
  borderRadius: "0.5rem",
  backgroundColor: "var(--color-subtle)",
  color: "var(--color-ink)",
  lineHeight: 1.6,
  whiteSpace: "pre-line",
  "&::first-line": { color: "var(--color-brand)", fontWeight: 600 },
};

const clerkAppearance = {
  variables: {
    colorPrimary: "var(--color-accent)",
    colorPrimaryForeground: "white",
    colorBackground: "var(--color-surface)",
    colorForeground: "var(--color-ink)",
    colorMutedForeground: "var(--color-muted)",
    colorNeutral: "var(--color-ink)",
    colorInput: "var(--color-surface)",
    colorInputForeground: "var(--color-ink)",
    colorDanger: "var(--color-danger)",
    colorModalBackdrop: "rgb(0 0 0 / 0.5)",
  },
  elements: {
    footerActionLink: { color: "var(--color-brand)" },
    modalContent: { marginBlock: "auto" },
    ...(DEMO && {
      cardBox: { "& .cl-signIn-start .cl-headerSubtitle": demoBox },
    }),
  },
};

const clerkText = DEMO
  ? {
      signIn: {
        start: {
          subtitle: `Just looking? Use the demo account\n${DEMO.email}\nCode: ${DEMO.code}`,
        },
      },
    }
  : undefined;

export const metadata: Metadata = {
  title: "LendLoop",
  description: "Borrow what you need. Lend what you don't.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      className={`${schibstedGrotesk.variable} h-full antialiased`}
      suppressHydrationWarning
    >
      <head>
        <script dangerouslySetInnerHTML={{ __html: setTheme }} />
      </head>
      <body className="flex min-h-full flex-col">
        <ClerkProvider appearance={clerkAppearance} localization={clerkText}>
          <ConvexClientProvider>{children}</ConvexClientProvider>
        </ClerkProvider>
      </body>
    </html>
  );
}
