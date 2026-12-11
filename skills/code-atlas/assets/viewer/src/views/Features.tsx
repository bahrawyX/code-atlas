import { motion } from "framer-motion";
import { ArrowLeft, ArrowRight, MonitorSmartphone, Quote, Sparkles, Waypoints } from "lucide-react";
import { atlas, featureById, flowById, groupByLayer, screenById } from "@/lib/atlas";
import { navigate } from "@/lib/router";
import { plural } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Empty, FileRow, LayerDot, SectionTitle } from "@/components/atoms";
import { ease, fadeUp, stagger } from "@/components/motion";

function FeatureGrid() {
  if (!atlas.features.length)
    return (
      <div className="p-10">
        <Empty icon={<Sparkles className="h-6 w-6" />} title="No features mapped yet" />
      </div>
    );
  return (
    <div className="mx-auto max-w-6xl px-6 py-10 md:px-10">
      <SectionTitle eyebrow="Features" title="What people can do with the app">
        Each feature is traced through every layer of code that makes it work — open one to see the full slice.
      </SectionTitle>
      <motion.div variants={stagger(0.05)} initial="hidden" animate="show" className="grid grid-cols-1 gap-4 [&>*]:min-w-0 sm:grid-cols-2 lg:grid-cols-3">
        {atlas.features.map((f) => {
          const groups = groupByLayer(f.files);
          return (
            <motion.button
              key={f.id}
              variants={fadeUp}
              whileHover={{ y: -3 }}
              transition={{ type: "spring", stiffness: 400, damping: 30 }}
              onClick={() => navigate("features", f.id)}
              className="group flex h-full flex-col rounded-xl border bg-card/40 p-5 text-left transition-colors hover:border-foreground/20 hover:bg-card"
            >
              <div className="flex items-start justify-between gap-3">
                <h3 className="font-semibold leading-snug">{f.name}</h3>
                <ArrowRight className="mt-0.5 h-4 w-4 shrink-0 text-muted-foreground transition-transform group-hover:translate-x-0.5" />
              </div>
              <p className="mt-2 line-clamp-3 flex-1 text-sm leading-relaxed text-muted-foreground">{f.description}</p>
              <div className="mt-4 flex h-1.5 overflow-hidden rounded-full bg-muted">
                {groups.map((g) => (
                  <div key={g.layer.id} style={{ width: `${(g.files.length / Math.max(1, f.files.length)) * 100}%`, background: g.layer.color }} />
                ))}
              </div>
              <div className="mt-2 flex gap-3 text-xs text-muted-foreground">
                <span>{plural(f.files.length, "file")}</span>
                {f.screens.length > 0 && <span>{plural(f.screens.length, "screen")}</span>}
                {f.flows.length > 0 && <span>{plural(f.flows.length, "flow")}</span>}
              </div>
            </motion.button>
          );
        })}
      </motion.div>
    </div>
  );
}

