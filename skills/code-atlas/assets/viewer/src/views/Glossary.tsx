import { motion } from "framer-motion";
import { BookOpen, Search } from "lucide-react";
import { useEffect, useState } from "react";
import { atlas } from "@/lib/atlas";
import { cn } from "@/lib/utils";
import { Input } from "@/components/ui/input";
import { Empty, Prose, SectionTitle } from "@/components/atoms";
import { fadeUp, stagger } from "@/components/motion";

export function GlossaryView({ params }: { params: URLSearchParams }) {
  const focus = params.get("term");
  const [q, setQ] = useState("");
  const items = [...atlas.glossary].sort((a, b) => a.term.localeCompare(b.term)).filter((g) => !q || (g.term + " " + g.definition).toLowerCase().includes(q.toLowerCase()));
  useEffect(() => {
    if (focus) setTimeout(() => document.getElementById("term-" + focus)?.scrollIntoView({ behavior: "smooth", block: "center" }), 300);
  }, [focus]);
  if (!atlas.glossary.length)
    return (
      <div className="p-10">
        <Empty icon={<BookOpen className="h-6 w-6" />} title="No glossary for this project" />
      </div>
    );
  return (
    <div className="mx-auto max-w-4xl px-6 py-10 md:px-10">
      <SectionTitle eyebrow="Glossary" title="Words you'll hear in this codebase">
        Project-specific names and the technical terms you need to follow the rest of the atlas.
      </SectionTitle>
      <div className="relative mb-6 max-w-sm">
        <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
        <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Filter terms…" className="pl-9" />
      </div>
      <motion.dl variants={stagger(0.03)} initial="hidden" animate="show" className="divide-y rounded-xl border">
        {items.map((g) => (
          <motion.div variants={fadeUp} key={g.term} id={"term-" + g.term} className={cn("grid gap-1 px-5 py-4 sm:grid-cols-[220px_1fr] sm:gap-6", focus === g.term && "bg-accent/40")}>
            <dt className="font-medium">{g.term}</dt>
            <dd>
              <Prose text={g.definition} className="text-[14px] text-muted-foreground" />
            </dd>
          </motion.div>
        ))}
      </motion.dl>
    </div>
  );
}
