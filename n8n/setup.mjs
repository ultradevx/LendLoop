// Starts n8n, loads its credentials and workflows, and connects it to Convex.
// Run it again after a restart: the tunnel gets a new address every time.
import { spawnSync } from "node:child_process";
import { randomBytes } from "node:crypto";
import { readFileSync } from "node:fs";
import { setTimeout as sleep } from "node:timers/promises";
import { shareExtraCertificate } from "./extra-ca.mjs";

const PLACEHOLDER_URL = "https://your-deployment.convex.site";

// In publishing order: the last two depend on the first two.
const WORKFLOWS = [
  "call-convex",
  "workflow-errors",
  "loan-notifications",
  "overdue-reminders",
];

const CREDENTIALS = [
  {
    id: "lendloopVerify01",
    name: "LendLoop: verify Convex",
    secret: "CONVEX_TO_N8N_SECRET",
  },
  {
    id: "lendloopSign0001",
    name: "LendLoop: sign for Convex",
    secret: "N8N_TO_CONVEX_SECRET",
  },
];

function run(command, args, input) {
  const result = spawnSync(command, args, { input, encoding: "utf8" });
  if (result.error) throw result.error;
  return {
    ok: result.status === 0,
    output: result.stdout.trim(),
    error: result.stderr.trim(),
  };
}

function mustRun(command, args, input) {
  const { ok, output, error } = run(command, args, input);
  if (!ok) throw new Error(`${command} ${args.join(" ")}\n${output}\n${error}`);
  return output;
}

const CONVEX_CLI = "node_modules/convex/bin/main.js";

const getConvexEnv = (name) =>
  run(process.execPath, [CONVEX_CLI, "env", "get", name]).output;

const setConvexEnv = (name, value) =>
  mustRun(process.execPath, [CONVEX_CLI, "env", "set", name], value);

const n8n = (args, input) =>
  mustRun("docker", ["compose", "exec", "-T", "n8n", "n8n", ...args], input);

function getOrCreateSecret(name) {
  const existing = getConvexEnv(name);
  if (existing) return existing;
  const secret = randomBytes(32).toString("hex");
  setConvexEnv(name, secret);
  return secret;
}

function importCredentials() {
  const credentials = CREDENTIALS.map(({ id, name, secret }) => ({
    id,
    name,
    type: "crypto",
    data: { hmacSecret: getOrCreateSecret(secret) },
  }));
  n8n(
    ["import:credentials", "--input=/dev/stdin"],
    JSON.stringify(credentials),
  );
}

function importWorkflows(convexUrl) {
  const workflows = WORKFLOWS.map((name) => {
    const file = new URL(`./workflows/${name}.json`, import.meta.url);
    const json = readFileSync(file, "utf8");
    return JSON.parse(json.replaceAll(PLACEHOLDER_URL, convexUrl));
  });
  n8n(["import:workflow", "--input=/dev/stdin"], JSON.stringify(workflows));
  for (const { id } of workflows) {
    n8n(["publish:workflow", `--id=${id}`]);
  }
}

async function waitFor(what, check, minutes = 2) {
  const deadline = Date.now() + minutes * 60_000;
  while (Date.now() < deadline) {
    const value = await check();
    if (value) return value;
    await sleep(2000);
  }
  throw new Error(`Gave up waiting for ${what}.`);
}

function getTunnelHost() {
  const { ok, output } = run("docker", [
    ...["compose", "exec", "-T", "gateway"],
    ...["wget", "-qO-", "http://tunnel:2000/quicktunnel"],
  ]);
  return ok && JSON.parse(output).hostname;
}

async function rejectsUnsignedCalls(url) {
  try {
    const response = await fetch(url, { method: "POST", body: "{}" });
    return response.status === 401;
  } catch {
    return false;
  }
}

process.loadEnvFile(".env.local");
const siteUrl = process.env.NEXT_PUBLIC_CONVEX_SITE_URL;
if (!siteUrl) throw new Error("Run `npx convex dev` first.");

const certificate = await shareExtraCertificate("api.trycloudflare.com");
if (certificate) console.log(`Sharing certificate: ${certificate}`);

console.log("Starting containers...");
mustRun("docker", ["compose", "up", "-d", "--wait"]);

console.log("Loading credentials and workflows...");
importCredentials();
importWorkflows(
  siteUrl.replace(/\/\/(127\.0\.0\.1|localhost)/, "//host.docker.internal"),
);

console.log("Waiting for the tunnel...");
const host = await waitFor("the tunnel", getTunnelHost);
const webhookUrl = `https://${host}/webhook/loan-events`;
console.log("Waiting for Cloudflare to publish the address (up to 15 minutes)...");
await waitFor("the webhook", () => rejectsUnsignedCalls(webhookUrl), 15);
setConvexEnv("N8N_WEBHOOK_URL", webhookUrl);

console.log(`
Editor:  http://localhost:${process.env.N8N_EDITOR_PORT ?? 5678}
Webhook: ${webhookUrl}`);
