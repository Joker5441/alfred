"use client";

import { Target } from "lucide-react";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/overlays";
import { Card, CardHeader } from "@/components/ui/primitives";
import { PROJECT_TEMPLATES, SECTION_INFO } from "@/config/templates";
import type { Project, SectionId } from "@/core/types";
import { BuildSection, DocumentsSection, EventsSection, MilestoneTimeline, NotesSection, PeopleSection, ProjectStats, TasksSection } from "../sections";

/** Workspace for projects created with the New Project builder. Sections come from the template. */
export function GenericWorkspace({ project }: { project: Project }) {
  const template = PROJECT_TEMPLATES[project.template ?? "general"];
  const sections: SectionId[] = project.sections?.length ? project.sections : template.defaultSections;
  const tabs = sections.filter((s) => s !== "overview");
  return (
    <Tabs defaultValue="overview" className="space-y-5">
      <TabsList>
        <TabsTrigger value="overview">Overview</TabsTrigger>
        {tabs.map((s) => (
          <TabsTrigger key={s} value={s}>
            {SECTION_INFO[s].label}
          </TabsTrigger>
        ))}
      </TabsList>
      <TabsContent value="overview" className="space-y-5">
        <ProjectStats project={project} />
        <div className="grid gap-5 lg:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)]">
          <Card>
            <CardHeader title="About this project" description={`${template.name} template`} icon={<Target />} />
            <div className="space-y-4 px-5 pb-5 text-[13.5px]">
              <p className="leading-relaxed text-fg-2">{project.description}</p>
              {project.goals && project.goals.length > 0 && (
                <div>
                  <p className="mb-1.5 text-[11px] font-semibold tracking-[0.08em] text-muted uppercase">Goals</p>
                  <ul className="space-y-1 text-fg-2">{project.goals.map((g) => <li key={g}>• {g}</li>)}</ul>
                </div>
              )}
              {project.features && project.features.length > 0 && (
                <div>
                  <p className="mb-1.5 text-[11px] font-semibold tracking-[0.08em] text-muted uppercase">Capabilities to build later</p>
                  <ul className="space-y-1 text-fg-2">{project.features.map((g) => <li key={g}>• {g}</li>)}</ul>
                </div>
              )}
            </div>
          </Card>
          {sections.includes("milestones") ? <MilestoneTimeline project={project} /> : <NotesSection project={project} />}
        </div>
        {sections.includes("tasks") && <TasksSection project={project} />}
      </TabsContent>
      {tabs.map((s) => (
        <TabsContent key={s} value={s}>
          {s === "tasks" && <TasksSection project={project} />}
          {s === "milestones" && <MilestoneTimeline project={project} />}
          {s === "notes" && <NotesSection project={project} />}
          {s === "calendar" && <EventsSection project={project} title="Project calendar" days={60} />}
          {s === "contacts" && <PeopleSection project={project} title="Contacts" />}
          {s === "documents" && <DocumentsSection project={project} />}
          {s === "build" && <BuildSection project={project} />}
        </TabsContent>
      ))}
    </Tabs>
  );
}
