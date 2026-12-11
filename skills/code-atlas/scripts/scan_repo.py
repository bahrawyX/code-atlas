#!/usr/bin/env python3
"""
scan_repo.py — deterministic first pass over a codebase for Code Atlas.

It does NOT try to understand the code. It collects the facts that are cheap
and reliable to compute mechanically, so the agent can spend its reading time on
meaning instead of bookkeeping:

  * every source file (respects .gitignore when the repo is a git repo)
  * lines of code, language, a guessed `kind` and `layer`
  * resolved local imports (relative paths + tsconfig/jsconfig path aliases)
  * external packages each file imports
  * exported symbols
  * routes (Next.js app/pages router, React Router, SvelteKit, Remix,
    Express/Hono/Fastify, FastAPI/Flask/Django urls)
  * environment variables and where they are read
  * stack detection from package.json / requirements / pyproject
  * hub files (most imported), entry points, suggested reading batches

Usage:
    python3 scan_repo.py <repo_dir> [-o .atlas/scan.json] [--max-files 4000]

Prints a compact human summary to stdout and writes the full JSON.
"""
from __future__ import annotations

import argparse
import json
import os
import re
import subprocess
import sys
from collections import Counter, defaultdict
from datetime import datetime, timezone
from pathlib import Path, PurePosixPath

# --------------------------------------------------------------------------
# Configuration
# --------------------------------------------------------------------------

IGNORE_DIRS = {
    "node_modules", ".git", ".next", ".nuxt", ".svelte-kit", ".output", "dist",
    "build", "out", ".turbo", ".vercel", ".netlify", "coverage", ".cache",
    "__pycache__", ".venv", "venv", "env", ".mypy_cache", ".pytest_cache",
    ".atlas", ".idea", ".vscode", "target", "vendor", ".expo", ".gradle",
    "Pods", ".parcel-cache", "storybook-static", ".wrangler", ".claude",
}

SOURCE_EXT = {
    ".ts": "typescript", ".tsx": "typescript", ".js": "javascript",
    ".jsx": "javascript", ".mjs": "javascript", ".cjs": "javascript",
    ".mts": "typescript", ".cts": "typescript",
    ".vue": "vue", ".svelte": "svelte", ".astro": "astro",
    ".py": "python", ".go": "go", ".rb": "ruby", ".java": "java",
    ".kt": "kotlin", ".rs": "rust", ".php": "php", ".cs": "csharp",
    ".swift": "swift", ".dart": "dart",
    ".sql": "sql", ".prisma": "prisma", ".graphql": "graphql", ".gql": "graphql",
    ".css": "css", ".scss": "scss", ".sass": "scss", ".less": "less",
    ".html": "html", ".md": "markdown", ".mdx": "mdx",
    ".sh": "shell", ".yml": "yaml", ".yaml": "yaml", ".toml": "toml",
    ".json": "json",
}

# json/yaml/md are only kept when they look like config/docs worth explaining
CONFIG_NAME_HINTS = re.compile(
    r"(^package\.json$|^tsconfig.*\.json$|^jsconfig\.json$|^components\.json$|"
    r"^vercel\.json$|^netlify\.toml$|^turbo\.json$|^nx\.json$|^app\.json$|"
    r"^eas\.json$|^firebase\.json$|^manifest\.json$|^docker-compose.*\.ya?ml$|"
    r"^pyproject\.toml$|^Cargo\.toml$|^wrangler\.toml$|^fly\.toml$|"
    r"^supabase/config\.toml$|^README\.md$|^CLAUDE\.md$|^AGENTS\.md$|"
    r"^openapi\.(json|ya?ml)$|^\.github/workflows/.*\.ya?ml$|^\.gitlab-ci\.yml$|"
    r"^pnpm-workspace\.yaml$|^schema\.json$)",
    re.I,
)

SPECIAL_FILES = {
    "Dockerfile": "docker", "Makefile": "make", "Procfile": "procfile",
    ".env.example": "env", ".env.sample": "env", ".env.local.example": "env",
    "middleware.ts": "typescript", "middleware.js": "javascript",
}

SKIP_FILE_RE = re.compile(
    r"(\.min\.(js|css)$|\.map$|(^|/)(package-lock\.json|yarn\.lock|pnpm-lock\.yaml|"
    r"bun\.lockb|poetry\.lock|Cargo\.lock|composer\.lock|Gemfile\.lock)$|"
    r"\.d\.ts\.map$|(^|/)next-env\.d\.ts$|\.snap$)"
)

MAX_BYTES = 400_000

