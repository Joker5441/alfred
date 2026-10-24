"use client";

import { BarChart3, CalendarCheck, CheckCircle2, FolderPlus, Globe, Image as ImageIcon, KeyRound, Mail, Settings, ShieldCheck, Sparkles } from "lucide-react";
import { fmtRelative } from "@/core/format";
import { projectById } from "@/core/queries";
import type { ActivityIcon, ActivityItem } from "@/core/types";
import { cn } from "@/lib/utils";
import { useAlfred } from "@/store/alfred-store";
import { ProjectBadge } from "./project-bits";

const ICON: Record<ActivityIcon, React.ReactNode> = {
  task: <CheckCircle2 />,
  message: <Mail />,
  booking: <KeyRound />,
  approval: <ShieldCheck />,
  project: <FolderPlus />,
  milestone: <CalendarCheck />,
  analytics: <BarChart3 />,
  settings: <Settings />,
  alfred: <Sparkles />,
  website: <Globe />,
  post: <ImageIcon />,
};

export function ActivityFeed({ items, compact }: { items: ActivityItem[]; compact?: boolean }) {
  const { state, now } = useAlfred();
  return (
    <ol className="relative">
      {items.map((a, i) => (
        <li key={a.id} className="relative flex gap-3 pb-4 last:pb-0">
          {i < items.length - 1 && <span className="absolute top-7 bottom-0 left-[13px] w-px bg-line" aria-hidden />}
          <span
            className={cn(
              "relative z-[1] flex size-[27px] shrink-0 items-center justify-center rounded-full border border-line bg-surface-2 text-muted [&_svg]:size-3.5",
              a.actor === "alfred" && "border-accent/30 bg-accent-soft text-accent",
            )}
          >
            {ICON[a.icon]}
          </span>
          <div className="min-w-0 flex-1 pt-0.5">
            <p className={cn("leading-snug text-fg", compact ? "text-[13px]" : "text-[13.5px]")}>
              {a.actor === "contact" && a.actorName && <span className="font-medium">{a.actorName}: </span>}
              {a.summary}
            </p>
            <div className="mt-1 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-[12px] text-muted">
              <span>{fmtRelative(a.at, now)}</span>
              {a.projectId && <ProjectBadge project={projectById(state, a.projectId)} />}
              {a.simulated && <span className="rounded border border-p-yellow/30 bg-p-yellow/10 px-1 text-[11px] text-fg-2">Simulated</span>}
            </div>
          </div>
        </li>
      ))}
    </ol>
  );
}
