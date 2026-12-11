import { AnimatePresence, motion } from "framer-motion";
import { ChevronRight, CircleDashed, FileCode2, Folder, FolderOpen, Search, X } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { atlas, fileByPath, layerOf, type AtlasFile } from "@/lib/atlas";
import { navigate } from "@/lib/router";
import { cn } from "@/lib/utils";
import { Input } from "@/components/ui/input";
import { ScrollArea } from "@/components/ui/scroll-area";
import { FileDetail } from "@/components/FileDetail";
import { LayerDot, SectionTitle } from "@/components/atoms";
import { ease } from "@/components/motion";

type Dir = { name: string; path: string; dirs: Map<string, Dir>; files: AtlasFile[]; count: number };

function buildTree(files: AtlasFile[]): Dir {
  const root: Dir = { name: "", path: "", dirs: new Map(), files: [], count: 0 };
  for (const f of files) {
    const parts = f.path.split("/");
    let cur = root;
    cur.count++;
    for (let i = 0; i < parts.length - 1; i++) {
      const p = parts.slice(0, i + 1).join("/");
      if (!cur.dirs.has(parts[i])) cur.dirs.set(parts[i], { name: parts[i], path: p, dirs: new Map(), files: [], count: 0 });
      cur = cur.dirs.get(parts[i])!;
      cur.count++;
    }
    cur.files.push(f);
  }
  return root;
}

function TreeNode({ dir, depth, open, toggle, selected }: { dir: Dir; depth: number; open: Set<string>; toggle: (p: string) => void; selected?: string }) {
  const dirs = [...dir.dirs.values()].sort((a, b) => a.name.localeCompare(b.name));
  const files = [...dir.files].sort((a, b) => a.name.localeCompare(b.name));
  return (
    <div>
      {dirs.map((d) => {
        const isOpen = open.has(d.path);
        return (
          <div key={d.path}>
            <button onClick={() => toggle(d.path)} className="flex w-full items-center gap-1.5 rounded px-1.5 py-1 text-left text-[13px] text-muted-foreground hover:bg-accent/60 hover:text-foreground" style={{ paddingLeft: depth * 12 + 6 }}>
              <ChevronRight className={cn("h-3.5 w-3.5 shrink-0 transition-transform", isOpen && "rotate-90")} />
              {isOpen ? <FolderOpen className="h-3.5 w-3.5 shrink-0" /> : <Folder className="h-3.5 w-3.5 shrink-0" />}
              <span className="truncate">{d.name}</span>
              <span className="ml-auto font-mono text-[10px] opacity-60">{d.count}</span>
            </button>
            <AnimatePresence initial={false}>
              {isOpen && (
                <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: "auto", opacity: 1 }} exit={{ height: 0, opacity: 0 }} transition={{ duration: 0.2, ease }} className="overflow-hidden">
                  <TreeNode dir={d} depth={depth + 1} open={open} toggle={toggle} selected={selected} />
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        );
      })}
      {files.map((f) => (
        <FileItem key={f.path} f={f} depth={depth} selected={selected === f.path} />
      ))}
    </div>
  );
}

function FileItem({ f, depth = 0, selected, showDir }: { f: AtlasFile; depth?: number; selected: boolean; showDir?: boolean }) {
  return (
    <button
      onClick={() => navigate("files", f.path)}
      className={cn("relative flex w-full items-center gap-1.5 rounded px-1.5 py-1 text-left text-[13px] transition-colors", selected ? "text-foreground" : "text-foreground/80 hover:bg-accent/60")}
      style={{ paddingLeft: depth * 12 + 26 }}
      title={f.summary}
    >
      {selected && <motion.span layoutId="file-sel" className="absolute inset-0 rounded bg-accent" transition={{ type: "spring", stiffness: 500, damping: 40 }} />}
      <span className="relative h-1.5 w-1.5 shrink-0 rounded-full" style={{ background: layerOf(f.layer).color }} />
      <span className="relative truncate font-mono text-[12.5px]">{f.name}</span>
      {showDir && <span className="relative truncate font-mono text-[11px] text-muted-foreground">{f.dir}</span>}
      {!f.documented && <CircleDashed className="relative ml-auto h-3 w-3 shrink-0 text-muted-foreground/60" />}
    </button>
  );
}

