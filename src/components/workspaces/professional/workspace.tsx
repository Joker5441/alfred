"use client";

/**
 * Professional (employer) workspace, used by HMRC and the UK Nuclear Agency
 * placeholder. Content is fictional and deliberately ordinary business-analysis work.
 */
import { Target } from "lucide-react";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/overlays";
import { Badge, Card, CardHeader } from "@/components/ui/primitives";
import type { Project } from "@/core/types";
import { DocumentsSection, EventsSection, MessagesSection, MilestoneTimeline, PeopleSection, ProjectStats, RisksSection, TasksSection } from "../sections";

const HEALTH = { on_track: { label: "On track", tone: "good" }, at_risk: { label: "At risk", tone: "warning" }, off_track: { label: "Off track", tone: "critical" } } as const;

export function ProfessionalWorkspace({ project }: { project: Project }) {
  const d = project.details ?? {};
  const isNuclear = project.id === "nuclear";
  const health = d.health ? HEALTH[d.health] : undefined;
  return (
    <Tabs defaultValue="overview" className="space-y-5">
      <TabsList>
        <TabsTrigger value="overview">{isNuclear ? "Status" : "Overview"}</TabsTrigger>
        <TabsTrigger value="tasks">{isNuclear ? "Action tracker" : "Tasks"}</TabsTrigger>
        <TabsTrigger value="timeline">{isNuclear ? "Timeline" : "Milestones"}</TabsTrigger>
        <TabsTrigger value="meetings">Meetings</TabsTrigger>
        <TabsTrigger value="people">Stakeholders</TabsTrigger>
        <TabsTrigger value="comms">{isNuclear ? "Correspondence" : "Communications"}</TabsTrigger>
        <TabsTrigger value="docs">{isNuclear ? "Documentation" : "Documents"}</TabsTrigger>
        <TabsTrigger value="risks">{isNuclear ? "Risks & dependencies" : "Risks & issues"}</TabsTrigger>
      </TabsList>

      <TabsContent value="overview" className="space-y-5">
        <ProjectStats project={project} />
        <div className="grid gap-5 lg:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)]">
          <Card>
            <CardHeader title="Project overview" description={d.client} icon={<Target />} action={health && <Badge tone={health.tone}>{health.label}</Badge>} />
            <div className="space-y-4 px-5 pb-5">
              <p className="text-[13.5px] leading-relaxed text-fg-2">{d.summary ?? project.description}</p>
              {d.objectives && (
                <div>
                  <p className="mb-1.5 text-[11px] font-semibold tracking-[0.08em] text-muted uppercase">Objectives</p>
                  <ul className="space-y-1 text-[13px] text-fg-2">
                    {d.objectives.map((o) => (
                      <li key={o} className="flex gap-2">
                        <span className="mt-[7px] size-1.5 shrink-0 rounded-full bg-line-strong" />
                        {o}
                      </li>
                    ))}
                  </ul>
                </div>
              )}
              {d.keyFacts && (
                <dl className="grid grid-cols-2 gap-px overflow-hidden rounded-xl border border-line bg-line">
                  {[{ label: "Role", value: d.role ?? "" }, ...d.keyFacts].map((f) => (
                    <div key={f.label} className="bg-surface px-3 py-2">
                      <dt className="text-[11.5px] text-muted">{f.label}</dt>
                      <dd className="text-[13px] font-medium text-fg">{f.value}</dd>
                    </div>
                  ))}
                </dl>
              )}
              <p className="text-[11.5px] text-muted">Placeholder scenario with fictional content. It does not represent real work, employers or records.</p>
            </div>
          </Card>
          <EventsSection project={project} title="Upcoming meetings" days={10} />
        </div>
        <div className="grid gap-5 lg:grid-cols-2">
          <TasksSection project={project} title={isNuclear ? "Open actions" : "Open tasks"} showDone={false} />
          <MilestoneTimeline project={project} title={isNuclear ? "Timeline" : "Milestones & deliverables"} />
        </div>
      </TabsContent>
      <TabsContent value="tasks">
        <TasksSection project={project} title={isNuclear ? "Action tracker" : "Tasks"} />
      </TabsContent>
      <TabsContent value="timeline">
        <MilestoneTimeline project={project} title={isNuclear ? "Timeline" : "Milestones & deliverables"} />
      </TabsContent>
      <TabsContent value="meetings">
        <EventsSection project={project} title="Meetings" days={30} />
      </TabsContent>
      <TabsContent value="people">
        <PeopleSection project={project} />
      </TabsContent>
      <TabsContent value="comms">
        <MessagesSection project={project} title={isNuclear ? "Stakeholder correspondence" : "Communications"} />
      </TabsContent>
      <TabsContent value="docs">
        <DocumentsSection project={project} title={isNuclear ? "Deliverables & documentation" : "Deliverables & documents"} />
      </TabsContent>
      <TabsContent value="risks">
        <RisksSection project={project} title={isNuclear ? "Risks & dependencies" : "Risks & outstanding issues"} />
      </TabsContent>
    </Tabs>
  );
}
