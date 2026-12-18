import { v } from "convex/values";
import type { Doc, Id } from "./_generated/dataModel";
import { internalMutation } from "./_generated/server";

/*
 * Sample neighbors, tools and loans for trying the app out:
 *
 *   npx convex run seed:run
 *
 * Internal, so browsers can't call it. Nobody can sign in as these people: the
 * "seed|" prefix never matches a token identifier issued by Clerk.
 */

const PEOPLE = {
  ana: { name: "Ana Silva", isTrustedLender: true },
  marcus: { name: "Marcus Webb", isTrustedLender: false },
  priya: { name: "Priya Nair", isTrustedLender: false },
};

type Person = keyof typeof PEOPLE;
type ToolSeed = Pick<
  Doc<"tools">,
  "name" | "category" | "condition" | "description"
> & { owner: Person };
type LoanSeed = {
  tool: string;
  borrower: Person;
  /** Days from today. */
  from: number;
  to: number;
  status: Doc<"loans">["status"];
};

const TOOLS: ToolSeed[] = [
  {
    owner: "ana",
    name: "Hedge trimmer",
    category: "garden",
    condition: "good",
    description: "Electric, 50 cm blade. Comes with a 20 m extension lead.",
  },
  {
    owner: "ana",
    name: "Circular saw",
    category: "power_tools",
    condition: "good",
    description: "190 mm blade with a guide rail. Please bring your own goggles.",
  },
  {
    owner: "marcus",
    name: "Four-person tent",
    category: "camping",
    condition: "fair",
    description: "Waterproof, with a small patched hole near the door.",
  },
  {
    owner: "marcus",
    name: "Stand mixer",
    category: "kitchen",
    condition: "new",
    description: "4.8 L bowl with dough hook, whisk and paddle.",
  },
  {
    owner: "priya",
    name: "Folding ladder",
    category: "other",
    condition: "worn",
    description: "Reaches 3 metres. Scuffed but steady.",
  },
];

const LOANS: LoanSeed[] = [
  // Overdue, for the reminder workflow.
  { tool: "Circular saw", borrower: "marcus", from: -10, to: -3, status: "approved" },
  { tool: "Four-person tent", borrower: "priya", from: -2, to: 4, status: "approved" },
  { tool: "Hedge trimmer", borrower: "priya", from: 3, to: 5, status: "pending" },
  { tool: "Stand mixer", borrower: "ana", from: -20, to: -18, status: "returned" },
];

export const run = internalMutation({
  args: {},
  returns: v.string(),
  handler: async (ctx) => {
    const existing = await ctx.db
      .query("users")
      .withIndex("by_token_identifier", (q) =>
        q.eq("tokenIdentifier", "seed|ana"),
      )
      .first();
    if (existing) return "Sample data is already there. Nothing changed.";

    const now = Date.now();
    const day = (offset: number) =>
      new Date(now + offset * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);

    const userIds = {} as Record<Person, Id<"users">>;
    for (const key of Object.keys(PEOPLE) as Person[]) {
      userIds[key] = await ctx.db.insert("users", {
        ...PEOPLE[key],
        tokenIdentifier: `seed|${key}`,
        email: `${key}@example.com`,
        role: "user",
      });
    }

    const tools = new Map<string, { id: Id<"tools">; owner: Person }>();
    for (const { owner, ...tool } of TOOLS) {
      const id = await ctx.db.insert("tools", {
        ...tool,
        ownerId: userIds[owner],
        status: "listed",
      });
      tools.set(tool.name, { id, owner });
    }

    for (const loan of LOANS) {
      const tool = tools.get(loan.tool);
      if (!tool) throw new Error(`Unknown sample tool: ${loan.tool}`);
      await ctx.db.insert("loans", {
        toolId: tool.id,
        ownerId: userIds[tool.owner],
        borrowerId: userIds[loan.borrower],
        startDate: day(loan.from),
        endDate: day(loan.to),
        status: loan.status,
        ...(loan.status !== "pending" && { decidedAt: now }),
        ...(loan.status === "returned" && { returnedAt: now }),
      });
    }
    return `Added ${Object.keys(PEOPLE).length} people, ${TOOLS.length} tools and ${LOANS.length} loans.`;
  },
});
