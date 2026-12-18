# LendLoop

**Borrow what you need. Lend what you don't.**

**Live demo:** https://lend-loop-beta.vercel.app

To try it, click **Use the demo account** on the home page, or sign in as `neighbor+clerk_test@example.com` with the code `424242`. For a second person, sign up with any other address that contains `+clerk_test` and use the same code. These are Clerk test addresses, so no email is sent.

A neighborhood tool-lending board. Neighbors list their tools, request each other's for a range of dates, and approve or decline. n8n sends the notifications and reminds people when a tool is overdue.

Built with Next.js (App Router), TypeScript, Clerk, Convex, n8n and Tailwind CSS.

- [Architecture](#architecture)
- [Setup](#setup)
- [Environment variables](#environment-variables)
- [Who can do what](#who-can-do-what)
- [Signed requests and retries](#signed-requests-and-retries)
- [Security and privacy decisions](#security-and-privacy-decisions)
- [Tests](#tests)
- [Going to production](PRODUCTION.md)

## Architecture

```mermaid
flowchart LR
  browser["Browser<br/>(Next.js app)"]
  clerk["Clerk<br/>sign-in, roles"]
  convex["Convex<br/>data, rules, queue"]
  gateway["Tunnel + gateway<br/>webhook path only"]
  n8n["n8n<br/>4 workflows"]

  browser -- "sign in" --> clerk
  clerk -- "signed token" --> browser
  browser -- "queries and mutations + token" --> convex
  convex -- "signed loan events" --> gateway
  gateway --> n8n
  n8n -- "signed: overdue loans,<br/>reminder results, errors" --> convex
```

- **Next.js** only draws the interface. It holds no data and makes no access decisions.
- **Convex** holds the data and every rule. The browser talks to it directly, so pages update live.
- **Clerk** signs people in. Convex checks Clerk's token itself on every call.
- **n8n** runs the automations in Docker. It has no database access, only three signed endpoints.

A loan request, step by step:

1. Convex checks the caller and the dates, then saves the loan, the lender's in-app notification and a `pending` event in one transaction.
2. A background action sends the event to n8n, signed.
3. n8n checks the signature, sends the message, and answers 200.
4. Convex marks the event `sent`, and the loan shows "Request notification sent just now".

| Folder | Contents |
| --- | --- |
| `convex/` | Schema, functions and HTTP endpoints. Shared rules are in `convex/lib/` |
| `src/` | Pages and components |
| `n8n/` | Workflows, gateway config and setup script |
| `tests/` | Tests for access rules, lending rules, signing and automations |

## Setup

You need Node.js 24.5 or newer, Docker with Compose, and free [Clerk](https://clerk.com) and [Convex](https://convex.dev) accounts.

### 1. Install

```sh
npm install
cp .env.example .env.local
```

### 2. Clerk

1. Create an application and copy its two API keys into `.env.local`.
2. Under **Sessions > Customize session token**, set these claims:

   ```json
   {
     "aud": "convex",
     "name": "{{user.full_name}}",
     "email": "{{user.primary_email_address}}",
     "role": "{{user.public_metadata.role}}"
   }
   ```

### 3. Convex

```sh
npx convex dev --once
```

The first run creates the project, fills in the Convex values in `.env.local`, and then stops because some variables are missing. Set them and run it again:

```sh
npx convex env set CLERK_JWT_ISSUER_DOMAIN https://<your-app>.clerk.accounts.dev
npx convex env set CONVEX_TO_N8N_SECRET
npx convex env set N8N_TO_CONVEX_SECRET
npx convex dev --once
```

The issuer domain is the **Frontend API URL** on Clerk's API keys page. The two secrets are asked for, so they stay out of your shell history. Make a different one for each with:

```sh
node -p "require('crypto').randomBytes(32).toString('hex')"
```

For sample data, run `npx convex run seed:run`. To start over later, `npx convex run seed:reset` deletes every tool, loan and notification, keeps the user accounts, and adds the sample data again. The tools belong to made-up neighbors. To give them to real accounts that can answer requests, set `SEED_OWNERS` on Convex to their email addresses, separated by commas, before running either command.

### 4. Run the app

```sh
npm run dev
```

Open http://localhost:3000 and sign in. While changing anything in `convex/`, keep `npx convex dev` running in a second terminal.

To become an admin, open your user in the Clerk dashboard, set the public metadata to `{"role": "admin"}`, and sign in again.

### 5. n8n

With Docker running:

```sh
npm run n8n
```

This starts n8n, a gateway and a free Cloudflare tunnel, loads the credentials and workflows, and gives Convex the webhook address. Then open http://localhost:5678 and create the owner account.

- **Run it again after every restart.** The tunnel gets a new address each time. It usually works within seconds, but Cloudflare can take several minutes to publish it.
- It replaces the workflows in n8n with the files in `n8n/workflows`. To keep a change made in the editor, download the workflow and save it there first.
- Reminders go out at 09:00 UTC. For another time zone, set `TIMEZONE`, for example `TIMEZONE=Europe/Berlin`, in a `.env` file.
- To see a reminder right away, open **LendLoop: Overdue reminders** and click **Execute**. Sent messages are in the `notification_log` data table.

### Sending real email

Without an email login, n8n only writes each message to the `notification_log` table. To also send it as email, use a Gmail account with 2-Step Verification:

1. Create an app password at https://myaccount.google.com/apppasswords.
2. Add `SMTP_USER` (the Gmail address) and `SMTP_PASSWORD` (the app password) to `.env.local`. For another provider, also set `SMTP_HOST`. It must accept TLS on port 465.
3. Set `SITE_URL` to the address of the app, such as `https://lend-loop-beta.vercel.app`, so the buttons in the emails open it.
4. Run `npm run n8n` again.

Lenders get an email for a new request. Borrowers get one when a request is approved or declined, or a tool is marked as returned. Recipients see the sending address, so a separate account is a good idea. Sample neighbors and the demo account have made-up addresses, so they never get email.

The app also works without n8n. The bell still shows requests, answers and returns, but overdue reminders need n8n. Notifications to n8n then show as failed under **Admin > Automation**, where they can be sent again.

<details>
<summary>Connecting n8n by hand</summary>

1. Run `docker compose up -d`.
2. Create two **Crypto** credentials and put the values of the two signing secrets in **Hmac Secret**: "LendLoop: verify Convex" for `CONVEX_TO_N8N_SECRET`, and "LendLoop: sign for Convex" for `N8N_TO_CONVEX_SECRET`.
3. Import the four files from `n8n/workflows` and select those credentials in the **Crypto** nodes.
4. In **Call Convex**, replace `https://your-deployment.convex.site` with your `NEXT_PUBLIC_CONVEX_SITE_URL`.
5. Publish **Call Convex** and **Workflow errors** first, then the other two.
6. For email, create an **SMTP** credential called "LendLoop: email", select it in **Send email**, set your address as the sender there, replace `https://your-site.example.com` in **Write message**, and set `EMAIL_NOTIFICATIONS` to `on` on Convex.
7. Set `N8N_WEBHOOK_URL` on Convex to the public address followed by `/webhook/loan-events`.

</details>

## Environment variables

In `.env.local`, which is git-ignored:

| Name | Secret | Purpose |
| --- | --- | --- |
| `NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY` | No | Identifies the Clerk app |
| `CLERK_SECRET_KEY` | **Yes** | Clerk on the Next.js server |
| `CONVEX_DEPLOYMENT` | No | Which deployment the Convex CLI uses |
| `NEXT_PUBLIC_CONVEX_URL` | No | Where the browser reaches Convex |
| `NEXT_PUBLIC_CONVEX_SITE_URL` | No | Where n8n reaches Convex |
| `SMTP_USER` | No | Optional: the address that sends email |
| `SMTP_PASSWORD` | **Yes** | Optional: its app password |
| `SITE_URL` | No | Optional: where links in emails go, `http://localhost:3000` by default |
| `SMTP_HOST` | No | Optional: the mail server, `smtp.gmail.com` by default |

On the Convex deployment, set with `npx convex env set`:

| Name | Secret | Purpose |
| --- | --- | --- |
| `CLERK_JWT_ISSUER_DOMAIN` | No | Whose sign-in tokens to accept |
| `CONVEX_TO_N8N_SECRET` | **Yes** | Signs requests from Convex to n8n |
| `N8N_TO_CONVEX_SECRET` | **Yes** | Signs requests from n8n to Convex |
| `N8N_WEBHOOK_URL` | No | Set by `npm run n8n` |
| `EMAIL_NOTIFICATIONS` | No | Set by `npm run n8n`: `on` if there is an email login |
| `SEED_OWNERS` | No | Optional: who owns the sample tools |

n8n keeps its copies of the signing secrets and the email password in its encrypted credential store. The workflow files only contain credential names.

## Who can do what

| | Visitor | User | Admin |
| --- | --- | --- | --- |
| See names and categories of available tools | Yes | Yes | Yes |
| See full listings, request tools, list own tools | | Yes | Yes |
| Edit a tool | | Own | Own |
| Remove a tool | | Own | Any |
| Approve, decline, mark returned | | Own tools | Own tools |
| See all loans, people and automation events | | | Yes |
| Give the Trusted Lender badge | | | Yes |

Every rule is enforced inside Convex by three helpers in [`convex/lib/auth.ts`](convex/lib/auth.ts): `requireUser`, `requireOwner` and `requireAdmin`. Hiding a button is only a convenience.

- **Identity** always comes from the verified token, never from a function argument.
- **Roles** are set in Clerk's public metadata, which users can't edit, and copied to Convex when someone signs in.
- **Admin checks** need both the stored role and the role in the current token, so someone demoted in Clerk loses access within about a minute.

## Signed requests and retries

Requests are signed in both directions:

```
x-lendloop-timestamp: 1781535600
x-lendloop-signature: sha256=HMAC-SHA256(secret, "<timestamp>.<target>.<body>")
```

| Threat | Protection |
| --- | --- |
| Forged or changed request | The signature covers the exact body, and is checked before the body is parsed |
| Replayed request | Anything more than 5 minutes old (or ahead) is refused, and repeats change nothing |
| Reuse on another endpoint | The target is part of the signature |
| One leaked secret | Each direction has its own |
| Guessing a signature by timing | Constant-time comparison |

Convex compares with Web Crypto's `verify`. n8n has no such function without custom code, so the workflow hashes both signatures again with the secret and compares the results. Timing then says nothing about the real signature.

**Nothing is lost.** A notification is saved in the same transaction as the loan change. Convex tries five times over about 21 minutes, and a job every 15 minutes picks up anything that got stuck. n8n calls Convex up to four times.

**Nothing is stored twice.** Every event has a key, such as `<loanId>:overdue:<date>`. Convex has no unique indexes, but looking up the key and inserting in one mutation is just as safe, because mutations can't interleave. n8n looks up the same kind of key before sending.

**Nothing fails silently.** Both workflows use an n8n error workflow that reports to Convex. Failures appear under **Admin > Automation**, and failed notifications can be sent again from there.

## Security and privacy decisions

- **The public list returns only name and category.** The query has a `returns` validator, so adding another field makes it fail instead of leaking.
- **The calendar shows which days are booked,** but never by whom.
- **n8n gets the minimum:** a first name, the tool, the dates and the event type. No last names or user IDs. The recipient's email address is added only when email is turned on, and n8n doesn't save successful runs, so it isn't kept there.
- **Emails** are stored in Convex but shown only to admins, who need them to tell apart two people with the same name.
- **The n8n editor is never public.** The tunnel reaches a gateway that passes on one path and answers 404 to everything else.
- **Errors** shown to borrowers and lenders never include internal details. Refused requests get a plain 401, and the reason goes to the logs.
- **Double bookings can't happen.** Overlaps are checked again at approval, inside a transaction.
- **Removed tools** are hidden, not deleted, so old loans keep their history.
- **"Overdue" is calculated,** not stored, so it can't be out of date.

People see every request, answer, return and overdue reminder under the bell in the app, live. With an email login set up, requests, answers and returns are also sent by email. Overdue reminders are only written to n8n's log table. [PRODUCTION.md](PRODUCTION.md) explains what to change before real use.

## Tests

```sh
npm test
npm run lint
npm run typecheck
```

The tests run the real Convex functions in memory and cover the role checks, the lending rules, signing (including a signature made with OpenSSL), replay protection, retries and duplicates.

On Windows, if Vitest says it "failed to find the runner", open the folder with a capital drive letter (`D:\`, not `d:\`).
