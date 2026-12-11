# Code Atlas data formats

You write two kinds of files in the atlas work dir (`<repo>/.atlas/` by default). `merge_atlas.py` joins them with `scan.json` and validates every reference. **All file references are repo-relative paths exactly as they appear in `scan.json`.**

```
.atlas/
  scan.json          ← scan_repo.py (never edit)
  notes/*.json       ← you: one explanation per file
  story.json         ← you: the app-level narrative
  screens/*.png      ← optional: capture_screens.py
  atlas.json         ← merge_atlas.py output (never edit)
  code-atlas.html    ← build_viewer.sh output (the deliverable)
```

---

## notes/*.json

Any number of files, any names (`batch-01.json`, `components.json` …). Later files override earlier ones per key.

```json
{
  "files": {
    "src/app/dashboard/page.tsx": {
      "summary": "The dashboard (/dashboard): loads the user's projects on the server and lays out the stats row, chart and recent-activity list.",
      "details": "A **Server Component**, so it queries the database directly…\n\nSecond paragraph…",
      "importance": 3,
      "snippet": [12, 38],
      "exports": { "DashboardPage": "Server-rendered dashboard" },
      "layer": "ui",
      "kind": "page",
      "tags": ["auth-required"]
    },
    "src/lib/utils.ts": "Tiny helpers shared everywhere: class-name merging and date formatting."
  }
}
```

| field | required | meaning |
|---|---|---|
| `summary` | **yes** | One or two sentences: what the file does *for the app or the user*. Starts with the role, not the filename. A bare string value is shorthand for `{"summary": …}`. |
| `details` | for importance ≥ 2 | 1–3 short paragraphs: how it works, why it exists, what's surprising. Supports `` `code` `` and `**bold**`; blank line = new paragraph. |
| `importance` | recommended | `3` core (a newcomer must read it — shown under "Start here"), `2` notable, `1` supporting. Aim for ~10–15% of files at 3. |
| `snippet` | optional | `[startLine, endLine]` (1-based, inclusive, ≤ 44 lines) or `{"start", "end", "caption"}`. The merge script copies the real lines from disk — you never paste code. Pick the most explanatory block (the handler, the main query, the key JSX). |
| `exports` | optional | `{exportName: "one-line description"}` for exports the scanner found. Unknown names are ignored. |
| `layer` | optional | Override the scanner's guess: `ui`, `state`, `shared`, `server`, `data`, `infra`, `test` (or a custom layer id from story.json). |
| `kind` | optional | Override the scanner's guess (`page`, `layout`, `component`, `hook`, `service`, `api-route`, `server-action`, `data-access`, `schema`, `config`, …). |
| `tags` | optional | Short labels shown on the file (e.g. `generated`, `auth-required`, `edge`). |

---

## story.json

