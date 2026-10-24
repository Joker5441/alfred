"use client";

import { Lock, Plus } from "lucide-react";
import Link from "next/link";
import { ProjectIcon } from "@/components/shared/project-bits";
import { colorTokens } from "@/config/colors";
import { isProjectIncluded } from "@/core/privacy";
import { projectStats } from "@/core/queries";
import { cn } from "@/lib/utils";
import { useAlfred } from "@/store/alfred-store";

/** Minimal layout: every project as a tile. Click one to open its workspace. */
export function MinimalProjects() {
  const { state, now } = useAlfred();
  const projects = state.projects.filter((p) => p.status === "active");
  return (
    <div className="mx-auto max-w-6xl pt-6">
      <div className="mb-12 animate-rise text-center">
        <h1 className="text-[40px] leading-tight font-semibold tracking-[-0.04em] text-fg sm:text-[56px]">Projects</h1>
        <p className="mt-2 text-[15px] text-muted">Choose a workspace</p>
      </div>
      <div className="grid grid-cols-2 gap-4 md:grid-cols-3 lg:grid-cols-4">
        {projects.map((p) => {
          const included = isProjectIncluded(state.settings, p);
          const s = projectStats(state, p.id, now);
          return (
            <Link
              key={p.id}
              href={`/projects/${p.id}`}
              className={cn(
                "group relative flex aspect-square animate-rise flex-col justify-between overflow-hidden rounded-[28px] border border-line bg-surface/50 p-5 transition duration-300 hover:-translate-y-0.5 hover:border-line-strong hover:bg-surface",
                !included && "opacity-55",
              )}
            >
              <span
                aria-hidden
                className="pointer-events-none absolute -top-16 -right-16 size-48 rounded-full opacity-40 blur-2xl transition-opacity duration-300 group-hover:opacity-70"
                style={{ background: `radial-gradient(closest-side, color-mix(in oklab, ${colorTokens(p.color).css} 45%, transparent), transparent)` }}
              />
              <div className="relative flex items-start justify-between">
                <ProjectIcon project={p} size="lg" />
                {included ? (
                  s.open > 0 && <span className="text-[12px] text-muted tabular-nums">{s.open} open</span>
                ) : (
                  <Lock className="size-4 text-muted" aria-label="Excluded by privacy settings" />
                )}
              </div>
              <div className="relative">
                <p className="text-[17px] leading-snug font-semibold tracking-tight text-fg">{p.shortName}</p>
                <p className="mt-1 line-clamp-2 text-[12.5px] leading-snug text-muted">{included ? p.tagline : "Excluded in your privacy settings"}</p>
                {included && (
                  <div className="mt-3 h-1 overflow-hidden rounded-full bg-surface-3">
                    <div className="h-full rounded-full" style={{ width: `${s.progress}%`, background: colorTokens(p.color).css }} />
                  </div>
                )}
              </div>
            </Link>
          );
        })}
        <Link
          href="/projects/new"
          className="flex aspect-square animate-rise flex-col items-center justify-center gap-2 rounded-[28px] border border-dashed border-line-strong text-muted transition hover:border-accent/50 hover:text-fg"
        >
          <Plus className="size-6" />
          <span className="text-[14px] font-medium">New project</span>
        </Link>
      </div>
    </div>
  );
}
