---
name: code-atlas
description: Reads a web app's codebase and builds an interactive, animated explainer site (React, shadcn/ui, Framer Motion) mapping every file to the screens, features, data flows and full lifecycle it powers. Use when someone wants to understand, present, document or onboard onto a codebase, asks "which file does what", "explain my code", "map my app", "code walkthrough", or needs to present an app they (or an AI) built.
---

# Code Atlas

Turns any app repo into **one self-contained HTML site** that answers "which code makes this part of the app work?" from every direction:

| View | What the reader gets |
|---|---|
| **Overview** | What the app is, the stack and what each piece is used for, architecture layers with file and line counts, the core files, and the run commands |
| **Screens** | Each page drawn as a wireframe or real screenshot. Hover a region to see the files behind it, or hover a file to light up where it appears |
| **Features** | Each user-facing capability, followed through every layer: UI → logic → server → data |
| **Flows** | An animated step-by-step sequence (user → browser → server → DB → external), with play and pause |
| **Lifecycle** | The full cycle from setup and boot, through a request, to background work and deploy |
| **Files** | A searchable tree. Every file has a plain-English summary, details, where it shows up in the app, an import graph, exports, routes, env vars and key code |
| **Data & API** | Models and their relations, every route, and env vars (names and purposes only) |
| **Presenter mode** | A narrated walkthrough driven by arrow keys, for presenting to a team |

Plus ⌘K search over everything, light and dark themes, shareable URLs for every view, and a layout that works on mobile.

**The quality bar:** someone who has never opened the repo can present the app after reading the atlas. Get there by reading the code. Never guess.

## Skill layout

```
scripts/scan_repo.py        mechanical facts: files, kinds, layers, imports, exports, routes, env, stack
scripts/merge_atlas.py      joins your writing with the scan, validates every reference, reports coverage
scripts/build_viewer.sh     builds assets/viewer into ONE offline .html (Vite + singlefile)
scripts/capture_screens.py  optional: screenshots a running app and measures real region boxes
assets/viewer/              the React + shadcn/ui + Framer Motion site (src/data/atlas.json is a sample)
references/schema.md        exact formats of notes/*.json and story.json. READ BEFORE WRITING THEM
references/writing-guide.md how to write summaries, regions, flows, lifecycle and tour. READ BEFORE WRITING
```

`SKILL_DIR` below means the folder containing this file.

## Workflow

Make a task list with these steps. On big repos the note-writing step is most of the work. Don't rush it.

### 1. Get the code where you can run Python on it

- If it's a local folder, use it directly. If it's on the user's computer and you only have file-staging tools, stage the source folders into the workspace. Skip `node_modules`, build output, media and `.env*`.
- If it's a Git URL, clone it.
- Work dir: `<repo>/.atlas/`. If the repo is read-only, use any scratch folder and pass `--repo` to merge.
- Requirements: Python 3.9+ and Node 18+ (to build the viewer). Playwright is optional, for screenshots and verification.

### 2. Scan

```bash
python3 $SKILL_DIR/scripts/scan_repo.py <repo> -o <repo>/.atlas/scan.json
```

Read the printed summary: stack, layers, entry points, page and API routes, env vars, hub files, reading batches. For monorepos or very large repos (over 1,500 files), scan the app folder the user cares about, or pass `--max-files`.

### 3. Orient before writing anything

Read, in this order: the README and any CLAUDE.md or AGENTS.md, the root package.json or pyproject, the entry points, the router or route folder, the root layout and providers, the top 5 hub files, and the schema or models. Then draft (in your head or a scratch file):

- the **screens** list, taken from the page routes
- 4–10 **features**
- 3–8 **flows** worth demoing
- the **lifecycle** phases

This keeps note-writing consistent.

### 4. Write per-file notes: every file gets a summary

Go through `scan.json → batches` one batch at a time. **Open and read each file**, then write `<repo>/.atlas/notes/<batch-id>.json`, following `references/schema.md` and `references/writing-guide.md`.

