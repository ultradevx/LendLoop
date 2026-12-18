import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { api } from "@convex/_generated/api";
import { earliestToday, isCalendarDay, rangesOverlap } from "@convex/lib/dates";
import { drill, expectCode, firstPage, NOW, setup, TODAY } from "./setup";

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date"], now: NOW });
});
afterEach(() => {
  vi.useRealTimers();
});

async function neighborhood() {
  const base = setup();
  const ana = await base.signIn("Ana");
  const bob = await base.signIn("Bob");
  const cy = await base.signIn("Cy");
  await ana.mutation(api.tools.create, drill);
  const toolId = (await base.onlyTool())._id;

  async function ask(who: typeof bob, startDate: string, endDate: string) {
    await who.mutation(api.loans.request, { toolId, startDate, endDate });
    return (await base.latestLoan())._id;
  }
  return { ...base, ana, bob, cy, toolId, ask };
}

describe("public list", () => {
  test("exposes name and category only", async () => {
    const { t } = await neighborhood();
    const { page } = await t.query(api.tools.listPublic, {
      paginationOpts: firstPage,
      today: TODAY,
    });
    expect(page).toEqual([{ name: "Cordless drill", category: "power_tools" }]);
  });

  test("hides tools that are out on loan, including overdue ones", async () => {
    const { t, ana, bob, ask } = await neighborhood();
    const loanId = await ask(bob, "2026-06-15", "2026-06-17");
    await ana.mutation(api.loans.approve, { loanId });

    const namesOn = async (today: string) =>
      (
        await t.query(api.tools.listPublic, { paginationOpts: firstPage, today })
      ).page.length;
    expect(await namesOn("2026-06-14")).toBe(1);
    expect(await namesOn("2026-06-16")).toBe(0);
    expect(await namesOn("2026-06-30")).toBe(0);

    await ana.mutation(api.loans.markReturned, { loanId });
    expect(await namesOn("2026-06-16")).toBe(1);
  });
});

describe("listings", () => {
  test("only the owner can edit or remove", async () => {
    const { ana, bob, toolId, onlyTool } = await neighborhood();
    const edit = { toolId, ...drill, name: "Hammer drill" };
    await expectCode(bob.mutation(api.tools.update, edit), "FORBIDDEN");
    await expectCode(bob.mutation(api.tools.remove, { toolId }), "FORBIDDEN");
    expect((await onlyTool()).name).toBe("Cordless drill");

    await ana.mutation(api.tools.update, edit);
    expect((await onlyTool()).name).toBe("Hammer drill");
  });

  test("removing a tool declines its pending requests and unlists it", async () => {
    const { ana, bob, toolId, ask, latestLoan } = await neighborhood();
    await ask(bob, "2026-06-20", "2026-06-21");
    await ana.mutation(api.tools.remove, { toolId });
    expect((await latestLoan()).status).toBe("declined");
    const { page } = await bob.query(api.tools.list, {
      paginationOpts: firstPage,
      today: TODAY,
    });
    expect(page).toEqual([]);
  });

  test("never include anyone's email", async () => {
    const { ana, bob, ask } = await neighborhood();
    await ask(bob, "2026-06-20", "2026-06-21");
    const seen = JSON.stringify([
      await bob.query(api.tools.list, { paginationOpts: firstPage, today: TODAY }),
      await bob.query(api.loans.listMine, {}),
      await ana.query(api.loans.listIncoming, {}),
    ]);
    expect(seen).toContain("Ana");
    expect(seen).not.toContain("@example.com");
  });

  test("reject blank and oversized text", async () => {
    const { ana } = await neighborhood();
    for (const bad of [
      { name: "   " },
      { name: "x".repeat(81) },
      { description: "" },
      { description: "x".repeat(501) },
    ]) {
      await expectCode(
        ana.mutation(api.tools.create, { ...drill, ...bad }),
        "INVALID",
      );
    }
  });

  test("can be filtered by category", async () => {
    const { bob } = await neighborhood();
    const count = async (category: "garden" | "power_tools") =>
      (
        await bob.query(api.tools.list, {
          paginationOpts: firstPage,
          today: TODAY,
          category,
        })
      ).page.length;
    expect(await count("power_tools")).toBe(1);
    expect(await count("garden")).toBe(0);
  });
});

