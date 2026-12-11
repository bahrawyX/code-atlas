import { BookOpen, Boxes, FileCode2, MonitorSmartphone, Sparkles, Waypoints, Workflow } from "lucide-react";
import { atlas, layerOf } from "@/lib/atlas";
import { navigate, openFile } from "@/lib/router";
import { CommandDialog, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from "@/components/ui/command";
import { NAV } from "./Sidebar";

export function CommandMenu({ open, setOpen }: { open: boolean; setOpen: (o: boolean) => void }) {
  const go = (fn: () => void) => {
    setOpen(false);
    setTimeout(fn, 10);
  };
  return (
    <CommandDialog open={open} onOpenChange={setOpen}>
      <CommandInput placeholder="Search screens, features, flows, files…" />
      <CommandList>
        <CommandEmpty>Nothing matches.</CommandEmpty>
        <CommandGroup heading="Go to">
          {NAV.map((n) => (
            <CommandItem key={n.id} value={`view ${n.label} ${n.hint}`} onSelect={() => go(() => navigate(n.id))}>
              <n.icon />
              <span>{n.label}</span>
              <span className="ml-auto truncate text-xs text-muted-foreground">{n.hint}</span>
            </CommandItem>
          ))}
        </CommandGroup>
        {atlas.screens.length > 0 && (
          <CommandGroup heading="Screens">
            {atlas.screens.map((s) => (
              <CommandItem key={s.id} value={`screen ${s.name} ${s.route} ${s.description}`} onSelect={() => go(() => navigate("screens", s.id))}>
                <MonitorSmartphone />
                <span>{s.name}</span>
                <span className="ml-auto font-mono text-xs text-muted-foreground">{s.route}</span>
              </CommandItem>
            ))}
          </CommandGroup>
        )}
        {atlas.features.length > 0 && (
          <CommandGroup heading="Features">
            {atlas.features.map((f) => (
              <CommandItem key={f.id} value={`feature ${f.name} ${f.description}`} onSelect={() => go(() => navigate("features", f.id))}>
                <Sparkles />
                <span>{f.name}</span>
              </CommandItem>
            ))}
          </CommandGroup>
        )}
        {atlas.flows.length > 0 && (
          <CommandGroup heading="Flows">
            {atlas.flows.map((f) => (
              <CommandItem key={f.id} value={`flow ${f.name} ${f.trigger}`} onSelect={() => go(() => navigate("flows", f.id))}>
                <Waypoints />
                <span>{f.name}</span>
                <span className="ml-auto text-xs text-muted-foreground">{f.steps.length} steps</span>
              </CommandItem>
            ))}
          </CommandGroup>
        )}
        {atlas.lifecycle.length > 0 && (
          <CommandGroup heading="Lifecycle">
            {atlas.lifecycle.map((s) => (
              <CommandItem key={s.id} value={`lifecycle ${s.title} ${s.description}`} onSelect={() => go(() => navigate("lifecycle", undefined, { stage: s.id }))}>
                <Workflow />
                <span>{s.title}</span>
              </CommandItem>
            ))}
          </CommandGroup>
        )}
        {atlas.dataModels.length > 0 && (
          <CommandGroup heading="Data models">
            {atlas.dataModels.map((m) => (
              <CommandItem key={m.id} value={`model ${m.name} ${m.description}`} onSelect={() => go(() => navigate("data", m.id))}>
                <Boxes />
                <span>{m.name}</span>
              </CommandItem>
            ))}
          </CommandGroup>
        )}
        <CommandGroup heading="Files">
          {atlas.files.map((f) => (
            <CommandItem key={f.path} value={`file ${f.path} ${f.summary}`} onSelect={() => go(() => openFile(f.path))}>
              <FileCode2 style={{ color: layerOf(f.layer).color }} />
              <span className="font-mono text-[13px]">{f.name}</span>
              <span className="ml-2 truncate text-xs text-muted-foreground">{f.summary || f.dir}</span>
            </CommandItem>
          ))}
        </CommandGroup>
        {atlas.glossary.length > 0 && (
          <CommandGroup heading="Glossary">
            {atlas.glossary.map((g) => (
              <CommandItem key={g.term} value={`term ${g.term} ${g.definition}`} onSelect={() => go(() => navigate("glossary", undefined, { term: g.term }))}>
                <BookOpen />
                <span>{g.term}</span>
                <span className="ml-2 truncate text-xs text-muted-foreground">{g.definition}</span>
              </CommandItem>
            ))}
          </CommandGroup>
        )}
      </CommandList>
    </CommandDialog>
  );
}
