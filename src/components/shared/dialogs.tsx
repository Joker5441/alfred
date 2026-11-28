"use client";

/** App-wide dialogs: task details/edit, new task, event details. Rendered once in the app shell. */
import { Calendar, Clock3, ExternalLink, MapPin, Trash2, Users } from "lucide-react";
import Link from "next/link";
import * as React from "react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent } from "@/components/ui/overlays";
import { Input, Label, Select, Textarea } from "@/components/ui/primitives";
import { toISODate } from "@/core/dates";
import { fmtLongDate, fmtTime } from "@/core/format";
import { isProjectIncluded } from "@/core/privacy";
import { calendarItems, projectById } from "@/core/queries";
import type { Priority, TaskStatus } from "@/core/types";
import { useAlfred } from "@/store/alfred-store";
import { useUi } from "@/store/ui-store";
import { ProjectBadge, ProjectDot } from "./project-bits";
import { RelatedLinks } from "./related";

function TaskForm({
  initial,
  submitLabel,
  onSubmit,
  onDelete,
}: {
  initial: { title: string; projectId: string; priority: Priority; dueDate: string; notes: string; status?: TaskStatus };
  submitLabel: string;
  onSubmit: (v: typeof initial) => void;
  onDelete?: () => void;
}) {
  const { scoped } = useAlfred();
  const [v, setV] = React.useState(initial);
  const set = <K extends keyof typeof initial>(k: K, value: (typeof initial)[K]) => setV((prev) => ({ ...prev, [k]: value }));
  return (
    <form
      className="space-y-4 p-5"
      onSubmit={(e) => {
        e.preventDefault();
        if (v.title.trim()) onSubmit(v);
      }}
    >
      <div>
        <Label htmlFor="task-title">Title</Label>
        <Input id="task-title" autoFocus value={v.title} onChange={(e) => set("title", e.target.value)} placeholder="e.g. Follow up with the estate agent" />
      </div>
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <div>
          <Label htmlFor="task-project">Project</Label>
          <Select id="task-project" value={v.projectId} onChange={(e) => set("projectId", e.target.value)}>
            {scoped.projects.map((p) => (
              <option key={p.id} value={p.id}>
                {p.shortName}
              </option>
            ))}
          </Select>
        </div>
        <div>
          <Label htmlFor="task-due">Due date</Label>
          <Input id="task-due" type="date" value={v.dueDate} onChange={(e) => set("dueDate", e.target.value)} />
        </div>
        <div>
          <Label htmlFor="task-priority">Priority</Label>
          <Select id="task-priority" value={v.priority} onChange={(e) => set("priority", e.target.value as Priority)}>
            <option value="urgent">Urgent</option>
            <option value="high">High</option>
            <option value="medium">Medium</option>
            <option value="low">Low</option>
          </Select>
        </div>
        {v.status && (
          <div>
            <Label htmlFor="task-status">Status</Label>
            <Select id="task-status" value={v.status} onChange={(e) => set("status", e.target.value as TaskStatus)}>
              <option value="todo">To do</option>
              <option value="in_progress">In progress</option>
              <option value="waiting">Waiting on someone</option>
              <option value="done">Done</option>
            </Select>
          </div>
        )}
      </div>
      <div>
        <Label htmlFor="task-notes">Notes</Label>
        <Textarea id="task-notes" rows={3} value={v.notes} onChange={(e) => set("notes", e.target.value)} placeholder="Optional details" />
      </div>
      <div className="flex items-center justify-between gap-2 pt-1">
        {onDelete ? (
          <Button type="button" variant="ghost" size="sm" onClick={onDelete} className="text-critical hover:text-critical">
            <Trash2 /> Delete
          </Button>
        ) : (
          <span />
        )}
        <Button type="submit" variant="primary">
          {submitLabel}
        </Button>
      </div>
    </form>
  );
}

