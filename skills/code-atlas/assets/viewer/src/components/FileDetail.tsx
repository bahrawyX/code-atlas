import { motion } from "framer-motion";
import { ArrowUpRight, Boxes, Braces, Globe, KeyRound, Layers, MonitorSmartphone, Package, Route as RouteIcon, Sparkles, Workflow, Star } from "lucide-react";
import type { ReactNode } from "react";
import { atlas, featureById, fileByPath, layerOf, regionsForFile, stageById, stepsForFile } from "@/lib/atlas";
import { navigate, openFile } from "@/lib/router";
import { cn } from "@/lib/utils";
import { CodeBlock } from "./CodeBlock";
import { FileChip, KindBadge, LayerBadge, Prose } from "./atoms";
import { ease } from "./motion";

function Block({ icon, title, children, className }: { icon: ReactNode; title: string; children: ReactNode; className?: string }) {
  return (
    <section className={cn("space-y-3", className)}>
      <h4 className="flex items-center gap-2 text-[11px] font-medium uppercase tracking-[0.12em] text-muted-foreground">
        {icon}
        {title}
      </h4>
      {children}
    </section>
  );
}

function LinkRow({ onClick, title, sub, color }: { onClick: () => void; title: string; sub?: string; color?: string }) {
  return (
    <button onClick={onClick} className="group flex w-full items-center gap-3 rounded-lg border bg-card/40 px-3 py-2 text-left transition-colors hover:bg-accent/60">
      <span className="h-6 w-1 shrink-0 rounded-full" style={{ background: color ?? "hsl(var(--muted-foreground))" }} />
      <div className="min-w-0 flex-1">
        <div className="truncate text-sm font-medium">{title}</div>
        {sub && <div className="truncate text-xs text-muted-foreground">{sub}</div>}
      </div>
      <ArrowUpRight className="h-4 w-4 shrink-0 text-muted-foreground transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5" />
    </button>
  );
}

/** Imports on the left, the file in the middle, its dependents on the right. */
function Neighborhood({ path }: { path: string }) {
  const f = fileByPath.get(path)!;
  const MAX = 7;
  const left = f.imports.slice(0, MAX);
  const right = f.importedBy.slice(0, MAX);
  const rows = Math.max(left.length, right.length, 1);
  const ROW = 34;
  const H = rows * ROW + 8;
  const cy = H / 2;
  const y = (i: number, n: number) => H / 2 + (i - (n - 1) / 2) * ROW;
  if (!left.length && !right.length) return <p className="text-sm text-muted-foreground">This file doesn't import other project files and nothing imports it — it's used by the framework directly (a route, config or entry point) or it's standalone.</p>;
  return (
    <div className="relative w-full" style={{ height: H }}>
      <svg className="pointer-events-none absolute inset-0 h-full w-full" viewBox={`0 0 100 ${H}`} preserveAspectRatio="none">
        {left.map((p, i) => (
          <motion.path
            key={"l" + p}
            d={`M 36 ${y(i, left.length)} C 41 ${y(i, left.length)}, 37 ${cy}, 42 ${cy}`}
            fill="none"
            stroke={layerOf(fileByPath.get(p)?.layer).color}
            strokeOpacity={0.55}
            strokeWidth={1.25}
            vectorEffect="non-scaling-stroke"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ duration: 0.6, delay: 0.05 * i, ease }}
          />
        ))}
        {right.map((p, i) => (
          <motion.path
            key={"r" + p}
            d={`M 58 ${cy} C 63 ${cy}, 59 ${y(i, right.length)}, 64 ${y(i, right.length)}`}
            fill="none"
            stroke={layerOf(fileByPath.get(p)?.layer).color}
            strokeOpacity={0.55}
            strokeWidth={1.25}
            vectorEffect="non-scaling-stroke"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ duration: 0.6, delay: 0.05 * i, ease }}
          />
        ))}
      </svg>
      {left.map((p, i) => (
        <div key={p} className="absolute flex w-[36%] justify-end pr-1" style={{ top: y(i, left.length) - 13, left: 0 }}>
          <FileChip path={p} className="max-w-full" />
        </div>
      ))}
      <div className="absolute flex w-[16%] items-center justify-center" style={{ left: "42%", top: cy - 18 }}>
        <div className="w-full truncate rounded-md border-2 px-2 py-2 text-center font-mono text-[11px] font-semibold" style={{ borderColor: layerOf(f.layer).color, background: layerOf(f.layer).color + "18" }}>
          {f.name}
        </div>
      </div>
      {right.map((p, i) => (
        <div key={p} className="absolute flex w-[36%] justify-start pl-1" style={{ top: y(i, right.length) - 13, left: "64%" }}>
          <FileChip path={p} className="max-w-full" />
        </div>
      ))}
      <div className="absolute -bottom-5 left-0 w-[36%] text-right text-[10px] uppercase tracking-wider text-muted-foreground">uses {f.imports.length > MAX && `(${MAX} of ${f.imports.length})`}</div>
      <div className="absolute -bottom-5 left-[64%] w-[36%] text-[10px] uppercase tracking-wider text-muted-foreground">used by {f.importedBy.length > MAX && `(${MAX} of ${f.importedBy.length})`}</div>
    </div>
  );
}

