import { AnimatePresence } from "framer-motion";
import { Menu, Search } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { atlas } from "@/lib/atlas";
import { useRoute } from "@/lib/router";
import { TooltipProvider } from "@/components/ui/tooltip";
import { Sheet, SheetContent, SheetDescription, SheetTitle } from "@/components/ui/sheet";
import { Button } from "@/components/ui/button";
import { Sidebar, NAV } from "@/components/Sidebar";
import { CommandMenu } from "@/components/CommandMenu";
import { FileSheet } from "@/components/FileSheet";
import { TourBar } from "@/components/TourBar";
import { Page } from "@/components/motion";
import { OverviewView } from "@/views/Overview";
import { ScreensView } from "@/views/Screens";
import { FeaturesView } from "@/views/Features";
import { FlowsView } from "@/views/Flows";
import { LifecycleView } from "@/views/Lifecycle";
import { FilesView } from "@/views/Files";
import { DataView } from "@/views/Data";
import { GlossaryView } from "@/views/Glossary";

export default function App() {
  const route = useRoute();
  const [cmdOpen, setCmdOpen] = useState(false);
  const [mobileNav, setMobileNav] = useState(false);
  const mainRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    document.title = `${atlas.meta.name} · Code Atlas`;
    const onKey = (e: KeyboardEvent) => {
      if ((e.key === "k" && (e.metaKey || e.ctrlKey)) || (e.key === "/" && (e.target as HTMLElement)?.tagName !== "INPUT")) {
        e.preventDefault();
        setCmdOpen((o) => !o);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  // scroll to top when the main view or item changes
  useEffect(() => {
    mainRef.current?.scrollTo({ top: 0 });
  }, [route.view, route.id]);

  const viewMeta = NAV.find((n) => n.id === route.view)!;
  const content = (() => {
    switch (route.view) {
      case "screens": return <ScreensView id={route.id} params={route.params} />;
      case "features": return <FeaturesView id={route.id} />;
      case "flows": return <FlowsView id={route.id} params={route.params} />;
      case "lifecycle": return <LifecycleView params={route.params} />;
      case "files": return <FilesView id={route.id} params={route.params} />;
      case "data": return <DataView id={route.id} />;
      case "glossary": return <GlossaryView params={route.params} />;
      default: return <OverviewView />;
    }
  })();

  return (
    <TooltipProvider>
      <div className="flex h-full overflow-hidden">
        <aside className="hidden w-60 shrink-0 border-r bg-card/30 md:block">
          <Sidebar view={route.view} onSearch={() => setCmdOpen(true)} />
        </aside>
        <Sheet open={mobileNav} onOpenChange={setMobileNav}>
          <SheetContent side="left" className="w-72 p-0">
            <SheetTitle className="sr-only">Navigation</SheetTitle>
            <SheetDescription className="sr-only">Atlas sections</SheetDescription>
            <Sidebar view={route.view} onSearch={() => { setMobileNav(false); setCmdOpen(true); }} onNavigate={() => setMobileNav(false)} />
          </SheetContent>
        </Sheet>

        <div className="flex min-w-0 flex-1 flex-col">
          <header className="flex h-12 shrink-0 items-center gap-3 border-b px-4 md:px-6">
            <Button variant="ghost" size="icon-sm" className="md:hidden" onClick={() => setMobileNav(true)}>
              <Menu />
            </Button>
            <div className="flex min-w-0 items-center gap-2 text-sm">
              <span className="hidden text-muted-foreground sm:inline">{atlas.meta.name}</span>
              <span className="hidden text-muted-foreground/50 sm:inline">/</span>
              <viewMeta.icon className="h-4 w-4 text-muted-foreground" />
              <span className="font-medium">{viewMeta.label}</span>
              <span className="hidden truncate text-muted-foreground lg:inline">— {viewMeta.hint}</span>
            </div>
            <Button variant="outline" size="sm" className="ml-auto gap-2 text-muted-foreground md:hidden" onClick={() => setCmdOpen(true)}>
              <Search className="h-3.5 w-3.5" />
            </Button>
          </header>
          <main ref={mainRef} className="relative flex-1 overflow-y-auto overflow-x-hidden scrollbar-thin">
            <AnimatePresence mode="wait">
              <Page k={route.view + (["features", "data"].includes(route.view) ? route.id ?? "" : "")}>{content}</Page>
            </AnimatePresence>
            <div className="h-28" />
          </main>
        </div>
      </div>
      <CommandMenu open={cmdOpen} setOpen={setCmdOpen} />
      <FileSheet suppress={route.view === "files"} />
      <TourBar />
    </TooltipProvider>
  );
}
