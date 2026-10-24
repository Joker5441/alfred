/**
 * Commands are the ONLY way Alfred's data changes.
 *
 * The UI, the assistant and the approvals queue all describe a change as a
 * command (e.g. { type: "task.complete", taskId }) and hand it to
 * `executeCommand`. That keeps every mutation validated, logged in the activity
 * feed, and reusable — a future real Claude integration can call the same
 * commands as "tools".
 *
 * To add a command: add a schema here, a handler in ./handlers, and register it
 * in ./index.ts.
 */
import { z } from "zod";

const id = z.string().min(1).max(120);
const isoDate = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Expected a date like 2026-10-24");
const priority = z.enum(["urgent", "high", "medium", "low"]);
const taskStatus = z.enum(["todo", "in_progress", "waiting", "done"]);
const entityRef = z.object({
  kind: z.enum([
    "project",
    "task",
    "event",
    "message",
    "contact",
    "notification",
    "milestone",
    "approval",
    "booking",
    "document",
    "note",
    "enquiry",
    "post",
    "websiteChange",
    "risk",
  ]),
  id,
});
const projectColor = z.enum(["blue", "orange", "aqua", "yellow", "magenta", "green", "violet", "red"]);
const templateId = z.enum(["business", "research", "content", "admin", "general"]);
const sectionId = z.enum(["overview", "tasks", "milestones", "notes", "calendar", "contacts", "documents", "build"]);

