import { Highlight, themes, type Language } from "prism-react-renderer";
import { Check, Copy } from "lucide-react";
import { useState } from "react";
import { cn } from "@/lib/utils";

const LANG: Record<string, Language> = {
  typescript: "tsx", javascript: "jsx", python: "python", css: "css", scss: "css", json: "json",
  sql: "sql", yaml: "yaml", markdown: "markdown", go: "go", rust: "rust", graphql: "graphql",
  shell: "bash", prisma: "typescript", vue: "markup", svelte: "markup", html: "markup", astro: "markup",
};

export function CodeBlock({ code, lang, start = 1, caption, className }: { code: string; lang: string; start?: number; caption?: string; className?: string }) {
  const [copied, setCopied] = useState(false);
  const dark = document.documentElement.classList.contains("dark");
  return (
    <div className={cn("overflow-hidden rounded-lg border bg-muted/30", className)}>
      <div className="flex items-center justify-between border-b px-3 py-1.5">
        <span className="truncate text-xs text-muted-foreground">{caption || `Lines ${start}–${start + code.split("\n").length - 1}`}</span>
        <button
          className="rounded p-1 text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
          onClick={() => {
            navigator.clipboard?.writeText(code);
            setCopied(true);
            setTimeout(() => setCopied(false), 1200);
          }}
        >
          {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
        </button>
      </div>
      <Highlight code={code} language={LANG[lang] ?? "tsx"} theme={dark ? themes.vsDark : themes.github}>
        {({ tokens, getLineProps, getTokenProps }) => (
          <pre className="max-h-[420px] overflow-auto py-3 font-mono text-[12.5px] leading-[1.6]" style={{ background: "transparent" }}>
            {tokens.map((line, i) => (
              <div key={i} {...getLineProps({ line })} className="table-row">
                <span className="table-cell select-none pl-3 pr-4 text-right text-muted-foreground/50">{start + i}</span>
                <span className="table-cell pr-4">
                  {line.map((token, k) => (
                    <span key={k} {...getTokenProps({ token })} />
                  ))}
                </span>
              </div>
            ))}
          </pre>
        )}
      </Highlight>
    </div>
  );
}
