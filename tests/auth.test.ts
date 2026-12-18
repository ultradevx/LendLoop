import { describe, expect, test } from "vitest";
import { api } from "@convex/_generated/api";
import { requireAdmin, requireOwner, requireUser } from "@convex/lib/auth";
import { drill, expectCode, setup, TODAY } from "./setup";

describe("requireUser", () => {
  test("rejects signed-out callers", async () => {
    const { t } = setup();
    await expectCode(t.run((ctx) => requireUser(ctx)), "UNAUTHENTICATED");
  });

  test("returns the caller's own record", async () => {
    const { signIn } = setup();
    await signIn("Bob");
    const ana = await signIn("Ana");
    expect((await ana.run((ctx) => requireUser(ctx))).name).toBe("Ana");
  });
});

describe("requireAdmin", () => {
  test("accepts an admin", async () => {
    const { signIn } = setup();
    const admin = await signIn("Ada", "admin");
    expect((await admin.run((ctx) => requireAdmin(ctx))).role).toBe("admin");
  });

  test("rejects users, and role claims it doesn't recognise", async () => {
    const { signIn } = setup();
    for (const role of [undefined, "Admin", "superadmin"]) {
      const user = await signIn(`User-${role}`, role);
      await expectCode(user.run((ctx) => requireAdmin(ctx)), "FORBIDDEN");
    }
  });

  test("rejects a demoted admin before they sync again", async () => {
    const { t, signIn } = setup();
    await signIn("Ada", "admin");
    const demoted = t.withIdentity({ subject: "ada", name: "Ada" });
    expect((await demoted.run((ctx) => requireUser(ctx))).role).toBe("admin");
    await expectCode(demoted.run((ctx) => requireAdmin(ctx)), "FORBIDDEN");
  });
});

describe("requireOwner", () => {
  test("accepts the owner and rejects everyone else, admins included", async () => {
    const { signIn, onlyTool } = setup();
    const ana = await signIn("Ana");
    const ada = await signIn("Ada", "admin");
    await ana.mutation(api.tools.create, drill);
    const tool = await onlyTool();

    expect((await ana.run((ctx) => requireOwner(ctx, tool))).name).toBe("Ana");
    await expectCode(ada.run((ctx) => requireOwner(ctx, tool)), "FORBIDDEN");
  });
});

describe("users.sync", () => {
  test("creates one record however often it runs, and follows role changes", async () => {
    const { t, signIn } = setup();
    await signIn("Ana");
    await signIn("Ana");
    await signIn("Ana", "admin");
    const users = await t.run((ctx) => ctx.db.query("users").collect());
    expect(users).toHaveLength(1);
    expect(users[0].role).toBe("admin");
  });

  test("rejects signed-out callers", async () => {
    const { t } = setup();
    await expectCode(t.mutation(api.users.sync, {}), "UNAUTHENTICATED");
  });
});

test("every signed-in function rejects signed-out callers", async () => {
  const { t, signIn, onlyTool, latestLoan } = setup();
  const ana = await signIn("Ana");
  const bob = await signIn("Bob");
  await ana.mutation(api.tools.create, drill);
  const toolId = (await onlyTool())._id;
  const dates = { startDate: "2999-01-01", endDate: "2999-01-02" };
  await bob.mutation(api.loans.request, { toolId, ...dates });
  const loanId = (await latestLoan())._id;
  const paginationOpts = { numItems: 10, cursor: null };

  const calls = [
    t.query(api.tools.list, { paginationOpts, today: TODAY }),
    t.query(api.tools.listMine, { today: TODAY }),
    t.mutation(api.tools.create, drill),
    t.mutation(api.tools.update, { toolId, ...drill }),
    t.mutation(api.tools.remove, { toolId }),
    t.mutation(api.loans.request, { toolId, ...dates }),
    t.mutation(api.loans.approve, { loanId }),
    t.mutation(api.loans.decline, { loanId }),
    t.mutation(api.loans.markReturned, { loanId }),
    t.query(api.loans.listMine, {}),
    t.query(api.loans.listIncoming, {}),
    t.query(api.loans.countPending, {}),
    t.query(api.loans.bookedDates, { toolId, today: TODAY }),
    t.query(api.loans.requestedDates, { toolId }),
    t.query(api.inbox.list, {}),
    t.mutation(api.inbox.markAllRead, {}),
  ];
  for (const call of calls) await expectCode(call, "UNAUTHENTICATED");
});
