import { FileCode2, ChevronRight } from "lucide-react";
import type { ReactNode } from "react";
import { cn } from "@/lib/utils";
import { fileByPath, kindLabel, layerOf, shortName } from "@/lib/atlas";
import { openFile } from "@/lib/router";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";

export function LayerDot({ layer, className }: { layer: string; className?: string }) {
  return <span className={cn("inline-block h-2 w-2 shrink-0 rounded-full", className)} style={{ background: layerOf(layer).color }} />;
}

export function LayerBadge({ layer, className }: { layer: string; className?: string }) {
  const l = layerOf(layer);
  return (
    <span
      className={cn("inline-flex items-center gap-1.5 rounded-md border px-2 py-0.5 text-xs font-medium", className)}
      style={{ borderColor: l.color + "40", background: l.color + "14", color: l.color }}
    >
      <span className="h-1.5 w-1.5 rounded-full" style={{ background: l.color }} />
      {l.name}
    </span>
  );
}

export function KindBadge({ kind }: { kind: string }) {
  return <span className="inline-flex items-center rounded-md border bg-muted/40 px-2 py-0.5 text-xs text-muted-foreground">{kindLabel(kind)}</span>;
}

/** A clickable reference to a file. Hover shows its summary, click opens the file sheet. */
export function FileChip({ path, className, showDir = false, onHover }: { path: string; className?: string; showDir?: boolean; onHover?: (p: string | null) => void }) {
  const f = fileByPath.get(path);
  const l = layerOf(f?.layer);
  const name = showDir ? path.split("/").pop() : shortName(path);
  const dir = path.split("/").slice(0, -1).join("/");
  return (
    <Tooltip delayDuration={250}>
      <TooltipTrigger asChild>
        <button
          onClick={() => openFile(path)}
          onMouseEnter={() => onHover?.(path)}
          onMouseLeave={() => onHover?.(null)}
          className={cn(
            "group inline-flex max-w-full items-center gap-1.5 rounded-md border bg-card/60 px-2 py-1 text-left font-mono text-[12px] leading-none text-foreground/90 transition-all hover:-translate-y-px hover:border-foreground/20 hover:bg-accent",
            className
          )}
        >
          <span className="h-1.5 w-1.5 shrink-0 rounded-full" style={{ background: l.color }} />
          {showDir && dir && <span className="truncate text-muted-foreground">{dir}/</span>}
          <span className="truncate">{name}</span>
        </button>
      </TooltipTrigger>
      <TooltipContent side="top" className="max-w-sm">
        <div className="font-mono text-[11px] text-muted-foreground">{path}</div>
        {f?.summary ? <div className="mt-1 text-[12px] leading-snug">{f.summary}</div> : <div className="mt-1 text-[12px] italic text-muted-foreground">No summary yet</div>}
      </TooltipContent>
    </Tooltip>
  );
}

/** A full-width file row used in lists. */
export function FileRow({ path, note, onHover, active }: { path: string; note?: string; onHover?: (p: string | null) => void; active?: boolean }) {
  const f = fileByPath.get(path);
  if (!f) return null;
  return (
    <button
      onClick={() => openFile(path)}
      onMouseEnter={() => onHover?.(path)}
      onMouseLeave={() => onHover?.(null)}
      className={cn(
        "group flex w-full items-start gap-3 rounded-lg border border-transparent px-3 py-2.5 text-left transition-colors hover:border-border hover:bg-accent/50",
        active && "border-border bg-accent/60"
      )}
    >
      <FileCode2 className="mt-0.5 h-4 w-4 shrink-0" style={{ color: layerOf(f.layer).color }} />
      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-2">
          <span className="truncate font-mono text-[13px]">{f.name}</span>
          <span className="truncate font-mono text-[11px] text-muted-foreground">{f.dir}</span>
        </div>
        <div className="mt-0.5 line-clamp-2 text-[13px] leading-snug text-muted-foreground">{note || f.summary || "—"}</div>
      </div>
      <ChevronRight className="mt-0.5 h-4 w-4 shrink-0 text-muted-foreground opacity-0 transition-opacity group-hover:opacity-100" />
    </button>
  );
}

export function SectionTitle({ eyebrow, title, children, action }: { eyebrow?: string; title: ReactNode; children?: ReactNode; action?: ReactNode }) {
  return (
    <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
      <div className="max-w-3xl">
        {eyebrow && <div className="mb-1.5 font-mono text-[11px] uppercase tracking-[0.14em] text-muted-foreground">{eyebrow}</div>}
        <h2 className="text-xl font-semibold tracking-tight">{title}</h2>
        {children && <p className="mt-1.5 text-sm leading-relaxed text-muted-foreground">{children}</p>}
      </div>
      {action}
    </div>
  );
}

export function Empty({ icon, title, children }: { icon?: ReactNode; title: string; children?: ReactNode }) {
  return (
    <div className="flex flex-col items-center justify-center rounded-xl border border-dashed px-6 py-16 text-center">
      {icon && <div className="mb-3 text-muted-foreground">{icon}</div>}
      <div className="font-medium">{title}</div>
      {children && <div className="mt-1 max-w-sm text-sm text-muted-foreground">{children}</div>}
    </div>
  );
}

export function Kbd({ children }: { children: ReactNode }) {
  return <kbd className="pointer-events-none inline-flex h-5 select-none items-center gap-1 rounded border bg-muted px-1.5 font-mono text-[10px] font-medium text-muted-foreground">{children}</kbd>;
}

export function Prose({ text, className }: { text: string; className?: string }) {
  if (!text) return null;
  // light formatting: blank-line paragraphs, `code`, **bold**
  return (
    <div className={cn("space-y-3 text-[14.5px] leading-relaxed text-foreground/85", className)}>
      {text.split(/\n{2,}/).map((para, i) => (
        <p key={i}>
          {para.split(/(`[^`]+`|\*\*[^*]+\*\*)/g).map((seg, j) =>
            seg.startsWith("`") ? (
              <code key={j} className="rounded bg-muted px-1 py-0.5 font-mono text-[0.85em]">
                {seg.slice(1, -1)}
              </code>
            ) : seg.startsWith("**") ? (
              <strong key={j} className="font-semibold text-foreground">
                {seg.slice(2, -2)}
              </strong>
            ) : (
              seg
            )
          )}
        </p>
      ))}
    </div>
  );
}
