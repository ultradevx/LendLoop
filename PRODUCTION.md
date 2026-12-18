# Going to production

LendLoop runs on development setups today: a Convex dev deployment, Clerk development keys, and n8n on a laptop behind a temporary tunnel. This is what I would change before real neighbors use it, most important first.

## Must have before launch

### Hosting

| Part | Now | Production |
| --- | --- | --- |
| Next.js | Local, or Vercel with dev keys | Vercel, with `npx convex deploy --cmd 'npm run build'` as the build command so the site and the backend ship together |
| Convex | Dev deployment | Production deployment with its own environment variables |
| Clerk | Development instance (limited to 100 users) | Production instance on a domain we own |
| n8n | Docker on a laptop, SQLite | An always-on server or n8n Cloud, with Postgres |
| Webhook address | Quick tunnel, new address on every start | A fixed HTTPS address, with the same rule as now: only the webhook path is public |

The sample data (`seed:run` and `seed:reset`) stays out of production. `seed:reset` would delete real records.

### Rate limiting

Nothing limits how often someone can call a function. I would use the Convex rate limiter component:

- `loans.request` and `tools.create`: per user, for example 10 per hour. Each request sends a message to another person, so this is the main way to annoy someone.
- `tools.listPublic`: needs no sign-in, so it needs a limit at the edge, such as the Vercel firewall.
- The n8n webhook: per IP address at the gateway. Bad signatures are refused, but each one still costs a workflow run.

### Email

Email goes out through a Gmail account, which has a daily limit and shows a personal-looking sender. Before real use:

- Switch to an email provider (Resend, Postmark or SES) with SPF, DKIM and DMARC set up for the domain.
- Email overdue reminders too. They are only written to n8n's log table today.
- Failed runs are saved in n8n with the recipient's address, to help find the cause. I would let n8n ask Convex for the address through a signed request just before sending, and delete failed runs after a few days.
- Pass our idempotency key on to the provider. If n8n crashes after sending but before logging, the retry would otherwise send a second email.
- Add unsubscribe links and handle bounces.

### Monitoring and alerts

Failures are already recorded under **Admin > Automation**, but someone has to look.

- Sentry for Next.js, and Convex exception reporting to Sentry (needs Convex Pro).
- Log streaming from Convex to Axiom or Datadog (needs Convex Pro).
- Alerts for: failed notifications, any `workflow_error`, a jump in rejected signatures, and **no reminder run in the last 26 hours**. The last one matters most, because a schedule that never starts doesn't produce an error.
- An uptime check on the site and on n8n.

### Backups

- Convex: daily backups (needs Convex Pro, kept for 7 days), plus a regular export to our own storage.
- n8n: back up the database **and** the encryption key. Without the key, the stored credentials can't be read. The workflows are in this repository.
- Practice a restore. A backup that was never restored is only a hope.

## Soon after

### Secret rotation

Changing a signing secret today causes a short window where the two sides disagree. Messages to n8n survive it because Convex retries, but it should be routine:

1. Let `verify` accept two secrets, current and previous.
2. Add the new secret on the receiving side, then switch the sender.
3. Remove the old one after a day.

Rotate on a schedule, and immediately when someone with access leaves. A secret manager such as Doppler or 1Password would replace copying values by hand.

### Audit log

`automationEvents` records what the automations did, not what people did. Admin actions need their own append-only table: who removed a listing or granted a badge, when, and why. It should be written in the same mutation as the action itself.

### Privacy

- Deleting a Clerk account doesn't remove the user from Convex yet. A Clerk webhook should remove the name and email and keep the loan history without them.
- Delete old automation events and n8n executions after a set time, for example 90 days.
- Add a privacy notice that lists Clerk, Convex, n8n and the email provider.

### Deployment safety

- CI on every pull request: lint, type check, tests, build and a secret scan. Protect the main branch.
- Preview deployments with their own Convex backend.
- Automatic dependency updates, and pinned image versions as in `docker-compose.yml`.
- A Content Security Policy and the usual security headers.

## When it grows

- **Availability** is calculated from a tool's approved loans on every read. That is simple and always correct. With thousands of tools I would store it on the tool.
- **My requests and Incoming requests** show the latest 100. They should get the same paging as the tool list.
- **Overdue reminders** handle up to 500 loans per run. Beyond that the endpoint needs paging.
- **Reminder time** is one time zone for everyone. Different regions need a time zone per user.
- **n8n** can run in queue mode with several workers.

## Known trade-offs

- Delivery is *at least once*. A person could, rarely, get the same message twice, which is better than not getting it.
- A request can be replayed within its 5-minute window. Writes check the idempotency key, so a replay changes nothing. A replayed read of the overdue list would return first names and tool names, but capturing it means breaking HTTPS first.
- An admin who is demoted in Clerk keeps access until their current token expires, about a minute later.
