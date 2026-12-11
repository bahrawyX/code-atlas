import { AnimatePresence, motion } from "framer-motion";
import { ArrowUpRight, Layers, MonitorSmartphone, MousePointerClick, Waypoints } from "lucide-react";
import { useMemo, useState } from "react";
import { atlas, fileByPath, groupByLayer, layerOf, screenById, screenshots, type Region, type Screen } from "@/lib/atlas";
import { navigate } from "@/lib/router";
import { cn, plural } from "@/lib/utils";
import { Empty, FileRow, LayerDot, Prose, SectionTitle } from "@/components/atoms";
import { ease } from "@/components/motion";

function regionColor(r: Region) {
  const counts = new Map<string, number>();
  for (const p of r.files) {
    const l = fileByPath.get(p)?.layer;
    if (l) counts.set(l, (counts.get(l) ?? 0) + 1);
  }
  const top = [...counts.entries()].sort((a, b) => b[1] - a[1])[0]?.[0];
  return layerOf(top ?? "ui").color;
}

function ScreenCanvas({ screen, active, setHover, select, hoverFile }: { screen: Screen; active: string | null; setHover: (id: string | null) => void; select: (id: string) => void; hoverFile: string | null }) {
  const shot = screen.screenshot ? screenshots[screen.screenshot] : undefined;
  const lit = (r: Region) => (hoverFile ? r.files.includes(hoverFile) : active === r.id);
  const anyLit = hoverFile ? screen.regions.some((r) => r.files.includes(hoverFile)) : !!active;
  return (
    <div className="overflow-hidden rounded-xl border bg-card shadow-2xl shadow-black/20">
      <div className="flex items-center gap-3 border-b bg-muted/30 px-3 py-2">
        <div className="flex gap-1.5">
          <span className="h-2.5 w-2.5 rounded-full bg-red-400/70" />
          <span className="h-2.5 w-2.5 rounded-full bg-amber-400/70" />
          <span className="h-2.5 w-2.5 rounded-full bg-emerald-400/70" />
        </div>
        <div className="flex-1 truncate rounded-md border bg-background/60 px-3 py-0.5 text-center font-mono text-[11px] text-muted-foreground">{screen.route || "/"}</div>
        <span className="text-[11px] text-muted-foreground">{shot ? "screenshot" : "wireframe"}</span>
      </div>
      <div className={cn("relative w-full", !shot && "bg-dots")} style={{ aspectRatio: String(screen.aspect || 1.6) }}>
        {shot && <img src={shot} alt={screen.name} className="absolute inset-0 h-full w-full object-cover object-top" />}
        {screen.regions.map((r, i) => {
          const on = lit(r);
          const color = regionColor(r);
          const [x, y, w, h] = r.box;
          return (
            <motion.button
              key={r.id}
              onMouseEnter={() => setHover(r.id)}
              onMouseLeave={() => setHover(null)}
              onClick={() => select(r.id)}
              initial={{ opacity: 0, scale: 0.97 }}
              animate={{ opacity: anyLit && !on ? (shot ? 0.3 : 0.5) : 1, scale: 1 }}
              transition={{ duration: 0.35, ease, delay: i * 0.03 }}
              className="group absolute rounded-md text-left"
              style={{
                left: `${x}%`, top: `${y}%`, width: `${w}%`, height: `${h}%`,
                border: `1.5px ${on ? "solid" : "dashed"} ${on ? color : color + (shot ? "00" : "70")}`,
                background: on ? color + "22" : shot ? "transparent" : color + "0d",
                boxShadow: on ? `0 0 0 4px ${color}22, 0 0 32px ${color}33` : "none",
                transition: "border-color .2s, background .2s, box-shadow .25s",
              }}
            >
              <span
                className={cn("absolute left-1.5 top-1.5 flex max-w-[calc(100%-12px)] items-center gap-1.5 truncate rounded px-1.5 py-0.5 text-[10.5px] font-medium transition-opacity", shot && !on && "opacity-0 group-hover:opacity-100")}
                style={{ background: on ? color : "hsl(var(--background) / .85)", color: on ? "#0a0a0a" : "hsl(var(--foreground))" }}
              >
                <span className="font-mono opacity-70">{i + 1}</span>
                <span className="truncate">{r.name}</span>
              </span>
              {!shot && on && h > 12 && (
                <span className="absolute bottom-1.5 right-2 font-mono text-[10px] text-muted-foreground">{plural(r.files.length, "file")}</span>
              )}
            </motion.button>
          );
        })}
      </div>
    </div>
  );
}

