import { describe, expect, test } from "vitest";
import { api } from "@convex/_generated/api";
import { drill, expectCode, firstPage, setup, TODAY } from "./setup";

const dates = { startDate: "2999-01-01", endDate: "2999-01-02" };

async function neighborhood() {
  const base = setup();
  const ana = await base.signIn("Ana");
  const bob = await base.signIn("Bob");
  const ada = await base.signIn("Ada", "admin");
  await ana.mutation(api.tools.create, drill);
  const tool = await base.onlyTool();
  await bob.mutation(api.loans.request, { toolId: tool._id, ...dates });
  return { ...base, ana, bob, ada, toolId: tool._id, anaId: tool.ownerId };
}

test("every admin function rejects visitors, users and demoted admins", async () => {
  const { t, ana, toolId, anaId } = await neighborhood();
  const demoted = t.withIdentity({ subject: "ada", name: "Ada" });

  for (const [caller, code] of [
    [t, "UNAUTHENTICATED"],
    [ana, "FORBIDDEN"],
    [demoted, "FORBIDDEN"],
  ] as const) {
    const calls = [
      caller.query(api.admin.overview, { today: TODAY }),
      caller.query(api.admin.listLoans, { paginationOpts: firstPage }),
      caller.query(api.admin.listUsers, { paginationOpts: firstPage }),
      caller.mutation(api.admin.removeTool, { toolId }),
      caller.mutation(api.admin.setTrustedLender, {
        userId: anaId,
        isTrustedLender: true,
      }),
    ];
    for (const call of calls) await expectCode(call, code);
  }
});

describe("admins", () => {
  test("can remove anyone's listing, which declines pending requests", async () => {
    const { ada, toolId, onlyTool, latestLoan } = await neighborhood();
    await ada.mutation(api.admin.removeTool, { toolId });
    expect((await onlyTool()).status).toBe("removed");
    expect((await latestLoan()).status).toBe("declined");
  });

  test("can't edit someone else's listing or decide on their requests", async () => {
    const { ada, toolId, latestLoan } = await neighborhood();
    const loanId = (await latestLoan())._id;
    await expectCode(
      ada.mutation(api.tools.update, { toolId, ...drill }),
      "FORBIDDEN",
    );
    await expectCode(ada.mutation(api.loans.approve, { loanId }), "FORBIDDEN");
  });

  test("see every loan, with both people", async () => {
    const { ada } = await neighborhood();
    const { page } = await ada.query(api.admin.listLoans, {
      paginationOpts: firstPage,
    });
    expect(page).toMatchObject([
      { ownerName: "Ana", borrowerName: "Bob", status: "pending" },
    ]);
  });

  test("see how many tools are listed, out and overdue", async () => {
    const { ana, bob, ada, latestLoan } = await neighborhood();
    const overview = (today: string) => ada.query(api.admin.overview, { today });
    const counts = { listed: 1, onLoan: 0, overdue: 0, failed: 0 };
    expect(await ana.query(api.loans.countPending, {})).toBe(1);
    expect(await bob.query(api.loans.countPending, {})).toBe(0);

    await ana.mutation(api.loans.approve, { loanId: (await latestLoan())._id });
    expect(await ana.query(api.loans.countPending, {})).toBe(0);
    expect(await overview("2998-12-31")).toEqual(counts);
    expect(await overview("2999-01-02")).toEqual({ ...counts, onLoan: 1 });
    expect(await overview("2999-01-03")).toEqual({
      ...counts,
      onLoan: 1,
      overdue: 1,
    });
  });

  test("can give and take away the Trusted Lender badge", async () => {
    const { ada, bob, anaId } = await neighborhood();
    const badge = async () => {
      const { page } = await bob.query(api.tools.list, {
        paginationOpts: firstPage,
        today: TODAY,
      });
      return page[0].owner.isTrustedLender;
    };
    expect(await badge()).toBe(false);
    for (const isTrustedLender of [true, false]) {
      await ada.mutation(api.admin.setTrustedLender, {
        userId: anaId,
        isTrustedLender,
      });
      expect(await badge()).toBe(isTrustedLender);
    }
  });
});

test("signing in again keeps the Trusted Lender badge", async () => {
  const { t, ada, anaId, signIn } = await neighborhood();
  await ada.mutation(api.admin.setTrustedLender, {
    userId: anaId,
    isTrustedLender: true,
  });
  await signIn("Ana", "admin");
  const ana = await t.run((ctx) => ctx.db.get("users", anaId));
  expect(ana).toMatchObject({ role: "admin", isTrustedLender: true });
});
