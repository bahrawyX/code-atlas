#!/usr/bin/env python3
"""
merge_atlas.py — combine the mechanical scan with the agent's written understanding
into the single atlas.json that the viewer renders.

Inputs (all inside the atlas work dir, default <repo>/.atlas):
  scan.json            produced by scan_repo.py
  notes/*.json         per-file explanations, any number of files:
                         {"files": {"<path>": {"summary": "...", ...}}}
  story.json           the app-level narrative: meta, screens, features, flows,
                         lifecycle, dataModels, env, glossary, tour
  screens/*.png|jpg    optional screenshots referenced from story.json

Output:
  atlas.json           everything joined, cross-linked and validated

Usage:
  python3 merge_atlas.py <atlas_dir> [--repo <repo_dir>] [--strict]

The script prints a coverage report. Errors (broken references) make it exit
non-zero when --strict is passed; fix them and re-run.
"""
from __future__ import annotations

import argparse
import json
import re
import sys
from collections import defaultdict
from datetime import datetime, timezone
from pathlib import Path, PurePosixPath

DEFAULT_LAYERS = [
    {"id": "ui", "name": "Interface", "description": "Pages, layouts, components and styles — everything the user sees.", "color": "#60a5fa"},
    {"id": "state", "name": "Client logic", "description": "Hooks, stores, context and client services that hold state and talk to the backend.", "color": "#a78bfa"},
    {"id": "shared", "name": "Shared", "description": "Utilities, types and constants used on both sides.", "color": "#94a3b8"},
    {"id": "server", "name": "Server", "description": "API routes, server actions, middleware and backend handlers.", "color": "#34d399"},
    {"id": "data", "name": "Data", "description": "Database schema, models, migrations and data-access code.", "color": "#fbbf24"},
    {"id": "infra", "name": "Infrastructure", "description": "Config, build tooling, CI, deployment and docs.", "color": "#f472b6"},
    {"id": "test", "name": "Tests", "description": "Automated tests that check the app keeps working.", "color": "#fb923c"},
]

VIEWS = {"overview", "screens", "features", "flows", "lifecycle", "files", "data", "glossary"}


def slug(s: str) -> str:
    return re.sub(r"[^a-z0-9]+", "-", s.lower()).strip("-") or "item"


def load(path: Path, default=None):
    if not path.exists():
        return default
    try:
        return json.loads(path.read_text(encoding="utf-8"))
    except json.JSONDecodeError as e:
        sys.exit(f"✗ {path} is not valid JSON: {e}")


class Ctx:
    def __init__(self, paths: set[str]):
        self.paths = paths
        self.errors: list[str] = []
        self.warnings: list[str] = []
        self.by_suffix = defaultdict(list)
        for p in paths:
            parts = PurePosixPath(p).parts
            for i in range(len(parts)):
                self.by_suffix["/".join(parts[i:])].append(p)

    def fix_path(self, p: str, where: str) -> str | None:
        if not isinstance(p, str):
            self.errors.append(f"{where}: file reference is not a string: {p!r}")
            return None
        q = p.strip()
        while q.startswith("./"):
            q = q[2:]
        q = q.lstrip("/")
        if q in self.paths:
            return q
        cands = self.by_suffix.get(q, [])
        if len(cands) == 1:
            self.warnings.append(f"{where}: '{p}' auto-corrected to '{cands[0]}'")
            return cands[0]
        if len(cands) > 1:
            self.errors.append(f"{where}: '{p}' is ambiguous ({', '.join(cands[:4])})")
            return None
        self.errors.append(f"{where}: unknown file '{p}'")
        return None

    def fix_paths(self, ps, where: str) -> list[str]:
        out = []
        for p in ps or []:
            q = self.fix_path(p, where)
            if q and q not in out:
                out.append(q)
        return out