KNOWN_DEPS = {
    # frameworks
    "next": ("Next.js", "framework"), "react": ("React", "ui"),
    "react-dom": None, "vue": ("Vue", "ui"), "nuxt": ("Nuxt", "framework"),
    "svelte": ("Svelte", "ui"), "@sveltejs/kit": ("SvelteKit", "framework"),
    "@remix-run/react": ("Remix", "framework"), "astro": ("Astro", "framework"),
    "solid-js": ("Solid", "ui"), "@angular/core": ("Angular", "framework"),
    "react-native": ("React Native", "framework"), "expo": ("Expo", "framework"),
    "vite": ("Vite", "build"), "@tanstack/react-start": ("TanStack Start", "framework"),
    "electron": ("Electron", "framework"),
    # routing / state / data fetching
    "react-router": ("React Router", "routing"), "react-router-dom": ("React Router", "routing"),
    "@tanstack/react-router": ("TanStack Router", "routing"),
    "@tanstack/react-query": ("TanStack Query", "data-fetching"),
    "swr": ("SWR", "data-fetching"), "@trpc/server": ("tRPC", "api"),
    "@trpc/client": None, "@apollo/client": ("Apollo Client", "data-fetching"),
    "graphql": ("GraphQL", "api"), "axios": ("Axios", "data-fetching"),
    "zustand": ("Zustand", "state"), "redux": ("Redux", "state"),
    "@reduxjs/toolkit": ("Redux Toolkit", "state"), "jotai": ("Jotai", "state"),
    "recoil": ("Recoil", "state"), "mobx": ("MobX", "state"), "pinia": ("Pinia", "state"),
    "xstate": ("XState", "state"), "valtio": ("Valtio", "state"),
    # ui
    "tailwindcss": ("Tailwind CSS", "styling"), "@radix-ui/react-slot": ("shadcn/ui · Radix", "ui-kit"),
    "@mui/material": ("Material UI", "ui-kit"), "@chakra-ui/react": ("Chakra UI", "ui-kit"),
    "antd": ("Ant Design", "ui-kit"), "@mantine/core": ("Mantine", "ui-kit"),
    "framer-motion": ("Framer Motion", "animation"), "motion": ("Motion", "animation"),
    "gsap": ("GSAP", "animation"), "three": ("Three.js", "3d"),
    "@react-three/fiber": ("React Three Fiber", "3d"), "lucide-react": ("Lucide icons", "icons"),
    "styled-components": ("styled-components", "styling"), "@emotion/react": ("Emotion", "styling"),
    "recharts": ("Recharts", "charts"), "chart.js": ("Chart.js", "charts"), "d3": ("D3", "charts"),
    "reactflow": ("React Flow", "diagram"), "@xyflow/react": ("React Flow", "diagram"),
    "react-hook-form": ("React Hook Form", "forms"), "zod": ("Zod", "validation"),
    "yup": ("Yup", "validation"), "@tiptap/react": ("Tiptap", "editor"),
    "monaco-editor": ("Monaco", "editor"), "@monaco-editor/react": ("Monaco", "editor"),
    # backend
    "express": ("Express", "server"), "fastify": ("Fastify", "server"), "hono": ("Hono", "server"),
    "@nestjs/core": ("NestJS", "server"), "koa": ("Koa", "server"),
    "socket.io": ("Socket.IO", "realtime"), "ws": ("ws (WebSockets)", "realtime"),
    "@liveblocks/client": ("Liveblocks", "realtime"), "pusher": ("Pusher", "realtime"),
    "ably": ("Ably", "realtime"), "livekit-client": ("LiveKit", "realtime"),
    "colyseus": ("Colyseus", "realtime"), "partykit": ("PartyKit", "realtime"),
    "bullmq": ("BullMQ", "jobs"), "inngest": ("Inngest", "jobs"), "@trigger.dev/sdk": ("Trigger.dev", "jobs"),
    # data
    "prisma": ("Prisma", "database"), "@prisma/client": ("Prisma", "database"),
    "drizzle-orm": ("Drizzle ORM", "database"), "mongoose": ("Mongoose", "database"),
    "typeorm": ("TypeORM", "database"), "sequelize": ("Sequelize", "database"),
    "kysely": ("Kysely", "database"), "pg": ("node-postgres", "database"),
    "mysql2": ("MySQL", "database"), "better-sqlite3": ("SQLite", "database"),
    "@supabase/supabase-js": ("Supabase", "backend-service"), "firebase": ("Firebase", "backend-service"),
    "convex": ("Convex", "backend-service"), "@neondatabase/serverless": ("Neon", "database"),
    "@upstash/redis": ("Upstash Redis", "cache"), "ioredis": ("Redis", "cache"), "redis": ("Redis", "cache"),
    "meilisearch": ("Meilisearch", "search"), "@elastic/elasticsearch": ("Elasticsearch", "search"),
    # auth / payments / ai / infra
    "next-auth": ("NextAuth / Auth.js", "auth"), "@auth/core": ("Auth.js", "auth"),
    "@clerk/nextjs": ("Clerk", "auth"), "@clerk/clerk-react": ("Clerk", "auth"),
    "lucia": ("Lucia", "auth"), "better-auth": ("Better Auth", "auth"),
    "jsonwebtoken": ("JWT", "auth"), "bcrypt": ("bcrypt", "auth"), "bcryptjs": ("bcrypt", "auth"),
    "stripe": ("Stripe", "payments"), "@stripe/stripe-js": ("Stripe", "payments"),
    "@lemonsqueezy/lemonsqueezy.js": ("Lemon Squeezy", "payments"),
    "openai": ("OpenAI SDK", "ai"), "@anthropic-ai/sdk": ("Anthropic SDK", "ai"),
    "ai": ("Vercel AI SDK", "ai"), "@ai-sdk/openai": None, "langchain": ("LangChain", "ai"),
    "@google/generative-ai": ("Gemini SDK", "ai"), "@google/genai": ("Gemini SDK", "ai"),
    "resend": ("Resend", "email"), "nodemailer": ("Nodemailer", "email"),
    "@aws-sdk/client-s3": ("AWS S3", "storage"), "uploadthing": ("UploadThing", "storage"),
    "@vercel/blob": ("Vercel Blob", "storage"), "cloudinary": ("Cloudinary", "storage"),
    "posthog-js": ("PostHog", "analytics"), "@sentry/nextjs": ("Sentry", "monitoring"),
    "@sentry/react": ("Sentry", "monitoring"),
    # testing
    "vitest": ("Vitest", "testing"), "jest": ("Jest", "testing"),
    "@playwright/test": ("Playwright", "testing"), "cypress": ("Cypress", "testing"),
    "storybook": ("Storybook", "tooling"), "typescript": ("TypeScript", "language"),
    "eslint": None, "prettier": None,
}

PY_KNOWN = {
    "fastapi": ("FastAPI", "server"), "flask": ("Flask", "server"), "django": ("Django", "framework"),
    "sqlalchemy": ("SQLAlchemy", "database"), "pydantic": ("Pydantic", "validation"),
    "celery": ("Celery", "jobs"), "openai": ("OpenAI SDK", "ai"), "anthropic": ("Anthropic SDK", "ai"),
    "langchain": ("LangChain", "ai"), "pytest": ("pytest", "testing"), "uvicorn": ("Uvicorn", "server"),
    "alembic": ("Alembic", "database"), "redis": ("Redis", "cache"), "psycopg2": ("Postgres", "database"),
    "psycopg": ("Postgres", "database"), "boto3": ("AWS SDK", "infra"), "streamlit": ("Streamlit", "framework"),
}

# --------------------------------------------------------------------------
# Helpers
# --------------------------------------------------------------------------


def posix(p: Path | str) -> str:
    return str(p).replace(os.sep, "/")


