import fs from "node:fs/promises";
import path from "node:path";
import { BookOpen, FileText } from "lucide-react";
import Link from "next/link";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { PageHeader } from "@/components/shared/page-header";
import { cn } from "@/lib/utils";

export const metadata = { title: "Handover guide" };

const DOCS = [
  { slug: "handover", file: "docs/HANDOVER.md", title: "Handover guide", blurb: "Start here, Shalin" },
  { slug: "readme", file: "README.md", title: "README", blurb: "Install, run, reset" },
  { slug: "windows", file: "docs/INSTALL_WINDOWS.md", title: "Install on Windows", blurb: "Step by step, with Claude Code" },
  { slug: "claude", file: "CLAUDE.md", title: "CLAUDE.md", blurb: "Context for Claude Code" },
  { slug: "vision", file: "docs/VISION.md", title: "Vision", blurb: "The long-term ambition" },
  { slug: "architecture", file: "docs/ARCHITECTURE.md", title: "Architecture", blurb: "How Alfred is built" },
  { slug: "scope", file: "docs/DEMO_SCOPE.md", title: "Demo scope", blurb: "Real vs simulated" },
  { slug: "roadmap", file: "docs/ROADMAP.md", title: "Roadmap", blurb: "Suggested next steps" },
  { slug: "demo", file: "docs/DEMO_GUIDE.md", title: "Demo guide", blurb: "The 7-scene walkthrough" },
  { slug: "shipping", file: "docs/SHIPPING.md", title: "Shipping", blurb: "Hand-over and hosting" },
  { slug: "changelog", file: "CHANGELOG.md", title: "Changelog", blurb: "What's new" },
];

async function readDoc(file: string): Promise<string> {
  try {
    return await fs.readFile(path.join(/* turbopackIgnore: true */ process.cwd(), file), "utf8");
  } catch {
    return `# Not found\n\n\`${file}\` doesn't exist yet.`;
  }
}

export default async function HandoverPage({ searchParams }: { searchParams: Promise<{ doc?: string }> }) {
  const { doc } = await searchParams;
  const active = DOCS.find((d) => d.slug === doc) ?? DOCS[0];
  const content = await readDoc(active.file);
  return (
    <div className="mx-auto max-w-6xl">
      <PageHeader
        title="Handover guide"
        description="Everything Shalin needs to run Alfred, understand it, and keep building it with Claude Code. These pages are the Markdown files in the project folder."
      />
      <div className="grid gap-6 lg:grid-cols-[240px_minmax(0,1fr)]">
        <nav className="space-y-1 lg:sticky lg:top-20 lg:self-start" aria-label="Documents">
          {DOCS.map((d) => (
            <Link
              key={d.slug}
              href={`/handover?doc=${d.slug}`}
              className={cn("flex items-start gap-3 rounded-xl px-3 py-2.5 transition", d.slug === active.slug ? "bg-surface-2 shadow-[inset_0_0_0_1px_var(--border)]" : "hover:bg-surface-2/60")}
            >
              {d.slug === "handover" ? <BookOpen className="mt-0.5 size-4 text-accent" /> : <FileText className="mt-0.5 size-4 text-muted" />}
              <span>
                <span className="block text-[13.5px] font-medium text-fg">{d.title}</span>
                <span className="block text-[12px] text-muted">
                  {d.blurb} · <code className="font-mono text-[11px]">{d.file}</code>
                </span>
              </span>
            </Link>
          ))}
        </nav>
        <article className="card prose-alfred min-w-0 px-6 py-6 text-[14.5px] leading-relaxed text-fg-2 sm:px-10 sm:py-8 [&_h1]:mb-4 [&_h1]:text-[26px] [&_h1]:font-semibold [&_h1]:tracking-tight [&_h1]:text-fg [&_h2]:mt-8 [&_h2]:mb-2 [&_h2]:text-[19px] [&_h2]:font-semibold [&_h2]:tracking-tight [&_h2]:text-fg [&_h3]:mt-6 [&_h3]:mb-1.5 [&_h3]:text-[15.5px] [&_h3]:font-semibold [&_h3]:text-fg [&_hr]:my-8 [&_hr]:border-line [&_pre]:my-3 [&_pre]:overflow-x-auto [&_pre]:rounded-xl [&_pre]:border [&_pre]:border-line [&_pre]:bg-surface-2 [&_pre]:p-4 [&_pre]:text-[13px] [&_pre_code]:bg-transparent [&_pre_code]:p-0 [&_table]:my-4 [&_table]:w-full [&_table]:text-[13px] [&_td]:border-t [&_td]:border-line [&_td]:px-2 [&_td]:py-1.5 [&_td]:align-top [&_th]:px-2 [&_th]:py-1.5 [&_th]:text-left [&_th]:text-fg">
          <ReactMarkdown remarkPlugins={[remarkGfm]}>{content}</ReactMarkdown>
        </article>
      </div>
    </div>
  );
}
