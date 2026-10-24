import Link from "next/link";
import * as React from "react";
import { colorTokens } from "@/config/colors";
import { projectIcon } from "@/config/icons";
import type { Project } from "@/core/types";
import { cn } from "@/lib/utils";

/** Coloured dot that identifies a project (always shown next to its name). */
export function ProjectDot({ project, className }: { project?: Project; className?: string }) {
  return <span className={cn("inline-block size-2 shrink-0 rounded-full", colorTokens(project?.color).fill, className)} aria-hidden />;
}

export function ProjectBadge({ project, link = false, className }: { project?: Project; link?: boolean; className?: string }) {
  if (!project) return null;
  const inner = (
    <span className={cn("inline-flex max-w-full items-center gap-1.5 text-[12px] text-fg-2", link && "hover:text-fg", className)}>
      <ProjectDot project={project} />
      <span className="truncate">{project.shortName}</span>
    </span>
  );
  return link ? (
    <Link href={`/projects/${project.id}`} className="min-w-0" onClick={(e) => e.stopPropagation()}>
      {inner}
    </Link>
  ) : (
    inner
  );
}

export function ProjectIcon({ project, size = "md", className }: { project?: Project; size?: "sm" | "md" | "lg"; className?: string }) {
  const tokens = colorTokens(project?.color);
  const dims = size === "sm" ? "size-6 rounded-md [&_svg]:size-3.5" : size === "lg" ? "size-12 rounded-2xl [&_svg]:size-6" : "size-8 rounded-lg [&_svg]:size-4";
  return (
    <span className={cn("flex shrink-0 items-center justify-center border", tokens.soft, tokens.border, dims, className)}>
      {React.createElement(projectIcon(project?.icon), { className: tokens.icon })}
    </span>
  );
}
