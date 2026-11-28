/**
 * executeCommand: the single entry point for changing Alfred's data.
 *
 * It validates the command, works on a copy of the state, records an activity
 * entry, and returns the new state plus a human-readable summary. It is pure
 * (no file or network access), so it runs identically on the server, in the
 * browser (for instant UI updates) and in tests.
 *
 * Nothing here contacts a real service. Commands that represent an outside
 * action (sending an email, publishing a page) only update local demo records
 * and are marked `simulated`.
 */
import { COLOR_ORDER } from "@/config/colors";
import { PROJECT_TEMPLATES, inferIcon, starterTasksFor } from "@/config/templates";
import { addDaysISO, eachNight, toISODate } from "../dates";
import { fmtMoney, fmtRange } from "../format";
import { checkAvailability, entityLabel } from "../queries";
import { generateProjectSpec } from "../spec";
import type { ActivityItem, AlfredState, EntityRef, ID, Project } from "../types";
import { APPROVABLE_COMMANDS, commandSchema, type Command, type CommandOf, type CommandType } from "./schema";

export { commandSchema, type Command } from "./schema";

export interface CommandContext {
  now: Date;
  actor: "shalin" | "alfred";
}

export interface CommandResult {
  summary: string;
  ref?: EntityRef;
  /** True when the command stands in for an outside action that was NOT really performed. */
  simulated?: boolean;
  /** A command that reverses this one, for "Undo" buttons. */
  undo?: Command;
}

export class CommandError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "CommandError";
  }
}

type Handler<T extends CommandType> = (s: AlfredState, cmd: CommandOf<T>, ctx: CommandContext) => CommandResult;

export function newId(prefix: string): string {
  const rand = typeof crypto !== "undefined" && "randomUUID" in crypto ? crypto.randomUUID().slice(0, 8) : Math.random().toString(36).slice(2, 10);
  return `${prefix}-${rand}`;
}

function log(s: AlfredState, ctx: CommandContext, item: Omit<ActivityItem, "id" | "at" | "actor"> & { actor?: ActivityItem["actor"] }) {
  s.activity.unshift({ id: newId("ac"), at: ctx.now.toISOString(), actor: item.actor ?? ctx.actor, ...item });
  if (s.activity.length > 400) s.activity.length = 400;
}

function must<T>(value: T | undefined, what: string): T {
  if (!value) throw new CommandError(`${what} could not be found. It may have been deleted.`);
  return value;
}

/**
 * Resolves open notifications whose subject (their first link) is this record.
 * Other links are context only: reviewing a related email must not clear an
 * alert about something that is still outstanding.
 */
function resolveNotificationsAbout(s: AlfredState, ctx: CommandContext, ref: EntityRef) {
  for (const n of s.notifications) {
    const subject = n.links[0];
    if (n.status === "open" && subject?.kind === ref.kind && subject.id === ref.id) {
      n.status = "resolved";
      n.resolvedAt = ctx.now.toISOString();
    }
  }
}

/** Re-opens notifications previously resolved for this record (used when a completion is undone or reopened). */
function reopenNotificationsAbout(s: AlfredState, ref: EntityRef) {
  for (const n of s.notifications) {
    const subject = n.links[0];
    if (n.status === "resolved" && subject?.kind === ref.kind && subject.id === ref.id) {
      n.status = "open";
      n.resolvedAt = undefined;
    }
  }
}

const who = (ctx: CommandContext) => (ctx.actor === "alfred" ? "Alfred" : "You");

