import { v } from "convex/values";
import type { Doc, Id } from "./_generated/dataModel";
import { env, internalMutation, type MutationCtx } from "./_generated/server";

const DAY = 24 * 60 * 60 * 1000;

const PEOPLE = {
  ana: { name: "Ana Silva", isTrustedLender: true },
  marcus: { name: "Marcus Webb", isTrustedLender: false },
  priya: { name: "Priya Nair", isTrustedLender: false },
};

type Person = keyof typeof PEOPLE;
type ToolSeed = Pick<
  Doc<"tools">,
  "name" | "category" | "icon" | "condition" | "description"
> & { owner: Person };

// The last one is listed first in the app
const TOOLS: ToolSeed[] = [
  {
    owner: "priya",
    name: "Socket set",
    category: "other",
    icon: "wrench",
    condition: "good",
    description: "94 pieces, 4 to 32 mm, in a carry case.",
  },
  {
    owner: "marcus",
    name: "Camping stove",
    category: "camping",
    icon: "stove",
    condition: "good",
    description: "Two burners. Gas canister not included.",
  },
  {
    owner: "priya",
    name: "Slow cooker",
    category: "kitchen",
    icon: "pot",
    condition: "good",
    description: "6 L, feeds eight. The pot is dishwasher safe.",
  },
  {
    owner: "ana",
    name: "Lawn mower",
    category: "garden",
    icon: "mower",
    condition: "fair",
    description: "Cordless, 37 cm cut. One charge covers a small garden.",
  },
  {
    owner: "ana",
    name: "Orbital sander",
    category: "power_tools",
    icon: "sander",
    condition: "new",
    description: "125 mm, with a dust bag and a pack of mixed sanding discs.",
  },
  {
    owner: "priya",
    name: "Folding ladder",
    category: "other",
    icon: "ladder",
    condition: "worn",
    description: "Reaches 3 metres. Scuffed but steady.",
  },
  {
    owner: "marcus",
    name: "Four-person tent",
    category: "camping",
    icon: "tent",
    condition: "good",
    description: "Waterproof, with pegs and a groundsheet. Two people can pitch it.",
  },
  {
    owner: "marcus",
    name: "Stand mixer",
    category: "kitchen",
    icon: "mixer",
    condition: "new",
    description: "4.8 L bowl with dough hook, whisk and paddle.",
  },
  {
    owner: "ana",
    name: "Hedge trimmer",
    category: "garden",
    icon: "hedge_trimmer",
    condition: "good",
    description: "Electric, 50 cm blade. Comes with a 20 m extension lead.",
  },
  {
    owner: "ana",
    name: "Circular saw",
    category: "power_tools",
    icon: "saw",
    condition: "good",
    description: "190 mm blade with a guide rail. Please bring your own goggles.",
  },
  {
    owner: "priya",
    name: "Wheelbarrow",
    category: "garden",
    icon: "wheelbarrow",
    condition: "good",
    description: "Steel tray, holds 85 L. The tyre was replaced this spring.",
  },
  {
    owner: "marcus",
    name: "Cordless drill",
    category: "power_tools",
    icon: "drill",
    condition: "good",
    description: "18 V with two batteries and a set of wood and masonry bits.",
  },
];

// Finished loans only, so every tool starts out available
const PAST_LOANS: {
  tool: string;
  borrower: Person;
  startedDaysAgo: number;
  returnedDaysAgo: number;
}[] = [
  { tool: "Stand mixer", borrower: "ana", startedDaysAgo: 30, returnedDaysAgo: 28 },
  { tool: "Circular saw", borrower: "marcus", startedDaysAgo: 21, returnedDaysAgo: 17 },
  { tool: "Folding ladder", borrower: "ana", startedDaysAgo: 9, returnedDaysAgo: 8 },
];

async function addPerson(ctx: MutationCtx, key: Person) {
  const tokenIdentifier = `seed|${key}`;
  const existing = await ctx.db
    .query("users")
    .withIndex("by_token_identifier", (q) =>
      q.eq("tokenIdentifier", tokenIdentifier),
    )
    .unique();
  if (existing) return existing._id;
  return await ctx.db.insert("users", {
    ...PEOPLE[key],
    tokenIdentifier,
    email: `${key}@example.com`,
    role: "user",
  });
}

// Real accounts that own the sample tools instead, so requests reach someone
async function findOwners(ctx: MutationCtx) {
  const emails = (env.SEED_OWNERS ?? "").split(",").map((e) => e.trim());
  const users = await ctx.db.query("users").collect();
  return emails.filter(Boolean).map((email) => {
    const user = users.find((u) => u.email === email);
    if (!user) throw new Error("Everyone in SEED_OWNERS must sign in once first.");
    return user._id;
  });
}

async function addSampleData(ctx: MutationCtx) {
  const owners = await findOwners(ctx);
  const people: Record<Person, Id<"users">> = {
    ana: await addPerson(ctx, "ana"),
    marcus: await addPerson(ctx, "marcus"),
    priya: await addPerson(ctx, "priya"),
  };

  const tools = new Map<string, { toolId: Id<"tools">; ownerId: Id<"users"> }>();
  for (const [i, { owner, ...tool }] of TOOLS.entries()) {
    const ownerId = owners.length ? owners[i % owners.length] : people[owner];
    const toolId = await ctx.db.insert("tools", {
      ...tool,
      ownerId,
      status: "listed",
    });
    tools.set(tool.name, { toolId, ownerId });
  }

  for (const loan of PAST_LOANS) {
    const tool = tools.get(loan.tool);
    if (!tool) throw new Error(`Unknown sample tool: ${loan.tool}`);
    const decidedAt = Date.now() - loan.startedDaysAgo * DAY;
    const returnedAt = Date.now() - loan.returnedDaysAgo * DAY;
    await ctx.db.insert("loans", {
      ...tool,
      borrowerId: people[loan.borrower],
      startDate: new Date(decidedAt).toISOString().slice(0, 10),
      endDate: new Date(returnedAt).toISOString().slice(0, 10),
      status: "returned",
      decidedAt,
      returnedAt,
    });
  }
  return `Added ${TOOLS.length} tools and ${PAST_LOANS.length} past loans.`;
}

export const run = internalMutation({
  args: {},
  returns: v.string(),
  handler: async (ctx) => {
    if (await ctx.db.query("tools").first()) {
      return "There are already tools. Nothing changed.";
    }
    return await addSampleData(ctx);
  },
});

// Deletes everything except user accounts, then adds the sample data
export const reset = internalMutation({
  args: {},
  returns: v.string(),
  handler: async (ctx) => {
    const tables = ["automationEvents", "notifications", "loans", "tools"] as const;
    for (const table of tables) {
      for (const doc of await ctx.db.query(table).collect()) {
        await ctx.db.delete(table, doc._id);
      }
    }
    return await addSampleData(ctx);
  },
});
