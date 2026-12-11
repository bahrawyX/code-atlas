# Writing the atlas: how to explain code to someone who didn't write it

The reader is usually the app's owner presenting to their team or manager. They may not have written the code (an AI agent often did). Every sentence should help them **point at something on screen and say what code makes it happen and why**.

## Voice

- Plain words first, the technical term second: "runs on the server before the page loads (a Server Component)".
- Lead with the effect, then the mechanism: "Keeps the database in sync with Stripe — Stripe calls this URL on every change and it upserts the rows."
- Present tense, active voice, no hedging ("seems to", "probably"). If you're unsure, read more code until you're sure.
- Name the user-visible thing exactly as it appears in the UI ("the **New project** button", "the **Your Plan** card").
- No filler: never "This file contains…", "This component is responsible for…", "A utility file that…". Start with the verb or the noun that matters.

## File summaries (`summary`)

Good:
- "The Stripe webhook endpoint (POST /api/webhooks): verifies Stripe's signature and mirrors product, price and subscription changes into Supabase."
- "Three animated dots shown inside a Button while it's loading."
- "Re-exports Button so it can be imported from the folder path."

Bad:
- "Webhook route." (restates the name)
- "Handles various webhook-related logic for the application." (vague)
- "This file exports a POST function that…" (describes syntax, not purpose)

Rules of thumb:
- Pages/screens: name the URL and the main things on it.
- Components: say where it appears and what the user can do with it.
- Hooks/stores: what state they hold and who reads it.
- API routes / server actions / controllers: method + path (if any), who calls it, what it changes.
- Data access: which tables/collections, read or write.
- Config: what would break or change if you edited it.
- Generated files (scan marks `generated: true`): say what generates them and "don't edit by hand". One line is enough.
- Barrel/index files and trivial wrappers: one short line; importance 1.

## Details (`details`)

For importance ≥ 2. Answer whichever of these matter:
1. **When does it run?** (every request, on click, on a schedule, at build time, in the browser vs server)
2. **What goes in and comes out?**
3. **What would surprise a newcomer?** (a retry loop, a security check, a cache, a workaround)
4. **How does it connect** to the screen / flow it belongs to?

Two short paragraphs beats five long ones.

## Screens

- One screen per distinct page or major modal/state a user would recognise. Dynamic routes (`/projects/:id`) are one screen.
- Skip pure redirect routes as screens (mention them in the flow or lifecycle instead).
- `description` = what the user sees and can do. `purpose` = why it exists in the product.
- `states`: loading, empty, error, permission-denied, signed-out — each with what the user sees.
- Region files: list the component that draws it first, then the hook/store/action that powers it, then the server/data file if the region shows fetched data.

## Flows

- Pick the 3–8 journeys someone would demo: sign up/log in, the core create/edit action, payment, the main AI/processing pipeline, realtime/sync, background jobs.
- 4–9 steps each. Every step names one file and, when useful, the function (`symbol`).
- Follow the data across the network boundary: UI event → client logic → request → server handler → database/external → response → UI update.
- `data` shows what crosses the boundary in short form: `{ projectId, title }`, `JWT in cookie`, `SSE stream of tokens`.

## Features

- 4–10 user-facing capabilities ("Projects", "Team invites", "AI chat"), not technical modules ("Utils", "Hooks").
- `userStory` in the classic shape. Link screens and flows; add remaining files so the slice through the stack is complete.

## Lifecycle — "the full cycle"

8–14 stages across phases, in the order things actually happen. Adapt to the app; a typical web app:

| phase | stages |
|---|---|
| Setup | config & env loaded · database schema/migrations · build tooling |
| Startup | entry point boots (server start / `main.tsx` mounts) · providers & global state wrap the app |
| Every request | middleware/auth guard · routing picks the page · layout renders · data is fetched |
| In the browser | hydration / interactivity · user actions call APIs/actions · state updates and re-render |
| Behind the scenes | background jobs, webhooks, realtime channels, queues, cron |
| Ship it | tests · build · deploy target and CI |

For non-web apps (CLI, mobile, desktop, library), use the equivalent cycle: install → launch → main loop/navigation → I/O → persistence → release.

## Tour (presenter mode)

6–10 stops, roughly: overview → the main screen → the most important flow → one core file that explains a key design decision → second screen or flow → data → lifecycle. Narration is what the presenter would say out loud in 10–15 seconds. End on the lifecycle so the audience leaves with the full picture.

## Glossary

8–20 terms: framework concepts the code relies on (Server Component, middleware, webhook, RLS, hook, store) and project-specific names (product nouns, internal module names, acronyms in the codebase).

## Accuracy rules (non-negotiable)

- Only describe what you have read. If a file's purpose isn't clear from its code, read its importers (`importedBy` in scan.json) before writing.
- Never invent file paths — the merge step will reject them, but don't rely on that.
- Never include secret values. Env vars get names and purposes only; the scanner never reads real `.env` files.
- Snippet ranges must point at code that supports the explanation next to it.