export function ScreensView({ id, params }: { id?: string; params: URLSearchParams }) {
  const screen = (id && screenById.get(id)) || atlas.screens[0];
  const selected = params.get("region");
  const [hover, setHover] = useState<string | null>(null);
  const [hoverFile, setHoverFile] = useState<string | null>(null);
  const active = hover ?? selected;
  const groups = useMemo(() => (screen ? groupByLayer(screen.files) : []), [screen]);

  if (!screen)
    return (
      <div className="p-10">
        <Empty icon={<MonitorSmartphone className="h-6 w-6" />} title="No screens mapped yet" />
      </div>
    );

  const select = (rid: string) => navigate("screens", screen.id, { region: rid === selected ? null : rid });
  const flows = atlas.flows.filter((f) => f.screen === screen.id);
  const features = atlas.features.filter((f) => f.screens.includes(screen.id));

  return (
    <div className="mx-auto max-w-[1400px] px-6 py-8 md:px-10">
      {/* screen switcher */}
      <div className="-mx-1 mb-6 flex gap-1 overflow-x-auto pb-1 scrollbar-thin">
        {atlas.screens.map((s) => (
          <button
            key={s.id}
            onClick={() => navigate("screens", s.id)}
            className={cn("relative shrink-0 rounded-lg px-3 py-1.5 text-left text-sm transition-colors", s.id === screen.id ? "text-foreground" : "text-muted-foreground hover:text-foreground")}
          >
            {s.id === screen.id && <motion.span layoutId="screen-pill" className="absolute inset-0 rounded-lg border bg-accent" transition={{ type: "spring", stiffness: 400, damping: 34 }} />}
            <span className="relative block font-medium">{s.name}</span>
            <span className="relative block font-mono text-[10.5px] text-muted-foreground">{s.route}</span>
          </button>
        ))}
      </div>

      <AnimatePresence mode="wait">
        <motion.div key={screen.id} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -8 }} transition={{ duration: 0.3, ease }}>
          <div className="mb-6 max-w-3xl">
            <h1 className="text-3xl font-semibold tracking-tight">{screen.name}</h1>
            {screen.description && <p className="mt-2 text-[15px] leading-relaxed text-muted-foreground">{screen.description}</p>}
          </div>

          <div className="grid grid-cols-1 gap-6 [&>*]:min-w-0 xl:grid-cols-12">
            <div className="xl:col-span-8">
              <ScreenCanvas screen={screen} active={active} setHover={setHover} select={select} hoverFile={hoverFile} />
              <p className="mt-2 flex items-center gap-1.5 text-xs text-muted-foreground">
                <MousePointerClick className="h-3.5 w-3.5" /> Hover a part of the screen to see which code draws it. Click to pin it.
              </p>
            </div>

            <div className="xl:col-span-4">
              <div className="space-y-1.5">
                {screen.regions.map((r, i) => {
                  const open = selected === r.id;
                  const color = regionColor(r);
                  return (
                    <div
                      key={r.id}
                      onMouseEnter={() => setHover(r.id)}
                      onMouseLeave={() => setHover(null)}
                      className={cn("overflow-hidden rounded-lg border transition-colors", open ? "bg-card" : active === r.id ? "bg-accent/50" : "bg-card/30")}
                      style={{ borderColor: open || active === r.id ? color + "80" : undefined }}
                    >
                      <button onClick={() => select(r.id)} className="flex w-full items-center gap-3 px-3 py-2.5 text-left">
                        <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded font-mono text-[10px] font-semibold text-black" style={{ background: color }}>
                          {i + 1}
                        </span>
                        <span className="flex-1 text-sm font-medium">{r.name}</span>
                        <span className="font-mono text-[11px] text-muted-foreground">{r.files.length}</span>
                      </button>
                      <AnimatePresence initial={false}>
                        {open && (
                          <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: "auto", opacity: 1 }} exit={{ height: 0, opacity: 0 }} transition={{ duration: 0.3, ease }}>
                            <div className="space-y-3 px-3 pb-3">
                              {r.description && <p className="text-[13px] leading-relaxed text-muted-foreground">{r.description}</p>}
                              <div className="space-y-0.5">
                                {r.files.map((p) => (
                                  <FileRow key={p} path={p} onHover={setHoverFile} />
                                ))}
                              </div>
                            </div>
                          </motion.div>
                        )}
                      </AnimatePresence>
                    </div>
                  );
                })}
                {screen.regions.length === 0 && <p className="text-sm text-muted-foreground">No regions mapped for this screen.</p>}
              </div>
            </div>
          </div>

          <div className="mt-14 grid gap-10 lg:grid-cols-12">
            <section className="lg:col-span-7">
              <SectionTitle eyebrow="Behind this screen" title={`${plural(screen.files.length, "file")} make this page work`}>
                Grouped by layer, from what you see down to where the data lives. Hover a file to light up where it appears above.
              </SectionTitle>
              <div className="space-y-6">
                {groups.map(({ layer, files }) => (
                  <div key={layer.id}>
                    <div className="mb-2 flex items-center gap-2 text-sm font-medium">
                      <LayerDot layer={layer.id} /> {layer.name}
                      <span className="font-mono text-xs text-muted-foreground">{files.length}</span>
                    </div>
                    <div className="grid gap-0.5">
                      {files.map((f) => (
                        <FileRow key={f.path} path={f.path} onHover={setHoverFile} />
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            </section>
            <aside className="space-y-8 lg:col-span-5">
              {screen.purpose && (
                <div>
                  <h3 className="mb-2 text-[11px] font-medium uppercase tracking-[0.12em] text-muted-foreground">Why it exists</h3>
                  <Prose text={screen.purpose} />
                </div>
              )}
              {screen.states.length > 0 && (
                <div>
                  <h3 className="mb-2 text-[11px] font-medium uppercase tracking-[0.12em] text-muted-foreground">States this screen can be in</h3>
                  <ul className="space-y-1.5 text-sm text-muted-foreground">
                    {screen.states.map((s) => (
                      <li key={s} className="flex gap-2">
                        <span className="mt-2 h-1 w-1 shrink-0 rounded-full bg-muted-foreground" />
                        {s}
                      </li>
                    ))}
                  </ul>
                </div>
              )}
              {flows.length > 0 && (
                <div>
                  <h3 className="mb-2 flex items-center gap-2 text-[11px] font-medium uppercase tracking-[0.12em] text-muted-foreground">
                    <Waypoints className="h-3.5 w-3.5" /> Flows that start here
                  </h3>
                  <div className="space-y-2">
                    {flows.map((f) => (
                      <button key={f.id} onClick={() => navigate("flows", f.id)} className="group flex w-full items-center gap-3 rounded-lg border bg-card/40 px-3 py-2.5 text-left hover:bg-accent/50">
                        <div className="min-w-0 flex-1">
                          <div className="text-sm font-medium">{f.name}</div>
                          <div className="truncate text-xs text-muted-foreground">{f.trigger}</div>
                        </div>
                        <ArrowUpRight className="h-4 w-4 text-muted-foreground" />
                      </button>
                    ))}
                  </div>
                </div>
              )}
              {features.length > 0 && (
                <div>
                  <h3 className="mb-2 flex items-center gap-2 text-[11px] font-medium uppercase tracking-[0.12em] text-muted-foreground">
                    <Layers className="h-3.5 w-3.5" /> Features on this screen
                  </h3>
                  <div className="flex flex-wrap gap-2">
                    {features.map((f) => (
                      <button key={f.id} onClick={() => navigate("features", f.id)} className="rounded-md border bg-card/40 px-2.5 py-1 text-sm hover:bg-accent">
                        {f.name}
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </aside>
          </div>
        </motion.div>
      </AnimatePresence>
    </div>
  );
}
