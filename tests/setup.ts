/// <reference types="vite/client" />
import { convexTest } from "convex-test";
import { ConvexError } from "convex/values";
import { expect } from "vitest";
import { api } from "@convex/_generated/api";
import schema from "@convex/schema";

const modules = import.meta.glob("../convex/**/*.*s");

export const TODAY = "2026-06-15";
export const NOW = new Date(`${TODAY}T15:00:00Z`);

export const firstPage = { numItems: 50, cursor: null };

export const drill = {
  name: "Cordless drill",
  category: "power_tools",
  condition: "good",
  description: "18V with two batteries",
} as const;

export function setup() {
  const t = convexTest(schema, modules);

  /** Signs someone in the way the app does: a verified identity, then a sync. */
  async function signIn(name: string, role?: string) {
    const as = t.withIdentity({
      subject: name.toLowerCase(),
      name,
      email: `${name.toLowerCase()}@example.com`,
      ...(role ? { role } : {}),
    });
    await as.mutation(api.users.sync, {});
    return as;
  }

  async function onlyTool() {
    const tool = await t.run((ctx) => ctx.db.query("tools").first());
    if (!tool) throw new Error("expected a tool");
    return tool;
  }

  async function latestLoan() {
    const loan = await t.run((ctx) =>
      ctx.db.query("loans").order("desc").first(),
    );
    if (!loan) throw new Error("expected a loan");
    return loan;
  }

  return { t, signIn, onlyTool, latestLoan };
}

/** Asserts on the error code, so a test can't pass because of some other failure. */
export async function expectCode(promise: Promise<unknown>, code: string) {
  const error = await promise.then(
    () => null,
    (e: unknown) => e,
  );
  expect(error).toBeInstanceOf(ConvexError);
  const raw = (error as ConvexError<string | { code: string }>).data;
  const data = typeof raw === "string" ? JSON.parse(raw) : raw;
  expect(data.code).toBe(code);
}
