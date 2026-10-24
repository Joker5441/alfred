"use client";

import { AlertTriangle, ArrowUp, Check, Clock3, Minus, Sparkles } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import * as React from "react";
import { fmtDue } from "@/core/format";
import { projectById } from "@/core/queries";
import type { Priority, Task } from "@/core/types";
import { cn } from "@/lib/utils";
import { useAlfred } from "@/store/alfred-store";
import { useUi } from "@/store/ui-store";
import { ProjectBadge } from "./project-bits";

const PRIORITY: Record<Priority, { label: string; color: string; icon: React.ReactNode }> = {
  urgent: { label: "Urgent", color: "var(--status-critical)", icon: <AlertTriangle /> },
  high: { label: "High", color: "var(--status-serious)", icon: <ArrowUp /> },
  medium: { label: "Medium", color: "var(--status-warning)", icon: <Minus /> },
  low: { label: "Low", color: "var(--muted)", icon: <Minus /> },
};

export function PriorityBadge({ priority, compact }: { priority: Priority; compact?: boolean }) {
  const p = PRIORITY[priority];
  return (
    <span className="inline-flex items-center gap-1 text-[12px] text-fg-2 [&_svg]:size-3" title={`${p.label} priority`}>
      <span style={{ color: p.color }} className="flex">
        {p.icon}
      </span>
      {!compact && p.label}
    </span>
  );
}

export function DueLabel({ dueDate, done, className }: { dueDate?: string; done?: boolean; className?: string }) {
  const { now } = useAlfred();
  const due = fmtDue(dueDate, now);
  if (due.tone === "none") return null;
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 text-[12px] whitespace-nowrap tabular-nums [&_svg]:size-3",
        done ? "text-muted" : due.tone === "overdue" ? "font-medium text-critical" : due.tone === "today" ? "font-medium text-fg" : "text-muted",
        className,
      )}
    >
      <Clock3 />
      {due.label}
    </span>
  );
}

export function TaskCheckbox({ task, onToggle }: { task: Task; onToggle: () => void }) {
  const done = task.status === "done";
  return (
    <button
      type="button"
      onClick={(e) => {
        e.stopPropagation();
        onToggle();
      }}
      className={cn(
        "group/check relative flex size-[18px] shrink-0 items-center justify-center rounded-full border-[1.5px] transition-all duration-200",
        done ? "border-good bg-good text-white" : "border-line-strong hover:border-good hover:bg-good/10",
      )}
      aria-label={done ? `Reopen "${task.title}"` : `Complete "${task.title}"`}
      aria-pressed={done}
    >
      <Check className={cn("size-3 stroke-[3] transition", done ? "scale-100 opacity-100" : "scale-50 opacity-0 group-hover/check:scale-90 group-hover/check:opacity-60 group-hover/check:text-good")} />
    </button>
  );
}

export function TaskRow({ task, showProject = true, dense }: { task: Task; showProject?: boolean; dense?: boolean }) {
  const { state, dispatch } = useAlfred();
  const { openTask } = useUi();
  const project = projectById(state, task.projectId);
  const done = task.status === "done";
  return (
    <div
      role="button"
      tabIndex={0}
      onClick={() => openTask(task.id)}
      onKeyDown={(e) => e.key === "Enter" && openTask(task.id)}
      className={cn(
        "group flex w-full items-start gap-3 rounded-xl px-3 text-left transition-colors hover:bg-surface-2/70 focus-visible:bg-surface-2",
        dense ? "py-2" : "py-2.5",
      )}
    >
      <div className="pt-[1px]">
        <TaskCheckbox task={task} onToggle={() => dispatch(done ? { type: "task.reopen", taskId: task.id } : { type: "task.complete", taskId: task.id })} />
      </div>
      <div className="min-w-0 flex-1">
        <p className={cn("text-[13.5px] leading-snug text-fg transition-colors", done && "text-muted line-through decoration-line-strong")}>
          {task.title}
          {task.source === "alfred" && (
            <span className="ml-1.5 inline-flex translate-y-[1px] items-center text-accent" title="Created by Alfred">
              <Sparkles className="size-3" />
            </span>
          )}
        </p>
        <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1">
          {showProject && <ProjectBadge project={project} />}
          {!done && <PriorityBadge priority={task.priority} />}
          <DueLabel dueDate={task.dueDate} done={done} />
          {task.status === "waiting" && !done && <span className="text-[12px] text-muted">Waiting</span>}
          {task.status === "in_progress" && !done && <span className="text-[12px] text-accent">In progress</span>}
        </div>
      </div>
    </div>
  );
}

/** Animated list: completed tasks slide out smoothly. */
export function TaskList({ tasks, showProject = true, dense, empty }: { tasks: Task[]; showProject?: boolean; dense?: boolean; empty?: React.ReactNode }) {
  if (!tasks.length) return <>{empty}</>;
  return (
    <div className="flex flex-col">
      <AnimatePresence initial={false}>
        {tasks.map((t) => (
          <motion.div
            key={t.id}
            layout="position"
            initial={{ opacity: 0, y: -4 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, height: 0, transition: { duration: 0.25 } }}
            transition={{ duration: 0.25 }}
          >
            <TaskRow task={t} showProject={showProject} dense={dense} />
          </motion.div>
        ))}
      </AnimatePresence>
    </div>
  );
}
