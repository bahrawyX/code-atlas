import { AnimatePresence, motion } from "framer-motion";
import { ChevronLeft, ChevronRight, X } from "lucide-react";
import { useEffect } from "react";
import { atlas } from "@/lib/atlas";
import { navigate, useRoute } from "@/lib/router";
import { Button } from "@/components/ui/button";
import { ease } from "./motion";

/** Presenter mode: a narrated walkthrough that drives the atlas. Arrow keys move, Esc exits. */
export function TourBar() {
  const route = useRoute();
  const raw = route.params.get("tour");
  const idx = raw === null ? -1 : Math.max(0, Math.min(atlas.tour.length - 1, parseInt(raw, 10) || 0));
  const active = idx >= 0 && atlas.tour.length > 0;

  const go = (i: number) => {
    if (i < 0 || i >= atlas.tour.length) return;
    const t = atlas.tour[i].target;
    const params: Record<string, string | number> = { tour: i };
    navigate(t.view, t.view === "lifecycle" || t.view === "glossary" ? undefined : t.id, t.view === "lifecycle" && t.id ? { ...params, stage: t.id } : params);
  };
  const exit = () => navigate(route.view, route.id, { tour: null });

  useEffect(() => {
    if (!active) return;
    const onKey = (e: KeyboardEvent) => {
      if ((e.target as HTMLElement)?.tagName === "INPUT") return;
      if (e.key === "ArrowRight" || e.key === "PageDown") go(idx + 1);
      if (e.key === "ArrowLeft" || e.key === "PageUp") go(idx - 1);
      if (e.key === "Escape") exit();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  const stop = active ? atlas.tour[idx] : null;
  return (
    <AnimatePresence>
      {stop && (
        <motion.div
          initial={{ y: 40, opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          exit={{ y: 40, opacity: 0 }}
          transition={{ duration: 0.4, ease }}
          className="fixed inset-x-0 bottom-4 z-40 mx-auto w-[min(760px,calc(100%-2rem))]"
        >
          <div className="overflow-hidden rounded-2xl border bg-popover/95 shadow-2xl backdrop-blur-xl">
            <div className="h-0.5 bg-muted">
              <motion.div className="h-full bg-sky-400" animate={{ width: `${((idx + 1) / atlas.tour.length) * 100}%` }} transition={{ duration: 0.5, ease }} />
            </div>
            <div className="flex items-start gap-4 p-4">
              <div className="mt-0.5 font-mono text-xs text-muted-foreground">
                {String(idx + 1).padStart(2, "0")}/{String(atlas.tour.length).padStart(2, "0")}
              </div>
              <AnimatePresence mode="wait">
                <motion.div key={idx} initial={{ opacity: 0, x: 10 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -10 }} transition={{ duration: 0.25 }} className="min-w-0 flex-1">
                  <div className="font-semibold">{stop.title}</div>
                  <p className="mt-1 text-sm leading-relaxed text-muted-foreground">{stop.narration}</p>
                </motion.div>
              </AnimatePresence>
              <div className="flex shrink-0 items-center gap-1">
                <Button variant="ghost" size="icon-sm" onClick={() => go(idx - 1)} disabled={idx === 0}>
                  <ChevronLeft />
                </Button>
                <Button size="sm" onClick={() => (idx === atlas.tour.length - 1 ? exit() : go(idx + 1))}>
                  {idx === atlas.tour.length - 1 ? "Finish" : "Next"} {idx < atlas.tour.length - 1 && <ChevronRight />}
                </Button>
                <Button variant="ghost" size="icon-sm" onClick={exit} aria-label="Exit walkthrough">
                  <X />
                </Button>
              </div>
            </div>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
