import { motion } from "framer-motion";
import { ArrowRight, Database, Globe2, KeyRound, Lock, Unlock } from "lucide-react";
import { useEffect } from "react";
import { atlas, modelById } from "@/lib/atlas";
import { navigate, openFile } from "@/lib/router";
import { cn } from "@/lib/utils";
import { FileChip, SectionTitle } from "@/components/atoms";
import { Reveal, ease } from "@/components/motion";

const METHOD_COLOR: Record<string, string> = { GET: "#34d399", POST: "#60a5fa", PUT: "#fbbf24", PATCH: "#fbbf24", DELETE: "#f87171", ANY: "#a1a1aa", MOUNT: "#a78bfa" };

export function DataView({ id }: { id?: string }) {
  useEffect(() => {
    if (id) setTimeout(() => document.getElementById("model-" + id)?.scrollIntoView({ behavior: "smooth", block: "center" }), 300);
  }, [id]);
  const apis = atlas.routes.filter((r) => r.type === "api");
  const pages = atlas.routes.filter((r) => r.type === "page");

  return (
    <div className="mx-auto max-w-6xl space-y-16 px-6 py-10 md:px-10">
      {atlas.dataModels.length > 0 && (
        <section>
          <SectionTitle eyebrow="Data" title="What the app stores">
            The shapes of the data in the database, how they relate, and which code reads or writes them.
          </SectionTitle>
          <div className="grid grid-cols-1 gap-4 [&>*]:min-w-0 md:grid-cols-2">
            {atlas.dataModels.map((m, i) => (
              <Reveal key={m.id} delay={i * 0.04}>
                <div id={"model-" + m.id} className={cn("h-full overflow-hidden rounded-xl border bg-card/40 transition-shadow", id === m.id && "border-amber-400/50 shadow-[0_0_0_4px_rgba(251,191,36,0.08)]")}>
                  <div className="flex items-center gap-2 border-b bg-muted/20 px-4 py-3">
                    <Database className="h-4 w-4 text-amber-400" />
                    <span className="font-mono font-semibold">{m.name}</span>
                    {m.file && (
                      <button onClick={() => openFile(m.file!)} className="ml-auto truncate font-mono text-[11px] text-muted-foreground hover:text-foreground">
                        {m.file}
                      </button>
                    )}
                  </div>
                  <div className="space-y-4 p-4">
                    {m.description && <p className="text-sm leading-relaxed text-muted-foreground">{m.description}</p>}
                    {m.fields.length > 0 && (
                      <div className="divide-y rounded-lg border">
                        {m.fields.map((f) => (
                          <div key={f.name} className="grid grid-cols-[minmax(0,1fr)_minmax(0,1fr)] gap-3 px-3 py-1.5 text-[13px] sm:grid-cols-[140px_120px_1fr]">
                            <span className="truncate font-mono">{f.name}</span>
                            <span className="truncate font-mono text-xs leading-5 text-sky-400">{f.type}</span>
                            <span className="col-span-2 text-xs leading-5 text-muted-foreground sm:col-span-1">{f.note}</span>
                          </div>
                        ))}
                      </div>
                    )}
                    {m.relations.length > 0 && (
                      <div className="flex flex-wrap gap-2">
                        {m.relations.map((r, j) => (
                          <button key={j} onClick={() => modelById.has(r.to) && navigate("data", r.to)} className="inline-flex items-center gap-1.5 rounded-md border px-2 py-1 text-xs hover:bg-accent">
                            <span className="text-muted-foreground">{r.label || r.kind || "relates to"}</span>
                            <ArrowRight className="h-3 w-3 text-muted-foreground" />
                            <span className="font-mono">{modelById.get(r.to)?.name ?? r.to}</span>
                          </button>
                        ))}
                      </div>
                    )}
                    {m.usedBy.length > 0 && (
                      <div>
                        <div className="mb-1.5 text-[11px] uppercase tracking-[0.12em] text-muted-foreground">Read / written by</div>
                        <div className="flex flex-wrap gap-1.5">
                          {m.usedBy.map((p) => (
                            <FileChip key={p} path={p} />
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              </Reveal>
            ))}
          </div>
        </section>
      )}

      {(apis.length > 0 || pages.length > 0) && (
        <section>
          <SectionTitle eyebrow="Routes" title="Every URL the app answers">
            Page routes render a screen; API routes are called by the app (or by outside services like webhooks) and return data.
          </SectionTitle>
          <div className="overflow-hidden rounded-xl border">
            {[...pages, ...apis].map((r, i) => (
              <motion.button
                key={i}
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                transition={{ delay: i * 0.015, duration: 0.3, ease }}
                onClick={() => r.file && openFile(r.file)}
                className="flex w-full items-center gap-3 border-b px-4 py-2.5 text-left last:border-b-0 hover:bg-accent/40"
              >
                {r.type === "page" ? (
                  <span className="w-20 shrink-0 rounded bg-muted px-1.5 py-0.5 text-center font-mono text-[10px] font-semibold text-muted-foreground">PAGE</span>
                ) : (
                  <span className="flex w-20 shrink-0 gap-1">
                    {(r.methods.length ? r.methods : ["ANY"]).slice(0, 2).map((m) => (
                      <span key={m} className="flex-1 rounded px-1 py-0.5 text-center font-mono text-[10px] font-semibold" style={{ color: METHOD_COLOR[m] ?? "#a1a1aa", background: (METHOD_COLOR[m] ?? "#a1a1aa") + "1a" }}>
                        {m}
                      </span>
                    ))}
                  </span>
                )}
                <span className="font-mono text-[13px]">{r.path}</span>
                <span className="ml-auto truncate font-mono text-[11px] text-muted-foreground">{r.file}</span>
              </motion.button>
            ))}
          </div>
        </section>
      )}

      {atlas.env.length > 0 && (
        <section>
          <SectionTitle eyebrow="Configuration" title="Environment variables">
            Settings and secrets the app reads at runtime. <span className="text-foreground">Public</span> ones are bundled into the browser; <span className="text-foreground">secret</span> ones must only ever live on the server.
          </SectionTitle>
          <div className="overflow-hidden rounded-xl border">
            {atlas.env.map((e) => (
              <div key={e.name} className="grid gap-2 border-b px-4 py-3 last:border-b-0 md:grid-cols-[minmax(0,320px)_1fr]">
                <div className="flex items-center gap-2">
                  {e.public ? <Unlock className="h-3.5 w-3.5 shrink-0 text-sky-400" /> : <Lock className="h-3.5 w-3.5 shrink-0 text-amber-400" />}
                  <span className="break-all font-mono text-[12.5px]">{e.name}</span>
                </div>
                <div className="space-y-1.5">
                  <div className="text-[13px] text-muted-foreground">{e.purpose || <span className="italic">Purpose not described</span>}</div>
                  {e.files.length > 0 && (
                    <div className="flex flex-wrap gap-1">
                      {e.files.slice(0, 6).map((p) => (
                        <FileChip key={p} path={p} className="py-0.5 text-[11px]" />
                      ))}
                    </div>
                  )}
                </div>
              </div>
            ))}
          </div>
          <p className="mt-3 flex items-center gap-1.5 text-xs text-muted-foreground">
            <KeyRound className="h-3.5 w-3.5" /> Values are never read or shown — only names and where they're used.
          </p>
        </section>
      )}

      {!atlas.dataModels.length && !atlas.routes.length && !atlas.env.length && (
        <div className="flex items-center gap-2 text-muted-foreground">
          <Globe2 className="h-4 w-4" /> No data models, routes or environment variables were found.
        </div>
      )}
    </div>
  );
}
