import { useCallback, useEffect, useState } from "react";
import type { ViewId } from "./atlas";

/**
 * Tiny hash router so every view, item and open file has a shareable URL
 * and works from file:// with no server.
 *   #/flows/checkout?step=2&file=src/app/page.tsx
 */
export type RouteState = { view: ViewId; id?: string; params: URLSearchParams };

const VIEWS: ViewId[] = ["overview", "screens", "features", "flows", "lifecycle", "files", "data", "glossary"];

function parse(): RouteState {
  const hash = window.location.hash.replace(/^#\/?/, "");
  const [pathPart, query = ""] = hash.split("?");
  const [view, ...rest] = pathPart.split("/");
  const v = (VIEWS.includes(view as ViewId) ? view : "overview") as ViewId;
  const id = rest.length ? decodeURIComponent(rest.join("/")) : undefined;
  return { view: v, id: id || undefined, params: new URLSearchParams(query) };
}

export function buildHash(view: ViewId, id?: string, params?: Record<string, string | number | undefined | null>) {
  let h = `#/${view}`;
  if (id) h += "/" + id.split("/").map(encodeURIComponent).join("/");
  const q = new URLSearchParams();
  for (const [k, v] of Object.entries(params ?? {})) if (v !== undefined && v !== null && v !== "") q.set(k, String(v));
  const qs = q.toString();
  return qs ? `${h}?${qs}` : h;
}

let listeners: (() => void)[] = [];
window.addEventListener("hashchange", () => listeners.forEach((l) => l()));

export function useRoute() {
  const [route, setRoute] = useState<RouteState>(parse);
  useEffect(() => {
    const l = () => setRoute(parse());
    listeners.push(l);
    return () => {
      listeners = listeners.filter((x) => x !== l);
    };
  }, []);
  return route;
}

export function navigate(view: ViewId, id?: string, params?: Record<string, string | number | undefined | null>) {
  const keep: Record<string, string> = {};
  const current = parse();
  // the presenter tour survives navigation
  const tour = current.params.get("tour");
  if (tour !== null && !(params && "tour" in params)) keep.tour = tour;
  window.location.hash = buildHash(view, id, { ...keep, ...params });
}

/** Opens / closes the file sheet over the current view without leaving it. */
export function useFileParam() {
  const route = useRoute();
  const open = useCallback((path: string | null) => {
    const r = parse();
    const params: Record<string, string> = {};
    r.params.forEach((v, k) => (params[k] = v));
    if (path) params.file = path;
    else delete params.file;
    window.location.hash = buildHash(r.view, r.id, params);
  }, []);
  return { file: route.params.get("file"), openFile: open };
}

export function openFile(path: string) {
  const r = parse();
  if (r.view === "files") return navigate("files", path);
  const params: Record<string, string> = {};
  r.params.forEach((v, k) => (params[k] = v));
  params.file = path;
  window.location.hash = buildHash(r.view, r.id, params);
}