describe("borrowing", () => {
  test("rejects your own tool", async () => {
    const { ana, ask } = await neighborhood();
    await expectCode(ask(ana, "2026-06-20", "2026-06-21"), "FORBIDDEN");
  });

  test("rejects invalid dates", async () => {
    const { bob, ask } = await neighborhood();
    await expectCode(ask(bob, "2026-06-21", "2026-06-20"), "INVALID");
    await expectCode(ask(bob, "2026-02-30", "2026-06-20"), "INVALID");
    await expectCode(ask(bob, "2026-06-01", "2026-06-20"), "INVALID");
    await expectCode(ask(bob, "tomorrow", "2026-06-20"), "INVALID");
  });

  test("blocks new requests that touch an approved loan", async () => {
    const { ana, bob, cy, ask } = await neighborhood();
    const loanId = await ask(bob, "2026-06-20", "2026-06-25");
    await ana.mutation(api.loans.approve, { loanId });
    await expectCode(ask(cy, "2026-06-25", "2026-06-28"), "CONFLICT");
    await ask(cy, "2026-06-26", "2026-06-28");
  });

  test("allows competing requests but approves only one", async () => {
    const { ana, bob, cy, ask } = await neighborhood();
    const first = await ask(bob, "2026-06-20", "2026-06-25");
    const second = await ask(cy, "2026-06-22", "2026-06-23");
    await ana.mutation(api.loans.approve, { loanId: first });
    await expectCode(
      ana.mutation(api.loans.approve, { loanId: second }),
      "CONFLICT",
    );
  });

  test("an overdue tool can't be lent again until it is returned", async () => {
    const { ana, bob, cy, ask } = await neighborhood();
    const loanId = await ask(bob, "2026-06-15", "2026-06-16");
    await ana.mutation(api.loans.approve, { loanId });
    vi.setSystemTime(new Date("2026-06-20T15:00:00Z"));
    await expectCode(ask(cy, "2026-06-20", "2026-06-21"), "CONFLICT");
    await ana.mutation(api.loans.markReturned, { loanId });
    await ask(cy, "2026-06-20", "2026-06-21");
  });

  test("shows which dates are booked, but not by whom", async () => {
    const { ana, bob, cy, toolId, ask } = await neighborhood();
    const booked = (today: string) =>
      cy.query(api.loans.bookedDates, { toolId, today });

    const loanId = await ask(bob, "2026-06-15", "2026-06-17");
    expect(await booked(TODAY)).toEqual([]);

    await ana.mutation(api.loans.approve, { loanId });
    const loan = { startDate: "2026-06-15", endDate: "2026-06-17" };
    expect(await booked(TODAY)).toEqual([loan]);
    expect(await booked("2026-06-20")).toEqual([
      { ...loan, endDate: "2026-06-20" },
    ]);

    await ana.mutation(api.loans.markReturned, { loanId });
    expect(await booked(TODAY)).toEqual([]);
  });

  test("shows people the dates they already asked for, and nobody else's", async () => {
    const { ana, bob, cy, toolId, ask } = await neighborhood();
    const loanId = await ask(bob, "2026-06-20", "2026-06-21");
    expect(await bob.query(api.loans.requestedDates, { toolId })).toEqual([
      { startDate: "2026-06-20", endDate: "2026-06-21" },
    ]);
    expect(await cy.query(api.loans.requestedDates, { toolId })).toEqual([]);

    await ana.mutation(api.loans.decline, { loanId });
    expect(await bob.query(api.loans.requestedDates, { toolId })).toEqual([]);
  });

  test("rejects a duplicate pending request from the same person", async () => {
    const { bob, ask } = await neighborhood();
    await ask(bob, "2026-06-20", "2026-06-21");
    await expectCode(ask(bob, "2026-06-21", "2026-06-22"), "CONFLICT");
  });
});

test("a tool keeps its icon, which the public list leaves out", async () => {
  const { t, signIn, onlyTool } = setup();
  const ana = await signIn("Ana");
  await ana.mutation(api.tools.create, { ...drill, icon: "saw" });
  const toolId = (await onlyTool())._id;
  const mine = () => ana.query(api.tools.listMine, { today: TODAY });
  expect(await mine()).toMatchObject([{ icon: "saw" }]);

  await ana.mutation(api.tools.update, { toolId, ...drill, icon: "sander" });
  expect(await mine()).toMatchObject([{ icon: "sander" }]);

  const { page } = await t.query(api.tools.listPublic, {
    paginationOpts: firstPage,
    today: TODAY,
  });
  expect(page).toEqual([{ name: drill.name, category: drill.category }]);
});

describe("deciding on requests", () => {
  test("only the tool's owner can approve, decline or mark returned", async () => {
    const { ana, bob, cy, ask, latestLoan } = await neighborhood();
    const loanId = await ask(bob, "2026-06-20", "2026-06-21");
    for (const other of [bob, cy]) {
      await expectCode(other.mutation(api.loans.approve, { loanId }), "FORBIDDEN");
      await expectCode(other.mutation(api.loans.decline, { loanId }), "FORBIDDEN");
    }
    await ana.mutation(api.loans.approve, { loanId });
    await expectCode(
      bob.mutation(api.loans.markReturned, { loanId }),
      "FORBIDDEN",
    );
    expect((await latestLoan()).status).toBe("approved");
  });

  test("a request can't skip or repeat a step", async () => {
    const { ana, bob, ask } = await neighborhood();
    const loanId = await ask(bob, "2026-06-20", "2026-06-21");
    await expectCode(ana.mutation(api.loans.markReturned, { loanId }), "CONFLICT");
    await ana.mutation(api.loans.decline, { loanId });
    await expectCode(ana.mutation(api.loans.approve, { loanId }), "CONFLICT");
  });

  test("people only see loans they are part of", async () => {
    const { ana, bob, cy, ask } = await neighborhood();
    await ask(bob, "2026-06-20", "2026-06-21");
    expect(await bob.query(api.loans.listMine, {})).toHaveLength(1);
    expect(await ana.query(api.loans.listIncoming, {})).toHaveLength(1);
    expect(await cy.query(api.loans.listMine, {})).toEqual([]);
    expect(await cy.query(api.loans.listIncoming, {})).toEqual([]);
  });
});

describe("dates", () => {
  test("accepts only real calendar days", () => {
    expect(isCalendarDay("2028-02-29")).toBe(true);
    expect(isCalendarDay("2026-02-29")).toBe(false);
    expect(isCalendarDay("2026-6-1")).toBe(false);
  });

  test("ranges include both end days", () => {
    const june = { startDate: "2026-06-10", endDate: "2026-06-12" };
    const touching = { startDate: "2026-06-12", endDate: "2026-06-14" };
    const after = { startDate: "2026-06-13", endDate: "2026-06-14" };
    expect(rangesOverlap(june, touching)).toBe(true);
    expect(rangesOverlap(june, after)).toBe(false);
  });

  test("a day isn't past until it is over in every time zone", () => {
    expect(earliestToday(Date.parse("2026-06-16T11:59:00Z"))).toBe("2026-06-15");
    expect(earliestToday(Date.parse("2026-06-16T12:00:00Z"))).toBe("2026-06-16");
  });
});