export function FeaturesView({ id }: { id?: string }) {
  const f = id ? featureById.get(id) : undefined;
  if (!f) return <FeatureGrid />;
  const groups = groupByLayer(f.files);
  const idx = atlas.features.findIndex((x) => x.id === f.id);
  const next = atlas.features[(idx + 1) % atlas.features.length];

  return (
    <div className="mx-auto max-w-[1400px] px-6 py-8 md:px-10">
      <Button variant="ghost" size="sm" className="-ml-2 mb-4 text-muted-foreground" onClick={() => navigate("features")}>
        <ArrowLeft className="h-4 w-4" /> All features
      </Button>
      <motion.div variants={stagger(0.07)} initial="hidden" animate="show">
        <motion.div variants={fadeUp} className="font-mono text-[11px] uppercase tracking-[0.14em] text-muted-foreground">
          Feature {idx + 1} of {atlas.features.length}
        </motion.div>
        <motion.h1 variants={fadeUp} className="mt-1 text-3xl font-semibold tracking-tight md:text-4xl">
          {f.name}
        </motion.h1>
        <motion.p variants={fadeUp} className="mt-3 max-w-3xl text-[15.5px] leading-relaxed text-muted-foreground">
          {f.description}
        </motion.p>
        {f.userStory && (
          <motion.blockquote variants={fadeUp} className="mt-6 flex max-w-3xl gap-3 rounded-xl border bg-card/40 p-4 text-[15px] italic leading-relaxed">
            <Quote className="h-4 w-4 shrink-0 text-muted-foreground" />
            {f.userStory}
          </motion.blockquote>
        )}
      </motion.div>

      <section className="mt-12">
        <SectionTitle eyebrow="Slice through the stack" title="Every file this feature touches">
          Read left to right: what the user sees, the logic that reacts, the server that decides, and the data that's stored.
        </SectionTitle>
        <div className="-mx-6 overflow-x-auto px-6 pb-2 md:-mx-10 md:px-10">
          <div className="flex min-w-max gap-4">
            {groups.map(({ layer, files }, gi) => (
              <motion.div
                key={layer.id}
                initial={{ opacity: 0, x: -16 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ duration: 0.5, ease, delay: 0.15 + gi * 0.1 }}
                className="relative w-[300px] shrink-0 rounded-xl border bg-card/30"
              >
                <div className="flex items-center gap-2 border-b px-4 py-3" style={{ boxShadow: `inset 0 2px 0 ${layer.color}` }}>
                  <LayerDot layer={layer.id} />
                  <span className="text-sm font-medium">{layer.name}</span>
                  <span className="ml-auto font-mono text-xs text-muted-foreground">{files.length}</span>
                </div>
                <div className="space-y-0.5 p-1.5">
                  {files.map((file) => (
                    <FileRow key={file.path} path={file.path} />
                  ))}
                </div>
                {gi < groups.length - 1 && (
                  <div className="absolute -right-[13px] top-5 z-10 flex h-6 w-6 items-center justify-center rounded-full border bg-background">
                    <ArrowRight className="h-3 w-3 text-muted-foreground" />
                  </div>
                )}
              </motion.div>
            ))}
          </div>
        </div>
      </section>

      <div className="mt-12 grid gap-8 md:grid-cols-2">
        {f.screens.length > 0 && (
          <section>
            <h3 className="mb-3 flex items-center gap-2 text-[11px] font-medium uppercase tracking-[0.12em] text-muted-foreground">
              <MonitorSmartphone className="h-3.5 w-3.5" /> Where users meet it
            </h3>
            <div className="space-y-2">
              {f.screens.map((sid) => {
                const s = screenById.get(sid)!;
                return (
                  <button key={sid} onClick={() => navigate("screens", sid)} className="group flex w-full items-center justify-between rounded-lg border bg-card/40 px-4 py-3 text-left hover:bg-accent/50">
                    <div>
                      <div className="text-sm font-medium">{s.name}</div>
                      <div className="font-mono text-xs text-muted-foreground">{s.route}</div>
                    </div>
                    <ArrowRight className="h-4 w-4 text-muted-foreground transition-transform group-hover:translate-x-0.5" />
                  </button>
                );
              })}
            </div>
          </section>
        )}
        {f.flows.length > 0 && (
          <section>
            <h3 className="mb-3 flex items-center gap-2 text-[11px] font-medium uppercase tracking-[0.12em] text-muted-foreground">
              <Waypoints className="h-3.5 w-3.5" /> How it runs, step by step
            </h3>
            <div className="space-y-2">
              {f.flows.map((fid) => {
                const fl = flowById.get(fid)!;
                return (
                  <button key={fid} onClick={() => navigate("flows", fid)} className="group flex w-full items-center justify-between rounded-lg border bg-card/40 px-4 py-3 text-left hover:bg-accent/50">
                    <div>
                      <div className="text-sm font-medium">{fl.name}</div>
                      <div className="text-xs text-muted-foreground">{plural(fl.steps.length, "step")} · {fl.trigger}</div>
                    </div>
                    <ArrowRight className="h-4 w-4 text-muted-foreground transition-transform group-hover:translate-x-0.5" />
                  </button>
                );
              })}
            </div>
          </section>
        )}
      </div>

      {atlas.features.length > 1 && (
        <button onClick={() => navigate("features", next.id)} className="group mt-14 flex w-full items-center justify-between rounded-xl border bg-card/30 p-5 text-left transition-colors hover:bg-card">
          <div>
            <div className="text-xs text-muted-foreground">Next feature</div>
            <div className="mt-0.5 font-semibold">{next.name}</div>
          </div>
          <ArrowRight className="h-5 w-5 text-muted-foreground transition-transform group-hover:translate-x-1" />
        </button>
      )}
    </div>
  );
}
