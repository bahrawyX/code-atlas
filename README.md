# Code Atlas

**Turn any app's codebase into one interactive HTML site that answers "which code makes this part of the app work?"**

Code Atlas is an agent skill. An AI coding agent reads your repository, writes a plain-English explanation of every file, maps each file to the screens, features, data flows and lifecycle it powers, and builds a single self-contained `code-atlas.html` you can open offline, email, or present to a team.

It is meant for:

- presenting an app you (or an AI agent) built to a manager or team
- onboarding a new developer onto an unfamiliar codebase
- documenting "which file does what" without writing docs by hand

[Example: the atlas of this repository](example/code-atlas.html) (download it and open it in any browser).

---

## What you get

One HTML file, about 1–2 MB, with no network requests. Data, fonts and screenshots are all inlined.

| View | What the reader sees |
|---|---|
| **Overview** | What the app is, the stack and what each piece is used for, the architecture layers with file and line counts, the core files to read first, and the run commands |
| **Screens** | Each page as a wireframe (or a real screenshot). Hover a region to see the files behind it, or hover a file to light up where it appears |
| **Features** | Each user-facing capability, followed through every layer: UI → logic → server → data |
| **Flows** | Animated step-by-step sequence diagrams (user → browser → UI → state → server → data → external), with play, pause and step controls |
| **Lifecycle** | The full cycle: setup, startup, every request, in the browser, background work, and shipping |
| **Files** | A searchable file tree. Every file has a summary, details, where it shows up in the app, an import graph, exports, routes, env vars and a key code excerpt |
| **Data & API** | Data models and their relations, every route, and environment variables (names and purposes only, never values) |
| **Glossary** | Framework terms and project-specific names |
| **Presenter mode** | A narrated walkthrough you drive with the arrow keys |

It also has ⌘K / Ctrl+K search over everything, light and dark themes, a shareable URL for every view (`#/flows/checkout?step=3`), and a layout that works on phones.

---

## How it works

Code Atlas splits the work between scripts, which collect the facts, and the agent, which explains them.

```
your-repo/
  .atlas/
    scan.json        1. scan_repo.py      files, layers, imports, exports, routes, env vars, stack
    notes/*.json     2. the agent         a summary of every file, plus details and a code excerpt for the important ones
    story.json       3. the agent         screens, regions, features, flows, lifecycle, data models, glossary, tour
    atlas.json       4. merge_atlas.py    joins 1–3, checks every reference, reports coverage
    code-atlas.html  5. build_viewer.sh   builds the viewer into one offline file
```

1. **Scan.** `scan_repo.py` walks the repo and records the mechanical facts. It covers files and line counts, a guessed kind and layer for each file (page, component, hook, API route, data access, config…), the import graph, exports, page and API routes, env var names, and the stack from `package.json` / `pyproject.toml`. It also splits the files into reading batches. It never reads real `.env` files.
2. **Explain.** The agent opens and reads each file, then writes `notes/<batch>.json`: what the file does for the user, how it works, how important it is, and which lines are worth showing.
3. **Tell the story.** The agent writes `story.json`: the screens and their regions, 4–10 features, 3–8 flows traced through real code paths, the lifecycle, the data models, a glossary and a 6–10 stop presenter tour.
4. **Merge and validate.** `merge_atlas.py` checks that every path, id, region box and code range is real, copies the excerpts from disk, and reports how many files are documented and linked. `--strict` fails on any broken reference.
5. **Build.** `build_viewer.sh` copies the viewer (React, shadcn/ui, Tailwind, Framer Motion) next to your atlas, installs its packages once, and builds one HTML file with `vite-plugin-singlefile`.

**The quality bar:** someone who has never opened the repo can present the app after reading the atlas. Every statement comes from code the agent actually read.

---

## Install

### As a skill in Claude Code

Copy the skill folder into your personal or project skills folder:

```bash
# personal, available in every project
git clone https://github.com/bahrawyX/code-atlas.git
cp -r code-atlas/skills/code-atlas ~/.claude/skills/

# or only for one project
cp -r code-atlas/skills/code-atlas <your-project>/.claude/skills/
```

On Windows (PowerShell):

```powershell
git clone https://github.com/bahrawyX/code-atlas.git
Copy-Item -Recurse code-atlas\skills\code-atlas "$HOME\.claude\skills\"
```

The repo also has a `.claude-plugin/plugin.json`, so it can be added to a plugin marketplace as a plugin named `code-atlas`.

### With another agent

The skill is plain Markdown plus scripts. Point any coding agent at `skills/code-atlas/SKILL.md` and ask it to follow the workflow.

### Requirements

- **Python 3.9+** for the scan and merge scripts (standard library only)
- **Node.js 18+** to build the viewer
- **Playwright** (optional), only for real screenshots with `capture_screens.py`

