import { describe, expect, test } from "vitest";
import { MAX_AGE_SECONDS, sign, verify } from "@convex/lib/hmac";

const secret = "test-secret";
const message = {
  timestamp: "1781535600",
  target: "loan-events",
  body: '{"hello":"world"}',
};
const now = 1781535600 * 1000;

// From: printf '%s' '1781535600.loan-events.{"hello":"world"}' |
//   openssl dgst -sha256 -hmac test-secret
const FROM_OPENSSL =
  "sha256=aa5afddc3b159b3c3c4f95e0d93c2dd757a24ea6fcdc20bf4930fcc29cb02fd8";

test("signatures match an independent implementation", async () => {
  expect(await sign(secret, message)).toBe(FROM_OPENSSL);
});

describe("verify", () => {
  const request = { ...message, signature: FROM_OPENSSL };

  test("accepts a fresh, untouched request", async () => {
    expect(await verify(secret, request, now)).toEqual({ ok: true });
  });

  test.each([
    ["body", { ...request, body: '{"hello":"World"}' }],
    ["target", { ...request, target: "/n8n/reminders" }],
    ["timestamp", { ...request, timestamp: "1781535601" }],
    ["signature", { ...request, signature: `sha256=${"0".repeat(64)}` }],
  ])("rejects a changed %s", async (_, changed) => {
    expect(await verify(secret, changed, now)).toEqual({
      ok: false,
      reason: "bad signature",
    });
  });

  test("rejects the other direction's secret", async () => {
    expect((await verify("other-secret", request, now)).ok).toBe(false);
  });

  test("rejects replays, and timestamps from the future", async () => {
    const limit = MAX_AGE_SECONDS * 1000;
    expect((await verify(secret, request, now + limit)).ok).toBe(true);
    for (const offset of [limit + 1000, -limit - 1000]) {
      expect(await verify(secret, request, now + offset)).toEqual({
        ok: false,
        reason: "stale",
      });
    }
  });

  test.each([
    ["missing signature", { ...request, signature: null }],
    ["missing timestamp", { ...request, timestamp: null }],
    ["no prefix", { ...request, signature: FROM_OPENSSL.slice(7) }],
    ["short signature", { ...request, signature: "sha256=abcd" }],
    ["non-numeric timestamp", { ...request, timestamp: "now" }],
    ["milliseconds", { ...request, timestamp: "1781535600000" }],
  ])("rejects a malformed request: %s", async (_, bad) => {
    expect(await verify(secret, bad, now)).toEqual({
      ok: false,
      reason: "malformed",
    });
  });

  test("refuses to run with an empty secret", async () => {
    await expect(verify("", request, now)).rejects.toThrow("empty");
    await expect(sign("", message)).rejects.toThrow("empty");
  });
});
