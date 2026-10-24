"use client";

import { ArrowRight, Lock, Plus } from "lucide-react";
import Link from "next/link";
import { MinimalProjects } from "@/components/minimal/projects";
import { PageHeader } from "@/components/shared/page-header";
import { ProjectIcon } from "@/components/shared/project-bits";
import { Button } from "@/components/ui/button";
import { Badge, Progress } from "@/components/ui/primitives";
import { colorTokens } from "@/config/colors";
import { fmtDayLower } from "@/core/format";
import { isProjectIncluded } from "@/core/privacy";
import { projectStats } from "@/core/queries";
import { cn } from "@/lib/utils";
import { useAlfred } from "@/store/alfred-store";

export default function ProjectsPage() {
  const { state, now } = useAlfred();
  if (state.settings.uiStyle === "minimal") return <MinimalProjects />;
  const active = state.projects.filter((p) => p.status === "active");
  return (
    <div className="mx-auto max-w-6xl">
      <PageHeader
        title="Projects"
        description="Each area of your life has its own workspace. Everything feeds into the dashboard, tasks, calendar and Alfred."
        actions={
          <Button variant="primary" asChild>
            <Link href="/projects/new">
              <Plus /> New project
            </Link>
          </Button>
        }
      />
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {active.map((p) => {
          const included = isProjectIncluded(state.settings, p);
          const s = projectStats(state, p.id, now);
          return (
            <Link key={p.id} href={`/projects/${p.id}`} className={cn("card group flex animate-rise flex-col p-5 transition hover:border-line-strong", !included && "opacity-60")}>
              <div className="flex items-start justify-between gap-3">
                <ProjectIcon project={p} size="lg" />
                {!included ? (
                  <Badge tone="outline">
                    <Lock /> Excluded
                  </Badge>
                ) : p.builtIn ? (
                  <Badge tone="demo">Demo data</Badge>
                ) : (
                  <Badge tone="accent">New</Badge>
                )}
              </div>
              <p className="mt-4 text-[16px] font-semibold tracking-tight text-fg">{p.name}</p>
              <p className="mt-1 flex-1 text-[13px] text-fg-2">{p.tagline}</p>
              {included && (
                <>
                  <div className="mt-4 flex items-center gap-2">
                    <Progress value={s.progress} color={colorTokens(p.color).css} />
                    <span className="text-[11.5px] text-muted tabular-nums">{s.progress}%</span>
                  </div>
                  <div className="mt-3 flex items-center justify-between text-[12px] text-muted">
                    <span>
                      {s.open} open{s.overdue ? ` · ${s.overdue} overdue` : ""}
                      {s.nextEvent ? ` · next ${fmtDayLower(s.nextEvent.start, now)}` : ""}
                    </span>
                    <ArrowRight className="size-4 transition group-hover:translate-x-0.5 group-hover:text-fg" />
                  </div>
                </>
              )}
            </Link>
          );
        })}
        <Link href="/projects/new" className="flex min-h-[200px] flex-col items-center justify-center rounded-2xl border border-dashed border-line-strong p-5 text-center text-muted transition hover:border-accent/50 hover:text-fg">
          <Plus className="size-6" />
          <p className="mt-2 text-[14px] font-medium">Create a new project</p>
          <p className="mt-1 text-[12.5px]">Business, research, content, admin or anything else</p>
        </Link>
      </div>
    </div>
  );
}
