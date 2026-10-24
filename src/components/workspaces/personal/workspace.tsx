"use client";

import { ArrowRight, Plus, Rocket, Sparkles } from "lucide-react";
import Link from "next/link";
import * as React from "react";
import { ProjectIcon } from "@/components/shared/project-bits";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/overlays";
import { Card, CardHeader, EmptyState, Select } from "@/components/ui/primitives";
import { PROJECT_TEMPLATES, TEMPLATE_ORDER } from "@/config/templates";
import { fmtRelative } from "@/core/format";
import { projectStats } from "@/core/queries";
import type { Project } from "@/core/types";
import { useAlfred } from "@/store/alfred-store";
import { useChat } from "@/store/chat-store";
import { BuildSection, EventsSection, NotesSection, TasksSection } from "../sections";

/** Personal admin, ideas, and the launch pad for new projects. */
export function PersonalWorkspace({ project }: { project: Project }) {
  const { state, now } = useAlfred();
  const { send, setOpen } = useChat();
  const created = state.projects.filter((p) => !p.builtIn && p.status === "active");
  return (
    <Tabs defaultValue="projects" className="space-y-5">
      <TabsList>
        <TabsTrigger value="projects">Projects & ideas</TabsTrigger>
        <TabsTrigger value="tasks">Personal tasks</TabsTrigger>
        <TabsTrigger value="build">Build with Claude Code</TabsTrigger>
      </TabsList>
      <TabsContent value="projects" className="space-y-5">
        <Card className="relative overflow-hidden">
          <div className="pointer-events-none absolute -top-20 -right-16 h-60 w-96 rounded-full bg-[radial-gradient(closest-side,color-mix(in_oklab,var(--p-yellow)_22%,transparent),transparent)]" />
          <div className="relative flex flex-wrap items-center justify-between gap-4 p-6">
            <div className="max-w-xl">
              <p className="flex items-center gap-2 text-[17px] font-semibold tracking-tight text-fg">
                <Rocket className="size-5 text-p-yellow" /> Start something new
              </p>
              <p className="mt-1 text-[13.5px] leading-relaxed text-fg-2">
                Describe an idea and Alfred sets up a workspace for it, with tasks, milestones, notes and a build plan for Claude Code. Try saying: &quot;Create a project called Morning News&quot;.
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              <Button
                variant="secondary"
                onClick={() => {
                  setOpen(true);
                  void send("Create a project called Morning News. I want to build an automated daily news podcast.");
                }}
              >
                <Sparkles /> Ask Alfred
              </Button>
              <Button variant="primary" asChild>
                <Link href="/projects/new">
                  <Plus /> Create new project
                </Link>
              </Button>
            </div>
          </div>
        </Card>
        <div>
          <h3 className="mb-3 text-[12px] font-semibold tracking-[0.08em] text-muted uppercase">Your projects</h3>
          {created.length === 0 ? (
            <Card>
              <EmptyState icon={<Rocket />} title="No projects created yet" description="Projects you create appear here and in the sidebar." />
            </Card>
          ) : (
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {created.map((p) => {
                const s = projectStats(state, p.id, now);
                return (
                  <Link key={p.id} href={`/projects/${p.id}`} className="card group flex flex-col p-4 transition hover:border-line-strong">
                    <div className="flex items-center gap-3">
                      <ProjectIcon project={p} />
                      <div className="min-w-0">
                        <p className="truncate text-[14px] font-semibold text-fg">{p.name}</p>
                        <p className="text-[12px] text-muted">Created {fmtRelative(p.createdAt, now)}</p>
                      </div>
                    </div>
                    <p className="mt-3 line-clamp-2 flex-1 text-[12.5px] text-fg-2">{p.description}</p>
                    <p className="mt-3 flex items-center justify-between text-[12px] text-muted">
                      {s.open} open tasks <ArrowRight className="size-3.5 transition group-hover:translate-x-0.5" />
                    </p>
                  </Link>
                );
              })}
            </div>
          )}
        </div>
        <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
          <NotesSection project={project} title="Ideas & notes" />
          <Card>
            <CardHeader title="Templates" description="Starting points for new workspaces" icon={<Sparkles />} />
            <div className="grid gap-2 px-4 pb-4">
              {TEMPLATE_ORDER.map((id) => (
                <Link key={id} href={`/projects/new?template=${id}`} className="flex items-center gap-3 rounded-xl border border-line px-3 py-2.5 transition hover:border-line-strong hover:bg-surface-2/50">
                  <ProjectIcon project={{ ...project, icon: PROJECT_TEMPLATES[id].icon, color: "green" }} size="sm" />
                  <div className="min-w-0">
                    <p className="text-[13.5px] font-medium text-fg">{PROJECT_TEMPLATES[id].name}</p>
                    <p className="truncate text-[12px] text-muted">{PROJECT_TEMPLATES[id].description}</p>
                  </div>
                </Link>
              ))}
            </div>
          </Card>
        </div>
      </TabsContent>
      <TabsContent value="tasks" className="space-y-5">
        <TasksSection project={project} title="Personal tasks" />
        <EventsSection project={project} title="Personal plans" />
      </TabsContent>
      <TabsContent value="build">
        <BuildPicker projects={created} />
      </TabsContent>
    </Tabs>
  );
}

function BuildPicker({ projects }: { projects: Project[] }) {
  const [id, setId] = React.useState(projects[projects.length - 1]?.id);
  const selected = projects.find((p) => p.id === id) ?? projects[projects.length - 1];
  if (!selected) {
    return (
      <Card>
        <EmptyState
          icon={<Rocket />}
          title="Create a project first"
          description="Every new project gets a Claude Code build specification generated from its purpose, goals and tasks."
          action={
            <Button variant="primary" asChild>
              <Link href="/projects/new">
                <Plus /> Create new project
              </Link>
            </Button>
          }
        />
      </Card>
    );
  }
  return (
    <div className="space-y-4">
      {projects.length > 1 && (
        <div className="flex items-center gap-3">
          <span className="text-[13px] text-fg-2">Project</span>
          <Select value={selected.id} onChange={(e) => setId(e.target.value)} className="w-64" aria-label="Choose project">
            {projects.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </Select>
        </div>
      )}
      <BuildSection project={selected} />
    </div>
  );
}
