import { AnimatePresence, motion } from "framer-motion";
import { ArrowRight, ChevronLeft, ChevronRight, Flag, Pause, Play, RotateCcw, Waypoints, Zap } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { atlas, flowById, shortName, layerOf, layerOrder, screenById, type Flow } from "@/lib/atlas";
import { navigate } from "@/lib/router";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Empty, FileChip, Prose } from "@/components/atoms";
import { ease } from "@/components/motion";

const SPECIAL_LANES: Record<string, { name: string; color: string; order: number }> = {
  user: { name: "User", color: "#e4e4e7", order: -1 },
  browser: { name: "Browser", color: "#d4d4d8", order: -0.5 },
  external: { name: "External", color: "#f87171", order: 999 },
};

function laneInfo(id: string) {
  const s = SPECIAL_LANES[id];
  if (s) return { id, ...s };
  const l = layerOf(id);
  return { id, name: l.name, color: l.color, order: layerOrder.get(id) ?? 500 };
}

const ROW = 76;

function Sequence({ flow, step, setStep }: { flow: Flow; step: number; setStep: (i: number) => void }) {
  const lanes = useMemo(() => [...new Set(flow.steps.map((s) => s.lane))].map(laneInfo).sort((a, b) => a.order - b.order), [flow]);
  const laneIdx = new Map(lanes.map((l, i) => [l.id, i]));
  const n = lanes.length;
  const H = flow.steps.length * ROW;
  const pos = (i: number) => {
    const li = laneIdx.get(flow.steps[i].lane) ?? 0;
    return { x: ((li + 0.5) / n) * 100, y: i * ROW + ROW / 2, li };
  };
  const cur = pos(step);

  return (
    <div className="overflow-hidden rounded-xl border bg-card/30">
      {/* lane headers */}
      <div className="grid border-b bg-muted/20" style={{ gridTemplateColumns: `repeat(${n}, minmax(0, 1fr))` }}>
        {lanes.map((l, i) => (
          <div key={l.id} className={cn("flex items-center justify-center gap-2 px-2 py-2.5 text-xs font-medium transition-colors", i === cur.li ? "text-foreground" : "text-muted-foreground")}>
            <span className="h-2 w-2 rounded-full" style={{ background: l.color }} />
            <span className="truncate">{l.name}</span>
          </div>
        ))}
      </div>
      <div className="relative" style={{ height: H + 16 }}>
        {/* active row band */}
        <motion.div className="absolute inset-x-0 bg-accent/40" style={{ height: ROW }} animate={{ top: step * ROW + 8 }} transition={{ type: "spring", stiffness: 300, damping: 32 }} />
        <svg className="pointer-events-none absolute inset-0 h-full w-full" viewBox={`0 0 100 ${H + 16}`} preserveAspectRatio="none">
          {lanes.map((l, i) => (
            <line key={l.id} x1={((i + 0.5) / n) * 100} x2={((i + 0.5) / n) * 100} y1={0} y2={H + 16} stroke={l.color} strokeOpacity={0.15} strokeDasharray="3 5" vectorEffect="non-scaling-stroke" />
          ))}
          {flow.steps.slice(1).map((_, k) => {
            const a = pos(k), b = pos(k + 1);
            const d = `M ${a.x} ${a.y + 8} C ${a.x} ${a.y + 8 + ROW * 0.55}, ${b.x} ${b.y + 8 - ROW * 0.55}, ${b.x} ${b.y + 8}`;
            const done = k + 1 <= step;
            return (
              <g key={k}>
                <path d={d} fill="none" stroke="hsl(var(--muted-foreground))" strokeOpacity={0.18} strokeWidth={1.5} vectorEffect="non-scaling-stroke" />
                <motion.path
                  d={d}
                  fill="none"
                  stroke={laneInfo(flow.steps[k + 1].lane).color}
                  strokeWidth={2}
                  vectorEffect="non-scaling-stroke"
                  initial={false}
                  animate={{ opacity: done ? 0.9 : 0 }}
                  transition={{ duration: 0.45, ease }}
                />
              </g>
            );
          })}
        </svg>

        {flow.steps.map((s, i) => {
          const p = pos(i);
          const c = laneInfo(s.lane).color;
          const reached = i <= step;
          const rightSide = p.li < n - 1 || n === 1;
          return (
            <div key={i} className="absolute" style={{ left: `${p.x}%`, top: p.y + 8 }}>
              <button
                onClick={() => setStep(i)}
                className="absolute -translate-x-1/2 -translate-y-1/2 rounded-full"
                style={{ width: 28, height: 28 }}
                aria-label={`Step ${i + 1}: ${s.title}`}
              >
                <span
                  className="flex h-full w-full items-center justify-center rounded-full border-2 font-mono text-[11px] font-semibold transition-all duration-300"
                  style={{ borderColor: c, background: reached ? c : "hsl(var(--background))", color: reached ? "#0a0a0a" : c, transform: i === step ? "scale(1.15)" : "scale(1)" }}
                >
                  {i + 1}
                </span>
              </button>
              <button
                onClick={() => setStep(i)}
                className={cn("absolute top-1/2 w-max max-w-[min(260px,28vw)] -translate-y-1/2 rounded-md px-2 py-1 text-left transition-opacity", rightSide ? "left-5" : "right-5 text-right", i === step ? "opacity-100" : reached ? "opacity-80" : "opacity-45 hover:opacity-80")}
              >
                <div className="truncate text-[13px] font-medium leading-tight">{s.title}</div>
                {s.file && <div className="truncate font-mono text-[10.5px] text-muted-foreground">{shortName(s.file)}</div>}
              </button>
            </div>
          );
        })}

        {/* travelling focus ring: glides to the active step and pulses */}
        <motion.div
          className="pointer-events-none absolute"
          initial={false}
          animate={{ left: `${cur.x}%`, top: cur.y + 8 }}
          transition={{ type: "spring", stiffness: 140, damping: 20 }}
        >
          <motion.span
            className="absolute rounded-full border-2"
            style={{ left: -22, top: -22, width: 44, height: 44, borderColor: laneInfo(flow.steps[step].lane).color, boxShadow: `0 0 24px ${laneInfo(flow.steps[step].lane).color}55` }}
            animate={{ scale: [1, 1.18, 1], opacity: [0.9, 0.4, 0.9] }}
            transition={{ duration: 1.8, repeat: Infinity, ease: "easeInOut" }}
          />
        </motion.div>
      </div>
    </div>
  );
}