export function FileDetail({ path, compact = false }: { path: string; compact?: boolean }) {
  const f = fileByPath.get(path);
  if (!f) return <div className="p-6 text-sm text-muted-foreground">File not found in the atlas: {path}</div>;
  const regions = regionsForFile(path);
  const steps = stepsForFile(path);
  const features = f.features.map((id) => featureById.get(id)!).filter(Boolean);
  const stages = f.lifecycle.map((id) => stageById.get(id)!).filter(Boolean);
  const models = atlas.dataModels.filter((m) => m.file === path || m.usedBy.includes(path));
  const crumbs = f.dir ? f.dir.split("/") : [];

  return (
    <motion.div key={path} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.35, ease }} className="space-y-8">
      <header className="space-y-3">
        <div className="flex flex-wrap items-center gap-1 font-mono text-xs text-muted-foreground">
          {crumbs.map((c, i) => (
            <span key={i} className="flex items-center gap-1">
              <span>{c}</span>
              <span className="opacity-40">/</span>
            </span>
          ))}
        </div>
        <h2 className={cn("break-all font-mono font-semibold tracking-tight", compact ? "text-xl" : "text-2xl")}>{f.name}</h2>
        <div className="flex flex-wrap items-center gap-2">
          <LayerBadge layer={f.layer} />
          <KindBadge kind={f.kind} />
          <span className="rounded-md border px-2 py-0.5 text-xs text-muted-foreground">{f.loc.toLocaleString()} lines</span>
          {f.directives.map((d) => (
            <span key={d} className="rounded-md border border-dashed px-2 py-0.5 font-mono text-[11px] text-muted-foreground">
              "{d}"
            </span>
          ))}
          {f.generated && (
            <span className="rounded-md border border-dashed px-2 py-0.5 text-xs text-muted-foreground">generated · don't edit by hand</span>
          )}
          {f.importance >= 3 && (
            <span className="inline-flex items-center gap-1 rounded-md border border-amber-500/30 bg-amber-500/10 px-2 py-0.5 text-xs text-amber-400">
              <Star className="h-3 w-3" /> Core file
            </span>
          )}
          {f.tags.map((t) => (
            <span key={t} className="rounded-md bg-muted px-2 py-0.5 text-xs text-muted-foreground">
              {t}
            </span>
          ))}
        </div>
        {f.summary ? (
          <p className={cn("leading-relaxed text-foreground", compact ? "text-[15px]" : "text-lg")}>{f.summary}</p>
        ) : (
          <p className="text-sm italic text-muted-foreground">This file hasn't been explained yet.</p>
        )}
        <Prose text={f.details} />
      </header>

      {(regions.length > 0 || f.screens.length > 0) && (
        <Block icon={<MonitorSmartphone className="h-3.5 w-3.5" />} title="Where you see it in the app">
          <div className="grid gap-2">
            {regions.length
              ? regions.map(({ screen, region }) => (
                  <LinkRow key={screen.id + region.id} title={`${screen.name} → ${region.name}`} sub={region.description || screen.route} onClick={() => navigate("screens", screen.id, { region: region.id })} color="#60a5fa" />
                ))
              : f.screens.map((sid) => {
                  const s = atlas.screens.find((x) => x.id === sid)!;
                  return <LinkRow key={sid} title={s.name} sub={s.route} onClick={() => navigate("screens", sid)} color="#60a5fa" />;
                })}
          </div>
        </Block>
      )}

      {(features.length > 0 || steps.length > 0) && (
        <Block icon={<Sparkles className="h-3.5 w-3.5" />} title="What it takes part in">
          <div className="grid gap-2">
            {features.map((ft) => (
              <LinkRow key={ft.id} title={ft.name} sub="Feature" onClick={() => navigate("features", ft.id)} color="#a78bfa" />
            ))}
            {steps.map(({ flow, index, step }) => (
              <LinkRow key={flow.id + index} title={`${flow.name} · step ${index + 1}`} sub={step.title} onClick={() => navigate("flows", flow.id, { step: index })} color="#34d399" />
            ))}
          </div>
        </Block>
      )}

      {stages.length > 0 && (
        <Block icon={<Workflow className="h-3.5 w-3.5" />} title="Lifecycle stages">
          <div className="flex flex-wrap gap-2">
            {stages.map((s) => (
              <button key={s.id} onClick={() => navigate("lifecycle", undefined, { stage: s.id })} className="rounded-md border bg-card/40 px-2.5 py-1 text-xs hover:bg-accent">
                {s.title}
              </button>
            ))}
          </div>
        </Block>
      )}

      <Block icon={<Layers className="h-3.5 w-3.5" />} title="Connections">
        <div className="pb-5">
          <Neighborhood path={path} />
        </div>
        {(f.imports.length > 7 || f.importedBy.length > 7) && (
          <details className="text-sm">
            <summary className="cursor-pointer text-muted-foreground hover:text-foreground">Show all {f.imports.length + f.importedBy.length} connections</summary>
            <div className="mt-3 grid gap-4 sm:grid-cols-2">
              <div className="flex flex-wrap content-start gap-1.5">{f.imports.map((p) => <FileChip key={p} path={p} />)}</div>
              <div className="flex flex-wrap content-start gap-1.5">{f.importedBy.map((p) => <FileChip key={p} path={p} />)}</div>
            </div>
          </details>
        )}
      </Block>

      {f.exports.length > 0 && (
        <Block icon={<Braces className="h-3.5 w-3.5" />} title={`Exports (${f.exports.length})`}>
          <div className="divide-y rounded-lg border">
            {f.exports.map((e) => (
              <div key={e.name} className="flex items-start gap-3 px-3 py-2">
                <span className="mt-0.5 w-16 shrink-0 font-mono text-[10px] uppercase tracking-wider text-muted-foreground">{e.default ? "default" : e.kind}</span>
                <div className="min-w-0">
                  <div className="font-mono text-[13px]">{e.name}</div>
                  {e.description && <div className="text-[13px] text-muted-foreground">{e.description}</div>}
                </div>
              </div>
            ))}
          </div>
        </Block>
      )}

      {models.length > 0 && (
        <Block icon={<Boxes className="h-3.5 w-3.5" />} title="Data models">
          <div className="flex flex-wrap gap-2">
            {models.map((m) => (
              <button key={m.id} onClick={() => navigate("data", m.id)} className="rounded-md border bg-card/40 px-2.5 py-1 font-mono text-xs hover:bg-accent">
                {m.name}
              </button>
            ))}
          </div>
        </Block>
      )}

      {(f.routes.length > 0 || f.calls.length > 0) && (
        <Block icon={<RouteIcon className="h-3.5 w-3.5" />} title="Routes & requests">
          <div className="space-y-1.5 font-mono text-[12.5px]">
            {f.routes.map((r, i) => (
              <div key={"r" + i} className="flex items-center gap-2">
                <span className="w-24 shrink-0 rounded bg-emerald-500/10 px-1.5 py-0.5 text-center text-[10px] font-semibold text-emerald-400">{r.type === "page" ? "PAGE" : r.methods.join(" ") || "ANY"}</span>
                <span>{r.path}</span>
                <span className="text-[11px] text-muted-foreground">defines</span>
              </div>
            ))}
            {f.calls.map((c) => (
              <div key={c} className="flex items-center gap-2">
                <span className="w-24 shrink-0 rounded bg-sky-500/10 px-1.5 py-0.5 text-center text-[10px] font-semibold text-sky-400">CALLS</span>
                <span>{c}</span>
              </div>
            ))}
          </div>
        </Block>
      )}

      {(f.env.length > 0 || f.packages.length > 0) && (
        <div className="grid grid-cols-1 gap-6 [&>*]:min-w-0 sm:grid-cols-2">
          {f.env.length > 0 && (
            <Block icon={<KeyRound className="h-3.5 w-3.5" />} title="Environment variables">
              <div className="flex flex-wrap gap-1.5">
                {f.env.map((e) => (
                  <span key={e} className="rounded-md border bg-muted/40 px-2 py-0.5 font-mono text-[11px]">
                    {e}
                  </span>
                ))}
              </div>
            </Block>
          )}
          {f.packages.length > 0 && (
            <Block icon={<Package className="h-3.5 w-3.5" />} title="Packages used">
              <div className="flex flex-wrap gap-1.5">
                {f.packages.map((p) => (
                  <span key={p} className="rounded-md border px-2 py-0.5 font-mono text-[11px] text-muted-foreground">
                    {p}
                  </span>
                ))}
              </div>
            </Block>
          )}
        </div>
      )}

      {f.snippet && (
        <Block icon={<Globe className="h-3.5 w-3.5" />} title="Key code">
          <CodeBlock code={f.snippet.code} lang={f.lang} start={f.snippet.start} caption={f.snippet.caption} />
        </Block>
      )}
    </motion.div>
  );
}

export { openFile };
