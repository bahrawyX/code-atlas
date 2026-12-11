#!/usr/bin/env python3
"""
capture_screens.py — optional: screenshot a RUNNING copy of the app and measure
where each UI region really is, so the atlas overlays line up with real pixels.

Spec file (JSON):
[
  {"id": "dashboard", "route": "/dashboard",
   "wait": "main",                       # optional selector to wait for
   "regions": [
     {"name": "Sidebar", "selector": "aside"},
     {"name": "Stats row", "selector": "[data-testid=stats]"},
     {"name": "Chart", "text": "Revenue"}  # or match by visible text
   ]}
]

Usage:
  python3 capture_screens.py http://localhost:3000 spec.json -o .atlas/screens \
      [--width 1440 --height 900] [--storage-state auth.json] [--full-page]

Writes <id>.png for each screen and boxes.json:
  {"dashboard": {"aspect": 1.6, "regions": {"Sidebar": [0, 0, 17.5, 100], ...}}}
Boxes are [x, y, w, h] in percent of the captured image — paste them into
story.json and set "screenshot": "screens/<id>.png" on the screen.

--storage-state lets you capture pages behind a login: sign in once with
Playwright codegen (`npx playwright codegen --save-storage=auth.json <url>`)
and pass the file here. Never put real passwords in the spec.
"""
import argparse
import asyncio
import json
import sys
from pathlib import Path


async def run(args):
    from playwright.async_api import async_playwright

    spec = json.loads(Path(args.spec).read_text())
    out = Path(args.out)
    out.mkdir(parents=True, exist_ok=True)
    boxes = {}
    async with async_playwright() as p:
        browser = await p.chromium.launch()
        ctx_kwargs = {"viewport": {"width": args.width, "height": args.height}, "device_scale_factor": 1}
        if args.storage_state:
            ctx_kwargs["storage_state"] = args.storage_state
        ctx = await browser.new_context(**ctx_kwargs)
        page = await ctx.new_page()
        for s in spec:
            url = args.base_url.rstrip("/") + s["route"] if not s["route"].startswith("http") else s["route"]
            try:
                await page.goto(url, wait_until="networkidle", timeout=30000)
            except Exception as e:  # noqa: BLE001
                print(f"✗ {s['id']}: could not load {url} ({e.__class__.__name__})")
                continue
            if s.get("wait"):
                try:
                    await page.wait_for_selector(s["wait"], timeout=10000)
                except Exception:
                    print(f"  ! {s['id']}: '{s['wait']}' never appeared")
            await page.wait_for_timeout(s.get("delay", 600))
            full = bool(args.full_page or s.get("fullPage"))
            doc_h = await page.evaluate("document.documentElement.scrollHeight") if full else args.height
            img_h = max(doc_h, args.height) if full else args.height
            await page.screenshot(path=str(out / f"{s['id']}.png"), full_page=full)
            regions = {}
            for r in s.get("regions", []):
                loc = page.locator(r["selector"]) if r.get("selector") else page.get_by_text(r["text"], exact=False)
                try:
                    bb = await loc.first.bounding_box(timeout=3000)
                except Exception:
                    bb = None
                if not bb:
                    print(f"  ! {s['id']}: region '{r['name']}' not found")
                    continue
                scroll_y = 0 if full else await page.evaluate("window.scrollY")
                x = max(0.0, bb["x"] / args.width * 100)
                y = max(0.0, (bb["y"] + scroll_y) / img_h * 100)
                w = min(100 - x, bb["width"] / args.width * 100)
                h = min(100 - y, bb["height"] / img_h * 100)
                regions[r["name"]] = [round(x, 1), round(y, 1), round(w, 1), round(h, 1)]
            boxes[s["id"]] = {"aspect": round(args.width / img_h, 3), "regions": regions}
            print(f"✓ {s['id']}: {url} → {s['id']}.png ({len(regions)} regions)")
        await browser.close()
    (out / "boxes.json").write_text(json.dumps(boxes, indent=1))
    print(f"boxes → {out/'boxes.json'}")


def main():
    for stream in (sys.stdout, sys.stderr):
        if hasattr(stream, "reconfigure"):
            stream.reconfigure(encoding="utf-8", errors="replace")
    ap = argparse.ArgumentParser()
    ap.add_argument("base_url")
    ap.add_argument("spec")
    ap.add_argument("-o", "--out", default=".atlas/screens")
    ap.add_argument("--width", type=int, default=1440)
    ap.add_argument("--height", type=int, default=900)
    ap.add_argument("--storage-state", default=None)
    ap.add_argument("--full-page", action="store_true")
    args = ap.parse_args()
    try:
        import playwright  # noqa: F401
    except ImportError:
        raise SystemExit("Playwright is not installed: pip install playwright && python -m playwright install chromium")
    asyncio.run(run(args))


if __name__ == "__main__":
    main()
