"use client";

import { Plus, Search } from "lucide-react";
import { useSearchParams } from "next/navigation";
import * as React from "react";
import { FilterChip, PageHeader } from "@/components/shared/page-header";
import { ProjectDot } from "@/components/shared/project-bits";
import { TaskList } from "@/components/shared/tasks";
import { Button } from "@/components/ui/button";
import { Card, EmptyState, Input, Select } from "@/components/ui/primitives";
import { addDaysISO, toISODate } from "@/core/dates";
import { PRIORITY_ORDER, sortTasksSmart } from "@/core/queries";
import type { Task } from "@/core/types";
import { useAlfred } from "@/store/alfred-store";
import { useUi } from "@/store/ui-store";

type Status = "open" | "done" | "all";
type Group = "smart" | "project" | "due";

export default function TasksPage() {
  return (
    <React.Suspense>
      <Tasks />
    </React.Suspense>
  );
}

function Tasks() {
  const { scoped, now } = useAlfred();
  const { openNewTask, openTask } = useUi();
  const params = useSearchParams();
  const [status, setStatus] = React.useState<Status>("open");
  const [project, setProject] = React.useState<string>("all");
  const [priority, setPriority] = React.useState<string>("all");
  const [group, setGroup] = React.useState<Group>("smart");
  const [query, setQuery] = React.useState("");
  const today = toISODate(now);

  React.useEffect(() => {
    const id = params.get("task");
    if (id) openTask(id);
  }, [params, openTask]);

  const filtered = sortTasksSmart(
    scoped.tasks.filter(
      (t) =>
        (status === "all" || (status === "open" ? t.status !== "done" : t.status === "done")) &&
        (project === "all" || t.projectId === project) &&
        (priority === "all" || t.priority === priority) &&
        (!query.trim() || t.title.toLowerCase().includes(query.toLowerCase())),
    ),
    now,
  );

  const groups: { title: string; tasks: Task[] }[] = [];
  if (group === "smart") groups.push({ title: status === "done" ? "Completed" : "Sorted by priority and due date", tasks: filtered });
  if (group === "project") {
    for (const p of scoped.projects) {
      const tasks = filtered.filter((t) => t.projectId === p.id);
      if (tasks.length) groups.push({ title: p.shortName, tasks });
    }
  }
  if (group === "due") {
    const buckets: [string, (t: Task) => boolean][] = [
      ["Overdue", (t) => !!t.dueDate && t.dueDate < today && t.status !== "done"],
      ["Today", (t) => t.dueDate === today],
      ["Next 7 days", (t) => !!t.dueDate && t.dueDate > today && t.dueDate <= addDaysISO(today, 7)],
      ["Later", (t) => !!t.dueDate && t.dueDate > addDaysISO(today, 7)],
      ["No date", (t) => !t.dueDate],
      ["Completed earlier", (t) => !!t.dueDate && t.dueDate < today && t.status === "done"],
    ];
    for (const [title, test] of buckets) {
      const tasks = filtered.filter(test);
      if (tasks.length) groups.push({ title, tasks });
    }
  }

  const openCount = scoped.tasks.filter((t) => t.status !== "done").length;
  const overdue = scoped.tasks.filter((t) => t.status !== "done" && t.dueDate && t.dueDate < today).length;

  return (
    <div className="mx-auto max-w-5xl">
      <PageHeader
        title="Tasks"
        description={`${openCount} open across every workspace${overdue ? `, ${overdue} overdue` : ""}. Tasks created in a project, by Alfred or here all live in one list.`}
        actions={
          <Button variant="primary" onClick={() => openNewTask(project !== "all" ? { projectId: project } : {})}>
            <Plus /> New task
          </Button>
        }
      />
      <div className="mb-4 flex flex-wrap items-center gap-2">
        <FilterChip active={status === "open"} onClick={() => setStatus("open")}>
          Open
        </FilterChip>
        <FilterChip active={status === "done"} onClick={() => setStatus("done")}>
          Completed
        </FilterChip>
        <FilterChip active={status === "all"} onClick={() => setStatus("all")}>
          All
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
      <div className="mb-5 grid gap-2 sm:grid-cols-[1fr_180px_180px]">
        <div className="relative">
          <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted" />
          <Input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search tasks" className="pl-9" aria-label="Search tasks" />
        </div>
        <Select value={priority} onChange={(e) => setPriority(e.target.value)} aria-label="Filter by priority">
          <option value="all">Any priority</option>
          {PRIORITY_ORDER.map((p) => (
            <option key={p} value={p}>
              {p[0].toUpperCase() + p.slice(1)}
            </option>
          ))}
        </Select>
        <Select value={group} onChange={(e) => setGroup(e.target.value as Group)} aria-label="Group tasks">
          <option value="smart">Smart order</option>
          <option value="due">Group by due date</option>
          <option value="project">Group by project</option>
        </Select>
      </div>
      {groups.length === 0 ? (
        <Card>
          <EmptyState title="No tasks match these filters" description="Try another filter, or ask Alfred to create a task for you." />
        </Card>
      ) : (
        <div className="space-y-5">
          {groups.map((g) => (
            <Card key={g.title} className="animate-rise">
              <div className="flex items-center justify-between border-b border-line px-5 py-3">
                <h2 className="text-[13px] font-semibold text-fg">{g.title}</h2>
                <span className="text-[12px] text-muted tabular-nums">{g.tasks.length}</span>
              </div>
              <div className="p-2">
                <TaskList tasks={g.tasks} showProject={project === "all" || group !== "project"} />
              </div>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