def strip_jsonc(text: str) -> str:
    """Remove // and /* */ comments and trailing commas from JSONC, string-aware."""
    out, i, n = [], 0, len(text)
    in_str = False
    while i < n:
        c = text[i]
        if in_str:
            out.append(c)
            if c == "\\" and i + 1 < n:
                out.append(text[i + 1]); i += 2; continue
            if c == '"':
                in_str = False
            i += 1; continue
        if c == '"':
            in_str = True; out.append(c); i += 1; continue
        if c == "/" and i + 1 < n and text[i + 1] == "/":
            while i < n and text[i] != "\n":
                i += 1
            continue
        if c == "/" and i + 1 < n and text[i + 1] == "*":
            i += 2
            while i + 1 < n and not (text[i] == "*" and text[i + 1] == "/"):
                i += 1
            i += 2; continue
        out.append(c); i += 1
    s = "".join(out)
    return re.sub(r",(\s*[}\]])", r"\1", s)


def load_jsonc(path: Path) -> dict:
    try:
        return json.loads(strip_jsonc(path.read_text(encoding="utf-8", errors="ignore")))
    except Exception:
        return {}


def list_files(root: Path) -> list[str]:
    """Prefer git (respects .gitignore); fall back to a filtered walk."""
    try:
        res = subprocess.run(
            ["git", "-C", str(root), "ls-files", "--cached", "--others", "--exclude-standard"],
            capture_output=True, text=True, timeout=60,
        )
        if res.returncode == 0 and res.stdout.strip():
            files = []
            for line in res.stdout.splitlines():
                parts = PurePosixPath(line).parts
                if any(p in IGNORE_DIRS for p in parts[:-1]):
                    continue
                if (root / line).is_file():
                    files.append(line)
            return files
    except Exception:
        pass
    files = []
    for dirpath, dirnames, filenames in os.walk(root):
        dirnames[:] = [d for d in dirnames if d not in IGNORE_DIRS and not d.startswith(".") or d in (".github",)]
        for f in filenames:
            rel = posix(Path(dirpath, f).relative_to(root))
            files.append(rel)
    return files


def keep_file(rel: str) -> str | None:
    """Return language if the file should be part of the atlas, else None."""
    if SKIP_FILE_RE.search(rel):
        return None
    name = PurePosixPath(rel).name
    if name in SPECIAL_FILES:
        return SPECIAL_FILES[name]
    if name.startswith(".env") and name not in SPECIAL_FILES:
        return None  # never read real env files
    ext = PurePosixPath(rel).suffix.lower()
    if rel.endswith(".d.ts"):
        return "typescript"
    lang = SOURCE_EXT.get(ext)
    if not lang:
        return None
    if lang in ("json", "yaml", "toml", "markdown"):
        if CONFIG_NAME_HINTS.search(rel) or CONFIG_NAME_HINTS.search(name):
            return lang
        # markdown docs folders are useful context but not code
        if lang == "markdown" and rel.lower().startswith(("docs/", "doc/")):
            return lang
        if lang == "yaml" and "/workflows/" in rel:
            return lang
        return None
    if lang == "html" and not (name == "index.html" or "templates/" in rel):
        return None
    return lang


# --------------------------------------------------------------------------
# Classification
# --------------------------------------------------------------------------

ROOT_CONFIG_RE = re.compile(
    r"^(next|vite|vitest|jest|tailwind|postcss|eslint|prettier|babel|webpack|rollup|"
    r"svelte|astro|nuxt|remix|playwright|cypress|drizzle|tsup|turbo|metro|app|"
    r"react-router|electron\.vite|electron-builder|commitlint|lint-staged|knip|"
    r"sentry\.(client|server|edge))\.config\.(js|cjs|mjs|ts|mts|json)$|^\.eslintrc",
    re.I,
)


def classify(rel: str, lang: str, text: str) -> tuple[str, str]:
    """Return (kind, layer)."""
    p = rel.lower()
    name = PurePosixPath(p).name
    stem = name.split(".")[0]
    parts = PurePosixPath(p).parts

    # tests
    if re.search(r"(\.|_)(test|spec)\.[a-z]+$", p) or "__tests__" in parts or parts[0] in ("e2e", "tests", "test", "cypress", "playwright") or name.startswith("test_"):
        return "test", "test"
    # infra / config / docs
    if lang in ("docker", "make", "procfile", "yaml", "toml", "shell") or name in ("dockerfile",):
        return "config", "infra"
    if lang == "env":
        return "env", "infra"
    if lang == "markdown" or lang == "mdx" and "docs" in parts:
        return "doc", "infra"
    if lang == "json":
        return "config", "infra"
    if ROOT_CONFIG_RE.search(name):
        return "config", "infra"
    if parts[0] in ("scripts", "bin", "tools") and lang in ("javascript", "typescript", "python", "shell"):
        return "script", "infra"
    # data
    if lang in ("prisma", "sql") or "migrations" in parts or "migration" in parts:
        return "schema", "data"
    if any(x in parts for x in ("prisma", "drizzle", "db", "database", "models", "model", "entities", "schema", "schemas", "repositories", "repository")) or stem in ("schema", "db", "database", "models", "prisma", "drizzle"):
        if lang in ("typescript", "javascript", "python"):
            return "data-access", "data"
    if lang == "graphql":
        return "schema", "server"
    # styles
    if lang in ("css", "scss", "less"):
        return "style", "ui"
    # Next.js / framework special files
    if re.search(r"(^|/)middleware\.(ts|js)$", p):
        return "middleware", "server"
    if re.search(r"(^|/)(app)/.*route\.(ts|js|mjs)$", p) or re.search(r"(^|/)pages/api/", p) or re.search(r"(^|/)routes/api/", p) or "+server." in name:
        return "api-route", "server"
    if re.search(r"(^|/)app/(.*/)?page\.(tsx|jsx|ts|js|mdx)$", p) or "+page.svelte" in name or (re.search(r"(^|/)pages/", p) and not name.startswith("_") and lang in ("typescript", "javascript", "vue")):
        return "page", "ui"
    if re.search(r"(^|/)app/(.*/)?(layout|template)\.(tsx|jsx|ts|js)$", p) or "+layout" in name or name.startswith("_app.") or name.startswith("_document.") or name.startswith("root."):
        return "layout", "ui"
    if re.search(r"(^|/)app/(.*/)?(loading|error|not-found|global-error|default)\.(tsx|jsx|ts|js)$", p):
        return "page-state", "ui"
    if re.search(r"(^|/)(routes|views|screens|pages)/", p) and lang in ("typescript", "javascript", "vue", "svelte", "astro"):
        if "server" in name or "loader" in name or "action" in name:
            return "server", "server"
        return "page", "ui"
    if text.lstrip().startswith(("'use server'", '"use server"')) or "/actions/" in p or stem == "actions":
        return "server-action", "server"
    if any(x in parts for x in ("server", "api", "controllers", "controller", "handlers", "routers", "router", "trpc", "functions", "convex", "supabase", "workers", "jobs", "queues", "cron", "edge-functions", "routes")) and lang in ("typescript", "javascript", "python", "go", "ruby", "java", "kotlin", "rust", "php", "csharp"):
        return "server", "server"
    if lang == "python":
        if stem in ("main", "app", "server", "wsgi", "asgi", "urls", "views", "api", "routes"):
            return "server", "server"
        if stem in ("models", "schemas", "crud", "database", "db"):
            return "data-access", "data"
        if stem.startswith("test"):
            return "test", "test"
        return "module", "shared"
    # client-side logic
    if re.search(r"(^|/)components/ui/[a-z0-9-]+\.(tsx|jsx|vue|svelte)$", rel):
        return "ui-primitive", "ui"
    if "hooks" in parts or re.match(r"use[A-Z-]", PurePosixPath(rel).name):
        return "hook", "state"
    if any(x in parts for x in ("store", "stores", "state", "context", "contexts", "providers", "atoms", "slices", "redux", "zustand", "machines")) or re.search(r"(store|context|provider|slice|atom)s?\.(ts|tsx|js|jsx)$", p):
        return "state", "state"
    if any(x in parts for x in ("services", "service", "clients", "client", "queries", "mutations", "sdk", "integrations", "adapters")):
        return "service", "state"
    if any(x in parts for x in ("types", "@types", "interfaces")) or rel.endswith(".d.ts") or stem in ("types", "constants", "config", "env", "site", "siteconfig"):
        return "types-config", "shared"
    if any(x in parts for x in ("lib", "libs", "utils", "util", "helpers", "common", "shared", "core", "engine")):
        if p.endswith((".tsx", ".jsx", ".vue", ".svelte")):
            return "component", "ui"
        return "util", "shared"
    if p.endswith((".tsx", ".jsx", ".vue", ".svelte", ".astro")) or "components" in parts:
        if stem in ("main", "index", "app") and len(parts) <= 3:
            return "entry", "ui"
        return "component", "ui"
    if stem in ("main", "index", "app", "server") and len(parts) <= 3:
        return "entry", "shared"
    if lang == "html":
        return "entry", "ui"
    return "module", "shared"