- `summary` for every file. `details`, `importance`, `exports` descriptions and a `snippet` line range for the important ones (importance ≥ 2).
- Correct `layer` or `kind` when the scanner guessed wrong. For example, a `utils/` file that is really data access should get `layer: data`.
- Use `importedBy` and `imports` from scan.json to understand a file's role before describing it.
- For large repos (over about 300 files), keep one-liners short for importance-1 files and put your depth into the core.

### 5. Write the story

Write `<repo>/.atlas/story.json`: meta, screens with regions, flows, features, lifecycle, dataModels, env purposes, glossary and tour. Follow `references/schema.md` exactly.

- **Screens:** sketch region boxes from the page's JSX layout (see "Region boxes" in schema.md). Put every interactive control a presenter would point at in a region.
- **Flows:** trace real code paths. Every step's `file` must be where that step happens.
- **Lifecycle:** cover the full cycle (setup → startup → every request → in the browser → behind the scenes → ship).
- **Tour:** 6–10 stops ending on the lifecycle.

### 6. Optional: real screenshots

Only if the app can run here, or on the user's machine through a shell you have, and the user is fine with that. Start the dev server, write a spec of routes and CSS selectors for each region, then run:

```bash
python3 $SKILL_DIR/scripts/capture_screens.py http://localhost:3000 spec.json -o <repo>/.atlas/screens
```

Copy the measured boxes from `screens/boxes.json` into story.json, and set `"screenshot": "screens/<id>.png"` and `"aspect"`. Pages behind a login need `--storage-state`. The user creates that file themselves. Never type their password. If the app needs secrets or services you don't have, skip this step: the wireframe view works well on its own.

### 7. Merge, validate, iterate

```bash
python3 $SKILL_DIR/scripts/merge_atlas.py <repo>/.atlas --repo <repo> --strict
```

Fix every error, then re-run. Done means:

- **0 errors**
- **100% of files documented**, or at minimum every non-generated file
- every page, route, server, state and data file is linked to at least one screen, feature, flow or lifecycle stage. The report lists the ones still unlinked. Link them, or accept them only if they truly are incidental.

### 8. Build

```bash
bash $SKILL_DIR/scripts/build_viewer.sh <repo>/.atlas <repo>/.atlas/code-atlas.html
```

The first build runs `npm install` in `.atlas/.viewer-build` (about 30 seconds). Rebuilds take about 10 seconds. The output is one HTML file of about 1–2 MB with data, fonts and screenshots inlined. It works from `file://`, email, or any static host.

### 9. Verify like a reviewer

If Playwright is available, open the file at a few hashes and screenshot them:

- `#/overview`
- `#/screens/<id>`
- `#/flows/<id>?step=2`
- `#/files/<core file>`
- `#/lifecycle`
- `#/overview?tour=0`

Look at the images. Check that region labels sit on the right parts of the screen, that flows read top to bottom without overlapping labels, and that the console has no errors. Fix the data, not the viewer, unless the viewer is truly broken.

### 10. Deliver

- Send `code-atlas.html` to the user.
- If an artifact or page-publishing tool is available, also publish the HTML so they get a private shareable link.
- If you can write to their computer, save it next to the repo as `code-atlas.html`, and offer to add `.atlas/` to `.gitignore`. Keeping `notes/` and `story.json` in Git is fine and makes updates cheap.
- In the reply, give one line on what they're getting and one line on how to present it: "Open it, press **Present walkthrough**, use arrow keys."

## Updating an existing atlas

Re-run the scan, then the merge. Notes are keyed by path, so they survive. The merge report shows:

- new files with no summary: write notes for them
- notes for deleted or renamed files: they appear as "unknown file" errors, so remove or rename them

Update any flows or screens the change touched, then rebuild.

## Customising the viewer

The viewer is a normal Vite app in `assets/viewer`. Run `npm install && npm run dev` there to iterate; it reads `src/data/atlas.json`. The components are shadcn/ui (in `src/components/ui`) and all motion uses Framer Motion. Keep it a single-file build: no runtime network requests and no external CDNs.

## Rules

- Accuracy over coverage of prose. Every statement comes from code you read.
- Never read or embed secret values. The scanner skips real `.env*` files on purpose, and story.json `env` holds purposes only.
- Don't change the user's source code. Everything lives in `.atlas/`.
- Write for a smart non-author. Follow `references/writing-guide.md`.
