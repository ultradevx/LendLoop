import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { api, internal } from "@convex/_generated/api";
import { sign, verify } from "@convex/lib/hmac";
import { drill, expectCode, firstPage, NOW, setup } from "./setup";

const fetchMock = vi.fn<typeof fetch>();

beforeEach(() => {
  vi.useFakeTimers({ now: NOW });
  vi.stubEnv("CONVEX_TO_N8N_SECRET", "outbound-secret");
  vi.stubEnv("N8N_TO_CONVEX_SECRET", "inbound-secret");
  vi.stubEnv("N8N_WEBHOOK_URL", "https://n8n.test/webhook/loan-events");
  vi.stubGlobal("fetch", fetchMock);
  vi.spyOn(console, "warn").mockImplementation(() => {});
  vi.spyOn(console, "error").mockImplementation(() => {});
  fetchMock.mockReset().mockImplementation(async () => new Response("ok"));
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

async function neighborhood() {
  const base = setup();
  const { t } = base;
  const ana = await base.signIn("Ana Silva");
  const bob = await base.signIn("Bob Larsen");
  const ada = await base.signIn("Ada", "admin");
  await ana.mutation(api.tools.create, drill);
  const toolId = (await base.onlyTool())._id;

  const events = () =>
    t.run((ctx) => ctx.db.query("automationEvents").collect());
  const settle = () => t.finishAllScheduledFunctions(vi.runAllTimers);
  async function ask(startDate = "2026-06-16", endDate = "2026-06-18") {
    await bob.mutation(api.loans.request, { toolId, startDate, endDate });
    return (await base.latestLoan())._id;
  }
  async function call(
    path: string,
    body?: unknown,
    { secret = "inbound-secret", signedPath = path, age = 0 } = {},
  ) {
    const raw = body === undefined ? "" : JSON.stringify(body);
    const timestamp = String(Math.floor(Date.now() / 1000) - age);
    const response = await t.fetch(path, {
      method: body === undefined ? "GET" : "POST",
      headers: {
        "x-lendloop-timestamp": timestamp,
        "x-lendloop-signature": await sign(secret, {
          timestamp,
          target: signedPath,
          body: raw,
        }),
      },
      ...(body !== undefined && { body: raw }),
    });
    return { status: response.status, json: await response.json() };
  }
  return { ...base, ana, bob, ada, events, settle, ask, call };
}

describe("notifications to n8n", () => {
  test("are signed and carry only the minimum", async () => {
    const { ask, settle, events } = await neighborhood();
    const loanId = await ask();
    await settle();

    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe("https://n8n.test/webhook/loan-events");
    const body = init?.body as string;
    const headers = new Headers(init?.headers);
    expect(
      await verify(
        "outbound-secret",
        {
          timestamp: headers.get("x-lendloop-timestamp"),
          signature: headers.get("x-lendloop-signature"),
          target: "loan-events",
          body,
        },
        Date.now(),
      ),
    ).toEqual({ ok: true });
    expect(JSON.parse(body)).toEqual({
      idempotencyKey: `${loanId}:loan_requested`,
      type: "loan_requested",
      recipient: { role: "lender", firstName: "Ana" },
      toolName: "Cordless drill",
      startDate: "2026-06-16",
      endDate: "2026-06-18",
    });
    expect(await events()).toMatchObject([{ status: "sent", attempts: 1 }]);
  });

  test("go out for every status change", async () => {
    const { ana, ask, settle } = await neighborhood();
    const loanId = await ask();
    await ana.mutation(api.loans.approve, { loanId });
    await ana.mutation(api.loans.markReturned, { loanId });
    await settle();
    const sent = fetchMock.mock.calls.map(([, init]) =>
      JSON.parse(init?.body as string),
    );
    expect(
      sent.map(({ type, recipient }) => [type, recipient.firstName]).sort(),
    ).toEqual([
      ["loan_approved", "Bob"],
      ["loan_requested", "Ana"],
      ["loan_returned", "Bob"],
    ]);
  });

  test("carry an address only when email is on and it can be reached", async () => {
    const { t, ana, ask, settle } = await neighborhood();
    const setEmail = (name: string, email: string) =>
      t.run(async (ctx) => {
        const users = await ctx.db.query("users").collect();
        const user = users.find((u) => u.name === name)!;
        await ctx.db.patch("users", user._id, { email });
      });
    await setEmail("Ana Silva", "ana@mail.test");
    await setEmail("Bob Larsen", "bob+clerk_test@example.com");
    const sentTo = () =>
      fetchMock.mock.calls.map(
        ([, init]) => JSON.parse(init?.body as string).recipient.email,
      );

    await ask();
    await settle();
    vi.stubEnv("EMAIL_NOTIFICATIONS", "on");
    const loanId = await ask("2026-06-20", "2026-06-21");
    await settle();
    await ana.mutation(api.loans.decline, { loanId });
    await settle();
    expect(sentTo()).toEqual([undefined, "ana@mail.test", undefined]);
  });

  test("also go out when removing a tool declines a request", async () => {
    const { ada, onlyTool, ask, events } = await neighborhood();
    await ask();
    await ada.mutation(api.admin.removeTool, {
      toolId: (await onlyTool())._id,
    });
    expect((await events()).map((e) => e.type)).toContain("loan_declined");
  });

  test("are retried with the same key and a fresh signature", async () => {
    fetchMock
      .mockImplementationOnce(async () => new Response("", { status: 503 }))
      .mockImplementationOnce(async () => {
        throw new TypeError("connection refused");
      });
    const { ask, settle, events } = await neighborhood();
    await ask();
    await settle();

    expect(await events()).toMatchObject([{ status: "sent", attempts: 3 }]);
    const calls = fetchMock.mock.calls.map(([, init]) => ({
      key: JSON.parse(init?.body as string).idempotencyKey,
      timestamp: new Headers(init?.headers).get("x-lendloop-timestamp"),
    }));
    expect(new Set(calls.map((c) => c.key)).size).toBe(1);
    expect(new Set(calls.map((c) => c.timestamp)).size).toBe(3);
  });

  test("end up visibly failed, and an admin can retry them", async () => {
    fetchMock.mockImplementation(async () => new Response("", { status: 500 }));
    const { ana, ada, ask, settle, events } = await neighborhood();
    await ask();
    await settle();
    expect(fetchMock).toHaveBeenCalledTimes(5);
    const [event] = await events();
    expect(event).toMatchObject({
      status: "failed",
      attempts: 5,
      lastError: "n8n answered HTTP 500",
    });

    const retry = { eventId: event._id };
    await expectCode(
      ana.mutation(api.admin.retryNotification, retry),
      "FORBIDDEN",
    );
    await expectCode(
      ana.query(api.admin.listAutomationEvents, { paginationOpts: firstPage }),
      "FORBIDDEN",
    );
    fetchMock.mockImplementation(async () => new Response("ok"));
    await ada.mutation(api.admin.retryNotification, retry);
    await settle();
    expect(await events()).toMatchObject([{ status: "sent" }]);
  });

  test("are picked up by the sweep if a delivery crashed", async () => {
    const { t, ask, settle, events } = await neighborhood();
    await ask();
    await settle();
    const [{ _id }] = await events();
    const crash = (updatedAt: number) =>
      t.run((ctx) =>
        ctx.db.patch("automationEvents", _id, { status: "pending", updatedAt }),
      );

    await crash(Date.now() - 5 * 60_000);
    await t.mutation(internal.notifications.requeueStuck, {});
    await settle();
    expect(fetchMock).toHaveBeenCalledTimes(1); // Too recent: left alone.

    await crash(Date.now() - 31 * 60_000);
    await t.mutation(internal.notifications.requeueStuck, {});
    await settle();
    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(await events()).toMatchObject([{ status: "sent" }]);
  });
});

describe("endpoints for n8n", () => {
  const reminder = (loanIds: string[], extra = {}) => ({
    reminderDate: "2026-06-25",
    loanIds,
    status: "sent",
    ...extra,
  });

  async function withOverdueLoan() {
    const base = await neighborhood();
    const loanId = await base.ask("2026-06-16", "2026-06-18");
    await base.ana.mutation(api.loans.approve, { loanId });
    await base.settle();
    vi.setSystemTime(new Date("2026-06-25T09:00:00Z"));
    const reminders = async () =>
      (await base.events()).filter((e) => e.type === "overdue_reminder");
    return { ...base, loanId, reminders };
  }

  test("reject unsigned, forged, replayed and redirected requests", async () => {
    const { t, call, loanId, reminders } = await withOverdueLoan();
    const body = reminder([loanId]);
    const error = { workflow: "x", executionId: "1", message: "x" };
    for (const [path, payload] of [
      ["/n8n/overdue-loans", undefined],
      ["/n8n/reminders", body],
      ["/n8n/workflow-errors", error],
    ] as const) {
      const method = payload ? "POST" : "GET";
      expect((await t.fetch(path, { method })).status).toBe(401);
      for (const bad of [
        { secret: "guess" },
        { secret: "outbound-secret" },
        { age: 301 },
        { signedPath: "/n8n/other" },
      ]) {
        const response = await call(path, payload, bad);
        expect(response).toEqual({
          status: 401,
          json: { error: "Unauthorized" },
        });
      }
    }
    expect(await reminders()).toEqual([]);
  });

  test("list overdue loans per borrower, with the minimum fields", async () => {
    const { call, loanId } = await withOverdueLoan();
    expect(await call("/n8n/overdue-loans")).toEqual({
      status: 200,
      json: {
        reminderDate: "2026-06-25",
        borrowers: [
          {
            firstName: "Bob",
            loans: [
              { loanId, toolName: "Cordless drill", endDate: "2026-06-18" },
            ],
          },
        ],
      },
    });
  });

  test("include the borrower's address when email is on", async () => {
    const { t, call } = await withOverdueLoan();
    await t.run(async (ctx) => {
      const users = await ctx.db.query("users").collect();
      const bob = users.find((user) => user.name === "Bob Larsen")!;
      await ctx.db.patch("users", bob._id, { email: "bob@mail.test" });
    });
    const address = async () =>
      (await call("/n8n/overdue-loans")).json.borrowers[0].email;

    expect(await address()).toBeUndefined();
    vi.stubEnv("EMAIL_NOTIFICATIONS", "on");
    expect(await address()).toBe("bob@mail.test");
  });

  test("leave out loans that aren't overdue or were returned", async () => {
    const { ana, call, loanId } = await withOverdueLoan();
    vi.setSystemTime(new Date("2026-06-18T23:00:00Z"));
    expect((await call("/n8n/overdue-loans")).json.borrowers).toEqual([]);
    vi.setSystemTime(new Date("2026-06-25T09:00:00Z"));
    await ana.mutation(api.loans.markReturned, { loanId });
    expect((await call("/n8n/overdue-loans")).json.borrowers).toEqual([]);
  });

  test("record a reminder once, however often it is sent", async () => {
    const { call, loanId, reminders, bob } = await withOverdueLoan();
    const body = reminder([loanId]);
    expect((await call("/n8n/reminders", body)).json).toEqual({
      recorded: 1,
      duplicates: 0,
    });
    expect((await call("/n8n/reminders", body)).json).toEqual({
      recorded: 0,
      duplicates: 1,
    });
    await Promise.all([
      call("/n8n/reminders", body),
      call("/n8n/reminders", body),
    ]);
    expect(await reminders()).toHaveLength(1);

    expect((await call("/n8n/overdue-loans")).json.borrowers).toEqual([]);
    vi.setSystemTime(new Date("2026-06-26T09:00:00Z"));
    expect((await call("/n8n/overdue-loans")).json.borrowers).toHaveLength(1);

    const [loan] = await bob.query(api.loans.listMine, {});
    expect(loan.activity[0]).toMatchObject({
      type: "overdue_reminder",
      status: "sent",
    });
  });

  test("let a failed reminder succeed later, but never the reverse", async () => {
    const { call, loanId, reminders } = await withOverdueLoan();
    const failed = reminder([loanId], { status: "failed", error: "No answer" });
    await call("/n8n/reminders", failed);
    expect(await reminders()).toMatchObject([
      { status: "failed", lastError: "No answer" },
    ]);
    expect((await call("/n8n/overdue-loans")).json.borrowers).toHaveLength(1);
    await call("/n8n/reminders", reminder([loanId]));
    await call("/n8n/reminders", failed);
    expect(await reminders()).toMatchObject([{ status: "sent", attempts: 2 }]);
  });

  test("answer 400 to signed but invalid data, and record nothing", async () => {
    const { call, loanId, reminders, onlyTool } = await withOverdueLoan();
    for (const bad of [
      [],
      "text",
      reminder([]),
      reminder([loanId], { status: "done" }),
      reminder([loanId], { reminderDate: "2026-13-01" }),
      reminder([loanId], { status: "failed" }),
      reminder([loanId, "nonsense"]),
      reminder([loanId, (await onlyTool())._id]),
    ]) {
      expect((await call("/n8n/reminders", bad)).status).toBe(400);
    }
    expect(await reminders()).toEqual([]);
  });

  test("log a failed workflow run once, for admins to see", async () => {
    const { ada, call } = await withOverdueLoan();
    const body = {
      workflow: "Overdue reminders",
      executionId: "42",
      message: "x".repeat(1000),
    };
    await call("/n8n/workflow-errors", body);
    expect((await call("/n8n/workflow-errors", body)).json.duplicates).toBe(1);
    const { page } = await ada.query(api.admin.listAutomationEvents, {
      paginationOpts: firstPage,
    });
    const errors = page.filter((e) => e.type === "workflow_error");
    expect(errors).toHaveLength(1);
    expect(errors[0].lastError).toHaveLength(300);
    expect(errors[0].canRetry).toBe(false);
  });
});
