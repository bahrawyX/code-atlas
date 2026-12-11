import { motion, useScroll, useSpring } from "framer-motion";
import { Workflow } from "lucide-react";
import { useEffect, useRef, useState, type RefObject } from "react";
import { atlas } from "@/lib/atlas";
import { cn } from "@/lib/utils";
import { Empty, FileChip, Prose, SectionTitle } from "@/components/atoms";
import { ease } from "@/components/motion";

function ProgressRail({ target, container }: { target: RefObject<HTMLDivElement>; container: RefObject<HTMLElement> }) {
  const { scrollYProgress } = useScroll({ target, container, offset: ["start 70%", "end 60%"] });
  const scaleY = useSpring(scrollYProgress, { stiffness: 120, damping: 30 });
  return (
    <div className="absolute bottom-0 left-[19px] top-0 w-px bg-border md:left-[23px]">
      <motion.div className="h-full w-full origin-top bg-gradient-to-b from-sky-400 via-emerald-400 to-amber-400" style={{ scaleY }} />
    </div>
  );
}

export function LifecycleView({ params }: { params: URLSearchParams }) {
  const ref = useRef<HTMLDivElement>(null);
  const containerRef = useRef<HTMLElement | null>(null);
  const [ready, setReady] = useState(false);
  const focus = params.get("stage");

  useEffect(() => {
    containerRef.current = document.querySelector("main");
    setReady(true);
  }, []);

  useEffect(() => {
    if (!focus) return;
    const t = setTimeout(() => document.getElementById("stage-" + focus)?.scrollIntoView({ behavior: "smooth", block: "center" }), 350);
    return () => clearTimeout(t);
  }, [focus]);

  if (!atlas.lifecycle.length)
    return (
      <div className="p-10">
        <Empty icon={<Workflow className="h-6 w-6" />} title="No lifecycle mapped yet" />
      </div>
    );

  return (
    <div className="mx-auto max-w-4xl px-6 py-10 md:px-10">
      <SectionTitle eyebrow="The full cycle" title="From first boot to production">
        Follow the app's life in order: how it starts, how a request is handled, how screens render and update, how data is saved, and how it ships. Each stage names the files responsible.
      </SectionTitle>
      <div ref={ref} className="relative mt-10">
        {ready && <ProgressRail target={ref} container={containerRef as RefObject<HTMLElement>} />}
        <div className="space-y-6">
          {atlas.lifecycle.map((s, i) => {
            const newPhase = s.phase && s.phase !== atlas.lifecycle[i - 1]?.phase;
            const focused = focus === s.id;
            return (
              <div key={s.id} id={"stage-" + s.id}>
                {newPhase && (
                  <div className="relative mb-4 ml-12 mt-10 font-mono text-[11px] uppercase tracking-[0.16em] text-muted-foreground first:mt-0 md:ml-16">{s.phase}</div>
                )}
                <motion.div
                  initial={{ opacity: 0, x: -12 }}
                  whileInView={{ opacity: 1, x: 0 }}
                  viewport={{ once: true, margin: "-60px" }}
                  transition={{ duration: 0.5, ease }}
                  className="relative flex gap-4 md:gap-6"
                >
                  <div className={cn("relative z-10 flex h-10 w-10 shrink-0 items-center justify-center rounded-full border-2 bg-background font-mono text-sm font-semibold md:h-12 md:w-12", focused && "border-sky-400 text-sky-400")}>
                    {String(i + 1).padStart(2, "0")}
                  </div>
                  <div className={cn("min-w-0 flex-1 rounded-xl border bg-card/40 p-5 transition-shadow", focused && "border-sky-400/50 shadow-[0_0_0_4px_rgba(56,189,248,0.08)]")}>
                    <h3 className="text-lg font-semibold">{s.title}</h3>
                    <Prose text={s.description} className="mt-1.5 text-[14.5px] text-muted-foreground" />
                    {s.detail && <Prose text={s.detail} className="mt-3 text-[14px]" />}
                    {s.files.length > 0 && (
                      <div className="mt-4 flex flex-wrap gap-1.5">
                        {s.files.map((p) => (
                          <FileChip key={p} path={p} />
                        ))}
                      </div>
                    )}
                  </div>
                </motion.div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