# --------------------------------------------------------------------------
# Extraction (imports / exports / routes / env)
# --------------------------------------------------------------------------

JS_IMPORT_RES = [
    re.compile(r"""(?:^|[;\s])import\s+(?:type\s+)?(?:[\w*{}\s,$]+?\s+from\s+)?['"]([^'"\n]+)['"]""", re.M),
    re.compile(r"""(?:^|[;\s])export\s+(?:type\s+)?(?:\*|\{[^}]*\})(?:\s+as\s+\w+)?\s+from\s+['"]([^'"\n]+)['"]""", re.M),
    re.compile(r"""\bimport\(\s*['"]([^'"\n]+)['"]\s*\)"""),
    re.compile(r"""\brequire\(\s*['"]([^'"\n]+)['"]\s*\)"""),
]
JS_EXPORT_RES = [
    (re.compile(r"^export\s+default\s+(?:async\s+)?function\s*\*?\s*([A-Za-z_$][\w$]*)", re.M), "function", True),
    (re.compile(r"^export\s+default\s+class\s+([A-Za-z_$][\w$]*)", re.M), "class", True),
    (re.compile(r"^export\s+(?:async\s+)?function\s*\*?\s*([A-Za-z_$][\w$]*)", re.M), "function", False),
    (re.compile(r"^export\s+(?:const|let|var)\s+([A-Za-z_$][\w$]*)", re.M), "const", False),
    (re.compile(r"^export\s+(?:abstract\s+)?class\s+([A-Za-z_$][\w$]*)", re.M), "class", False),
    (re.compile(r"^export\s+(?:declare\s+)?interface\s+([A-Za-z_$][\w$]*)", re.M), "interface", False),
    (re.compile(r"^export\s+(?:declare\s+)?type\s+([A-Za-z_$][\w$]*)", re.M), "type", False),
    (re.compile(r"^export\s+(?:const\s+)?enum\s+([A-Za-z_$][\w$]*)", re.M), "enum", False),
]
JS_EXPORT_LIST = re.compile(r"^export\s+(?:type\s+)?\{([^}]+)\}\s*;?\s*$", re.M)
JS_EXPORT_DEFAULT_ID = re.compile(r"^export\s+default\s+([A-Za-z_$][\w$]*)\s*;?\s*$", re.M)

PY_IMPORT_RES = [
    re.compile(r"^\s*from\s+(\.*[\w.]*)\s+import\s+", re.M),
    re.compile(r"^\s*import\s+([\w.]+(?:\s*,\s*[\w.]+)*)", re.M),
]
PY_DEF = re.compile(r"^(?:async\s+)?(def|class)\s+([A-Za-z_]\w*)", re.M)

ENV_RES = [
    re.compile(r"process\.env\.([A-Z][A-Z0-9_]+)"),
    re.compile(r"process\.env\[['\"]([A-Z][A-Z0-9_]+)['\"]\]"),
    re.compile(r"import\.meta\.env\.([A-Z][A-Z0-9_]+)"),
    re.compile(r"os\.environ(?:\.get)?\(?\[?['\"]([A-Z][A-Z0-9_]+)['\"]"),
    re.compile(r"os\.getenv\(\s*['\"]([A-Z][A-Z0-9_]+)['\"]"),
    re.compile(r"Deno\.env\.get\(\s*['\"]([A-Z][A-Z0-9_]+)['\"]"),
    re.compile(r"\$env/(?:static|dynamic)/(?:private|public)['\"]"),
]

