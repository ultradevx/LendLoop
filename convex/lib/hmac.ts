/*
 * Request signing shared by both directions (Convex -> n8n and n8n -> Convex).
 *
 *   signature = HMAC-SHA256(secret, `${timestamp}.${target}.${body}`)
 *
 * - timestamp: Unix seconds. Old requests are rejected, which limits replays.
 * - target: the endpoint the request is for, so a captured signature can't be
 *   reused on a different endpoint.
 * - body: the exact bytes sent, so any change breaks the signature.
 *
 * Each direction has its own secret. A leak on one side doesn't allow forging
 * requests in the other, and a request can't be reflected back to its sender.
 */

export const TIMESTAMP_HEADER = "x-lendloop-timestamp";
export const SIGNATURE_HEADER = "x-lendloop-signature";
export const MAX_AGE_SECONDS = 5 * 60;

const SIGNATURE_PATTERN = /^sha256=([0-9a-f]{64})$/;

type Message = { timestamp: string; target: string; body: string };

const encoder = new TextEncoder();

function importKey(secret: string, usage: "sign" | "verify") {
  // An empty secret would make every signature forgeable.
  if (!secret) throw new Error("HMAC secret is empty");
  return crypto.subtle.importKey(
    "raw",
    encoder.encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    [usage],
  );
}

function encodeMessage({ timestamp, target, body }: Message) {
  return encoder.encode(`${timestamp}.${target}.${body}`);
}

export async function sign(secret: string, message: Message): Promise<string> {
  const key = await importKey(secret, "sign");
  const mac = await crypto.subtle.sign("HMAC", key, encodeMessage(message));
  const hex = Array.from(new Uint8Array(mac), (byte) =>
    byte.toString(16).padStart(2, "0"),
  ).join("");
  return `sha256=${hex}`;
}

export type Verification =
  | { ok: true }
  | { ok: false; reason: "malformed" | "stale" | "bad signature" };

export async function verify(
  secret: string,
  request: {
    timestamp: string | null;
    signature: string | null;
    target: string;
    body: string;
  },
  now: number,
): Promise<Verification> {
  const { timestamp, target, body } = request;
  const hex = SIGNATURE_PATTERN.exec(request.signature ?? "")?.[1];
  if (!hex || !timestamp || !/^\d{10}$/.test(timestamp)) {
    return { ok: false, reason: "malformed" };
  }
  // Also rejects timestamps from the future, which could be stored for later.
  if (Math.abs(now / 1000 - Number(timestamp)) > MAX_AGE_SECONDS) {
    return { ok: false, reason: "stale" };
  }
  const mac = Uint8Array.from({ length: 32 }, (_, i) =>
    parseInt(hex.slice(i * 2, i * 2 + 2), 16),
  );
  const key = await importKey(secret, "verify");
  // The Web Crypto spec requires HMAC verify to compare in constant time, so
  // response times don't reveal how much of a guessed signature was right.
  const valid = await crypto.subtle.verify(
    "HMAC",
    key,
    mac,
    encodeMessage({ timestamp, target, body }),
  );
  return valid ? { ok: true } : { ok: false, reason: "bad signature" };
}