export const commandSchema = z.discriminatedUnion("type", [
  /* Tasks */
  z.object({
    type: z.literal("task.create"),
    projectId: id,
    title: z.string().trim().min(1).max(200),
    priority: priority.optional(),
    dueDate: isoDate.optional(),
    notes: z.string().max(4000).optional(),
    tags: z.array(z.string().max(40)).max(10).optional(),
    links: z.array(entityRef).max(10).optional(),
    source: z.enum(["shalin", "alfred"]).optional(),
  }),
  z.object({
    type: z.literal("task.update"),
    taskId: id,
    patch: z
      .object({
        title: z.string().trim().min(1).max(200),
        notes: z.string().max(4000),
        priority,
        status: taskStatus,
        dueDate: isoDate.nullable(),
        projectId: id,
      })
      .partial(),
  }),
  z.object({ type: z.literal("task.complete"), taskId: id }),
  z.object({ type: z.literal("task.reopen"), taskId: id }),
  z.object({ type: z.literal("task.delete"), taskId: id }),

  /* Notifications & messages */
  z.object({ type: z.literal("notification.resolve"), notificationId: id }),
  z.object({ type: z.literal("notification.reopen"), notificationId: id }),
  z.object({ type: z.literal("message.markRead"), messageId: id }),
  z.object({ type: z.literal("message.markReviewed"), messageId: id }),
  z.object({ type: z.literal("message.markUnread"), messageId: id }),
  z.object({ type: z.literal("message.saveDraft"), messageId: id, body: z.string().max(8000) }),
  z.object({ type: z.literal("message.discardDraft"), messageId: id }),
  z.object({ type: z.literal("message.sendReply"), messageId: id, body: z.string().trim().min(1).max(8000) }),

  /* Projects, notes, milestones, checklists */
  z.object({
    type: z.literal("project.create"),
    name: z.string().trim().min(1).max(80),
    description: z.string().max(2000).optional(),
    template: templateId,
    color: projectColor.optional(),
    icon: z.string().max(40).optional(),
    sections: z.array(sectionId).max(10).optional(),
    goals: z.array(z.string().max(200)).max(10).optional(),
    features: z.array(z.string().max(120)).max(20).optional(),
    source: z.enum(["shalin", "alfred"]).optional(),
  }),
  z.object({
    type: z.literal("project.update"),
    projectId: id,
    patch: z
      .object({
        name: z.string().trim().min(1).max(80),
        tagline: z.string().max(160),
        description: z.string().max(2000),
        color: projectColor,
        icon: z.string().max(40),
      })
      .partial(),
  }),
  z.object({ type: z.literal("project.archive"), projectId: id }),
  z.object({ type: z.literal("project.restore"), projectId: id }),
  z.object({ type: z.literal("project.delete"), projectId: id }),
  z.object({ type: z.literal("project.generateSpec"), projectId: id }),
  z.object({
    type: z.literal("note.create"),
    projectId: id,
    title: z.string().trim().min(1).max(160),
    body: z.string().max(10000),
  }),
  z.object({
    type: z.literal("note.update"),
    noteId: id,
    patch: z.object({ title: z.string().trim().min(1).max(160), body: z.string().max(10000), pinned: z.boolean() }).partial(),
  }),
  z.object({ type: z.literal("note.delete"), noteId: id }),
  z.object({
    type: z.literal("milestone.setStatus"),
    milestoneId: id,
    status: z.enum(["done", "in_progress", "upcoming", "at_risk", "blocked"]),
  }),
  z.object({ type: z.literal("milestone.create"), projectId: id, title: z.string().trim().min(1).max(160), dueDate: isoDate }),
  z.object({ type: z.literal("checklist.toggle"), itemId: id }),

  /* Short-let (Airbnb) — local demo calendar only */
  z.object({
    type: z.literal("airbnb.blockDates"),
    propertyId: id,
    checkIn: isoDate,
    checkOut: isoDate,
    reason: z.string().max(200).optional(),
  }),
  z.object({ type: z.literal("airbnb.removeBlock"), bookingId: id }),
  z.object({
    type: z.literal("airbnb.setRates"),
    propertyId: id,
    weekdayRate: z.number().int().min(20).max(2000).optional(),
    weekendRate: z.number().int().min(20).max(2000).optional(),
  }),
  z.object({
    type: z.literal("airbnb.setPriceOverride"),
    propertyId: id,
    start: isoDate,
    end: isoDate,
    rate: z.number().int().min(20).max(2000),
    reason: z.string().max(200),
  }),
  z.object({ type: z.literal("airbnb.removePriceOverride"), propertyId: id, overrideId: id }),

  /* Photography business */
  z.object({
    type: z.literal("enquiry.setStage"),
    enquiryId: id,
    stage: z.enum(["new", "contacted", "booked", "shot", "delivered"]),
  }),
  z.object({ type: z.literal("post.setStatus"), postId: id, status: z.enum(["idea", "draft", "scheduled", "published"]) }),
  z.object({ type: z.literal("website.requestPublish"), changeId: id }),
  z.object({ type: z.literal("website.publishChange"), changeId: id }),

  /* Approvals */
  z.object({
    type: z.literal("approval.create"),
    projectId: id,
    kind: z.enum(["send_message", "block_dates", "change_price", "publish_website", "publish_post", "other"]),
    title: z.string().trim().min(1).max(160),
    summary: z.string().max(1000),
    details: z.array(z.string().max(400)).max(12).optional(),
    /** The command to run on approval. Validated again when the approval is created. */
    command: z.record(z.string(), z.unknown()),
    requestedBy: z.enum(["alfred", "shalin"]).optional(),
  }),
  z.object({ type: z.literal("approval.approve"), approvalId: id }),
  z.object({ type: z.literal("approval.reject"), approvalId: id }),

  /* Settings */
  z.object({
    type: z.literal("settings.update"),
    patch: z
      .object({
        userName: z.string().trim().min(1).max(40),
        addressAs: z.string().trim().min(1).max(40),
        assistantName: z.string().trim().min(1).max(40),
        theme: z.enum(["dark", "light"]),
        uiStyle: z.enum(["minimal", "classic"]),
        includeProfessional: z.boolean(),
        projectAccess: z.record(z.string(), z.boolean()),
        voice: z
          .object({ autoSpeak: z.boolean(), voiceName: z.string().max(120), rate: z.number().min(0.5).max(2), engine: z.enum(["natural", "browser"]) })
          .partial(),
        assistantProvider: z.enum(["mock", "claude"]),
        rollingDates: z.boolean(),
      })
      .partial(),
  }),
]);

export type Command = z.infer<typeof commandSchema>;
export type CommandType = Command["type"];
export type CommandOf<T extends CommandType> = Extract<Command, { type: T }>;

/** Commands that may be wrapped in an approval (deferred until Shalin approves). */
export const APPROVABLE_COMMANDS: CommandType[] = [
  "message.sendReply",
  "airbnb.blockDates",
  "airbnb.setRates",
  "airbnb.setPriceOverride",
  "website.publishChange",
  "post.setStatus",
  "task.create",
];