HTTP_ROUTE_RES = [
    re.compile(r"""\b(?:app|router|server|api|r|routes|fastify|hono)\.(get|post|put|patch|delete|all|use)\(\s*['"`](/[^'"`]*)['"`]""", re.I),
    re.compile(r"""@(?:app|router|api|bp|blueprint)\.(get|post|put|patch|delete|route|websocket)\(\s*['"](/[^'"]*)['"]""", re.I),
    re.compile(r"""\bpath\(\s*['"]([^'"]*)['"]\s*,"""),  # django
]
CLIENT_ROUTE_RES = [
    re.compile(r"""<Route\b[^>]*?\bpath\s*=\s*\{?['"`]([^'"`]+)['"`]"""),
    re.compile(r"""\bpath\s*:\s*['"`](/[^'"`]*|\*|[a-z][\w:/-]*)['"`]"""),
    re.compile(r"""createFileRoute\(\s*['"`]([^'"`]+)['"`]"""),
]
FETCH_RES = [
    re.compile(r"""\bfetch\(\s*[`'"]((?:/|\$\{[^}]+\}/)[^`'"]*)[`'"]"""),
    re.compile(r"""\baxios\.(?:get|post|put|patch|delete)\(\s*[`'"]((?:/|\$\{[^}]+\}/)[^`'"]*)[`'"]"""),
    re.compile(r"""\b(?:api|client|http)\.(?:get|post|put|patch|delete)\(\s*[`'"](/[^`'"]*)[`'"]"""),
]


def next_app_route(rel: str) -> str | None:
    m = re.search(r"(?:^|/)app/(.*?)(?:/)?(page|route)\.(tsx|jsx|ts|js|mdx)$", rel)
    if not m:
        return None
    segs = [s for s in m.group(1).split("/") if s]
    out = []
    for s in segs:
        if s.startswith("(") and s.endswith(")"):
            continue  # route group
        if s.startswith("@"):
            continue  # parallel slot
        if s.startswith("_"):
            return None  # private folder
        s = re.sub(r"^\[\[\.\.\.(\w+)\]\]$", r"*\1?", s)
        s = re.sub(r"^\[\.\.\.(\w+)\]$", r"*\1", s)
        s = re.sub(r"^\[(\w+)\]$", r":\1", s)
        out.append(s)
    return "/" + "/".join(out)


def next_pages_route(rel: str) -> str | None:
    m = re.search(r"(?:^|/)pages/(.*)\.(tsx|jsx|ts|js)$", rel)
    if not m:
        return None
    path = m.group(1)
    if PurePosixPath(path).name.startswith("_"):
        return None
    path = re.sub(r"(^|/)index$", "", path)
    path = re.sub(r"\[\.\.\.(\w+)\]", r"*\1", path)
    path = re.sub(r"\[(\w+)\]", r":\1", path)
    return "/" + path


def sveltekit_route(rel: str) -> str | None:
    m = re.search(r"(?:^|/)src/routes/(.*?)/?\+(page|server)\.(svelte|ts|js)$", rel)
    if not m:
        return None
    segs = [s for s in m.group(1).split("/") if s and not (s.startswith("(") and s.endswith(")"))]
    segs = [re.sub(r"^\[\.\.\.(\w+)\]$", r"*\1", re.sub(r"^\[(\w+)\]$", r":\1", s)) for s in segs]
    return "/" + "/".join(segs)


def remix_route(rel: str) -> str | None:
    m = re.search(r"(?:^|/)app/routes/([^/]+?)(?:/route)?\.(tsx|jsx|ts|js)$", rel)
    if not m:
        return None
    name = m.group(1)
    if name in ("_index",):
        return "/"
    segs = []
    for s in name.split("."):
        if s.startswith("_") or s == "_index":
            continue
        s = re.sub(r"^\$$", "*", s)
        s = re.sub(r"^\$(\w+)", r":\1", s)
        segs.append(s.rstrip("_"))
    return "/" + "/".join(segs)


# --------------------------------------------------------------------------
# Alias resolution
# --------------------------------------------------------------------------


class Resolver:
    EXTS = ["", ".ts", ".tsx", ".js", ".jsx", ".mjs", ".cjs", ".mts", ".vue", ".svelte", ".astro",
            ".d.ts", ".json", ".css", ".scss"]
    INDEX = ["/index.ts", "/index.tsx", "/index.js", "/index.jsx", "/index.mjs", "/index.vue", "/+page.svelte"]

    def __init__(self, root: Path, files: set[str]):
        self.root = root
        self.files = files
        self.alias_tables: list[tuple[str, list[tuple[str, list[str]]]]] = []  # (dir, [(pattern, targets)])
        self._load_aliases()

    def _load_aliases(self):
        cfgs = [f for f in self.files if re.search(r"(^|/)(tsconfig[\w.-]*|jsconfig)\.json$", f)]
        # also tsconfig files that git may not list (rare) at root
        for extra in ("tsconfig.json", "jsconfig.json", "tsconfig.app.json", "tsconfig.base.json"):
            if (self.root / extra).is_file() and extra not in cfgs:
                cfgs.append(extra)
        for cfg in cfgs:
            data = self._load_with_extends(self.root / cfg, depth=0)
            co = data.get("compilerOptions", {}) if isinstance(data, dict) else {}
            paths = co.get("paths") or {}
            base_dir = PurePosixPath(cfg).parent
            base_url = co.get("baseUrl", ".")
            table = []
            for pat, targets in paths.items():
                if not isinstance(targets, list):
                    continue
                resolved_targets = [posix(PurePosixPath(base_dir, base_url, t)) for t in targets]
                table.append((pat, resolved_targets))
            if table:
                self.alias_tables.append((posix(base_dir) if str(base_dir) != "." else "", table))
        # common fallbacks when no config declares them (Vite projects often alias @ -> src)
        if not self.alias_tables:
            guess = []
            if any(f.startswith("src/") for f in self.files):
                guess.append(("@/*", ["src/*"]))
                guess.append(("~/*", ["src/*"]))
            else:
                guess.append(("@/*", ["*"]))
                guess.append(("~/*", ["*"]))
            self.alias_tables.append(("", guess))
        # longest dir first so nearest config wins
        self.alias_tables.sort(key=lambda t: -len(t[0]))

    def _load_with_extends(self, path: Path, depth: int) -> dict:
        data = load_jsonc(path) if path.is_file() else {}
        ext = data.get("extends") if isinstance(data, dict) else None
        if ext and depth < 4 and isinstance(ext, str) and ext.startswith("."):
            parent = self._load_with_extends((path.parent / ext).resolve() if ext.endswith(".json") else (path.parent / (ext + ".json")).resolve(), depth + 1)
            merged_co = dict(parent.get("compilerOptions", {}))
            merged_co.update(data.get("compilerOptions", {}))
            if "paths" in data.get("compilerOptions", {}) and "baseUrl" not in data.get("compilerOptions", {}):
                merged_co["baseUrl"] = merged_co.get("baseUrl", ".")
            data = {**parent, **data, "compilerOptions": merged_co}
        return data

    def _try(self, base: str) -> str | None:
        base = posix(os.path.normpath(base)).lstrip("./") if not base.startswith("../") else None
        if base is None:
            return None
        for e in self.EXTS:
            if base + e in self.files:
                return base + e
        # TS projects importing ./x.js that is really ./x.ts
        m = re.match(r"(.*)\.(js|jsx|mjs)$", base)
        if m:
            for e in (".ts", ".tsx", ".mts"):
                if m.group(1) + e in self.files:
                    return m.group(1) + e
        for idx in self.INDEX:
            if base + idx in self.files:
                return base + idx
        return None

    def resolve(self, importer: str, spec: str) -> tuple[str | None, str | None]:
        """Return (local_path, external_package)."""
        spec = spec.split("?")[0]
        if spec.startswith((".", "/")):
            if spec.startswith("/"):
                return self._try(spec.lstrip("/")), None
            target = posix(PurePosixPath(importer).parent / spec)
            return self._try(target), None
        importer_dir = posix(PurePosixPath(importer).parent)
        for cfg_dir, table in self.alias_tables:
            if cfg_dir and not (importer_dir + "/").startswith(cfg_dir + "/"):
                continue
            for pat, targets in table:
                if pat.endswith("*"):
                    prefix = pat[:-1]
                    if spec.startswith(prefix):
                        rest = spec[len(prefix):]
                        for t in targets:
                            hit = self._try(t.replace("*", rest))
                            if hit:
                                return hit, None
                elif spec == pat:
                    for t in targets:
                        hit = self._try(t)
                        if hit:
                            return hit, None
        if spec.startswith(("node:", "bun:")):
            return None, spec.split(":")[0]
        if spec.startswith(("$lib/",)):
            hit = self._try("src/lib/" + spec[5:])
            return hit, None
        pkg = spec.split("/")[0] if not spec.startswith("@") else "/".join(spec.split("/")[:2])
        # workspace packages (monorepo): packages/<name> resolution
        for f in ("packages", "apps", "libs"):
            cand = f"{f}/{pkg.split('/')[-1]}"
            hit = self._try(cand + "/src/index") or self._try(cand + "/index")
            if hit:
                return hit, None
        return None, pkg