def main():
    for stream in (sys.stdout, sys.stderr):
        if hasattr(stream, "reconfigure"):
            stream.reconfigure(encoding="utf-8", errors="replace")
    ap = argparse.ArgumentParser()
    ap.add_argument("atlas_dir")
    ap.add_argument("--repo", default=None, help="repo root (defaults to scan.json root)")
    ap.add_argument("--strict", action="store_true")
    ap.add_argument("-o", "--out", default=None)
    args = ap.parse_args()

    adir = Path(args.atlas_dir).resolve()
    scan = load(adir / "scan.json")
    if not scan:
        sys.exit(f"✗ {adir/'scan.json'} missing — run scan_repo.py first")
    repo = Path(args.repo).resolve() if args.repo else Path(scan["root"])
    story = load(adir / "story.json", {}) or {}

    # ---- notes ----
    notes: dict[str, dict] = {}
    ndir = adir / "notes"
    paths = {f["path"] for f in scan["files"]}
    ctx = Ctx(paths)
    if ndir.is_dir():
        for nf in sorted(ndir.glob("*.json")):
            data = load(nf, {}) or {}
            for p, n in (data.get("files") or {}).items():
                q = ctx.fix_path(p, f"notes/{nf.name}")
                if not q:
                    continue
                if isinstance(n, str):
                    n = {"summary": n}
                notes.setdefault(q, {}).update(n)

    layers = story.get("layers") or DEFAULT_LAYERS
    layer_ids = {l["id"] for l in layers}
    default_colors = {l["id"]: l["color"] for l in DEFAULT_LAYERS}
    for l in layers:
        l.setdefault("color", default_colors.get(l["id"], "#94a3b8"))
        l.setdefault("description", "")

    # ---- files ----
    files = []
    fidx = {}
    for f in scan["files"]:
        n = notes.get(f["path"], {})
        layer = n.get("layer") or f["layer"]
        if layer not in layer_ids:
            ctx.warnings.append(f"{f['path']}: layer '{layer}' not in layers; using 'shared'")
            layer = "shared" if "shared" in layer_ids else layers[0]["id"]
        exp_notes = n.get("exports") or {}
        exports = []
        for e in f.get("exports", []):
            item = dict(e)
            if isinstance(exp_notes, dict) and e["name"] in exp_notes:
                item["description"] = exp_notes[e["name"]]
            exports.append(item)
        entry = {
            "path": f["path"],
            "name": PurePosixPath(f["path"]).name,
            "dir": "" if str(PurePosixPath(f["path"]).parent) == "." else str(PurePosixPath(f["path"]).parent),
            "lang": f["lang"], "loc": f["loc"],
            "kind": n.get("kind") or f["kind"], "layer": layer,
            "summary": n.get("summary", ""), "details": n.get("details", ""),
            "importance": int(n.get("importance", 1) or 1),
            "tags": n.get("tags", []),
            "exports": exports,
            "imports": f.get("imports", []), "importedBy": f.get("importedBy", []),
            "packages": f.get("packages", []),
            "routes": f.get("routes", []), "env": f.get("env", []),
            "calls": f.get("calls", []),
            "directives": f.get("directives", []),
            "generated": bool(f.get("generated")),
            "screens": [], "features": [], "flows": [], "lifecycle": [],
        }
        snip = n.get("snippet")
        if snip:
            if isinstance(snip, list) and len(snip) == 2:
                snip = {"start": snip[0], "end": snip[1]}
            if isinstance(snip, dict) and "start" in snip:
                try:
                    lines = (repo / f["path"]).read_text(encoding="utf-8", errors="ignore").splitlines()
                    s, e = max(1, int(snip["start"])), int(snip.get("end", snip["start"] + 20))
                    e = min(len(lines), max(s, e), s + 44)
                    code = "\n".join(lines[s - 1:e])
                    entry["snippet"] = {"start": s, "end": e, "code": code, "caption": snip.get("caption", "")}
                except Exception as ex:
                    ctx.warnings.append(f"{f['path']}: could not read snippet ({ex})")
        files.append(entry)
        fidx[f["path"]] = entry

    # ---- screens ----
    screens = []
    seen_ids = set()
    shots_dir = adir / "screens"
    for i, s in enumerate(story.get("screens", [])):
        sid = s.get("id") or slug(s.get("name", f"screen-{i}"))
        if sid in seen_ids:
            ctx.errors.append(f"screen id '{sid}' is duplicated")
        seen_ids.add(sid)
        where = f"screens[{sid}]"
        regions = []
        for j, r in enumerate(s.get("regions", [])):
            box = r.get("box") or [0, 0, 100, 10]
            if not (isinstance(box, list) and len(box) == 4 and all(isinstance(v, (int, float)) for v in box)):
                ctx.errors.append(f"{where}.regions[{j}]: box must be [x, y, w, h] in percent")
                box = [0, 0, 100, 10]
            x, y, w, h = box
            if x < 0 or y < 0 or w <= 0 or h <= 0 or x + w > 100.5 or y + h > 100.5:
                ctx.warnings.append(f"{where}.regions[{j}] '{r.get('name')}': box {box} falls outside 0–100")
            regions.append({
                "id": r.get("id") or slug(r.get("name", f"region-{j}")),
                "name": r.get("name", f"Region {j+1}"),
                "description": r.get("description", ""),
                "files": ctx.fix_paths(r.get("files"), f"{where}.regions[{j}]"),
                "box": box,
            })
        shot = s.get("screenshot")
        if shot:
            sp = (adir / shot) if not Path(shot).is_absolute() else Path(shot)
            if not sp.exists():
                ctx.warnings.append(f"{where}: screenshot '{shot}' not found; falling back to wireframe")
                shot = None
            else:
                shot = sp.name
        sc = {
            "id": sid, "name": s.get("name", sid), "route": s.get("route", ""),
            "description": s.get("description", ""), "purpose": s.get("purpose", ""),
            "files": ctx.fix_paths(s.get("files"), where),
            "regions": regions, "screenshot": shot,
            "states": s.get("states", []),
            "aspect": s.get("aspect", 16 / 10),
        }
        all_files = set(sc["files"]) | {p for r in regions for p in r["files"]}
        sc["files"] = sorted(all_files, key=lambda p: (-fidx[p]["importance"], p)) if all_files else []
        for p in all_files:
            fidx[p]["screens"].append(sid)
        screens.append(sc)
    screen_ids = {s["id"] for s in screens}

    # ---- flows ----
    flows = []
    for i, fl in enumerate(story.get("flows", [])):
        fid = fl.get("id") or slug(fl.get("name", f"flow-{i}"))
        where = f"flows[{fid}]"
        steps = []
        for j, st in enumerate(fl.get("steps", [])):
            fp = ctx.fix_path(st.get("file"), f"{where}.steps[{j}]") if st.get("file") else None
            lane = st.get("lane") or (fidx[fp]["layer"] if fp else "external")
            steps.append({
                "title": st.get("title", f"Step {j+1}"),
                "description": st.get("description", ""),
                "file": fp, "symbol": st.get("symbol", ""), "lane": lane,
                "data": st.get("data", ""),
            })
            if fp and fid not in fidx[fp]["flows"]:
                fidx[fp]["flows"].append(fid)
        if fl.get("screen") and fl["screen"] not in screen_ids:
            ctx.errors.append(f"{where}: unknown screen '{fl['screen']}'")
        flows.append({
            "id": fid, "name": fl.get("name", fid), "description": fl.get("description", ""),
            "trigger": fl.get("trigger", ""), "screen": fl.get("screen"),
            "outcome": fl.get("outcome", ""), "steps": steps,
        })
    flow_ids = {f["id"] for f in flows}

    # ---- features ----
    features = []
    for i, ft in enumerate(story.get("features", [])):
        fid = ft.get("id") or slug(ft.get("name", f"feature-{i}"))
        where = f"features[{fid}]"
        fps = ctx.fix_paths(ft.get("files"), where)
        for sid in ft.get("screens", []):
            if sid not in screen_ids:
                ctx.errors.append(f"{where}: unknown screen '{sid}'")
        for flid in ft.get("flows", []):
            if flid not in flow_ids:
                ctx.errors.append(f"{where}: unknown flow '{flid}'")
        # pull files from linked flows so the feature view is complete
        for flid in ft.get("flows", []):
            for fl in flows:
                if fl["id"] == flid:
                    for st in fl["steps"]:
                        if st["file"] and st["file"] not in fps:
                            fps.append(st["file"])
        for p in fps:
            fidx[p]["features"].append(fid)
        features.append({
            "id": fid, "name": ft.get("name", fid), "description": ft.get("description", ""),
            "userStory": ft.get("userStory", ""), "icon": ft.get("icon", ""),
            "screens": [s for s in ft.get("screens", []) if s in screen_ids],
            "flows": [f for f in ft.get("flows", []) if f in flow_ids],
            "files": fps,
        })
    for fl in flows:
        fl["features"] = [ft["id"] for ft in features if fl["id"] in ft["flows"]]

    # ---- lifecycle ----
    lifecycle = []
    for i, st in enumerate(story.get("lifecycle", [])):
        lid = st.get("id") or slug(st.get("title", f"stage-{i}"))
        fps = ctx.fix_paths(st.get("files"), f"lifecycle[{lid}]")
        for p in fps:
            fidx[p]["lifecycle"].append(lid)
        lifecycle.append({"id": lid, "title": st.get("title", lid), "description": st.get("description", ""),
                          "detail": st.get("detail", ""), "phase": st.get("phase", ""), "files": fps})

    # ---- data models ----
    models = []
    for i, m in enumerate(story.get("dataModels", [])):
        mid = m.get("id") or slug(m.get("name", f"model-{i}"))
        fp = ctx.fix_path(m["file"], f"dataModels[{mid}]") if m.get("file") else None
        models.append({"id": mid, "name": m.get("name", mid), "description": m.get("description", ""),
                       "file": fp, "fields": m.get("fields", []), "relations": m.get("relations", []),
                       "usedBy": ctx.fix_paths(m.get("usedBy"), f"dataModels[{mid}].usedBy")})
    model_ids = {m["id"] for m in models}
    for m in models:
        for r in m["relations"]:
            if r.get("to") not in model_ids:
                ctx.warnings.append(f"dataModels[{m['id']}]: relation to unknown model '{r.get('to')}'")

    # ---- env ----
    env_purpose = story.get("env") or {}
    env = []
    for name in sorted(set(scan.get("env", {})) | set(env_purpose)):
        env.append({
            "name": name, "purpose": env_purpose.get(name, ""),
            "files": scan.get("env", {}).get(name, []),
            "public": bool(re.match(r"^(NEXT_PUBLIC_|VITE_|PUBLIC_|EXPO_PUBLIC_|REACT_APP_|NUXT_PUBLIC_)", name)),
        })

    # ---- tour ----
    tour = []
    for i, t in enumerate(story.get("tour", [])):
        tgt = t.get("target") or {"view": "overview"}
        view, tid = tgt.get("view", "overview"), tgt.get("id")
        if view not in VIEWS:
            ctx.errors.append(f"tour[{i}]: unknown view '{view}'")
        valid = {"screens": screen_ids, "features": {f["id"] for f in features}, "flows": flow_ids,
                 "lifecycle": {l["id"] for l in lifecycle}, "data": model_ids}
        if tid and view in valid and tid not in valid[view]:
            ctx.errors.append(f"tour[{i}]: unknown {view} id '{tid}'")
        if view == "files" and tid:
            tid = ctx.fix_path(tid, f"tour[{i}]")
        tour.append({"title": t.get("title", f"Stop {i+1}"), "narration": t.get("narration", ""),
                     "target": {"view": view, **({"id": tid} if tid else {})}})

    # ---- layers with counts ----
    for l in layers:
        l["count"] = sum(1 for f in files if f["layer"] == l["id"])
        l["loc"] = sum(f["loc"] for f in files if f["layer"] == l["id"])

    # ---- coverage ----
    documented = [f for f in files if f["summary"]]
    for f in files:
        f["documented"] = bool(f["summary"])
    referenced = {p for f in files for p in ([f["path"]] if (f["screens"] or f["features"] or f["flows"] or f["lifecycle"]) else [])}
    core_layers = {"ui", "state", "server", "data"}
    unlinked = [f["path"] for f in files if f["path"] not in referenced and f["layer"] in core_layers and f["kind"] not in ("ui-primitive", "style") and f["loc"] > 3]
    coverage = {
        "files": len(files), "documented": len(documented),
        "documentedPct": round(100 * len(documented) / max(1, len(files)), 1),
        "linked": len(referenced), "linkedPct": round(100 * len(referenced) / max(1, len(files)), 1),
        "undocumented": [f["path"] for f in files if not f["summary"]],
        "unlinkedCore": unlinked,
    }

    meta_in = story.get("meta", {})
    atlas = {
        "version": 1,
        "meta": {
            "name": meta_in.get("name") or scan["repoName"],
            "tagline": meta_in.get("tagline", ""),
            "summary": meta_in.get("summary", ""),
            "audience": meta_in.get("audience", ""),
            "howToRun": meta_in.get("howToRun", []),
            "architecture": meta_in.get("architecture", ""),
            "repoName": scan["repoName"],
            "generatedAt": datetime.now(timezone.utc).isoformat(timespec="seconds"),
            "stats": scan["stats"],
            "stack": [{**s, "role": (meta_in.get("stackRoles") or {}).get(s["name"], s.get("role", ""))} for s in scan["stack"]],
            "scripts": scan.get("scripts", {}),
        },
        "layers": layers,
        "files": files,
        "screens": screens,
        "features": features,
        "flows": flows,
        "lifecycle": lifecycle,
        "dataModels": models,
        "env": env,
        "routes": scan.get("routes", []),
        "glossary": story.get("glossary", []),
        "tour": tour,
        "coverage": {k: v for k, v in coverage.items() if k not in ("undocumented", "unlinkedCore")},
    }

    out = Path(args.out) if args.out else adir / "atlas.json"
    out.write_text(json.dumps(atlas, ensure_ascii=False, indent=1), encoding="utf-8")

    # ---- report ----
    print(f"Atlas written → {out}  ({out.stat().st_size/1024:.0f} KB)")
    print(f"  files documented : {coverage['documented']}/{coverage['files']} ({coverage['documentedPct']}%)")
    print(f"  files linked to a screen/feature/flow/lifecycle: {coverage['linked']} ({coverage['linkedPct']}%)")
    print(f"  screens={len(screens)} features={len(features)} flows={len(flows)} lifecycle={len(lifecycle)} models={len(models)} env={len(env)} tour={len(tour)}")
    if coverage["undocumented"]:
        print(f"  ⚠ {len(coverage['undocumented'])} files without a summary:")
        for p in coverage["undocumented"][:40]:
            print(f"      {p}")
        if len(coverage["undocumented"]) > 40:
            print(f"      … and {len(coverage['undocumented'])-40} more")
    if unlinked:
        print(f"  ⚠ {len(unlinked)} core files not linked to any screen/feature/flow/lifecycle stage:")
        for p in unlinked[:30]:
            print(f"      {p}")
    for w in ctx.warnings[:40]:
        print(f"  · {w}")
    if ctx.errors:
        print(f"  ✗ {len(ctx.errors)} errors:")
        for e in ctx.errors[:60]:
            print(f"      {e}")
        if args.strict:
            sys.exit(1)
    else:
        print("  ✓ no broken references")


if __name__ == "__main__":
    main()
