import { afterEach, expect, test, vi } from "vitest";
import { api, internal } from "@convex/_generated/api";
import { drill, setup } from "./setup";

afterEach(() => vi.unstubAllEnvs());

test("reset clears old records, keeps accounts and leaves every tool available", async () => {
  const { t, signIn, onlyTool, latestLoan } = setup();
  const ana = await signIn("Ana");
  const bob = await signIn("Bob");
  await ana.mutation(api.tools.create, { ...drill, name: "Old drill" });
  const today = new Date().toISOString().slice(0, 10);
  await bob.mutation(api.loans.request, {
    toolId: (await onlyTool())._id,
    startDate: today,
    endDate: today,
  });
  await ana.mutation(api.loans.approve, { loanId: (await latestLoan())._id });

  await t.mutation(internal.seed.reset, {});
  await t.mutation(internal.seed.reset, {});

  const { page } = await bob.query(api.tools.list, {
    paginationOpts: { numItems: 50, cursor: null },
    today,
  });
  expect(page).toHaveLength(12);
  expect(page.every((tool) => tool.isAvailable)).toBe(true);
  expect(page.map((tool) => tool.name)).not.toContain("Old drill");

  const left = await t.run(async (ctx) => ({
    users: (await ctx.db.query("users").collect()).map((user) => user.name),
    notifications: await ctx.db.query("notifications").collect(),
    events: await ctx.db.query("automationEvents").collect(),
  }));
  expect(left.users.sort()).toEqual([
    "Ana",
    "Ana Silva",
    "Bob",
    "Marcus Webb",
    "Priya Nair",
  ]);
  expect(left.notifications).toEqual([]);
  expect(left.events).toEqual([]);
});

test("run never touches existing tools", async () => {
  const { t, signIn, onlyTool } = setup();
  const ana = await signIn("Ana");
  await ana.mutation(api.tools.create, drill);
  await t.mutation(internal.seed.run, {});
  expect(await t.run((ctx) => ctx.db.query("tools").collect())).toEqual([
    await onlyTool(),
  ]);
});

test("SEED_OWNERS gives the sample tools to real accounts", async () => {
  const { t, signIn } = setup();
  await signIn("Ana");
  await signIn("Bob");
  await t.run(async (ctx) => {
    for (const user of await ctx.db.query("users").collect()) {
      await ctx.db.patch("users", user._id, { email: `${user.name}@mail.test` });
    }
  });
  vi.stubEnv("SEED_OWNERS", "Ana@mail.test, Bob@mail.test");
  await t.mutation(internal.seed.reset, {});

  const { owners, loans } = await t.run(async (ctx) => {
    const tools = await ctx.db.query("tools").collect();
    const users = await Promise.all(
      tools.map((tool) => ctx.db.get("users", tool.ownerId)),
    );
    return {
      owners: users.map((user) => user?.name),
      loans: await ctx.db.query("loans").collect(),
    };
  });
  expect(owners.filter((name) => name === "Ana")).toHaveLength(6);
  expect(owners.filter((name) => name === "Bob")).toHaveLength(6);
  expect(loans.every((loan) => loan.borrowerId !== loan.ownerId)).toBe(true);

  vi.stubEnv("SEED_OWNERS", "nobody@mail.test");
  await expect(t.mutation(internal.seed.reset, {})).rejects.toThrow(/sign in/);
});