def resolve_python(importer: str, spec: str, files: set[str], py_roots: list[str]) -> str | None:
    if spec.startswith("."):
        dots = len(spec) - len(spec.lstrip("."))
        base = PurePosixPath(importer).parent
        for _ in range(dots - 1):
            base = base.parent
        mod = spec.lstrip(".").replace(".", "/")
        cand = posix(base / mod) if mod else posix(base)
        for c in (cand + ".py", cand + "/__init__.py"):
            c = c.lstrip("./")
            if c in files:
                return c
        return None
    mod = spec.replace(".", "/")
    for r in py_roots:
        prefix = (r + "/") if r else ""
        for c in (prefix + mod + ".py", prefix + mod + "/__init__.py"):
            if c in files:
                return c
    return None


# --------------------------------------------------------------------------
# Main scan
# --------------------------------------------------------------------------


def detect_stack(root: Path, files: list[str]) -> dict:
    stack, deps_all, scripts = {}, {}, {}
    for f in files:
        if PurePosixPath(f).name == "package.json":
            data = load_jsonc(root / f)
            for sec in ("dependencies", "devDependencies", "peerDependencies"):
                for k, v in (data.get(sec) or {}).items():
                    deps_all[k] = v
            for k, v in (data.get("scripts") or {}).items():
                scripts[f"{posix(PurePosixPath(f).parent) if PurePosixPath(f).parent != PurePosixPath('.') else ''}{':' if PurePosixPath(f).parent != PurePosixPath('.') else ''}{k}"] = v
    for dep in deps_all:
        info = KNOWN_DEPS.get(dep)
        if info:
            stack.setdefault(info[0], {"name": info[0], "category": info[1], "packages": []})["packages"].append(dep)
        elif dep.startswith("@radix-ui/") and "shadcn/ui · Radix" not in stack:
            stack["shadcn/ui · Radix"] = {"name": "shadcn/ui · Radix", "category": "ui-kit", "packages": [dep]}
    py_text = ""
    for f in files:
        if PurePosixPath(f).name in ("requirements.txt", "pyproject.toml", "Pipfile"):
            try:
                py_text += (root / f).read_text(encoding="utf-8", errors="ignore").lower()
            except Exception:
                pass
    for (root_dir, _, fnames) in [(root, None, os.listdir(root))]:
        for fn in fnames:
            if fn in ("requirements.txt",) and fn not in files:
                try:
                    py_text += (root / fn).read_text(encoding="utf-8", errors="ignore").lower()
                except Exception:
                    pass
    for pkg, (name, cat) in PY_KNOWN.items():
        if re.search(rf"(^|[\s\"'\[]){re.escape(pkg)}([\s=<>~!\[\"',]|$)", py_text, re.M):
            stack.setdefault(name, {"name": name, "category": cat, "packages": [pkg]})
    return {"stack": list(stack.values()), "dependencies": deps_all, "scripts": scripts}


