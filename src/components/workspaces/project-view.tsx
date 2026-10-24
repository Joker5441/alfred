"use client";

import { Archive, ArrowLeft, Lock, MoreHorizontal, Sparkles } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ProjectIcon } from "@/components/shared/project-bits";
import { Button } from "@/components/ui/button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/overlays";
import { Badge, Card, EmptyState } from "@/components/ui/primitives";
import { isProjectIncluded } from "@/core/privacy";
import { useAlfred } from "@/store/alfred-store";
import { useChat } from "@/store/chat-store";
import { WORKSPACES } from "./registry";

const CATEGORY_LABEL = { professional: "Professional", business: "Business", property: "Property", personal: "Personal" } as const;

export function ProjectView({ projectId }: { projectId: string }) {
  const { state, dispatch } = useAlfred();
  const { send, setOpen } = useChat();
  const router = useRouter();
  const project = state.projects.find((p) => p.id === projectId);

  if (!project) {
    return (
      <Card className="mx-auto max-w-lg">
        <EmptyState title="Project not found" description="It may have been deleted." action={<Button asChild variant="secondary"><Link href="/projects">All projects</Link></Button>} />
      </Card>
    );
  }
  if (project.status === "archived") {
    return (
      <Card className="mx-auto max-w-lg">
        <EmptyState icon={<Archive />} title={`${project.name} is archived`} description="Restore it to see it again in navigation and summaries." action={<Button variant="primary" onClick={() => dispatch({ type: "project.restore", projectId: project.id })}>Restore workspace</Button>} />
      </Card>
    );
  }
  if (!isProjectIncluded(state.settings, project)) {
    return (
      <Card className="mx-auto max-w-lg">
        <EmptyState
          icon={<Lock />}
          title={`${project.shortName} is excluded from Alfred`}
          description="Professional work is switched off in your privacy settings, so this workspace's data isn't shown or used by Alfred."
          action={
            <div className="flex gap-2">
              <Button variant="primary" onClick={() => dispatch({ type: "settings.update", patch: { includeProfessional: true, projectAccess: { [project.id]: true } } })}>
                Include it again
              </Button>
              <Button variant="secondary" asChild>
                <Link href="/settings#privacy">Privacy settings</Link>
              </Button>
            </div>
          }
        />
      </Card>
    );
  }

  const Workspace = WORKSPACES[project.workspace] ?? WORKSPACES.generic;
  return (
    <div className="mx-auto max-w-[1300px]">
      <div className="mb-6 flex flex-wrap items-start justify-between gap-4 animate-rise">
        <div className="flex min-w-0 items-start gap-4">
          <ProjectIcon project={project} size="lg" />
          <div className="min-w-0">
            <Link href="/projects" className="mb-1 inline-flex items-center gap-1 text-[12px] text-muted hover:text-fg">
              <ArrowLeft className="size-3" /> Projects
            </Link>
            <h1 className="text-[26px] leading-tight font-semibold tracking-[-0.025em] text-fg sm:text-[30px]">{project.name}</h1>
            <p className="mt-1 text-[14px] text-fg-2">{project.tagline}</p>
            <div className="mt-2 flex flex-wrap gap-1.5">
              <Badge tone="outline">{CATEGORY_LABEL[project.category]}</Badge>
              {project.professional && <Badge tone="outline">Covered by privacy switches</Badge>}
              {project.builtIn ? <Badge tone="demo">Fictional demo data</Badge> : <Badge tone="accent">Created by you</Badge>}
            </div>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <Button
            variant="secondary"
            onClick={() => {
              setOpen(true);
              void send(project.id === "flat-sale" ? "What's holding up the flat sale?" : project.id === "lvd" ? "How is London Visual Diary performing?" : project.id === "airbnb" ? "When is the next Airbnb checkout?" : `What are my outstanding ${project.shortName} tasks?`);
            }}
          >
            <Sparkles /> Ask Alfred
          </Button>
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="ghost" size="icon" aria-label="Project options">
                <MoreHorizontal />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent>
              <DropdownMenuItem onSelect={() => router.push("/settings#workspaces")}>Manage workspaces</DropdownMenuItem>
              <DropdownMenuSeparator />
              <DropdownMenuItem
                onSelect={async () => {
                  await dispatch({ type: "project.archive", projectId: project.id });
                  router.push("/");
                }}
              >
                <Archive /> Archive workspace
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </div>
      <Workspace project={project} />
    </div>
  );
}
