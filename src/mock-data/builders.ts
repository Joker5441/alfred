/** Compact constructors so the scenario files read like a story, not boilerplate. */
import type {
  AppNotification,
  CalendarEvent,
  EntityRef,
  Message,
  NotificationAction,
  Priority,
  Task,
  TaskStatus,
} from "@/core/types";
import type { SeedContext } from "./context";

export const ref = (kind: EntityRef["kind"], id: string): EntityRef => ({ kind, id });

export function task(
  c: SeedContext,
  id: string,
  projectId: string,
  title: string,
  priority: Priority,
  dueDate: string | undefined,
  extra: Partial<Task> = {},
): Task {
  const status: TaskStatus = extra.status ?? "todo";
  return {
    id,
    projectId,
    title,
    priority,
    status,
    dueDate,
    createdAt: extra.createdAt ?? c.at(-6, "09:00"),
    source: "seed",
    tags: [],
    links: [],
    ...extra,
  };
}

export function event(
  id: string,
  projectId: string,
  title: string,
  kind: CalendarEvent["kind"],
  start: string,
  end: string,
  extra: Partial<CalendarEvent> = {},
): CalendarEvent {
  return { id, projectId, title, kind, start, end, links: [], ...extra };
}

export function message(
  id: string,
  projectId: string,
  channel: Message["channel"],
  from: { name: string; address: string; contactId?: string },
  subject: string,
  body: string,
  receivedAt: string,
  extra: Partial<Message> = {},
): Message {
  return {
    id,
    projectId,
    channel,
    fromName: from.name,
    fromAddress: from.address,
    contactId: from.contactId,
    subject,
    body,
    receivedAt,
    status: "read",
    important: false,
    links: [],
    thread: [],
    ...extra,
  };
}

export function notification(
  id: string,
  projectId: string,
  kind: AppNotification["kind"],
  severity: AppNotification["severity"],
  title: string,
  body: string,
  createdAt: string,
  links: EntityRef[],
  actions: NotificationAction[] = ["review", "resolve", "open_project"],
): AppNotification {
  return { id, projectId, kind, severity, title, body, createdAt, status: "open", links, actions };
}