```jsonc
{
  "meta": {
    "name": "AIP Studio",                       // human product name, not the repo slug
    "tagline": "One sentence: what it is and who it's for.",
    "summary": "2 short paragraphs for someone who has never seen the app.",
    "architecture": "1 paragraph: how the code is organised and how a request flows.",
    "audience": "optional: who this atlas was written for",
    "howToRun": [ { "label": "Install", "command": "pnpm install" } ],
    "stackRoles": { "Next.js": "Routing, SSR and API routes" }   // keys = stack names from scan.json
  },

  "layers": [ /* optional — omit to use the 7 defaults */
    { "id": "ui", "name": "Interface", "description": "…", "color": "#60a5fa" }
  ],

  "screens": [
    {
      "id": "dashboard",                        // kebab-case, unique
      "name": "Dashboard",
      "route": "/dashboard",
      "description": "What the user sees and does here.",
      "purpose": "Why the screen exists / the job it does in the product.",
      "files": ["src/app/dashboard/page.tsx"],  // page-level files not tied to one region
      "regions": [
        {
          "name": "Sidebar",
          "description": "Navigation between projects and settings.",
          "files": ["src/components/sidebar.tsx", "src/hooks/use-projects.ts"],
          "box": [0, 0, 18, 100]                  // [x, y, w, h] in % of the screen
        }
      ],
      "states": ["Loading → skeleton cards", "No projects → empty state with Create button"],
      "screenshot": "screens/dashboard.png",    // optional, path relative to .atlas
      "aspect": 1.6                             // optional width/height of the canvas (default 1.6)
    }
  ],

  "flows": [
    {
      "id": "create-project",
      "name": "Create a project",
      "screen": "dashboard",                    // optional: where it starts
      "description": "…",
      "trigger": "User clicks New project",
      "outcome": "Project saved and shown in the sidebar",
      "steps": [
        {
          "title": "User submits the form",
          "description": "What happens in this step, in plain words.",
          "file": "src/components/new-project-dialog.tsx",
          "symbol": "onSubmit",                 // optional function/component name
          "lane": "user",                       // optional: user | browser | external | any layer id. Defaults to the file's layer.
          "data": "{ name, color }"             // optional: what is passed along
        }
      ]
    }
  ],

  "features": [
    {
      "id": "projects",
      "name": "Projects",
      "description": "…",
      "userStory": "As a …, I want … so that …",
      "screens": ["dashboard"],
      "flows": ["create-project"],              // their step files are added automatically
      "files": ["src/server/projects.ts"]       // any other files that make the feature work
    }
  ],

  "lifecycle": [
    {
      "phase": "Every request",                 // groups consecutive stages under a heading
      "title": "Middleware checks the session",
      "description": "1–2 sentences.",
      "detail": "Optional longer explanation.",
      "files": ["middleware.ts"]
    }
  ],

  "dataModels": [
    {
      "id": "project", "name": "Project", "file": "prisma/schema.prisma",
      "description": "…",
      "fields": [ { "name": "id", "type": "String @id", "note": "cuid" } ],
      "relations": [ { "to": "user", "label": "belongs to" } ],   // "to" = another model id
      "usedBy": ["src/server/projects.ts"]
    }
  ],

  "env": { "DATABASE_URL": "Postgres connection string used by Prisma" },   // purposes only — NEVER values

  "glossary": [ { "term": "Workspace", "definition": "…" } ],

  "tour": [
    {
      "title": "What this app is",
      "narration": "2–3 sentences the presenter can read aloud.",
      "target": { "view": "overview" }          // view: overview|screens|features|flows|lifecycle|files|data|glossary
    },
    { "title": "…", "narration": "…", "target": { "view": "flows", "id": "create-project" } },
    { "title": "…", "narration": "…", "target": { "view": "files", "id": "src/server/projects.ts" } }
  ]
}
```

### Region boxes without screenshots

Read the page component's JSX/template top to bottom and sketch the layout on a 100 × 100 grid (100 wide, 100 tall, regardless of aspect):

- Top bar / header: `[0, 0, 100, 8]` · left sidebar: `[0, 8, 18, 92]` · main content starts at `x = 18`.
- Stack sections vertically in the order they render; leave 1–3 units of gap.
- Centered narrow content (auth forms, modals): ~`[34, y, 32, h]`.
- Nested regions are allowed (a form inside a card) — put the inner one after the outer one.
- 4–9 regions per screen is the sweet spot. Every interactive control a presenter would point at deserves a region.
- Use `"aspect": 1.5`–`1.8` for desktop pages, `0.5` for mobile-only screens.

### Lanes in flows

Lanes are columns in the sequence diagram, ordered `user → browser → ui → state → shared → server → data → external`. Use `user` for the human action that starts the flow, `external` for third-party services (Stripe, OpenAI, email provider, OAuth), and let file-backed steps default to their file's layer. A step with no `file` is fine for external services.

---

## What merge_atlas.py checks

- every file path in notes/story exists in scan.json (unique suffixes are auto-corrected with a warning)
- screen / flow / feature / model / tour ids resolve
- region boxes are 4 numbers inside 0–100
- snippet ranges are read from the real file
- coverage: % of files with a summary, % linked to a screen/feature/flow/lifecycle stage, and the list of core files (ui/state/server/data) that nothing links to

Run with `--strict` to make broken references fail the build.