def main():
    for stream in (sys.stdout, sys.stderr):
        if hasattr(stream, "reconfigure"):
            stream.reconfigure(encoding="utf-8", errors="replace")
    ap = argparse.ArgumentParser()
    ap.add_argument("repo")
    ap.add_argument("-o", "--out", default=None)
    ap.add_argument("--max-files", type=int, default=4000)
    args = ap.parse_args()

    root = Path(args.repo).resolve()
    if not root.is_dir():
        sys.exit(f"not a directory: {root}")
    out = Path(args.out) if args.out else root / ".atlas" / "scan.json"
    out.parent.mkdir(parents=True, exist_ok=True)

    all_files = list_files(root)
    kept: list[tuple[str, str]] = []
    for rel in sorted(all_files):
        lang = keep_file(rel)
        if lang:
            try:
                if (root / rel).stat().st_size > MAX_BYTES:
                    continue
            except OSError:
                continue
            kept.append((rel, lang))
    if len(kept) > args.max_files:
        print(f"! {len(kept)} files found; truncating to {args.max_files}. Re-run with --max-files or scan a sub-folder.", file=sys.stderr)
        kept = kept[: args.max_files]

    file_set = {r for r, _ in kept}
    resolver = Resolver(root, set(all_files) | file_set)
    py_roots = sorted({""} | {posix(PurePosixPath(r).parent) for r, l in kept if l == "python" and PurePosixPath(r).name == "__init__.py" and PurePosixPath(r).parent.parent == PurePosixPath(".")} | ({"src"} if any(r.startswith("src/") for r, l in kept if l == "python") else set()) | ({"backend"} if any(r.startswith("backend/") for r, l in kept if l == "python") else set()) | ({"app"} if any(r.startswith("app/") for r, l in kept if l == "python") else set()))

    meta = detect_stack(root, all_files)

    files_out = []
    routes = []
    env_map: dict[str, set[str]] = defaultdict(set)
    imported_by: dict[str, set[str]] = defaultdict(set)
    ext_usage: Counter = Counter()

    for rel, lang in kept:
        try:
            text = (root / rel).read_text(encoding="utf-8", errors="ignore")
        except Exception:
            continue
        loc = sum(1 for line in text.splitlines() if line.strip())
        generated = bool(re.search(r"\.gen\.|\.generated\.|(^|/)__generated__/", rel)) or bool(
            re.search(r"auto-?generated|@generated|do not edit|this file was (automatically )?generated", text[:600], re.I))
        kind, layer = classify(rel, lang, text)
        directives = []
        head = text.lstrip()[:40]
        if head.startswith(("'use client'", '"use client"')):
            directives.append("use client")
        if head.startswith(("'use server'", '"use server"')):
            directives.append("use server")

        imports, externals = [], []
        exports = []
        if lang in ("typescript", "javascript", "vue", "svelte", "astro"):
            seen = set()
            for rx in JS_IMPORT_RES:
                for m in rx.finditer(text):
                    spec = m.group(1)
                    if spec in seen:
                        continue
                    seen.add(spec)
                    local, ext = resolver.resolve(rel, spec)
                    if local and local != rel:
                        imports.append(local)
                    elif ext:
                        externals.append(ext)
            names = set()
            for rx, k, is_default in JS_EXPORT_RES:
                for m in rx.finditer(text):
                    if m.group(1) not in names:
                        names.add(m.group(1))
                        exports.append({"name": m.group(1), "kind": k, **({"default": True} if is_default else {})})
            for m in JS_EXPORT_LIST.finditer(text):
                for part in m.group(1).split(","):
                    nm = part.strip().split(" as ")[-1].strip()
                    if nm and re.match(r"^[A-Za-z_$][\w$]*$", nm) and nm not in names:
                        names.add(nm)
                        exports.append({"name": nm, "kind": "binding"})
            for m in JS_EXPORT_DEFAULT_ID.finditer(text):
                if m.group(1) not in names:
                    exports.append({"name": m.group(1), "kind": "binding", "default": True})
        elif lang == "python":
            for rx in PY_IMPORT_RES:
                for m in rx.finditer(text):
                    for spec in [s.strip() for s in m.group(1).split(",")]:
                        local = resolve_python(rel, spec, file_set, py_roots)
                        if local and local != rel:
                            imports.append(local)
                        elif not spec.startswith("."):
                            externals.append(spec.split(".")[0])
            for m in PY_DEF.finditer(text):
                if not m.group(2).startswith("_"):
                    exports.append({"name": m.group(2), "kind": "function" if m.group(1) == "def" else "class"})
        elif lang == "prisma":
            for m in re.finditer(r"^(model|enum|view)\s+(\w+)", text, re.M):
                exports.append({"name": m.group(2), "kind": m.group(1)})
        elif lang == "sql":
            for m in re.finditer(r"create\s+table\s+(?:if\s+not\s+exists\s+)?[\"`]?([\w.]+)", text, re.I):
                exports.append({"name": m.group(1), "kind": "table"})
        elif lang == "graphql":
            for m in re.finditer(r"^(type|input|enum|interface)\s+(\w+)", text, re.M):
                exports.append({"name": m.group(2), "kind": m.group(1)})

        imports = sorted(set(imports))
        externals = sorted(set(externals))
        for i in imports:
            imported_by[i].add(rel)
        for e in externals:
            ext_usage[e] += 1

        # routes
        file_routes = []
        for fn in (next_app_route, next_pages_route, sveltekit_route, remix_route):
            r = fn(rel)
            if r is not None:
                api = kind in ("api-route",) or "/api/" in rel or "route." in PurePosixPath(rel).name or "+server" in rel
                methods = []
                if api:
                    methods = sorted(set(re.findall(r"export\s+(?:async\s+)?(?:function|const)\s+(GET|POST|PUT|PATCH|DELETE|HEAD|OPTIONS)\b", text))) or ["ANY"]
                file_routes.append({"path": r, "type": "api" if api else "page", "methods": methods, "source": "filesystem"})
                break
        prefix = ""
        mp = re.search(r"APIRouter\(\s*[^)]*?prefix\s*=\s*['\"]([^'\"]+)['\"]", text)
        if mp:
            prefix = mp.group(1).rstrip("/")
        if lang in ("typescript", "javascript", "python") and not generated:
            for rx in HTTP_ROUTE_RES:
                for m in rx.finditer(text):
                    if len(m.groups()) == 2:
                        method, path = m.group(1).upper(), m.group(2)
                    else:
                        method, path = "ANY", "/" + m.group(1)
                    if method == "USE":
                        method = "MOUNT"
                    if prefix and lang == "python":
                        path = (prefix + path).rstrip("/") or "/"
                    file_routes.append({"path": path, "type": "api", "methods": [method], "source": "code"})
            if lang != "python" and kind not in ("server", "api-route", "server-action", "middleware") and re.search(r"react-router|createBrowserRouter|<Route\b|createFileRoute|createRouter|vue-router|RouterModule|createHashRouter", text):
                for rx in CLIENT_ROUTE_RES:
                    for m in rx.finditer(text):
                        pth = m.group(1)
                        if pth.startswith(("http", "./", "../")) or "." in pth.split("/")[-1]:
                            continue
                        if rx.pattern.startswith("createFileRoute"):
                            # TanStack: `_name` segments are pathless layouts
                            pth = "/" + "/".join(seg for seg in pth.split("/") if seg and not seg.startswith("_"))
                        file_routes.append({"path": pth, "type": "page", "methods": [], "source": "router-config"})
        calls = []
        if lang in ("typescript", "javascript", "vue", "svelte"):
            for rx in FETCH_RES:
                for m in rx.finditer(text):
                    calls.append(re.sub(r"\$\{[^}]+\}", ":param", m.group(1)))
        seen_r, uniq = set(), []
        for r in file_routes:
            key = (r["path"], tuple(r["methods"]), r["type"])
            if key not in seen_r:
                seen_r.add(key); uniq.append(r)
        file_routes = uniq
        for r in file_routes:
            routes.append({**r, "file": rel})

        envs = set()
        for rx in ENV_RES:
            for m in rx.finditer(text):
                if m.groups():
                    envs.add(m.group(1))
        if lang == "env":
            for m in re.finditer(r"^\s*([A-Z][A-Z0-9_]+)\s*=", text, re.M):
                envs.add(m.group(1))
        for e in envs:
            env_map[e].add(rel)

        files_out.append({
            "path": rel, "lang": lang, "loc": loc, "kind": kind, "layer": layer,
            **({"directives": directives} if directives else {}),
            **({"generated": True} if generated else {}),
            "imports": imports, "packages": externals,
            "exports": exports[:40],
            **({"routes": file_routes} if file_routes else {}),
            **({"calls": sorted(set(calls))[:20]} if calls else {}),
            **({"env": sorted(envs)} if envs else {}),
        })

    for f in files_out:
        f["importedBy"] = sorted(imported_by.get(f["path"], []))

    # entry points: framework roots + files nobody imports that are pages/layouts/entries/servers
    entry_patterns = re.compile(
        r"^(src/|client/|server/|backend/|frontend/|web/|apps/[^/]+/(src/)?)?(main|index|app|server|App)\.(tsx|ts|jsx|js|mjs|py)$|(^|/)app/layout\.(tsx|jsx|ts|js)$|"
        r"(^|/)pages/_app\.|(^|/)index\.html$|(^|/)app/root\.(tsx|jsx)$|(^|/)middleware\.(ts|js)$|"
        r"(^|/)(main|app|asgi|wsgi|manage)\.py$|(^|/)src/routes/\+layout\.svelte$|electron/main\."
    )
    entries = [f["path"] for f in files_out if entry_patterns.search(f["path"])]

    by_kind = Counter(f["kind"] for f in files_out)
    by_layer = Counter(f["layer"] for f in files_out)
    by_lang = Counter(f["lang"] for f in files_out)
    loc_total = sum(f["loc"] for f in files_out)
    hubs = sorted(files_out, key=lambda f: -len(f["importedBy"]))[:15]

    # reading batches: group by top two dir levels, cap ~25 files or ~2500 LOC per batch
    groups: dict[str, list[dict]] = defaultdict(list)
    for f in files_out:
        parts = PurePosixPath(f["path"]).parts
        key = "/".join(parts[:2]) if len(parts) > 2 else (parts[0] if len(parts) > 1 else "(root)")
        groups[key].append(f)
    batches = []
    for key in sorted(groups):
        cur, cur_loc = [], 0
        for f in groups[key]:
            if cur and (len(cur) >= 25 or cur_loc + f["loc"] > 2500):
                batches.append({"name": key, "files": [x["path"] for x in cur], "loc": cur_loc})
                cur, cur_loc = [], 0
            cur.append(f); cur_loc += f["loc"]
        if cur:
            batches.append({"name": key, "files": [x["path"] for x in cur], "loc": cur_loc})
    # merge tiny batches so there are not dozens of 1-file batches
    merged = []
    for b in batches:
        if merged and len(merged[-1]["files"]) + len(b["files"]) <= 25 and merged[-1]["loc"] + b["loc"] <= 2500:
            merged[-1]["files"] += b["files"]; merged[-1]["loc"] += b["loc"]
            merged[-1]["name"] += " + " + b["name"]
        else:
            merged.append(dict(b))
    for i, b in enumerate(merged, 1):
        b["id"] = f"batch-{i:02d}"

    result = {
        "root": str(root),
        "repoName": root.name,
        "generatedAt": datetime.now(timezone.utc).isoformat(timespec="seconds"),
        "stats": {
            "files": len(files_out), "loc": loc_total,
            "byKind": dict(by_kind.most_common()), "byLayer": dict(by_layer.most_common()),
            "byLang": dict(by_lang.most_common()),
        },
        "stack": meta["stack"],
        "scripts": meta["scripts"],
        "dependencies": meta["dependencies"],
        "topPackages": [{"name": k, "files": v} for k, v in ext_usage.most_common(30)],
        "entryPoints": entries,
        "routes": routes,
        "env": {k: sorted(v) for k, v in sorted(env_map.items())},
        "hubs": [{"path": h["path"], "importedBy": len(h["importedBy"])} for h in hubs if h["importedBy"]],
        "batches": merged,
        "files": files_out,
    }
    out.write_text(json.dumps(result, indent=1), encoding="utf-8")

    # ---------------- human summary ----------------
    print(f"Code Atlas scan · {root.name}")
    print(f"  {len(files_out)} files · {loc_total:,} non-blank lines · written to {out}")
    print("  stack: " + (", ".join(s["name"] for s in meta["stack"]) or "(none detected)"))
    print("  layers: " + ", ".join(f"{k}={v}" for k, v in by_layer.most_common()))
    print("  kinds:  " + ", ".join(f"{k}={v}" for k, v in by_kind.most_common()))
    if meta["scripts"]:
        print("  scripts: " + ", ".join(list(meta["scripts"])[:12]))
    print(f"  entry points ({len(entries)}): " + ", ".join(entries[:12]))
    pages = [r for r in routes if r["type"] == "page"]
    apis = [r for r in routes if r["type"] == "api"]
    print(f"  page routes ({len(pages)}):")
    for r in pages[:40]:
        print(f"    {r['path']:<40} {r['file']}")
    print(f"  api routes ({len(apis)}):")
    for r in apis[:40]:
        print(f"    {','.join(r['methods']) or 'ANY':<12} {r['path']:<34} {r['file']}")
    print(f"  env vars ({len(env_map)}): " + ", ".join(sorted(env_map)[:30]))
    print("  hub files (most imported):")
    for h in hubs[:10]:
        if h["importedBy"]:
            print(f"    {len(h['importedBy']):>3} ← {h['path']}")
    print(f"  reading batches: {len(merged)} (see scan.json → batches)")


if __name__ == "__main__":
    main()