export function FilesView({ id, params }: { id?: string; params: URLSearchParams }) {
  const layer = params.get("layer");
  const [q, setQ] = useState("");
  const pool = useMemo(() => atlas.files.filter((f) => !layer || f.layer === layer), [layer]);
  const tree = useMemo(() => buildTree(pool), [pool]);
  const [open, setOpen] = useState<Set<string>>(() => {
    const s = new Set<string>();
    // open top-level folders by default when the repo is small
    if (atlas.files.length < 120) for (const d of buildTree(atlas.files).dirs.values()) s.add(d.path);
    return s;
  });
  useEffect(() => {
    if (!id) return;
    const parts = id.split("/");
    setOpen((prev) => {
      const s = new Set(prev);
      for (let i = 1; i < parts.length; i++) s.add(parts.slice(0, i).join("/"));
      return s;
    });
  }, [id]);
  const toggle = (p: string) =>
    setOpen((prev) => {
      const s = new Set(prev);
      s.has(p) ? s.delete(p) : s.add(p);
      return s;
    });
  const results = q
    ? pool.filter((f) => (f.path + " " + f.summary + " " + f.exports.map((e) => e.name).join(" ")).toLowerCase().includes(q.toLowerCase())).slice(0, 200)
    : null;
  const selected = id && fileByPath.has(id) ? id : undefined;

  return (
    <div className="flex min-h-full flex-col lg:h-[calc(100vh-3rem)] lg:flex-row">
      <aside className="flex shrink-0 flex-col border-b lg:w-80 lg:border-b-0 lg:border-r">
        <div className="space-y-2 border-b p-3">
          <div className="relative">
            <Search className="absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground" />
            <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Find a file, export or purpose…" className="h-8 pl-8 text-[13px]" />
          </div>
          <div className="flex flex-wrap gap-1">
            {atlas.layers
              .filter((l) => l.count > 0)
              .map((l) => (
                <button
                  key={l.id}
                  onClick={() => navigate("files", selected, { layer: layer === l.id ? null : l.id })}
                  className={cn("inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[11px] transition-colors", layer === l.id ? "text-foreground" : "text-muted-foreground hover:text-foreground")}
                  style={layer === l.id ? { borderColor: l.color, background: l.color + "1f" } : undefined}
                >
                  <LayerDot layer={l.id} className="h-1.5 w-1.5" />
                  {l.name}
                </button>
              ))}
            {layer && (
              <button onClick={() => navigate("files", selected, { layer: null })} className="inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] text-muted-foreground hover:text-foreground">
                <X className="h-3 w-3" /> clear
              </button>
            )}
          </div>
        </div>
        <ScrollArea className="max-h-[40vh] lg:max-h-none lg:flex-1">
          <div className="p-2">
            {results ? (
              results.length ? (
                results.map((f) => <FileItem key={f.path} f={f} selected={selected === f.path} showDir />)
              ) : (
                <div className="p-4 text-sm text-muted-foreground">No files match.</div>
              )
            ) : (
              <TreeNode dir={tree} depth={0} open={open} toggle={toggle} selected={selected} />
            )}
          </div>
        </ScrollArea>
        <div className="flex items-center gap-2 border-t px-3 py-2 text-[11px] text-muted-foreground">
          <CircleDashed className="h-3 w-3" /> not explained yet · {atlas.coverage.documented}/{atlas.coverage.files} explained
        </div>
      </aside>
      <div className="min-w-0 flex-1 lg:overflow-y-auto">
        <div className="mx-auto max-w-4xl px-6 py-8 md:px-10">
          {selected ? (
            <FileDetail path={selected} />
          ) : (
            <div>
              <SectionTitle eyebrow="Files" title={layer ? `${layerOf(layer).name} files` : "Every file, explained"}>
                Pick a file on the left to see what it does, where it shows up in the app, and what it's connected to. Coloured dots show each file's layer.
              </SectionTitle>
              <div className="grid grid-cols-1 gap-2 [&>*]:min-w-0 sm:grid-cols-2">
                {[...tree.dirs.values(), ...(tree.files.length ? [{ name: "(root files)", path: "", count: tree.files.length, dirs: new Map(), files: tree.files } as Dir] : [])]
                  .sort((a, b) => b.count - a.count)
                  .map((d) => {
                    const all = pool.filter((f) => (d.path ? f.path.startsWith(d.path + "/") : !f.path.includes("/")));
                    const byLayer = new Map<string, number>();
                    all.forEach((f) => byLayer.set(f.layer, (byLayer.get(f.layer) ?? 0) + 1));
                    return (
                      <button
                        key={d.path || "root"}
                        onClick={() => d.path && toggle(d.path)}
                        className="rounded-xl border bg-card/40 p-4 text-left transition-colors hover:bg-card"
                      >
                        <div className="flex items-center gap-2">
                          <Folder className="h-4 w-4 text-muted-foreground" />
                          <span className="font-mono text-sm">{d.name}</span>
                          <span className="ml-auto font-mono text-xs text-muted-foreground">{d.count}</span>
                        </div>
                        <div className="mt-3 flex h-1.5 overflow-hidden rounded-full bg-muted">
                          {[...byLayer.entries()].map(([l, n]) => (
                            <div key={l} style={{ width: `${(n / all.length) * 100}%`, background: layerOf(l).color }} />
                          ))}
                        </div>
                        <div className="mt-2 line-clamp-2 text-xs text-muted-foreground">
                          {all.filter((f) => f.importance >= 2).slice(0, 4).map((f) => f.name).join(" · ") || all.slice(0, 4).map((f) => f.name).join(" · ")}
                        </div>
                      </button>
                    );
                  })}
              </div>
              <div className="mt-8 flex items-center gap-2 text-sm text-muted-foreground">
                <FileCode2 className="h-4 w-4" /> Tip: press <kbd className="rounded border bg-muted px-1.5 font-mono text-[11px]">⌘K</kbd> to jump to any file by name or by what it does.
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
