import { motion } from "framer-motion";
import { ArrowRight, Check, Copy, Play, Terminal } from "lucide-react";
import { useState } from "react";
import { atlas } from "@/lib/atlas";
import { navigate } from "@/lib/router";
import { Button } from "@/components/ui/button";
import { FileChip, Prose, SectionTitle } from "@/components/atoms";
import { CountUp, Reveal, ease, fadeUp, stagger } from "@/components/motion";

const CATEGORY_LABEL: Record<string, string> = {
  framework: "Framework", ui: "UI", "ui-kit": "Components", styling: "Styling", animation: "Animation", routing: "Routing",
  state: "State", "data-fetching": "Data fetching", api: "API", server: "Server", database: "Database", "backend-service": "Backend service",
  auth: "Auth", payments: "Payments", ai: "AI", realtime: "Realtime", jobs: "Background jobs", storage: "Storage", email: "Email",
  cache: "Cache", search: "Search", analytics: "Analytics", monitoring: "Monitoring", testing: "Testing", build: "Build", language: "Language",
  validation: "Validation", forms: "Forms", charts: "Charts", icons: "Icons", editor: "Editor", "3d": "3D", diagram: "Diagrams", tooling: "Tooling", infra: "Infra",
};

function Cmd({ label, command }: { label: string; command: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <div className="flex items-center gap-3 rounded-lg border bg-card/50 px-3 py-2">
      <Terminal className="h-4 w-4 shrink-0 text-muted-foreground" />
      <div className="min-w-0 flex-1">
        <div className="text-xs text-muted-foreground">{label}</div>
        <code className="block truncate font-mono text-[13px]">{command}</code>
      </div>
      <button
        className="rounded p-1.5 text-muted-foreground hover:bg-accent hover:text-foreground"
        onClick={() => {
          navigator.clipboard?.writeText(command);
          setCopied(true);
          setTimeout(() => setCopied(false), 1200);
        }}
      >
        {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
      </button>
    </div>
  );
}

export function OverviewView() {
  const m = atlas.meta;
  const maxLoc = Math.max(1, ...atlas.layers.map((l) => l.loc));
  const coreFiles = atlas.files.filter((f) => f.importance >= 3).slice(0, 14);
  const stackByCat = new Map<string, typeof m.stack>();
  for (const s of m.stack) {
    if (!stackByCat.has(s.category)) stackByCat.set(s.category, []);
    stackByCat.get(s.category)!.push(s);
  }
  const stats = [
    { label: "Files", value: m.stats.files, view: "files" as const },
    { label: "Lines of code", value: m.stats.loc, view: "files" as const },
    { label: "Screens", value: atlas.screens.length, view: "screens" as const },
    { label: "Features", value: atlas.features.length, view: "features" as const },
    { label: "Flows", value: atlas.flows.length, view: "flows" as const },
  ];

  return (
    <div>
      {/* Hero */}
      <section className="relative overflow-hidden border-b">
        <div className="bg-grid mask-fade-b absolute inset-0" />
        <motion.div variants={stagger(0.08)} initial="hidden" animate="show" className="relative mx-auto max-w-6xl px-6 pb-12 pt-14 md:px-10 md:pt-20">
          <motion.div variants={fadeUp} className="mb-4 inline-flex items-center gap-2 rounded-full border bg-card/60 px-3 py-1 font-mono text-[11px] text-muted-foreground backdrop-blur">
            <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
            {m.repoName} · mapped {atlas.coverage.documentedPct}% of files
          </motion.div>
          <motion.h1 variants={fadeUp} className="text-4xl font-semibold tracking-tight md:text-6xl">
            {m.name}
          </motion.h1>
          {m.tagline && (
            <motion.p variants={fadeUp} className="mt-3 max-w-2xl text-lg text-muted-foreground md:text-xl">
              {m.tagline}
            </motion.p>
          )}
          {m.summary && (
            <motion.div variants={fadeUp} className="mt-6 max-w-3xl">
              <Prose text={m.summary} className="text-[15.5px]" />
            </motion.div>
          )}
          <motion.div variants={fadeUp} className="mt-8 flex flex-wrap gap-3">
            {atlas.tour.length > 0 && (
              <Button size="lg" onClick={() => navigate(atlas.tour[0].target.view, atlas.tour[0].target.id, { tour: 0 })}>
                <Play className="h-4 w-4" /> Start the walkthrough
              </Button>
            )}
            {atlas.screens.length > 0 && (
              <Button size="lg" variant="outline" onClick={() => navigate("screens", atlas.screens[0].id)}>
                Explore screens <ArrowRight className="h-4 w-4" />
              </Button>
            )}
          </motion.div>
        </motion.div>
      </section>

      <div className="mx-auto max-w-6xl space-y-16 px-6 py-12 md:px-10">
        {/* Stats */}
        <motion.div variants={stagger(0.06, 0.2)} initial="hidden" animate="show" className="grid grid-cols-2 gap-px overflow-hidden rounded-xl border bg-border sm:grid-cols-3 lg:grid-cols-5">
          {stats.map((s) => (
            <motion.button key={s.label} variants={fadeUp} onClick={() => navigate(s.view)} className="group bg-background p-5 text-left transition-colors hover:bg-accent/40">
              <CountUp value={s.value} className="block text-3xl font-semibold tabular-nums tracking-tight" />
              <div className="mt-1 flex items-center gap-1 text-sm text-muted-foreground">
                {s.label}
                <ArrowRight className="h-3 w-3 opacity-0 transition-all group-hover:translate-x-0.5 group-hover:opacity-100" />
              </div>
            </motion.button>
          ))}
        </motion.div>

        {/* Architecture */}
        <section>
          <SectionTitle eyebrow="Architecture" title="How the app is layered">
            Every file belongs to one layer. Requests travel down the stack — from what the user sees, through logic and the server, to the data — and results travel back up. Click a layer to see its files.
          </SectionTitle>
          {m.architecture && (
            <Reveal className="mb-6 max-w-3xl">
              <Prose text={m.architecture} />
            </Reveal>
          )}
          <div className="space-y-2">
            {atlas.layers
              .filter((l) => l.count > 0)
              .map((l, i) => (
                <Reveal key={l.id} delay={i * 0.06}>
                  <button onClick={() => navigate("files", undefined, { layer: l.id })} className="group relative flex w-full items-center gap-4 overflow-hidden rounded-xl border bg-card/40 p-4 text-left transition-colors hover:bg-card">
                    <motion.div
                      className="absolute inset-y-0 left-0 opacity-[0.07] transition-opacity group-hover:opacity-[0.12]"
                      style={{ background: l.color }}
                      initial={{ width: 0 }}
                      whileInView={{ width: `${Math.max(4, (l.loc / maxLoc) * 100)}%` }}
                      viewport={{ once: true }}
                      transition={{ duration: 1, ease, delay: 0.1 + i * 0.06 }}
                    />
                    <span className="relative h-10 w-1.5 shrink-0 rounded-full" style={{ background: l.color }} />
                    <div className="relative min-w-0 flex-1">
                      <div className="flex items-baseline gap-2">
                        <span className="font-semibold">{l.name}</span>
                        <span className="font-mono text-xs text-muted-foreground">{l.id}</span>
                      </div>
                      <div className="mt-0.5 text-sm text-muted-foreground">{l.description}</div>
                    </div>
                    <div className="relative shrink-0 text-right">
                      <div className="font-mono text-sm tabular-nums">{l.count} files</div>
                      <div className="font-mono text-xs tabular-nums text-muted-foreground">{l.loc.toLocaleString()} lines</div>
                    </div>
                    <ArrowRight className="relative h-4 w-4 shrink-0 text-muted-foreground transition-transform group-hover:translate-x-0.5" />
                  </button>
                </Reveal>
              ))}
          </div>
        </section>

        {/* Stack */}
        {m.stack.length > 0 && (
          <section>
            <SectionTitle eyebrow="Tech stack" title="What it's built with" />
            <div className="grid grid-cols-1 gap-3 [&>*]:min-w-0 sm:grid-cols-2 lg:grid-cols-3">
              {[...stackByCat.entries()].map(([cat, items], i) => (
                <Reveal key={cat} delay={i * 0.03}>
                  <div className="h-full rounded-xl border bg-card/40 p-4">
                    <div className="mb-2 font-mono text-[11px] uppercase tracking-wider text-muted-foreground">{CATEGORY_LABEL[cat] ?? cat}</div>
                    <div className="space-y-2">
                      {items.map((s) => (
                        <div key={s.name}>
                          <div className="text-sm font-medium">{s.name}</div>
                          {s.role && <div className="text-[13px] leading-snug text-muted-foreground">{s.role}</div>}
                        </div>
                      ))}
                    </div>
                  </div>
                </Reveal>
              ))}
            </div>
          </section>
        )}

        {/* Core files + run */}
        <div className="grid grid-cols-1 gap-10 [&>*]:min-w-0 lg:grid-cols-5">
          {coreFiles.length > 0 && (
            <section className="lg:col-span-3">
              <SectionTitle eyebrow="Start here" title="The files that matter most">
                If you only read a handful of files, read these. Hover for a one-line summary, click for the full story.
              </SectionTitle>
              <div className="flex flex-wrap gap-2">
                {coreFiles.map((f) => (
                  <FileChip key={f.path} path={f.path} showDir />
                ))}
              </div>
            </section>
          )}
          {m.howToRun.length > 0 && (
            <section className="lg:col-span-2">
              <SectionTitle eyebrow="Run it" title="Commands" />
              <div className="space-y-2">
                {m.howToRun.map((c) => (
                  <Cmd key={c.command} {...c} />
                ))}
              </div>
            </section>
          )}
        </div>
      </div>
    </div>
  );
}
