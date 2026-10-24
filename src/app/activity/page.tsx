"use client";

import * as React from "react";
import { ActivityFeed } from "@/components/shared/activity-feed";
import { FilterChip, PageHeader } from "@/components/shared/page-header";
import { ProjectDot } from "@/components/shared/project-bits";
import { Card, EmptyState } from "@/components/ui/primitives";
import { dateOf } from "@/core/dates";
import { fmtDay } from "@/core/format";
import { useAlfred } from "@/store/alfred-store";

export default function ActivityPage() {
  const { scoped, now } = useAlfred();
  const [project, setProject] = React.useState("all");
  const [actor, setActor] = React.useState("all");
  const items = scoped.activity
    .filter((a) => (project === "all" || a.projectId === project) && (actor === "all" || a.actor === actor))
    .sort((a, b) => b.at.localeCompare(a.at));
  const days = Array.from(new Set(items.map((a) => dateOf(a.at))));
  return (
    <div className="mx-auto max-w-3xl">
      <PageHeader title="Activity" description="A timeline of what happened across your projects: what you did, what Alfred did, and what came in." />
      <div className="mb-5 flex flex-wrap gap-2">
        <FilterChip active={actor === "all"} onClick={() => setActor("all")}>
          Everyone
        </FilterChip>
        <FilterChip active={actor === "shalin"} onClick={() => setActor("shalin")}>
          You
        </FilterChip>
        <FilterChip active={actor === "alfred"} onClick={() => setActor("alfred")}>
          Alfred
        </FilterChip>
        <FilterChip active={actor === "contact"} onClick={() => setActor("contact")}>
          Other people
        </FilterChip>
        <span className="mx-1 h-5 w-px bg-line" />
        <FilterChip active={project === "all"} onClick={() => setProject("all")}>
          All projects
        </FilterChip>
        {scoped.projects.map((p) => (
          <FilterChip key={p.id} active={project === p.id} onClick={() => setProject(p.id)}>
            <ProjectDot project={p} /> {p.shortName}
          </FilterChip>
        ))}
      </div>
      {items.length === 0 && (
        <Card>
          <EmptyState title="No activity yet" description="Actions you and Alfred take will appear here." />
        </Card>
      )}
      <div className="space-y-6">
        {days.map((day) => (
          <section key={day} className="animate-rise">
            <h2 className="mb-3 text-[12px] font-semibold tracking-[0.08em] text-muted uppercase">{fmtDay(day, now)}</h2>
            <Card className="p-5">
              <ActivityFeed items={items.filter((a) => dateOf(a.at) === day)} />
            </Card>
          </section>
        ))}
      </div>
    </div>
  );
}