function TaskDetailDialog() {
  const { state, dispatch } = useAlfred();
  const { taskId, openTask } = useUi();
  const found = state.tasks.find((t) => t.id === taskId);
  const project = found ? projectById(state, found.projectId) : undefined;
  // Respect privacy scoping: a task from an excluded project must not open via a deep link.
  const task = found && project && isProjectIncluded(state.settings, project) ? found : undefined;
  return (
    <Dialog open={!!task} onOpenChange={(o) => !o && openTask(null)}>
      {task && (
        <DialogContent title="Task" description={<ProjectBadge project={project} />}>
          <TaskForm
            key={task.id}
            initial={{ title: task.title, projectId: task.projectId, priority: task.priority, dueDate: task.dueDate ?? "", notes: task.notes ?? "", status: task.status }}
            submitLabel="Save changes"
            onSubmit={(v) => {
              void dispatch({ type: "task.update", taskId: task.id, patch: { title: v.title, projectId: v.projectId, priority: v.priority, dueDate: v.dueDate || null, notes: v.notes, status: v.status } });
              openTask(null);
            }}
            onDelete={() => {
              void dispatch({ type: "task.delete", taskId: task.id });
              openTask(null);
            }}
          />
          {(task.links.length > 0 || task.assignee) && (
            <div className="space-y-3 border-t border-line px-5 py-4">
              {task.assignee && (
                <p className="text-[13px] text-fg-2">
                  <span className="text-muted">Assigned to:</span> {task.assignee}
                </p>
              )}
              <RelatedLinks links={task.links} />
            </div>
          )}
        </DialogContent>
      )}
    </Dialog>
  );
}

function NewTaskDialog() {
  const { scoped, dispatch, now } = useAlfred();
  const { newTask, closeNewTask } = useUi();
  const defaultProject = newTask?.projectId ?? scoped.projects.find((p) => p.id === "personal")?.id ?? scoped.projects[0]?.id ?? "";
  return (
    <Dialog open={!!newTask} onOpenChange={(o) => !o && closeNewTask()}>
      {newTask && (
        <DialogContent title="New task" description="It will appear in the project and on your unified to-do list.">
          <TaskForm
            initial={{ title: newTask.title ?? "", projectId: defaultProject, priority: "medium", dueDate: newTask.dueDate ?? toISODate(now), notes: "" }}
            submitLabel="Add task"
            onSubmit={(v) => {
              void dispatch({ type: "task.create", projectId: v.projectId, title: v.title, priority: v.priority, dueDate: v.dueDate || undefined, notes: v.notes || undefined, source: "shalin" });
              closeNewTask();
            }}
          />
        </DialogContent>
      )}
    </Dialog>
  );
}

function EventDialog() {
  const { scoped, state } = useAlfred();
  const { eventId, openEvent } = useUi();
  const event = React.useMemo(() => (eventId ? calendarItems(scoped).find((e) => e.id === eventId) : undefined), [eventId, scoped]);
  const project = projectById(state, event?.projectId);
  const attendees = (event?.attendeeIds ?? []).map((id) => state.contacts.find((c) => c.id === id)).filter(Boolean);
  return (
    <Dialog open={!!event} onOpenChange={(o) => !o && openEvent(null)}>
      {event && (
        <DialogContent
          title={
            <span className="flex items-center gap-2">
              <ProjectDot project={project} className="size-2.5" />
              {event.title}
            </span>
          }
          description={project?.name}
        >
          <div className="space-y-4 p-5 text-[13.5px]">
            <div className="space-y-2 text-fg-2">
              <p className="flex items-center gap-2">
                <Calendar className="size-4 text-muted" />
                {fmtLongDate(event.start)}
              </p>
              {!event.allDay && (
                <p className="flex items-center gap-2">
                  <Clock3 className="size-4 text-muted" />
                  {fmtTime(event.start)} – {fmtTime(event.end)}
                </p>
              )}
              {event.location && (
                <p className="flex items-center gap-2">
                  <MapPin className="size-4 text-muted" />
                  {event.location}
                </p>
              )}
              {attendees.length > 0 && (
                <p className="flex items-start gap-2">
                  <Users className="mt-0.5 size-4 text-muted" />
                  {attendees.map((a) => `${a!.name} (${a!.role})`).join(", ")}
                </p>
              )}
            </div>
            {event.description && <p className="leading-relaxed text-fg">{event.description}</p>}
            <RelatedLinks links={event.links} />
            {project && (
              <Button asChild variant="secondary" size="sm">
                <Link href={`/projects/${project.id}`} onClick={() => openEvent(null)}>
                  Open {project.shortName} <ExternalLink />
                </Link>
              </Button>
            )}
          </div>
        </DialogContent>
      )}
    </Dialog>
  );
}

export function AppDialogs() {
  return (
    <>
      <TaskDetailDialog />
      <NewTaskDialog />
      <EventDialog />
    </>
  );
}
