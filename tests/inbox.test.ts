import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { api, internal } from "@convex/_generated/api";
import { drill, NOW, setup } from "./setup";

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date"], now: NOW });
});
afterEach(() => {
  vi.useRealTimers();
});

async function withRequest() {
  const base = setup();
  const ana = await base.signIn("Ana");
  const bob = await base.signIn("Bob");
  await ana.mutation(api.tools.create, drill);
  const toolId = (await base.onlyTool())._id;
  await bob.mutation(api.loans.request, {
    toolId,
    startDate: "2026-06-16",
    endDate: "2026-06-18",
  });
  const loanId = (await base.latestLoan())._id;
  return { ...base, ana, bob, toolId, loanId };
}

test("each step notifies the person who has to know", async () => {
  const { ana, bob, loanId } = await withRequest();
  expect(await ana.query(api.inbox.list, {})).toMatchObject([
    {
      type: "loan_requested",
      toolName: "Cordless drill",
      otherPartyName: "Bob",
      isRead: false,
    },
  ]);
  expect(await bob.query(api.inbox.list, {})).toEqual([]);

  await ana.mutation(api.loans.approve, { loanId });
  await ana.mutation(api.loans.markReturned, { loanId });
  expect(await bob.query(api.inbox.list, {})).toMatchObject([
    { type: "loan_returned", otherPartyName: "Ana" },
    { type: "loan_approved", otherPartyName: "Ana" },
  ]);
  expect(await ana.query(api.inbox.list, {})).toHaveLength(1);
});

test("removing a tool tells the people who asked for it", async () => {
  const { ana, bob, toolId } = await withRequest();
  await ana.mutation(api.tools.remove, { toolId });
  expect(await bob.query(api.inbox.list, {})).toMatchObject([
    { type: "loan_declined" },
  ]);
});

test("a retried overdue reminder notifies once, and a failed one never", async () => {
  const { ana, bob, loanId } = await withRequest();
  await ana.mutation(api.loans.approve, { loanId });
  await bob.mutation(api.inbox.markAllRead, {});

  const record = (status: "sent" | "failed") =>
    bob.mutation(internal.reminders.record, {
      reminderDate: "2026-06-20",
      loanIds: [loanId],
      status,
    });
  const unread = async () =>
    (await bob.query(api.inbox.list, {})).filter(({ isRead }) => !isRead);

  await record("failed");
  expect(await unread()).toEqual([]);
  await record("sent");
  await record("sent");
  expect(await unread()).toMatchObject([{ type: "overdue_reminder" }]);
});

test("marking as read only touches your own notifications", async () => {
  const { ana, bob } = await withRequest();
  await bob.mutation(api.inbox.markAllRead, {});
  expect(await ana.query(api.inbox.list, {})).toMatchObject([{ isRead: false }]);
  await ana.mutation(api.inbox.markAllRead, {});
  expect(await ana.query(api.inbox.list, {})).toMatchObject([{ isRead: true }]);
});
