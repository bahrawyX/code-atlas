import { motion } from "framer-motion";
import { BookOpen, Boxes, Compass, FolderTree, LayoutDashboard, MonitorSmartphone, Moon, Play, Search, Sparkles, Sun, Waypoints, Workflow } from "lucide-react";
import { useState } from "react";
import { atlas, type ViewId } from "@/lib/atlas";
import { navigate } from "@/lib/router";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Kbd } from "./atoms";

export const NAV: { id: ViewId; label: string; icon: typeof Compass; count?: number; hint: string }[] = [
  { id: "overview", label: "Overview", icon: LayoutDashboard, hint: "What the app is and how it's built" },
  { id: "screens", label: "Screens", icon: MonitorSmartphone, count: atlas.screens.length, hint: "Each page, and the files behind every part of it" },
  { id: "features", label: "Features", icon: Sparkles, count: atlas.features.length, hint: "What users can do, traced through the code" },
  { id: "flows", label: "Flows", icon: Waypoints, count: atlas.flows.length, hint: "Step-by-step: click → code → database → back" },
  { id: "lifecycle", label: "Lifecycle", icon: Workflow, count: atlas.lifecycle.length, hint: "The full cycle, from boot to deploy" },
  { id: "files", label: "Files", icon: FolderTree, count: atlas.files.length, hint: "Every file and what it does" },
  { id: "data", label: "Data & API", icon: Boxes, count: atlas.dataModels.length + atlas.routes.filter((r) => r.type === "api").length || undefined, hint: "Models, endpoints and environment" },
  { id: "glossary", label: "Glossary", icon: BookOpen, count: atlas.glossary.length || undefined, hint: "Terms used in this codebase" },
];

export function Sidebar({ view, onSearch, onNavigate }: { view: ViewId; onSearch: () => void; onNavigate?: () => void }) {
  const [dark, setDark] = useState(() => document.documentElement.classList.contains("dark"));
  const toggleTheme = () => {
    const next = !dark;
    document.documentElement.classList.toggle("dark", next);
    try {
      localStorage.setItem("atlas-theme", next ? "dark" : "light");
    } catch {
      /* ignore */
    }
    setDark(next);
  };
  const items = NAV.filter((n) => n.id === "overview" || n.id === "files" || (n.count ?? 0) > 0 || n.id === "data");

  return (
    <div className="flex h-full flex-col">
      <div className="px-4 pb-4 pt-5">
        <div className="flex items-center gap-2.5">
          <div className="relative flex h-8 w-8 items-center justify-center rounded-lg border bg-card">
            <Compass className="h-4 w-4" />
            <span className="absolute -right-0.5 -top-0.5 h-2 w-2 rounded-full bg-sky-400" />
          </div>
          <div className="min-w-0">
            <div className="truncate text-sm font-semibold leading-tight">{atlas.meta.name}</div>
            <div className="truncate text-[11px] text-muted-foreground">Code Atlas</div>
          </div>
        </div>
        <button onClick={onSearch} className="mt-4 flex w-full items-center gap-2 rounded-md border bg-card/50 px-2.5 py-1.5 text-sm text-muted-foreground transition-colors hover:bg-accent hover:text-foreground">
          <Search className="h-3.5 w-3.5" />
          <span className="flex-1 text-left">Search anything…</span>
          <Kbd>⌘K</Kbd>
        </button>
      </div>
      <nav className="flex-1 space-y-0.5 overflow-y-auto px-2">
        {items.map((item) => {
          const active = view === item.id;
          const Icon = item.icon;
          return (
            <button
              key={item.id}
              title={item.hint}
              onClick={() => {
                navigate(item.id);
                onNavigate?.();
              }}
              className={cn("relative flex w-full items-center gap-2.5 rounded-md px-2.5 py-2 text-sm transition-colors", active ? "text-foreground" : "text-muted-foreground hover:text-foreground")}
            >
              {active && <motion.span layoutId="nav-pill" className="absolute inset-0 rounded-md border bg-accent" transition={{ type: "spring", stiffness: 380, damping: 32 }} />}
              <Icon className="relative h-4 w-4" />
              <span className="relative flex-1 text-left">{item.label}</span>
              {item.count !== undefined && <span className="relative font-mono text-[11px] text-muted-foreground">{item.count}</span>}
            </button>
          );
        })}
      </nav>
      <div className="space-y-3 border-t p-3">
        {atlas.tour.length > 0 && (
          <Button
            className="w-full"
            onClick={() => {
              const t = atlas.tour[0].target;
              navigate(t.view, t.id, { tour: 0 });
              onNavigate?.();
            }}
          >
            <Play className="h-4 w-4" /> Present walkthrough
          </Button>
        )}
        <div className="flex items-center justify-between px-1">
          <span className="text-[11px] text-muted-foreground">{new Date(atlas.meta.generatedAt).toLocaleDateString(undefined, { dateStyle: "medium" })}</span>
          <Button variant="ghost" size="icon-sm" onClick={toggleTheme} aria-label="Toggle theme">
            {dark ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
          </Button>
        </div>
      </div>
    </div>
  );
}