---

## Use it

Ask your agent in plain words, for example:

> Map my app with code atlas
>
> Explain which file does what in this repo
>
> Make a code walkthrough I can present to my team

The agent then follows `SKILL.md`: scan, orient, write notes for every file, write the story, merge until there are 0 errors, build, check the result in a browser, and hand you `code-atlas.html`.

**To present:** open the file, click **Present walkthrough**, and use the arrow keys.

### Running the scripts yourself

```bash
SKILL=skills/code-atlas

# 1. scan (writes .atlas/scan.json and prints a summary)
python3 $SKILL/scripts/scan_repo.py <repo> -o <repo>/.atlas/scan.json

# 2–3. write .atlas/notes/*.json and .atlas/story.json
#      (formats in references/schema.md, style in references/writing-guide.md)

# 4. merge and validate
python3 $SKILL/scripts/merge_atlas.py <repo>/.atlas --repo <repo> --strict

# 5. build one offline HTML file
bash $SKILL/scripts/build_viewer.sh <repo>/.atlas <repo>/.atlas/code-atlas.html
```

Useful options:

| Script | Option | Use |
|---|---|---|
| `scan_repo.py` | `--max-files N` | Cap very large repos (scan the app folder you care about in a monorepo) |
| `merge_atlas.py` | `--strict` | Fail on any broken file path, id, box or snippet |
| `capture_screens.py` | `--storage-state auth.json` | Screenshot pages behind a login, using a session file you create yourself |

### Real screenshots (optional)

If the app runs locally, `capture_screens.py` opens each route, takes a screenshot, and measures the real box of every region from CSS selectors you give it:

```bash
python3 $SKILL/scripts/capture_screens.py http://localhost:3000 spec.json -o <repo>/.atlas/screens
```

Copy the measured boxes from `screens/boxes.json` into `story.json` and set `"screenshot": "screens/<id>.png"`. Without screenshots, the Screens view draws clean wireframes from the region boxes.

---

## Updating an atlas

Notes are keyed by file path, so they survive re-scans. After the code changes:

1. Run the scan again, then the merge.
2. The merge report lists new files without a summary (write notes for them) and notes for deleted or renamed files (shown as "unknown file" errors; remove or rename them).
3. Update any flows or screens the change touched, then rebuild. Rebuilds take about 10 seconds.

Keeping `.atlas/notes/` and `.atlas/story.json` in git is fine and makes updates cheap. Ignore `.atlas/.viewer-build/`.

---

## Repository layout

```
.claude-plugin/plugin.json          plugin manifest (name + description)
skills/code-atlas/
  SKILL.md                          the workflow the agent follows
  references/schema.md              exact formats of notes/*.json and story.json
  references/writing-guide.md       how to write summaries, screens, flows, lifecycle and the tour
  scripts/scan_repo.py              mechanical scan of the repo
  scripts/merge_atlas.py            join, validate and report coverage
  scripts/build_viewer.sh           build the viewer into one HTML file
  scripts/capture_screens.py        optional screenshots and region measurements
  assets/viewer/                    the viewer app (Vite + React + TypeScript + shadcn/ui + Framer Motion)
example/code-atlas.html             the atlas of this repository, built with the skill itself
```

### Customising the viewer

`assets/viewer` is a normal Vite app that reads `src/data/atlas.json` (a sample is included):

```bash
cd skills/code-atlas/assets/viewer
npm install
npm run dev
```

The components are shadcn/ui in `src/components/ui`, and all motion uses Framer Motion. Keep it a single-file build: no runtime network requests and no external CDNs.

---

## Rules the skill follows

- **Accuracy over prose.** Every statement comes from code that was read; merge rejects invented paths.
- **No secrets.** Real `.env*` files are never read; env vars appear with names and purposes only.
- **Your code is not touched.** Everything is written inside `.atlas/`.
- **Written for a smart non-author:** plain words first, the effect before the mechanism, and UI elements named exactly as they appear.

---

## Troubleshooting

| Problem | Fix |
|---|---|
| `UnicodeEncodeError` when a script prints on Windows | Fixed in this version (the scripts switch their output to UTF-8). On older copies, set `PYTHONIOENCODING=utf-8` |
| `build_viewer.sh` with a relative output path wrote the file inside `.viewer-build` | Fixed in this version (relative paths are resolved before building). On older copies, pass an absolute path |
| `bash` not found on Windows | Run the build from Git Bash or WSL |
| The page opens blank from `file://` with a `#/…` link | Open the file without the hash first, or serve the folder with any static server |
| Region labels sit in the wrong place | Re-check the boxes in `story.json` (`[x, y, w, h]` in % of the screen), or use `capture_screens.py` for measured boxes |

---

## License

[MIT](LICENSE)
