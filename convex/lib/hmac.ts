// signature = HMAC-SHA256(secret, `${timestamp}.${target}.${body}`)

export const TIMESTAMP_HEADER = "x-lendloop-timestamp";
export const SIGNATURE_HEADER = "x-lendloop-signature";
export const MAX_AGE_SECONDS = 5 * 60;

const SIGNATURE_PATTERN = /^sha256=([0-9a-f]{64})$/;

type Message = { timestamp: string; target: string; body: string };

const encoder = new TextEncoder();

function importKey(secret: string, usage: "sign" | "verify") {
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
  if (Math.abs(now / 1000 - Number(timestamp)) > MAX_AGE_SECONDS) {
    return { ok: false, reason: "stale" };
  }
  const mac = Uint8Array.from({ length: 32 }, (_, i) =>
    parseInt(hex.slice(i * 2, i * 2 + 2), 16),
  );
  const key = await importKey(secret, "verify");
  // Compares in constant time
  const valid = await crypto.subtle.verify(
    "HMAC",
    key,
    mac,
    encodeMessage({ timestamp, target, body }),
  );
  return valid ? { ok: true } : { ok: false, reason: "bad signature" };
}