const handlers: { [K in CommandType]: Handler<K> } = {
  /* ---------------- Tasks ---------------- */
  "task.create": (s, cmd, ctx) => {
    const project = must(s.projects.find((p) => p.id === cmd.projectId), "That project");
    const id = newId("t");
    s.tasks.push({
      id,
      projectId: project.id,
      title: cmd.title.trim(),
      notes: cmd.notes,
      priority: cmd.priority ?? "medium",
      status: "todo",
      dueDate: cmd.dueDate,
      createdAt: ctx.now.toISOString(),
      source: cmd.source ?? ctx.actor,
      tags: cmd.tags ?? [],
      links: cmd.links ?? [],
    });
    log(s, ctx, { projectId: project.id, summary: `${who(ctx)} created the task "${cmd.title.trim()}"`, icon: "task", links: [{ kind: "task", id }] });
    return { summary: `Added "${cmd.title.trim()}" to ${project.shortName}.`, ref: { kind: "task", id }, undo: { type: "task.delete", taskId: id } };
  },
  "task.update": (s, cmd, ctx) => {
    const t = must(s.tasks.find((x) => x.id === cmd.taskId), "That task");
    const { dueDate, ...rest } = cmd.patch;
    Object.assign(t, rest);
    if (dueDate !== undefined) t.dueDate = dueDate ?? undefined;
    if (cmd.patch.status === "done" && !t.completedAt) t.completedAt = ctx.now.toISOString();
    if (cmd.patch.status && cmd.patch.status !== "done") t.completedAt = undefined;
    if (cmd.patch.status === "done") resolveNotificationsAbout(s, ctx, { kind: "task", id: t.id });
    if (cmd.patch.status && cmd.patch.status !== "done") reopenNotificationsAbout(s, { kind: "task", id: t.id });
    log(s, ctx, { projectId: t.projectId, summary: `${who(ctx)} updated "${t.title}"`, icon: "task", links: [{ kind: "task", id: t.id }] });
    return { summary: `Updated "${t.title}".`, ref: { kind: "task", id: t.id } };
  },
  "task.complete": (s, cmd, ctx) => {
    const t = must(s.tasks.find((x) => x.id === cmd.taskId), "That task");
    t.status = "done";
    t.completedAt = ctx.now.toISOString();
    resolveNotificationsAbout(s, ctx, { kind: "task", id: t.id });
    log(s, ctx, { projectId: t.projectId, summary: `${who(ctx)} completed "${t.title}"`, icon: "task", links: [{ kind: "task", id: t.id }] });
    return { summary: `Marked "${t.title}" as complete.`, ref: { kind: "task", id: t.id }, undo: { type: "task.reopen", taskId: t.id } };
  },
  "task.reopen": (s, cmd, ctx) => {
    const t = must(s.tasks.find((x) => x.id === cmd.taskId), "That task");
    t.status = "todo";
    t.completedAt = undefined;
    reopenNotificationsAbout(s, { kind: "task", id: t.id });
    log(s, ctx, { projectId: t.projectId, summary: `${who(ctx)} reopened "${t.title}"`, icon: "task", links: [{ kind: "task", id: t.id }] });
    return { summary: `Reopened "${t.title}".`, ref: { kind: "task", id: t.id } };
  },
  "task.delete": (s, cmd, ctx) => {
    const t = must(s.tasks.find((x) => x.id === cmd.taskId), "That task");
    resolveNotificationsAbout(s, ctx, { kind: "task", id: t.id });
    s.tasks = s.tasks.filter((x) => x.id !== t.id);
    log(s, ctx, { projectId: t.projectId, summary: `${who(ctx)} deleted the task "${t.title}"`, icon: "task", links: [] });
    return { summary: `Deleted "${t.title}".` };
  },

  /* ---------------- Notifications & messages ---------------- */
  "notification.resolve": (s, cmd, ctx) => {
    const n = must(s.notifications.find((x) => x.id === cmd.notificationId), "That notification");
    n.status = "resolved";
    n.resolvedAt = ctx.now.toISOString();
    log(s, ctx, { projectId: n.projectId, summary: `${who(ctx)} resolved "${n.title}"`, icon: "settings", links: [{ kind: "notification", id: n.id }] });
    return { summary: "Marked as resolved.", ref: { kind: "notification", id: n.id }, undo: { type: "notification.reopen", notificationId: n.id } };
  },
  "notification.reopen": (s, cmd) => {
    const n = must(s.notifications.find((x) => x.id === cmd.notificationId), "That notification");
    n.status = "open";
    n.resolvedAt = undefined;
    return { summary: "Moved back to Needs attention.", ref: { kind: "notification", id: n.id } };
  },
  "message.markRead": (s, cmd) => {
    const m = must(s.messages.find((x) => x.id === cmd.messageId), "That message");
    if (m.status === "unread") m.status = "read";
    return { summary: "Marked as read.", ref: { kind: "message", id: m.id } };
  },
  "message.markUnread": (s, cmd) => {
    const m = must(s.messages.find((x) => x.id === cmd.messageId), "That message");
    m.status = "unread";
    return { summary: "Marked as unread.", ref: { kind: "message", id: m.id } };
  },
  "message.markReviewed": (s, cmd, ctx) => {
    const m = must(s.messages.find((x) => x.id === cmd.messageId), "That message");
    if (m.status !== "replied") m.status = "reviewed";
    resolveNotificationsAbout(s, ctx, { kind: "message", id: m.id });
    log(s, ctx, { projectId: m.projectId, summary: `${who(ctx)} reviewed "${m.subject}" from ${m.fromName}`, icon: "message", links: [{ kind: "message", id: m.id }] });
    return { summary: `Marked "${m.subject}" as reviewed.`, ref: { kind: "message", id: m.id }, undo: { type: "message.markUnread", messageId: m.id } };
  },
  "message.saveDraft": (s, cmd, ctx) => {
    const m = must(s.messages.find((x) => x.id === cmd.messageId), "That message");
    m.draft = { body: cmd.body, updatedAt: ctx.now.toISOString() };
    if (m.status === "unread") m.status = "read";
    log(s, ctx, { projectId: m.projectId, summary: `${who(ctx)} drafted a reply to ${m.fromName} (not sent)`, icon: "message", links: [{ kind: "message", id: m.id }] });
    return { summary: "Draft saved. It has not been sent.", ref: { kind: "message", id: m.id } };
  },
  "message.discardDraft": (s, cmd) => {
    const m = must(s.messages.find((x) => x.id === cmd.messageId), "That message");
    m.draft = undefined;
    return { summary: "Draft discarded.", ref: { kind: "message", id: m.id } };
  },
  "message.sendReply": (s, cmd, ctx) => {
    const m = must(s.messages.find((x) => x.id === cmd.messageId), "That message");
    m.thread.push({ id: newId("th"), from: "shalin", body: cmd.body, at: ctx.now.toISOString(), simulated: true });
    m.status = "replied";
    if (m.draft?.body === cmd.body) m.draft = undefined; // keep a newer, different draft the user has since saved
    resolveNotificationsAbout(s, ctx, { kind: "message", id: m.id });
    log(s, ctx, {
      projectId: m.projectId,
      summary: `Reply to ${m.fromName} marked as sent (simulated, nothing was actually sent)`,
      icon: "message",
      links: [{ kind: "message", id: m.id }],
      simulated: true,
    });
    return { summary: `Reply to ${m.fromName} recorded as sent. Simulated: no email or message actually left Alfred.`, ref: { kind: "message", id: m.id }, simulated: true };
  },

  /* ---------------- Projects, notes, milestones ---------------- */
  "project.create": (s, cmd, ctx) => {
    const template = PROJECT_TEMPLATES[cmd.template];
    const base = cmd.name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "") || "project";
    let id = base;
    for (let i = 2; s.projects.some((p) => p.id === id); i += 1) id = `${base}-${i}`;
    const used = new Set(s.projects.filter((p) => p.status === "active").map((p) => p.color));
    const color = cmd.color ?? COLOR_ORDER.slice(5).concat(COLOR_ORDER.slice(0, 5)).find((c) => !used.has(c)) ?? template.color;
    const text = `${cmd.name} ${cmd.description ?? ""}`;
    const project: Project = {
      id,
      name: cmd.name.trim(),
      shortName: cmd.name.trim(),
      tagline: `${template.name} project`,
      description: cmd.description?.trim() || template.description,
      category: template.category,
      workspace: "generic",
      template: template.id,
      sections: cmd.sections?.length ? Array.from(new Set(["overview" as const, ...cmd.sections])) : template.defaultSections,
      features: cmd.features,
      goals: cmd.goals,
      color,
      icon: cmd.icon ?? inferIcon(text, template.icon),
      status: "active",
      professional: false,
      builtIn: false,
      createdAt: ctx.now.toISOString(),
    };
    s.projects.push(project);
    const today = toISODate(ctx.now);
    for (const t of starterTasksFor(template.id, text)) {
      s.tasks.push({
        id: newId("t"),
        projectId: id,
        title: t.title,
        priority: t.priority,
        status: "todo",
        dueDate: addDaysISO(today, t.dueInDays),
        createdAt: ctx.now.toISOString(),
        source: "template",
        tags: [],
        links: [],
      });
    }
    template.starterMilestones.forEach((m, i) =>
      s.milestones.push({ id: newId("ms"), projectId: id, title: m.title, dueDate: addDaysISO(today, m.dueInDays), status: i === 0 ? "in_progress" : "upcoming", order: i + 1 }),
    );
    s.notes.push({ id: newId("note"), projectId: id, title: template.starterNote.title, body: template.starterNote.body, createdAt: ctx.now.toISOString(), updatedAt: ctx.now.toISOString() });
    project.spec = { markdown: generateProjectSpec(s, project), generatedAt: ctx.now.toISOString() };
    log(s, ctx, { projectId: id, summary: `${who(ctx)} created the project "${project.name}" (${template.name} template)`, icon: "project", links: [{ kind: "project", id }] });
    return { summary: `Created the "${project.name}" workspace with starter tasks, milestones and notes.`, ref: { kind: "project", id }, undo: { type: "project.delete", projectId: id } };
  },
  "project.update": (s, cmd, ctx) => {
    const p = must(s.projects.find((x) => x.id === cmd.projectId), "That project");
    Object.assign(p, cmd.patch);
    if (cmd.patch.name && !p.builtIn) p.shortName = cmd.patch.name;
    log(s, ctx, { projectId: p.id, summary: `${who(ctx)} updated the "${p.name}" workspace`, icon: "project", links: [{ kind: "project", id: p.id }] });
    return { summary: `Updated ${p.name}.`, ref: { kind: "project", id: p.id } };
  },
  "project.archive": (s, cmd, ctx) => {
    const p = must(s.projects.find((x) => x.id === cmd.projectId), "That project");
    p.status = "archived";
    log(s, ctx, { summary: `${who(ctx)} archived the "${p.name}" workspace`, icon: "project", links: [{ kind: "project", id: p.id }] });
    return { summary: `Archived ${p.name}. Restore it any time from Settings.`, ref: { kind: "project", id: p.id }, undo: { type: "project.restore", projectId: p.id } };
  },
  "project.restore": (s, cmd, ctx) => {
    const p = must(s.projects.find((x) => x.id === cmd.projectId), "That project");
    p.status = "active";
    log(s, ctx, { projectId: p.id, summary: `${who(ctx)} restored the "${p.name}" workspace`, icon: "project", links: [{ kind: "project", id: p.id }] });
    return { summary: `Restored ${p.name}.`, ref: { kind: "project", id: p.id } };
  },
  "project.delete": (s, cmd, ctx) => {
    const p = must(s.projects.find((x) => x.id === cmd.projectId), "That project");
    if (p.builtIn) throw new CommandError("Built-in workspaces can be archived but not deleted.");
    // Resolve alerts about tasks being removed, including notifications owned by another project.
    for (const t of s.tasks.filter((t) => t.projectId === p.id)) resolveNotificationsAbout(s, ctx, { kind: "task", id: t.id });
    const keep = <T extends { projectId?: ID }>(items: T[]) => items.filter((i) => i.projectId !== p.id);
    s.projects = s.projects.filter((x) => x.id !== p.id);
    s.tasks = keep(s.tasks);
    s.events = keep(s.events);
    s.notes = keep(s.notes);
    s.milestones = keep(s.milestones);
    s.documents = keep(s.documents);
    s.notifications = keep(s.notifications);
    s.approvals = keep(s.approvals);
    s.activity = keep(s.activity);
    log(s, ctx, { summary: `${who(ctx)} deleted the "${p.name}" workspace`, icon: "project", links: [] });
    return { summary: `Deleted ${p.name} and its tasks, notes and milestones.` };
  },
  "project.generateSpec": (s, cmd, ctx) => {
    const p = must(s.projects.find((x) => x.id === cmd.projectId), "That project");
    p.spec = { markdown: generateProjectSpec(s, p), generatedAt: ctx.now.toISOString() };
    log(s, ctx, { projectId: p.id, summary: `Alfred generated a Claude Code specification for "${p.name}"`, icon: "alfred", links: [{ kind: "project", id: p.id }] });
    return { summary: "Specification generated.", ref: { kind: "project", id: p.id } };
  },
  "note.create": (s, cmd, ctx) => {
    must(s.projects.find((x) => x.id === cmd.projectId), "That project");
    const id = newId("note");
    s.notes.push({ id, projectId: cmd.projectId, title: cmd.title, body: cmd.body, createdAt: ctx.now.toISOString(), updatedAt: ctx.now.toISOString() });
    log(s, ctx, { projectId: cmd.projectId, summary: `${who(ctx)} added the note "${cmd.title}"`, icon: "project", links: [{ kind: "note", id }] });
    return { summary: "Note added.", ref: { kind: "note", id }, undo: { type: "note.delete", noteId: id } };
  },
  "note.update": (s, cmd, ctx) => {
    const n = must(s.notes.find((x) => x.id === cmd.noteId), "That note");
    Object.assign(n, cmd.patch, { updatedAt: ctx.now.toISOString() });
    return { summary: "Note saved.", ref: { kind: "note", id: n.id } };
  },
  "note.delete": (s, cmd) => {
    const n = must(s.notes.find((x) => x.id === cmd.noteId), "That note");
    s.notes = s.notes.filter((x) => x.id !== n.id);
    return { summary: "Note deleted." };
  },
  "milestone.setStatus": (s, cmd, ctx) => {
    const m = must(s.milestones.find((x) => x.id === cmd.milestoneId), "That milestone");
    m.status = cmd.status;
    m.completedAt = cmd.status === "done" ? toISODate(ctx.now) : undefined;
    log(s, ctx, { projectId: m.projectId, summary: `${who(ctx)} set "${m.title}" to ${cmd.status.replace("_", " ")}`, icon: "milestone", links: [{ kind: "milestone", id: m.id }] });
    return { summary: `"${m.title}" is now ${cmd.status.replace("_", " ")}.`, ref: { kind: "milestone", id: m.id } };
  },
  "milestone.create": (s, cmd, ctx) => {
    must(s.projects.find((x) => x.id === cmd.projectId), "That project");
    const id = newId("ms");
    const order = s.milestones.filter((m) => m.projectId === cmd.projectId).length + 1;
    s.milestones.push({ id, projectId: cmd.projectId, title: cmd.title, dueDate: cmd.dueDate, status: "upcoming", order });
    log(s, ctx, { projectId: cmd.projectId, summary: `${who(ctx)} added the milestone "${cmd.title}"`, icon: "milestone", links: [{ kind: "milestone", id }] });
    return { summary: "Milestone added.", ref: { kind: "milestone", id } };
  },
  "checklist.toggle": (s, cmd, ctx) => {
    const item = must(s.checklist.find((x) => x.id === cmd.itemId), "That checklist item");
    item.done = !item.done;
    item.doneAt = item.done ? ctx.now.toISOString() : undefined;
    if (item.done) log(s, ctx, { projectId: item.projectId, summary: `${who(ctx)} ticked off "${item.label}"`, icon: "task", links: [] });
    return { summary: item.done ? `Ticked off "${item.label}".` : `Unticked "${item.label}".` };
  },

  /* ---------------- Short-let (local demo calendar) ---------------- */
  "airbnb.blockDates": (s, cmd, ctx) => {
    const property = must(s.properties.find((p) => p.id === cmd.propertyId), "That property");
    if (cmd.checkOut <= cmd.checkIn) throw new CommandError("The end date must be after the start date.");
    if (cmd.checkIn < toISODate(ctx.now)) throw new CommandError("Those dates are in the past. Choose dates from today onwards.");
    const availability = checkAvailability(s, property.id, cmd.checkIn, cmd.checkOut);
    if (!availability.available) {
      const clash = availability.conflicts.map((b) => `${b.guestName} (${fmtRange(b.checkIn, b.checkOut)})`).join(", ");
      throw new CommandError(`Those dates clash with ${clash}.`);
    }
    const id = newId("bk");
    s.bookings.push({
      id,
      propertyId: property.id,
      projectId: property.projectId,
      type: "owner",
      status: "confirmed",
      guestName: "Owner stay (reserved)",
      guests: 0,
      checkIn: cmd.checkIn,
      checkOut: cmd.checkOut,
      channel: "Owner block",
      notes: cmd.reason ?? "Reserved by Shalin",
      createdAt: ctx.now.toISOString(),
    });
    const nights = eachNight(cmd.checkIn, cmd.checkOut).length;
    log(s, ctx, {
      projectId: property.projectId,
      summary: `Blocked ${fmtRange(cmd.checkIn, cmd.checkOut)} at ${property.name} (demo calendar only; Airbnb not contacted)`,
      icon: "booking",
      links: [{ kind: "booking", id }],
      simulated: true,
    });
    return {
      summary: `Blocked ${nights} night${nights === 1 ? "" : "s"} (${fmtRange(cmd.checkIn, cmd.checkOut)}) in the demo calendar. Nothing was changed on Airbnb.`,
      ref: { kind: "booking", id },
      simulated: true,
      undo: { type: "airbnb.removeBlock", bookingId: id },
    };
  },
  "airbnb.removeBlock": (s, cmd, ctx) => {
    const b = must(s.bookings.find((x) => x.id === cmd.bookingId), "That block");
    if (b.type === "guest") throw new CommandError("Guest bookings can't be removed from Alfred.");
    s.bookings = s.bookings.filter((x) => x.id !== b.id);
    log(s, ctx, { projectId: b.projectId, summary: `${who(ctx)} released the block ${fmtRange(b.checkIn, b.checkOut)} (demo calendar)`, icon: "booking", links: [], simulated: true });
    return { summary: `Released ${fmtRange(b.checkIn, b.checkOut)}. The dates are available again.`, simulated: true };
  },
  "airbnb.setRates": (s, cmd, ctx) => {
    const p = must(s.properties.find((x) => x.id === cmd.propertyId), "That property");
    const changes: string[] = [];
    if (cmd.weekdayRate !== undefined && cmd.weekdayRate !== p.weekdayRate) {
      changes.push(`weekday ${fmtMoney(p.weekdayRate)} → ${fmtMoney(cmd.weekdayRate)}`);
      p.weekdayRate = cmd.weekdayRate;
    }
    if (cmd.weekendRate !== undefined && cmd.weekendRate !== p.weekendRate) {
      changes.push(`weekend ${fmtMoney(p.weekendRate)} → ${fmtMoney(cmd.weekendRate)}`);
      p.weekendRate = cmd.weekendRate;
    }
    const text = changes.length ? changes.join(", ") : "no change";
    log(s, ctx, { projectId: p.projectId, summary: `Nightly rates updated: ${text} (demo only; Airbnb not contacted)`, icon: "booking", links: [], simulated: true });
    return { summary: `Rates updated (${text}) in the demo. Nothing was changed on Airbnb.`, simulated: true };
  },
  "airbnb.setPriceOverride": (s, cmd, ctx) => {
    const p = must(s.properties.find((x) => x.id === cmd.propertyId), "That property");
    if (cmd.end < cmd.start) throw new CommandError("The end date must be on or after the start date.");
    if (cmd.start < toISODate(ctx.now)) throw new CommandError("Custom prices can only be set from today onwards.");
    // Replace only the overlapping nights, preserving the rest of any existing range at its original rate.
    const kept: typeof p.priceOverrides = [];
    for (const o of p.priceOverrides) {
      if (o.end < cmd.start || o.start > cmd.end) {
        kept.push(o);
        continue;
      }
      if (o.start < cmd.start) kept.push({ ...o, id: newId("po"), end: addDaysISO(cmd.start, -1) });
      if (o.end > cmd.end) kept.push({ ...o, id: newId("po"), start: addDaysISO(cmd.end, 1) });
    }
    kept.push({ id: newId("po"), start: cmd.start, end: cmd.end, rate: cmd.rate, reason: cmd.reason });
    p.priceOverrides = kept;
    log(s, ctx, { projectId: p.projectId, summary: `Set ${fmtMoney(cmd.rate)}/night for ${fmtRange(cmd.start, cmd.end)} (demo only)`, icon: "booking", links: [], simulated: true });
    return { summary: `Nightly price set to ${fmtMoney(cmd.rate)} for ${fmtRange(cmd.start, cmd.end)} in the demo. Nothing was changed on Airbnb.`, simulated: true };
  },
  "airbnb.removePriceOverride": (s, cmd) => {
    const p = must(s.properties.find((x) => x.id === cmd.propertyId), "That property");
    p.priceOverrides = p.priceOverrides.filter((o) => o.id !== cmd.overrideId);
    return { summary: "Custom price removed.", simulated: true };
  },

  /* ---------------- Photography business ---------------- */
  "enquiry.setStage": (s, cmd, ctx) => {
    const e = must(s.enquiries.find((x) => x.id === cmd.enquiryId), "That enquiry");
    e.stage = cmd.stage;
    log(s, ctx, { projectId: e.projectId, summary: `${who(ctx)} moved ${e.clientName} to "${cmd.stage}"`, icon: "project", links: [{ kind: "enquiry", id: e.id }] });
    return { summary: `${e.clientName} moved to ${cmd.stage}.`, ref: { kind: "enquiry", id: e.id } };
  },
  "post.setStatus": (s, cmd, ctx) => {
    const p = must(s.posts.find((x) => x.id === cmd.postId), "That post");
    p.status = cmd.status;
    const outward = cmd.status === "scheduled" || cmd.status === "published";
    log(s, ctx, {
      projectId: p.projectId,
      summary: `"${p.title}" set to ${cmd.status}${outward ? " (simulated; nothing posted to Instagram)" : ""}`,
      icon: "post",
      links: [{ kind: "post", id: p.id }],
      simulated: outward,
    });
    return { summary: `"${p.title}" is now ${cmd.status}.${outward ? " Simulated: nothing was posted to Instagram." : ""}`, ref: { kind: "post", id: p.id }, simulated: outward };
  },
  "website.requestPublish": (s, cmd, ctx) => {
    const change = must(s.websiteChanges.find((x) => x.id === cmd.changeId), "That website change");
    change.status = "pending_approval";
    const exists = s.approvals.some((a) => a.status === "pending" && a.command.type === "website.publishChange" && "changeId" in a.command && a.command.changeId === change.id);
    if (!exists) {
      s.approvals.unshift({
        id: newId("ap"),
        projectId: change.projectId,
        kind: "publish_website",
        title: `Publish website change: ${change.title}`,
        summary: change.rationale,
        details: change.after,
        command: { type: "website.publishChange", changeId: change.id },
        status: "pending",
        requestedBy: ctx.actor,
        createdAt: ctx.now.toISOString(),
      });
    }
    log(s, ctx, { projectId: change.projectId, summary: `Website change "${change.title}" sent for approval`, icon: "website", links: [{ kind: "websiteChange", id: change.id }] });
    return { summary: "Sent to Approvals. Nothing is published until you approve.", ref: { kind: "websiteChange", id: change.id } };
  },
  "website.publishChange": (s, cmd, ctx) => {
    const change = must(s.websiteChanges.find((x) => x.id === cmd.changeId), "That website change");
    change.status = "published";
    change.publishedAt = ctx.now.toISOString();
    const page = s.websitePages.find((p) => p.id === change.pageId);
    if (page) {
      page.lastUpdated = toISODate(ctx.now);
      page.health = "good";
      page.suggestion = undefined;
    }
    log(s, ctx, {
      projectId: change.projectId,
      summary: `Website change "${change.title}" marked as published (simulated; the real website was not changed)`,
      icon: "website",
      links: [{ kind: "websiteChange", id: change.id }],
      simulated: true,
    });
    return { summary: `"${change.title}" marked as published. Simulated: the real londonvd.com website was not touched.`, ref: { kind: "websiteChange", id: change.id }, simulated: true };
  },

  /* ---------------- Approvals ---------------- */
  "approval.create": (s, cmd, ctx) => {
    const parsed = commandSchema.safeParse(cmd.command);
    if (!parsed.success) throw new CommandError("The proposed action isn't valid.");
    if (!APPROVABLE_COMMANDS.includes(parsed.data.type)) throw new CommandError("That action can't be queued for approval.");
    const id = newId("ap");
    s.approvals.unshift({
      id,
      projectId: cmd.projectId,
      kind: cmd.kind,
      title: cmd.title,
      summary: cmd.summary,
      details: cmd.details ?? [],
      command: parsed.data,
      status: "pending",
      requestedBy: cmd.requestedBy ?? ctx.actor,
      createdAt: ctx.now.toISOString(),
    });
    log(s, ctx, { projectId: cmd.projectId, summary: `${who(ctx)} added "${cmd.title}" to Approvals`, icon: "approval", links: [{ kind: "approval", id }] });
    return { summary: `Added to Approvals: ${cmd.title}.`, ref: { kind: "approval", id } };
  },
  "approval.approve": (s, cmd, ctx) => {
    const a = must(s.approvals.find((x) => x.id === cmd.approvalId), "That approval");
    if (a.status !== "pending") throw new CommandError("This approval has already been decided.");
    const inner = commandSchema.parse(a.command);
    const result = runHandler(s, inner, { ...ctx, actor: "shalin" });
    a.status = "approved";
    a.decidedAt = ctx.now.toISOString();
    a.resultSummary = result.summary;
    log(s, ctx, { projectId: a.projectId, summary: `Approved "${a.title}"`, icon: "approval", links: [{ kind: "approval", id: a.id }], simulated: result.simulated });
    return { summary: result.summary, ref: { kind: "approval", id: a.id }, simulated: result.simulated };
  },
  "approval.reject": (s, cmd, ctx) => {
    const a = must(s.approvals.find((x) => x.id === cmd.approvalId), "That approval");
    if (a.status !== "pending") throw new CommandError("This approval has already been decided.");
    a.status = "rejected";
    a.decidedAt = ctx.now.toISOString();
    a.resultSummary = "Rejected. Nothing changed.";
    if (a.command.type === "website.publishChange") {
      const changeId = a.command.changeId;
      const change = s.websiteChanges.find((w) => w.id === changeId);
      if (change) change.status = "draft";
    }
    log(s, ctx, { projectId: a.projectId, summary: `Rejected "${a.title}"`, icon: "approval", links: [{ kind: "approval", id: a.id }] });
    return { summary: `Rejected "${a.title}". Nothing changed.`, ref: { kind: "approval", id: a.id } };
  },

  /* ---------------- Settings ---------------- */
  "settings.update": (s, cmd, ctx) => {
    const before = { ...s.settings };
    const { projectAccess, voice, ...rest } = cmd.patch;
    Object.assign(s.settings, rest);
    if (projectAccess) s.settings.projectAccess = { ...s.settings.projectAccess, ...projectAccess };
    if (voice) s.settings.voice = { ...s.settings.voice, ...voice };
    if (cmd.patch.includeProfessional !== undefined && cmd.patch.includeProfessional !== before.includeProfessional) {
      log(s, ctx, {
        summary: cmd.patch.includeProfessional ? "Professional work included in Alfred again" : "Professional work excluded from Alfred's dashboard and answers",
        icon: "settings",
        links: [],
      });
    }
    if (projectAccess) {
      for (const [pid, on] of Object.entries(projectAccess)) {
        const p = s.projects.find((x) => x.id === pid);
        if (p) log(s, ctx, { summary: `${p.shortName} ${on ? "included in" : "excluded from"} Alfred`, icon: "settings", links: [] });
      }
    }
    return { summary: "Settings saved." };
  },
};

function runHandler(s: AlfredState, command: Command, ctx: CommandContext): CommandResult {
  const handler = handlers[command.type] as Handler<CommandType>;
  return handler(s, command as never, ctx);
}

/**
 * Validates and applies a command. Returns the new state; the input state is never mutated.
 * Throws CommandError (friendly message) for invalid requests.
 */
export function executeCommand(state: AlfredState, input: unknown, ctx: CommandContext): { state: AlfredState; result: CommandResult } {
  const parsed = commandSchema.safeParse(input);
  if (!parsed.success) {
    throw new CommandError(`That request isn't valid: ${parsed.error.issues.map((i) => i.message).join("; ")}`);
  }
  const draft = structuredClone(state);
  const result = runHandler(draft, parsed.data, ctx);
  return { state: draft, result };
}

/** Readable label for any linked record (re-exported for convenience). */
export { entityLabel };