export function FlowsView({ id, params }: { id?: string; params: URLSearchParams }) {
  const flow = (id && flowById.get(id)) || atlas.flows[0];
  const step = Math.min(Math.max(0, parseInt(params.get("step") ?? "0", 10) || 0), Math.max(0, (flow?.steps.length ?? 1) - 1));
  const [playing, setPlaying] = useState(false);

  const setStep = (i: number) => flow && navigate("flows", flow.id, { step: i });

  useEffect(() => {
    if (!playing || !flow) return;
    if (step >= flow.steps.length - 1) {
      setPlaying(false);
      return;
    }
    const t = setTimeout(() => setStep(step + 1), 2600);
    return () => clearTimeout(t);
  }, [playing, step, flow]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => setPlaying(false), [flow?.id]);

  if (!flow || !flow.steps.length)
    return (
      <div className="p-10">
        <Empty icon={<Waypoints className="h-6 w-6" />} title="No flows mapped yet" />
      </div>
    );
  const s = flow.steps[step];
  const lane = laneInfo(s.lane);
  const screen = flow.screen ? screenById.get(flow.screen) : undefined;

  return (
    <div className="mx-auto max-w-[1400px] px-6 py-8 md:px-10">
      <div className="-mx-1 mb-6 flex gap-1 overflow-x-auto pb-1 scrollbar-thin">
        {atlas.flows.map((f) => (
          <button key={f.id} onClick={() => navigate("flows", f.id)} className={cn("relative shrink-0 rounded-lg px-3 py-1.5 text-sm transition-colors", f.id === flow.id ? "text-foreground" : "text-muted-foreground hover:text-foreground")}>
            {f.id === flow.id && <motion.span layoutId="flow-pill" className="absolute inset-0 rounded-lg border bg-accent" transition={{ type: "spring", stiffness: 400, damping: 34 }} />}
            <span className="relative">{f.name}</span>
          </button>
        ))}
      </div>

      <AnimatePresence mode="wait">
        <motion.div key={flow.id} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -8 }} transition={{ duration: 0.3, ease }}>
          <div className="mb-6 max-w-3xl">
            <h1 className="text-3xl font-semibold tracking-tight">{flow.name}</h1>
            {flow.description && <p className="mt-2 text-[15px] leading-relaxed text-muted-foreground">{flow.description}</p>}
            <div className="mt-4 flex flex-wrap items-center gap-2 text-sm">
              {flow.trigger && (
                <span className="inline-flex items-center gap-1.5 rounded-md border bg-card/50 px-2.5 py-1">
                  <Zap className="h-3.5 w-3.5 text-amber-400" /> {flow.trigger}
                </span>
              )}
              {flow.outcome && (
                <>
                  <ArrowRight className="h-4 w-4 text-muted-foreground" />
                  <span className="inline-flex items-center gap-1.5 rounded-md border bg-card/50 px-2.5 py-1">
                    <Flag className="h-3.5 w-3.5 text-emerald-400" /> {flow.outcome}
                  </span>
                </>
              )}
              {screen && (
                <button onClick={() => navigate("screens", screen.id)} className="text-muted-foreground underline-offset-4 hover:text-foreground hover:underline">
                  starts on {screen.name}
                </button>
              )}
            </div>
          </div>

          <div className="grid grid-cols-1 gap-6 [&>*]:min-w-0 xl:grid-cols-12">
            <div className="xl:col-span-8">
              <div className="mb-3 flex items-center gap-2">
                <Button size="sm" onClick={() => (step >= flow.steps.length - 1 ? (setStep(0), setPlaying(true)) : setPlaying((p) => !p))}>
                  {playing ? <Pause /> : step >= flow.steps.length - 1 ? <RotateCcw /> : <Play />}
                  {playing ? "Pause" : step >= flow.steps.length - 1 ? "Replay" : "Play"}
                </Button>
                <Button variant="outline" size="icon-sm" onClick={() => setStep(Math.max(0, step - 1))} disabled={step === 0}>
                  <ChevronLeft />
                </Button>
                <Button variant="outline" size="icon-sm" onClick={() => setStep(Math.min(flow.steps.length - 1, step + 1))} disabled={step === flow.steps.length - 1}>
                  <ChevronRight />
                </Button>
                <div className="ml-2 h-1 flex-1 overflow-hidden rounded-full bg-muted">
                  <motion.div className="h-full rounded-full" style={{ background: lane.color }} animate={{ width: `${((step + 1) / flow.steps.length) * 100}%` }} transition={{ duration: 0.4, ease }} />
                </div>
                <span className="font-mono text-xs tabular-nums text-muted-foreground">
                  {step + 1}/{flow.steps.length}
                </span>
              </div>
              <Sequence flow={flow} step={step} setStep={setStep} />
            </div>

            <div className="xl:col-span-4">
              <div className="sticky top-4">
                <AnimatePresence mode="wait">
                  <motion.div key={step} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -10 }} transition={{ duration: 0.25, ease }} className="overflow-hidden rounded-xl border bg-card">
                    <div className="h-1" style={{ background: lane.color }} />
                    <div className="space-y-4 p-5">
                      <div className="flex items-center gap-2 text-xs text-muted-foreground">
                        <span className="font-mono">STEP {step + 1}</span>
                        <span>·</span>
                        <span className="inline-flex items-center gap-1.5">
                          <span className="h-1.5 w-1.5 rounded-full" style={{ background: lane.color }} />
                          {lane.name}
                        </span>
                      </div>
                      <h3 className="text-lg font-semibold leading-snug">{s.title}</h3>
                      <Prose text={s.description} className="text-[14px]" />
                      {s.file && (
                        <div className="space-y-1.5">
                          <div className="text-[11px] uppercase tracking-[0.12em] text-muted-foreground">Happens in</div>
                          <FileChip path={s.file} showDir />
                          {s.symbol && <div className="font-mono text-xs text-muted-foreground">→ {s.symbol}</div>}
                        </div>
                      )}
                      {s.data && (
                        <div className="space-y-1.5">
                          <div className="text-[11px] uppercase tracking-[0.12em] text-muted-foreground">Data passed along</div>
                          <code className="block whitespace-pre-wrap rounded-md bg-muted/60 px-2.5 py-2 font-mono text-[12px]">{s.data}</code>
                        </div>
                      )}
                    </div>
                  </motion.div>
                </AnimatePresence>
                {flow.features.length > 0 && (
                  <div className="mt-4 flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                    Part of
                    {flow.features.map((fid) => (
                      <button key={fid} onClick={() => navigate("features", fid)} className="rounded-md border px-2 py-0.5 text-foreground hover:bg-accent">
                        {atlas.features.find((f) => f.id === fid)?.name}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>
        </motion.div>
      </AnimatePresence>
    </div>
  );
}
