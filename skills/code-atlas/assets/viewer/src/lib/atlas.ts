import rawAtlas from "@/data/atlas.json?raw";

/* ------------------------------------------------------------------ */
/* Types — mirror the output of scripts/merge_atlas.py                 */
/* ------------------------------------------------------------------ */

export type Layer = { id: string; name: string; description: string; color: string; count: number; loc: number };
export type Export = { name: string; kind: string; description?: string; default?: boolean };
export type Route = { path: string; type: "page" | "api"; methods: string[]; source: string; file?: string };
export type Snippet = { start: number; end: number; code: string; caption?: string };

export type AtlasFile = {
  path: string; name: string; dir: string; lang: string; loc: number;
  kind: string; layer: string; summary: string; details: string; importance: number; tags: string[];
  exports: Export[]; imports: string[]; importedBy: string[]; packages: string[];
  routes: Route[]; env: string[]; calls: string[]; directives: string[];
  screens: string[]; features: string[]; flows: string[]; lifecycle: string[];
  snippet?: Snippet; documented: boolean; generated?: boolean;
};
export type Region = { id: string; name: string; description: string; files: string[]; box: [number, number, number, number] };
export type Screen = {
  id: string; name: string; route: string; description: string; purpose: string;
  files: string[]; regions: Region[]; screenshot: string | null; states: string[]; aspect: number;
};
export type Feature = { id: string; name: string; description: string; userStory: string; icon: string; screens: string[]; flows: string[]; files: string[] };
export type FlowStep = { title: string; description: string; file: string | null; symbol: string; lane: string; data: string };
export type Flow = { id: string; name: string; description: string; trigger: string; screen: string | null; outcome: string; steps: FlowStep[]; features: string[] };
export type LifecycleStage = { id: string; title: string; description: string; detail: string; phase: string; files: string[] };
export type DataModel = {
  id: string; name: string; description: string; file: string | null;
  fields: { name: string; type: string; note?: string }[]; relations: { to: string; label?: string; kind?: string }[]; usedBy: string[];
};
export type EnvVar = { name: string; purpose: string; files: string[]; public: boolean };
export type TourStop = { title: string; narration: string; target: { view: ViewId; id?: string } };
export type StackItem = { name: string; category: string; packages: string[]; role?: string };

export type Atlas = {
  version: number;
  meta: {
    name: string; tagline: string; summary: string; audience: string; architecture: string;
    howToRun: { label: string; command: string }[]; repoName: string; generatedAt: string;
    stats: { files: number; loc: number; byKind: Record<string, number>; byLayer: Record<string, number>; byLang: Record<string, number> };
    stack: StackItem[]; scripts: Record<string, string>;
  };
  layers: Layer[]; files: AtlasFile[]; screens: Screen[]; features: Feature[]; flows: Flow[];
  lifecycle: LifecycleStage[]; dataModels: DataModel[]; env: EnvVar[]; routes: Route[];
  glossary: { term: string; definition: string }[]; tour: TourStop[];
  coverage: { files: number; documented: number; documentedPct: number; linked: number; linkedPct: number };
};

export type ViewId = "overview" | "screens" | "features" | "flows" | "lifecycle" | "files" | "data" | "glossary";

/* ------------------------------------------------------------------ */
/* Load + index                                                       */
/* ------------------------------------------------------------------ */

export const atlas: Atlas = JSON.parse(rawAtlas);

export const fileByPath = new Map(atlas.files.map((f) => [f.path, f]));
export const layerById = new Map(atlas.layers.map((l) => [l.id, l]));
export const screenById = new Map(atlas.screens.map((s) => [s.id, s]));
export const featureById = new Map(atlas.features.map((f) => [f.id, f]));
export const flowById = new Map(atlas.flows.map((f) => [f.id, f]));
export const stageById = new Map(atlas.lifecycle.map((s) => [s.id, s]));
export const modelById = new Map(atlas.dataModels.map((m) => [m.id, m]));
const nameCount = new Map<string, number>();
for (const f of atlas.files) nameCount.set(f.name, (nameCount.get(f.name) ?? 0) + 1);
/** File name, prefixed with its parent folder when several files share the name. */
export function shortName(path: string) {
  const parts = path.split("/");
  const name = parts[parts.length - 1];
  return (nameCount.get(name) ?? 0) > 1 && parts.length > 1 ? parts.slice(-2).join("/") : name;
}
export const layerOrder = new Map(atlas.layers.map((l, i) => [l.id, i]));

const EXTERNAL: Layer = { id: "external", name: "External", description: "Third-party services and the browser", color: "#e4e4e7", count: 0, loc: 0 };

export function layerOf(id: string | undefined | null): Layer {
  return (id && layerById.get(id)) || (id === "external" ? EXTERNAL : { ...EXTERNAL, id: id || "external", name: id || "External" });
}

export function fileColor(path: string) {
  return layerOf(fileByPath.get(path)?.layer).color;
}

/** Shapes screenshot URLs bundled by Vite into a filename -> url map. */
const shotModules = import.meta.glob("/src/data/screens/*.{png,jpg,jpeg,webp}", { eager: true, query: "?url", import: "default" }) as Record<string, string>;
export const screenshots: Record<string, string> = Object.fromEntries(
  Object.entries(shotModules).map(([k, v]) => [k.split("/").pop() as string, v])
);

export const KIND_LABEL: Record<string, string> = {
  page: "Page", layout: "Layout", "page-state": "Loading / error state", component: "Component",
  "ui-primitive": "UI primitive", style: "Styles", hook: "Hook", state: "State / context",
  service: "Client service", util: "Utility", "types-config": "Types & constants", "api-route": "API route",
  "server-action": "Server action", server: "Server code", middleware: "Middleware", "data-access": "Data access",
  schema: "Schema", config: "Config", env: "Env template", doc: "Docs", script: "Script", test: "Test",
  entry: "Entry point", module: "Module",
};
export const kindLabel = (k: string) => KIND_LABEL[k] ?? k.replace(/-/g, " ").replace(/^\w/, (c) => c.toUpperCase());

/** Groups file paths by layer, in layer order. */
export function groupByLayer(paths: string[]) {
  const groups = new Map<string, AtlasFile[]>();
  for (const p of paths) {
    const f = fileByPath.get(p);
    if (!f) continue;
    if (!groups.has(f.layer)) groups.set(f.layer, []);
    groups.get(f.layer)!.push(f);
  }
  return [...groups.entries()]
    .sort((a, b) => (layerOrder.get(a[0]) ?? 99) - (layerOrder.get(b[0]) ?? 99))
    .map(([layer, files]) => ({ layer: layerOf(layer), files: files.sort((a, b) => b.importance - a.importance || a.path.localeCompare(b.path)) }));
}

/** Which regions (on which screens) a file appears in. */
export function regionsForFile(path: string) {
  const out: { screen: Screen; region: Region }[] = [];
  for (const s of atlas.screens) for (const r of s.regions) if (r.files.includes(path)) out.push({ screen: s, region: r });
  return out;
}

export function stepsForFile(path: string) {
  const out: { flow: Flow; index: number; step: FlowStep }[] = [];
  for (const f of atlas.flows) f.steps.forEach((s, i) => s.file === path && out.push({ flow: f, index: i, step: s }));
  return out;
}
