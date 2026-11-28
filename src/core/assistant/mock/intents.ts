/**
 * The demo assistant's skills ("intents").
 *
 * Each intent says when it applies (`match`) and how to answer (`run`), using
 * only the app's data via the shared queries. They are checked in order, so
 * specific actions ("create a task…") come before broad topics ("flat sale").
 *
 * To teach Alfred something new: add an intent object to INTENTS below and a
 * test in tests/assistant.test.ts.
 */
import { PROJECT_TEMPLATES, inferTemplate } from "@/config/templates";
import { buildBriefing } from "../../briefing";
import { newId } from "../../commands";
import type { Command } from "../../commands/schema";
import { addDaysISO, dateOf, eachNight, toISODate } from "../../dates";
import { spokenEvent } from "../../speech";
import {
  capitalise,
  countOf,
  fmtDate,
  fmtDay, fmtDayLower,
  fmtDayInSentence,
  fmtMoney,
  fmtNumber,
  fmtPercent,
  fmtRange,
  fmtRelative,
  fmtTime,
  joinList,
  partOfDay,
} from "../../format";
import { excludedByPrivacy, isProjectIncluded } from "../../privacy";
import {
  checkAvailability,
  currentStay,
  findFreeWeekend,
  flatSaleStatus,
  guestBookings,
  isCommitment,
  itemsBetween,
  itemsOnDay,
  lvdKpis,
  mainProperty,
  nextCheckin,
  nextCheckout,
  nightlyRate,
  occupancy,
  openNotifications,
  openTasks,
  pendingApprovals,
  projectById,
  revenueByMonth,
  sortTasksSmart,
  unreadMessages,
  weekendStay,
  yesterdaySummary,
} from "../../queries";
import type { AlfredState, Booking, ISODate, Project, Task } from "../../types";
import type { AssistantDeps, AssistantReply, AssistantRequest } from "../types";
import {
  isAffirmative,
  isNegative,
  matchContact,
  matchProject,
  mentionedProjects,
  parseAmount,
  parseWhen,
  rankTasks,
  sentenceCase,
  stripWhen,
  type When,
} from "./nlp";

export interface IntentContext {
  text: string;
  norm: string;
  req: AssistantRequest;
  deps: AssistantDeps;
  today: ISODate;
}

export interface Intent {
  id: string;
  /** Example phrasings (used by the help text and tests). */
  examples: string[];
  match(ctx: IntentContext): boolean;
  run(ctx: IntentContext): AssistantReply | Promise<AssistantReply>;
}

function reply(intent: string, text: string, extra: Partial<AssistantReply> = {}): AssistantReply {
  return { id: newId("r"), text, intent, provider: "mock", ...extra };
}

const S = (ctx: IntentContext) => ctx.deps.scoped;
const name = (ctx: IntentContext) => ctx.deps.fullState.settings.userName;
const shortName = (state: AlfredState, projectId: string) => projectById(state, projectId)?.shortName ?? "";

/** Explains that a project is switched off in the privacy settings. */
function excludedReply(project: Project): AssistantReply {
  return reply(
    "privacy_excluded",
    `${project.shortName} is currently excluded from Alfred in your privacy settings, so I can't see or use any of its data. You can switch it back on in Settings → Privacy.`,
    { blocks: [{ type: "links", links: [{ label: "Open privacy settings", href: "/settings#privacy" }] }] },
  );
}

/** If the sentence mentions an excluded professional project, return it. */
function excludedMention(ctx: IntentContext): Project | undefined {
  return mentionedProjects(ctx.norm, ctx.deps.fullState).find((p) => p.status === "active" && p.professional && !isProjectIncluded(ctx.deps.fullState.settings, p));
}

/**
 * True for questions ("Have I finished the slides?") as opposed to requests
 * ("Mark the slides as done", "Can you add a task…?"). Action intents must not
 * change data in response to a question.
 */
export function isQuestion(c: Pick<IntentContext, "text" | "norm">): boolean {
  const n = c.norm.replace(/^(please |ok |okay |hey )+/, "");
  if (/^(can|could|would|will) you (tell|let me|check|see|confirm|find out|look up|show me)\b/.test(n)) return true;
  if (/\b(check|see|confirm|find out|know|tell me) (if|whether)\b/.test(n)) return true;
  if (/^(can|could|would|will) you\b/.test(n)) return false;
  return /\?\s*$/.test(c.text) || /^(have|has|had|did|do|does|is|are|was|were|am|what|what's|whats|when|where|which|who|whose|why|how|any)\b/.test(n);
}

/**
 * True when the sentence negates completing something ("don't mark…", "I haven't
 * finished", "I'm not finished", "not done yet"), so a completion must not fire.
 * Scoped to completion: bare "not" counts here, but task *content* is checked
 * separately (so "a task to call without delay" is not treated as a negation).
 */
export function negatesCompletion(norm: string): boolean {
  if (/\bnot\b|\bnever\b|\bno need\b|\bno longer\b/.test(norm)) return true;
  return /\b(don'?t|doesn'?t|didn'?t|won'?t|can'?t|cannot|couldn'?t|wouldn'?t|shouldn'?t|haven'?t|hasn'?t|hadn'?t|isn'?t|aren'?t|wasn'?t|weren'?t)\b/.test(norm);
}

/** True when the sentence clearly concerns a different project than `projectId`. */
function aboutOtherProject(c: IntentContext, projectId: string): boolean {
  return mentionedProjects(c.norm, c.deps.fullState).some((p) => p.id !== projectId);
}

const GUEST_CONTEXT = /\b(guests?|flat|airbnb|larkspur|stay\w*|booking)\b/;

/**
 * The spoken morning greeting, in the format Shalin's demo script asks for:
 * "Good morning, Sir. Today your schedule includes … with two tasks due today.
 *  London Visual Diary have gained 2 followers overnight. Would you like a rundown of the news?"
 */
function morningGreeting(c: IntentContext): string {
  const s = S(c);
  const now = c.deps.now;
  const address = c.deps.fullState.settings.addressAs?.trim() || name(c);
  const upcoming = itemsOnDay(s, c.today).filter((e) => isCommitment(e) && !e.derivedFrom && new Date(e.end) > now);
  let evening = false;
  const listed = upcoming.slice(0, 4).map((e) => {
    const phrase = spokenEvent(e.title, e.start);
    if (!phrase.endsWith(" this evening")) return phrase;
    if (evening) return phrase.replace(/ this evening$/, "");
    evening = true;
    return phrase;
  });
  const others = upcoming.length - listed.length;
  const schedule = listed.length
    ? `Today your schedule includes ${joinList(listed)}${others > 0 ? `, plus ${countOf(others, "other appointment")}` : ""}`
    : "Your schedule is clear for the rest of today";
  const dueToday = openTasks(s).filter((t) => t.dueDate === c.today).length;
  const parts = [`Good ${partOfDay(now)}, ${address}.`, `${schedule}, with ${countOf(dueToday, "task")} due today.`];
  const m = s.metrics;
  if (m.length >= 2) {
    const gained = m[m.length - 1].followers - m[m.length - 2].followers;
    parts.push(gained >= 0 ? `London Visual Diary have gained ${gained} follower${gained === 1 ? "" : "s"} overnight.` : `London Visual Diary lost ${-gained} followers overnight.`);
  }
  parts.push("Would you like a rundown of the news?");
  return parts.join(" ");
}

function exclusionNote(ctx: IntentContext): string {
  const ex = excludedByPrivacy(ctx.deps.fullState);
  return ex.length ? ` (${joinList(ex.map((p) => p.shortName))} ${ex.length === 1 ? "is" : "are"} excluded in your privacy settings, so ${ex.length === 1 ? "it isn't" : "they aren't"} included.)` : "";
}

function taskLine(state: AlfredState, t: Task, now: Date): string {
  const today = toISODate(now);
  const due = t.dueDate ? (t.dueDate < today ? "overdue" : `due ${fmtDayLower(t.dueDate, now)}`) : "no due date";
  return `${t.title} (${shortName(state, t.projectId)}, ${due})`;
}

function stayFromWhen(when: When, today: ISODate): { checkIn: ISODate; checkOut: ISODate; label: string } {
  if (when.kind === "weekend") return { ...weekendStay(today, when.offset), label: when.label };
  if (when.kind === "range") return { checkIn: when.start, checkOut: when.end > when.start ? when.end : addDaysISO(when.start, 1), label: when.label };
  return { checkIn: when.date, checkOut: addDaysISO(when.date, 1), label: when.label };
}

function bookingSentence(b: Booking): string {
  return `${b.guestName} (${fmtRange(b.checkIn, b.checkOut)})`;
}

/* ================================================================== */

export const INTENTS: Intent[] = [
  /* ---------- Conversation ---------- */
  {
    id: "follow_up",
    examples: ["Yes", "No thanks"],
    match: (c) => !!c.req.pending && (isAffirmative(c.norm) || isNegative(c.norm)) && c.norm.split(" ").length <= 6,
    run: (c) => {
      if (isNegative(c.norm)) return reply("follow_up", "No problem. I'm here if you need anything.");
      return routeMessage({ ...c.req, message: c.req.pending!.yesPrompt, pending: undefined }, c.deps);
    },
  },
  {
    id: "greeting",
    examples: ["Good morning, Alfred", "Hello"],
    match: (c) => /^(good (morning|afternoon|evening)|morning|afternoon|evening|hi|hello|hey|hiya)\b/.test(c.norm) && c.norm.split(" ").length <= 7,
    run: (c) => reply("greeting", morningGreeting(c), {
      followUp: { yesPrompt: "Read me the news" },
      suggestions: ["Yes, read me the news", "Give me the full briefing", "What should I focus on?"],
    }),
  },
  {
    id: "thanks",
    examples: ["Thanks"],
    match: (c) => /^(thanks|thank you|cheers|ta|great|perfect|brilliant|lovely)\b/.test(c.norm) && c.norm.split(" ").length <= 5,
    run: (c) => reply("thanks", `You're welcome, ${name(c)}.`),
  },
  {
    id: "help",
    examples: ["What can you do?", "Help"],
    match: (c) => /\b(help|what can you do|what do you do|capabilit|how do i use)\b/.test(c.norm),
    run: () =>
      reply(
        "help",
        "Here's what I can do in this demo. Everything is based on Alfred's fictional data, and nothing is sent to real services:\n\n" +
          "• **Your day**: morning briefing, schedule, upcoming meetings, what you missed yesterday, what to prioritise\n" +
          "• **Projects**: HMRC and UK Nuclear Agency tasks, London Visual Diary performance, Airbnb bookings and cleaning, the flat sale\n" +
          "• **Actions**: create or complete tasks, reserve the flat (with confirmation), change prices (with approval), draft replies, create new projects\n" +
          "• **Inbox & approvals**: unread messages, items needing attention, actions waiting for approval",
        { suggestions: ["Good morning, Alfred", "What's holding up the flat sale?", "Reserve the flat for next weekend", "Create a project called Morning News"] },
      ),
  },

  /* ---------- Actions (checked before topics) ---------- */
  {
    id: "create_project",
    examples: ["Create a new project called Morning News. I want to build an automated daily news podcast."],
    match: (c) => /\b(create|start|make|set up|setup|new|add|begin)\b.*\bproject\b/.test(c.norm) && !/\btask\b/.test(c.norm),
    run: (c) => {
      const m = c.text.match(/project\s+(?:called|named|titled|for)?\s*["“']?([^"”'.!?,\n]+?)["”']?(?=[.!?,\n]|\s+(?:to|that|which|where|so|because|i want|i'd like|about)\b|$)/i);
      const projectName = m ? sentenceCase(m[1].replace(/^(a|an|the)\s+/i, "")).replace(/\b\w/g, (ch) => ch.toUpperCase()) : undefined;
      if (!projectName || /^(new|a new)$/i.test(projectName)) {
        return reply("create_project", "Happy to set up a new project. What should it be called, and what's it for?", {
          suggestions: ["Create a project called Morning News. I want to build an automated daily news podcast."],
          blocks: [{ type: "links", links: [{ label: "Open the project builder", href: "/projects/new" }] }],
        });
      }
      const existing = c.deps.fullState.projects.find((p) => p.name.toLowerCase() === projectName.toLowerCase() && p.status === "active");
      if (existing) {
        return reply("create_project", `You already have a project called "${existing.name}".`, { blocks: [{ type: "project", projectId: existing.id }] });
      }
      const after = m ? c.text.slice((m.index ?? 0) + m[0].length) : "";
      const purpose = after
        .replace(/^[\s.,!?]+/, "")
        .replace(/^(i want to|i'd like to|i would like to|it's to|it is to|to|so that i can|so i can)\s+/i, "")
        .trim();
      const description = purpose ? sentenceCase(purpose) + "." : undefined;
      const template = inferTemplate(`${projectName} ${purpose}`);
      const t = PROJECT_TEMPLATES[template];
      const features = t.capabilityIdeas.slice(0, 3);
      const params = new URLSearchParams({ name: projectName, template, ...(description ? { description } : {}) });
      return reply(
        "create_project",
        `Happy to. I'll set up "${projectName}" as a **${t.name}** workspace${description ? ` for: ${description.toLowerCase().replace(/\.$/, "")}` : ""}. ` +
          `It will come with starter tasks, milestones, a notes page and a Claude Code build specification you can hand to Claude later. Shall I create it?`,
        {
          proposal: {
            id: newId("pr"),
            title: `Create project "${projectName}"`,
            description: `${t.name} template · sections: ${t.defaultSections.join(", ")}`,
            details: features.map((f) => `Capability idea: ${f}`),
            command: { type: "project.create", name: projectName, description, template, features, source: "alfred" },
            confirmLabel: "Create project",
            canQueue: false,
            approvalKind: "other",
            projectId: "personal",
            alternative: { label: "Customise in builder", href: `/projects/new?${params.toString()}` },
          },
        },
      );
    },
  },
  {
    id: "create_task",
    examples: ["Create a task to follow up with the estate agent", "Remind me to call Tom tomorrow"],
    match: (c) =>
      !isQuestion(c) &&
      !/^(please |can you |could you |will you )*(don'?t|do not|never|no need to)\b/.test(c.norm) &&
      (/\b(create|add|make|set|new|put)\b.{0,20}\b(task|to-?do|reminder|action)\b/.test(c.norm) || /\bremind me to\b/.test(c.norm) || /\badd .+ to my (to-?do|task) list\b/.test(c.norm)),
    run: (c) => {
      const m =
        c.text.match(/\badd\s+(.+?)\s+to my (?:to-?do|task) list/i) ??
        c.text.match(/\b(?:task|to-?do|reminder|action)\b\s*(?:to|for|called|named|:|-)?\s*(.+)$/i) ??
        c.text.match(/remind me to\s+(.+)$/i);
      let raw = (m?.[1] ?? "").trim().replace(/^["“']|["”']$/g, "");
      const when = parseWhen(c.norm, c.today);
      const priority = /\burgent|asap|as soon as possible\b/.test(c.norm) ? "urgent" : /\bhigh priority|important\b/.test(c.norm) ? "high" : /\blow priority\b/.test(c.norm) ? "low" : "medium";
      raw = stripWhen(raw)
        .replace(/\b(urgent(ly)?|asap|as soon as possible|high priority|low priority|important)\b/gi, "")
        .replace(/\b(for|in|under|on) (the |my )?(hmrc|nuclear( agency)?|uk nuclear agency|airbnb|flat sale|london visual diary|lvd|personal)( (project|workspace|list))?\b/gi, "")
        .replace(/\s{2,}/g, " ")
        .replace(/[\s,.;:-]+$/, "")
        .trim();
      if (!raw) {
        return reply("create_task", "What should the task be? For example: \"Create a task to follow up with the estate agent\".");
      }
      const title = sentenceCase(raw);
      const excluded = excludedMention(c);
      if (excluded) return excludedReply(excluded);
      const project = matchProject(c.norm, S(c)) ?? (() => {
        const contact = matchContact(c.norm, S(c));
        return contact ? S(c).projects.find((p) => contact.projectIds.includes(p.id)) : undefined;
      })() ?? S(c).projects.find((p) => p.id === "personal") ?? S(c).projects[0];
      if (!project) return reply("create_task", "I couldn't find a project to add that to.");
      const dueDate = when?.kind === "day" ? when.date : when?.kind === "range" ? when.end : when?.kind === "weekend" ? addDaysISO(when.sat, -1) : c.today;
      const result = c.deps.run({ type: "task.create", projectId: project.id, title, priority, dueDate, source: "alfred" });
      return reply(
        "create_task",
        `Done. I've added "${title}" to **${project.shortName}**, due ${fmtDayLower(dueDate, c.deps.now)}${priority !== "medium" ? ` (${priority} priority)` : ""}. It's on your unified to-do list too.`,
        { blocks: result.ref ? [{ type: "tasks", taskIds: [result.ref.id] }] : undefined, actions: [result] },
      );
    },
  },
  {
    id: "complete_task",
    examples: ["Mark the cleaning task as complete", "I've finished the slides"],
    match: (c) =>
      !isQuestion(c) &&
      !negatesCompletion(c.norm) &&
      /\b(mark|tick|check off|cross off|complete|finish(ed)?|done with|i'?ve done|i have done|i'?ve finished|i have finished)\b/.test(c.norm) &&
      !/\b(create|add|new)\b.*\btask\b/.test(c.norm) &&
      !/\bproject\b/.test(c.norm),
    run: (c) => {
      const description = c.norm
        .replace(/\b(please|can you|could you|mark|tick|check|cross|off|as|complete|completed|done|finished|finish|i'?ve|i have|with|the|task|that|it)\b/g, " ")
        .replace(/\s+/g, " ")
        .trim();
      const excluded = excludedMention(c);
      if (excluded) return excludedReply(excluded);
      let ranked = rankTasks(description, openTasks(S(c)));
      const namedProject = matchProject(c.norm, S(c));
      // When a project is named, stay within it — never fall back to a same-named task elsewhere.
      if (namedProject) ranked = ranked.filter((r) => r.task.projectId === namedProject.id);
      if (!ranked.length || ranked[0].score < 2) {
        const scope = namedProject ? ` in ${namedProject.shortName}` : "";
        return reply("complete_task", `I couldn't find an open task matching "${description || c.text}"${scope}. Could you give me a few words from its title?`, {
          blocks: [{ type: "links", links: [{ label: "Open your tasks", href: "/tasks" }] }],
        });
      }
      const best = ranked[0].task;
      const others = ranked.filter((r) => r.score === ranked[0].score && r.task.id !== best.id).map((r) => r.task);
      const result = c.deps.run({ type: "task.complete", taskId: best.id });
      const note = others.length ? ` There ${others.length === 1 ? "is" : "are"} ${countOf(others.length, "other similar task")} still open, including "${others[0].title}".` : "";
      return reply(
        "complete_task",
        `Done. I've marked "${best.title}" (${shortName(S(c), best.projectId)}) as complete. It's updated everywhere, including the ${shortName(S(c), best.projectId)} workspace.${note}`,
        { blocks: [{ type: "tasks", taskIds: [best.id] }], actions: [result] },
      );
    },
  },
  {
    id: "task_status",
    examples: ["Have I finished the slides?", "Is the cleaning done?"],
    match: (c) => isQuestion(c) && /\b(finish(ed)?|complete(d)?|done|tick(ed)? off)\b/.test(c.norm) && !/\bproject\b/.test(c.norm),
    run: (c) => {
      const excluded = excludedMention(c);
      if (excluded) return excludedReply(excluded);
      const ranked = rankTasks(c.norm, S(c).tasks);
      if (!ranked.length || ranked[0].score < 2) {
        return reply("task_status", "I couldn't find a task matching that. Could you give me a few words from its title?", {
          blocks: [{ type: "links", links: [{ label: "Open your tasks", href: "/tasks" }] }],
        });
      }
      const t = ranked[0].task;
      const project = shortName(S(c), t.projectId);
      if (t.status === "done") {
        return reply("task_status", `Yes. "${t.title}" (${project}) was completed ${fmtRelative(t.completedAt ?? t.createdAt, c.deps.now)}.`, {
          blocks: [{ type: "tasks", taskIds: [t.id] }],
        });
      }
      const state = t.status === "in_progress" ? "in progress" : t.status === "waiting" ? "waiting on someone" : "still open";
      const due = t.dueDate ? (t.dueDate < c.today ? ", and it's overdue" : `, due ${fmtDayLower(t.dueDate, c.deps.now)}`) : "";
      return reply("task_status", `Not yet. "${t.title}" (${project}) is ${state}${due}. Would you like me to mark it as done?`, {
        blocks: [{ type: "tasks", taskIds: [t.id] }],
        followUp: { yesPrompt: `Mark "${t.title}" as complete` },
        suggestions: [`Mark "${t.title}" as complete`],
      });
    },
  },
  {
    id: "privacy_toggle",
    examples: ["Turn off my work stuff", "Exclude HMRC from Alfred"],
    match: (c) => /\b(turn off|switch off|disable|exclude|hide|pause|stop (showing|including)|turn on|switch on|enable|include|unpause|resume)\b.*\b(work|professional|hmrc|nuclear)\b/.test(c.norm),
    run: (c) => {
      const on = /\b(turn on|switch on|enable|include|unpause|resume)\b/.test(c.norm);
      const specific = mentionedProjects(c.norm, c.deps.fullState).filter((p) => p.professional);
      const command: Command =
        specific.length && !/\b(all|professional|work stuff|work)\b/.test(c.norm.replace(/hmrc|nuclear/g, ""))
          ? { type: "settings.update", patch: { projectAccess: Object.fromEntries(specific.map((p) => [p.id, on])), ...(on ? { includeProfessional: true } : {}) } }
          : { type: "settings.update", patch: { includeProfessional: on } };
      const label = specific.length ? joinList(specific.map((p) => p.shortName)) : "professional work (HMRC and UK Nuclear Agency)";
      return reply(
        "privacy_toggle",
        on
          ? `I'll include ${label} in your dashboard and my answers again. Confirm?`
          : `I'll exclude ${label} from your dashboard summaries and from everything I can see. The data stays stored locally and you can switch it back on in Settings. Confirm?`,
        {
          proposal: {
            id: newId("pr"),
            title: on ? `Include ${label}` : `Exclude ${label}`,
            description: "Changes Alfred's privacy settings.",
            command,
            confirmLabel: on ? "Include" : "Exclude",
            canQueue: false,
            approvalKind: "other",
            projectId: "personal",
          },
        },
      );
    },
  },
  {
    id: "airbnb_block",
    examples: ["Reserve the flat for next weekend", "Block 12–14 Nov on the Airbnb"],
    match: (c) => /\b(reserve|block( out| off)?|hold|keep free)\b/.test(c.norm) && /\b(flat|airbnb|property|dates?|calendar|weekend|nights?|larkspur)\b/.test(c.norm) && !/\bsale\b/.test(c.norm),
    run: (c) => {
      const property = mainProperty(S(c));
      if (!property) return reply("airbnb_block", "I can't see a rental property in Alfred.");
      const when = parseWhen(c.norm, c.today);
      if (!when) {
        return reply("airbnb_block", "Which dates would you like to reserve? For example \"next weekend\" or \"12–14 Nov\".", {
          suggestions: ["Reserve the flat for next weekend", "Reserve the flat this weekend"],
        });
      }
      let stay = stayFromWhen(when, c.today);
      let preface = "";
      if (stay.checkOut <= c.today) {
        if (when.kind !== "weekend") {
          return reply("airbnb_block", "Those dates are already in the past. Which upcoming dates would you like to reserve?", { suggestions: ["Reserve the flat for next weekend"] });
        }
        stay = { ...weekendStay(c.today, when.offset + 1), label: "next weekend" };
        preface = "This weekend is already over, so I've looked at next weekend. ";
      } else if (stay.checkIn < c.today) {
        stay = { ...stay, checkIn: c.today };
        preface = "Part of that is already in the past, so I've started from tonight. ";
      }
      const nights = eachNight(stay.checkIn, stay.checkOut);
      const availability = checkAvailability(S(c), property.id, stay.checkIn, stay.checkOut);
      const interpretation =
        preface || (when.kind === "weekend" ? `I've taken "${when.label}" to mean ${fmtRange(stay.checkIn, stay.checkOut)} (Friday and Saturday nights). ` : "");
      if (availability.available) {
        return reply(
          "airbnb_block",
          `${interpretation}Good news: the flat is free for those ${countOf(nights.length, "night")}. At your current rates they'd earn about ${fmtMoney(availability.estimatedValue)}, so I'll only block them once you confirm.`,
          {
            proposal: {
              id: newId("pr"),
              title: `Block ${fmtRange(stay.checkIn, stay.checkOut)} at ${property.name}`,
              description: `${countOf(nights.length, "night")} · owner stay · check-in ${fmtDate(stay.checkIn)}, check-out ${fmtDate(stay.checkOut)}`,
              details: [`Forgoes about ${fmtMoney(availability.estimatedValue)} at current rates`],
              command: { type: "airbnb.blockDates", propertyId: property.id, checkIn: stay.checkIn, checkOut: stay.checkOut, reason: "Reserved for Shalin" },
              confirmLabel: "Block these dates",
              canQueue: true,
              approvalKind: "block_dates",
              projectId: property.projectId,
              simulatedNote: "Changes Alfred's demo calendar only. Airbnb is not contacted.",
            },
          },
        );
      }
      const alt = findFreeWeekend(S(c), property.id, c.today, when.kind === "weekend" ? when.offset + 1 : 0);
      return reply(
        "airbnb_block",
        `${interpretation}The flat isn't free then. It's booked by ${joinList(availability.conflicts.map(bookingSentence))}.` +
          (alt ? ` The next completely free weekend is ${fmtRange(alt.checkIn, alt.checkOut)}. Would you like that instead?` : ""),
        alt
          ? {
              proposal: {
                id: newId("pr"),
                title: `Block ${fmtRange(alt.checkIn, alt.checkOut)} instead`,
                description: "Owner stay · Friday and Saturday nights",
                command: { type: "airbnb.blockDates", propertyId: property.id, checkIn: alt.checkIn, checkOut: alt.checkOut, reason: "Reserved for Shalin" },
                confirmLabel: "Block these dates",
                canQueue: true,
                approvalKind: "block_dates",
                projectId: property.projectId,
                simulatedNote: "Changes Alfred's demo calendar only. Airbnb is not contacted.",
              },
              blocks: availability.conflicts.slice(0, 1).map((b) => ({ type: "booking" as const, bookingId: b.id })),
            }
          : { blocks: availability.conflicts.slice(0, 1).map((b) => ({ type: "booking" as const, bookingId: b.id })) },
      );
    },
  },
  {
    id: "airbnb_price",
    examples: ["Change the weekend rate to £185", "Set the price to £160 for next weekend"],
    match: (c) => /\b(price|rate|pricing|charge|nightly)\b/.test(c.norm) && /\b(change|set|raise|increase|lower|reduce|drop|put up|bump|make)\b/.test(c.norm) && !/\bsale\b/.test(c.norm),
    run: (c) => {
      const property = mainProperty(S(c));
      if (!property) return reply("airbnb_price", "I can't see a rental property in Alfred.");
      const amount = parseAmount(c.norm);
      const when = parseWhen(c.norm.replace(/weekend rate|weekday rate/g, ""), c.today);
      const current = `Right now it's ${fmtMoney(property.weekdayRate)} on weeknights and ${fmtMoney(property.weekendRate)} on Friday and Saturday nights.`;
      if (!amount) {
        return reply("airbnb_price", `${current} What would you like the new price to be?`, {
          suggestions: [`Change the weekend rate to £${property.weekendRate + 10}`, `Set the price to £${property.weekdayRate + 15} for next weekend`],
        });
      }
      // "increase/lower the rate by £X" adjusts the current price; otherwise the amount is the new price.
      const relative = /\bby\b/.test(c.norm) && /\b(increase|raise|put up|bump|lower|reduce|drop|cut|decrease)\b/.test(c.norm);
      const sign = /\b(lower|reduce|drop|cut|decrease|down)\b/.test(c.norm) ? -1 : 1;
      const applyTo = (base: number) => (relative ? Math.max(1, base + sign * amount) : amount);
      let command: Command;
      let title: string;
      if (when) {
        const stay = stayFromWhen(when, c.today);
        const lastNight = addDaysISO(stay.checkOut, -1);
        if (lastNight < c.today) return reply("airbnb_price", "Those dates are already in the past. Which upcoming dates should the new price apply to?");
        command = { type: "airbnb.setPriceOverride", propertyId: property.id, start: stay.checkIn, end: lastNight, rate: amount, reason: `Set by Shalin via Alfred` };
        title = `Set ${fmtMoney(amount)}/night for ${fmtRange(stay.checkIn, lastNight)}`;
      } else if (/weekday|weeknight|week night/.test(c.norm)) {
        const rate = applyTo(property.weekdayRate);
        command = { type: "airbnb.setRates", propertyId: property.id, weekdayRate: rate };
        title = `Change the weekday rate: ${fmtMoney(property.weekdayRate)} → ${fmtMoney(rate)}`;
      } else {
        const rate = applyTo(property.weekendRate);
        command = { type: "airbnb.setRates", propertyId: property.id, weekendRate: rate };
        title = `Change the weekend rate: ${fmtMoney(property.weekendRate)} → ${fmtMoney(rate)}`;
      }
      return reply("airbnb_price", `${current} Here's the change. Price changes need your approval, so you can confirm now or add it to the Approvals queue.`, {
        proposal: {
          id: newId("pr"),
          title,
          description: property.name,
          command,
          confirmLabel: "Apply price",
          canQueue: true,
          approvalKind: "change_price",
          projectId: property.projectId,
          simulatedNote: "Updates Alfred's demo pricing only. Nothing changes on Airbnb.",
        },
      });
    },
  },
  {
    id: "draft_reply",
    examples: ["Draft a reply to Hannah", "Reply to Lukas"],
    match: (c) => /\b(reply|respond|write back|draft( a)?( reply| response| email)?|answer)\b/.test(c.norm) && !!matchContact(c.norm, c.deps.fullState),
    run: (c) => {
      const contact = matchContact(c.norm, c.deps.fullState)!;
      const message = S(c)
        .messages.filter((m) => m.contactId === contact.id)
        .sort((a, b) => b.receivedAt.localeCompare(a.receivedAt))[0];
      if (!message) {
        const hidden = c.deps.fullState.messages.some((m) => m.contactId === contact.id);
        if (hidden) {
          const p = c.deps.fullState.projects.find((x) => contact.projectIds.includes(x.id));
          if (p) return excludedReply(p);
        }
        return reply("draft_reply", `I can't find a recent message from ${contact.name} to reply to.`);
      }
      const body =
        message.suggestedReply ??
        `Hi ${contact.name.split(" ")[0]},\n\nThanks for your message about "${message.subject}". I'll come back to you shortly.\n\nBest,\n${name(c)}`;
      return reply(
        "draft_reply",
        `Here's a draft reply to ${message.fromName} about "${message.subject}". I won't send anything: you can add it to Approvals, or mark it as sent to update the demo records.\n\n> ${body.replace(/\n/g, "\n> ")}`,
        {
          speech: `I've drafted a reply to ${message.fromName}. Have a look and choose whether to add it to your approvals.`,
          proposal: {
            id: newId("pr"),
            title: `Reply to ${message.fromName}`,
            description: `Re: ${message.subject}`,
            command: { type: "message.sendReply", messageId: message.id, body },
            confirmLabel: "Mark as sent (simulated)",
            canQueue: true,
            approvalKind: "send_message",
            projectId: message.projectId,
            simulatedNote: "Simulated: no email or message will actually be sent.",
          },
          blocks: [{ type: "messages", messageIds: [message.id] }],
        },
      );
    },
  },

  {
    id: "contact",
    examples: ["Who is Hannah Reid?", "Who's my solicitor?"],
    match: (c) => /\bwho('?s| is| are)\b/.test(c.norm) && !!matchContact(c.norm, c.deps.fullState),
    run: (c) => {
      const contact = matchContact(c.norm, S(c));
      if (!contact) {
        const hidden = matchContact(c.norm, c.deps.fullState);
        const p = hidden && c.deps.fullState.projects.find((x) => hidden.projectIds.includes(x.id));
        return p ? excludedReply(p) : reply("contact", "I don't have that person in Alfred.");
      }
      const last = S(c).messages.filter((m) => m.contactId === contact.id).sort((a, b) => b.receivedAt.localeCompare(a.receivedAt))[0];
      return reply(
        "contact",
        `${contact.name} is ${/^(the|a|an)\b/i.test(contact.role) ? "" : "your "}${contact.role.toLowerCase()} at ${contact.organisation}.` +
          `${contact.phone ? ` Phone: ${contact.phone} (fictional).` : ""}${contact.email ? ` Email: ${contact.email} (fictional).` : ""}` +
          `${last ? ` Their latest message was "${last.subject}", ${fmtDayLower(last.receivedAt, c.deps.now)}.` : ""}`,
        { suggestions: last ? [`Draft a reply to ${contact.name.split(" ")[0]}`] : undefined },
      );
    },
  },
  {
    id: "navigate",
    examples: ["Open the Airbnb workspace", "Go to settings"],
    match: (c) => /^(open|go to|take me to|switch to|navigate to|bring up)\b/.test(c.norm),
    run: (c) => {
      const pages: [RegExp, string, string][] = [
        [/settings|privacy|integrations/, "/settings", "Settings"],
        [/approvals?/, "/approvals", "Approvals"],
        [/inbox|messages|emails/, "/inbox", "the Inbox"],
        [/calendar|diary/, "/calendar", "the Calendar"],
        [/tasks|to-?do/, "/tasks", "your Tasks"],
        [/activity|timeline/, "/activity", "Activity"],
        [/handover|docs|documentation|guide/, "/handover", "the handover guide"],
        [/new project|project builder/, "/projects/new", "the project builder"],
        [/dashboard|home/, "/", "the dashboard"],
      ];
      const excluded = excludedMention(c);
      if (excluded) return excludedReply(excluded);
      const project = matchProject(c.norm, S(c));
      if (project) return reply("navigate", `Opening ${project.name}.`, { navigate: `/projects/${project.id}` });
      for (const [re, href, label] of pages) if (re.test(c.norm)) return reply("navigate", `Opening ${label}.`, { navigate: href });
      return reply("navigate", "I'm not sure which page you mean. You can open any workspace from the sidebar.");
    },
  },
  {
    id: "outside_action",
    examples: ["Send an email to Hannah", "Post on Instagram"],
    match: (c) => /^(please |can you |could you )?(send|email|text|whatsapp|call|ring|phone|post|publish|tweet|pay|buy|order|transfer|book|cancel)\b/.test(c.norm),
    run: () =>
      reply(
        "outside_action",
        "I can't do that for real. In this demo, Alfred isn't connected to email, WhatsApp, Instagram, Airbnb, banking or any other service. What I can do is draft a message or prepare an action and put it in your Approvals queue. Approving it updates the demo data only.",
        { suggestions: ["Draft a reply to Hannah", "What's waiting for my approval?"] },
      ),
  },
  /* ---------- Airbnb questions ---------- */
  {
    id: "airbnb_checkout",
    examples: ["When is the next Airbnb checkout?", "When is the next guest checking out?"],
    match: (c) =>
      (/check(ing)?[ -]?out/.test(c.norm) || (/\b(leaving|depart\w*)\b/.test(c.norm) && GUEST_CONTEXT.test(c.norm))) && !aboutOtherProject(c, "airbnb"),
    run: (c) => {
      const b = nextCheckout(S(c), c.deps.now);
      const property = mainProperty(S(c));
      if (!b || !property) return reply("airbnb_checkout", "There are no upcoming guest checkouts in the calendar.");
      const linked = openTasks(S(c)).filter((t) => t.tags.includes("cleaning") && t.links.some((l) => l.kind === "booking" && l.id === b.id));
      const clean = linked.find((t) => /clean/i.test(t.title));
      const prep = linked.filter((t) => t !== clean);
      const cleaner = clean?.assignee?.split(" ")[0];
      const next = guestBookings(S(c)).find((x) => x.checkIn === b.checkOut);
      const parts = [
        `The next checkout is ${b.guestName}, ${fmtDayInSentence(b.checkOut, c.deps.now)} (${fmtDate(b.checkOut)}) at ${property.checkOutTime}.`,
        clean ? `The turnover clean is booked for ${clean.dueTime ?? "after checkout"} with ${clean.assignee ?? "your cleaner"}.` : "There's no open cleaning task for this checkout.",
        prep.length ? `Still to do first: ${joinList(prep.map((t) => `"${t.title}"`))}.` : "",
        next ? `${next.guestName} checks in the same day at ${property.checkInTime}, so it's a same-day turnover.` : "",
      ];
      return reply("airbnb_checkout", parts.filter(Boolean).join(" "), {
        blocks: [{ type: "booking", bookingId: b.id }, ...(linked.length ? [{ type: "tasks" as const, taskIds: [...(clean ? [clean.id] : []), ...prep.map((t) => t.id)] }] : [])],
        suggestions: clean ? ["Mark the cleaning task as complete", ...(cleaner ? [`Draft a reply to ${cleaner}`] : [])] : ["Reserve the flat for next weekend"],
      });
    },
  },
  {
    id: "airbnb_checkin",
    examples: ["Who is arriving next at the flat?", "When is the next check-in?"],
    match: (c) =>
      (/check(ing)?[ -]?in\b/.test(c.norm) || /next guest|who'?s (coming|staying)/.test(c.norm) || (/arriv/.test(c.norm) && GUEST_CONTEXT.test(c.norm))) && !aboutOtherProject(c, "airbnb"),
    run: (c) => {
      const b = nextCheckin(S(c), c.deps.now);
      const stay = currentStay(S(c), c.deps.now);
      const property = mainProperty(S(c));
      if (!b || !property) return reply("airbnb_checkin", "There are no upcoming guest arrivals in the calendar.");
      return reply(
        "airbnb_checkin",
        `${stay ? `${stay.guestName} are staying at the moment. ` : ""}The next arrival is ${b.guestName} (${countOf(b.guests, "guest")}), ${fmtDayInSentence(b.checkIn, c.deps.now)} from ${property.checkInTime}, staying until ${fmtDate(b.checkOut)}.${b.notes ? ` Note: ${b.notes}` : ""}`,
        { blocks: [{ type: "booking", bookingId: b.id }] },
      );
    },
  },
  {
    id: "airbnb_availability",
    examples: ["Is the flat free next weekend?"],
    match: (c) => /\b(free|available|availability|booked)\b/.test(c.norm) && /\b(flat|airbnb|larkspur|property)\b/.test(c.norm) && !/\bsale\b/.test(c.norm),
    run: (c) => {
      const property = mainProperty(S(c));
      if (!property) return reply("airbnb_availability", "I can't see a rental property in Alfred.");
      const when = parseWhen(c.norm, c.today) ?? { kind: "weekend" as const, offset: 0, sat: weekendStay(c.today, 0).checkIn, label: "this weekend" };
      const stay = stayFromWhen(when, c.today);
      const a = checkAvailability(S(c), property.id, stay.checkIn, stay.checkOut);
      return reply(
        "airbnb_availability",
        a.available
          ? `Yes. The flat is free ${fmtRange(stay.checkIn, stay.checkOut)} (${countOf(a.nights.length, "night")}).`
          : `No. ${fmtRange(stay.checkIn, stay.checkOut)} is booked by ${joinList(a.conflicts.map(bookingSentence))}.`,
        { suggestions: a.available ? [`Reserve the flat for ${when.label}`] : ["Reserve the flat for next weekend"] },
      );
    },
  },
  {
    id: "airbnb_overview",
    examples: ["How is the Airbnb doing?"],
    match: (c) => /\b(airbnb|larkspur|rental|short[- ]?let|occupancy)\b/.test(c.norm),
    run: (c) => {
      const property = mainProperty(S(c));
      if (!property) {
        const ex = excludedMention(c);
        return ex ? excludedReply(ex) : reply("airbnb_overview", "I can't see a rental property in Alfred.");
      }
      const occ = occupancy(S(c), addDaysISO(c.today, -29), c.today);
      const months = revenueByMonth(S(c), c.deps.now, 2);
      const stay = currentStay(S(c), c.deps.now);
      const out = nextCheckout(S(c), c.deps.now);
      const tasks = openTasks(S(c)).filter((t) => t.projectId === property.projectId);
      const tonight = nightlyRate(property, c.today);
      return reply(
        "airbnb_overview",
        `The Larkspur Flat (demo data): ${fmtPercent(occ, 0)} occupied over the last 30 days, with ${fmtMoney(months[1]?.revenue ?? 0)} earned so far this month. ` +
          `${stay ? `${stay.guestName} are staying now` : "The flat is empty tonight"}${out ? `, next checkout ${fmtDayLower(out.checkOut, c.deps.now)}` : ""}. ` +
          `Tonight's rate is ${fmtMoney(tonight.rate)}. There ${tasks.length === 1 ? "is" : "are"} ${countOf(tasks.length, "open task")} for the flat.`,
        {
          blocks: [
            {
              type: "metrics",
              items: [
                { label: "Occupancy (30 days)", value: fmtPercent(occ, 0) },
                { label: "Revenue this month", value: fmtMoney(months[1]?.revenue ?? 0) },
                { label: "Rating", value: `${property.rating} ★` },
              ],
            },
            { type: "links", links: [{ label: "Open the Airbnb workspace", href: "/projects/airbnb" }] },
          ],
        },
      );
    },
  },

  /* ---------- Topic questions ---------- */
  {
    id: "flat_sale",
    examples: ["What's happening with the flat sale?", "What's holding up the flat sale?"],
    match: (c) => /flat sale|\bsale\b|selling|solicitor|conveyanc|exchange|completion|estate agent|holding (it )?up|buyers?\b|leasehold|fensa/.test(c.norm),
    run: (c) => {
      if (!projectById(S(c), "flat-sale")) return reply("flat_sale", "The flat sale workspace is archived or excluded, so I can't report on it.");
      const s = flatSaleStatus(S(c), c.deps.now);
      const lpe1 = s.outstandingDocs.find((d) => /leasehold/i.test(d.title));
      const fensa = s.outstandingDocs.find((d) => /fensa/i.test(d.title));
      const blockers: string[] = [];
      if (lpe1) blockers.push(`the leasehold management pack from Crestway, which is still outstanding${lpe1.note ? ` (${lpe1.note.split(";")[0].toLowerCase()})` : ""} and holds up most of the open enquiries`);
      if (fensa) blockers.push("the FENSA certificate for the 2019 windows, which you need to find");
      for (const d of s.outstandingDocs.filter((x) => x !== lpe1 && x !== fensa)) blockers.push(d.title);
      const next = s.tasks.slice(0, 3).map((t) => taskLine(S(c), t, c.deps.now));
      const holdingUp = /holding|hold up|held up|delay|stuck|blocking/.test(c.norm);
      const text =
        `${holdingUp ? "Two things are holding the sale up" : `The sale is at the **${s.current?.title ?? "final"}** stage (${s.progress}% of the way through)`}` +
        `${blockers.length ? `: ${joinList(blockers)}.` : "."}` +
        `${holdingUp && s.current ? ` You're at the ${s.current.title.toLowerCase()} stage.` : ""}` +
        `${s.exchange ? ` Exchange is targeted for ${fmtDate(s.exchange.dueDate)} (${s.daysToExchange} days away).` : ""}` +
        `${next.length ? `\n\nSuggested next steps: ${joinList(next)}.` : ""}`;
      return reply("flat_sale", text, {
        speech: text.replace(/\*\*/g, ""),
        blocks: [{ type: "stages", projectId: "flat-sale" }, { type: "tasks", title: "Next steps", taskIds: s.tasks.slice(0, 3).map((t) => t.id) }],
        suggestions: ["Create a task to follow up with the estate agent", "Draft a reply to Hannah", "Draft a reply to Crestway"],
      });
    },
  },
  {
    id: "lvd_performance",
    examples: ["How is London Visual Diary performing?"],
    match: (c) => /london visual diary|\blvd\b|instagram|followers|engagement|photography (business|side)|website (traffic|visitors)|how('?s| is) (the )?(photo|business)/.test(c.norm),
    run: (c) => {
      const k = lvdKpis(S(c), c.deps.now);
      if (!k) return reply("lvd_performance", "London Visual Diary isn't available to me right now.");
      const engagementUp = k.engagement7d >= k.engagementPrev7d;
      const visitorsChange = k.visitorsPrev30d ? ((k.visitors30d - k.visitorsPrev30d) / k.visitorsPrev30d) * 100 : 0;
      const newOnes = S(c).enquiries.filter((e) => e.stage === "new");
      const text =
        `London Visual Diary is doing well. These are demo figures, not real Instagram data. ` +
        `You have ${fmtNumber(k.followers)} followers, up ${fmtNumber(k.followers7d)} this week and ${fmtNumber(k.followers30d)} this month. ` +
        `Engagement is averaging ${fmtPercent(k.engagement7d)} (${engagementUp ? "up" : "down"} from ${fmtPercent(k.engagementPrev7d)} the week before), ` +
        `and the website had ${fmtNumber(k.visitors30d)} visitors in the last 30 days (${visitorsChange >= 0 ? "+" : ""}${visitorsChange.toFixed(0)}%). ` +
        `${countOf(k.enquiries30d, "enquiry", "enquiries")} came in this month` +
        `${newOnes.length ? `, and ${countOf(newOnes.length, "is", "are")} waiting for a reply: ${joinList(newOnes.map((e) => `${e.clientName} (${e.package.replace(/\s*\(.*\)/, "")})`))}` : ""}.` +
        `${k.topPost ? ` Your best recent post was "${k.topPost.title}", reaching ${fmtNumber(k.topPost.performance?.reach ?? 0)} accounts.` : ""}`;
      return reply("lvd_performance", text, {
        blocks: [
          {
            type: "metrics",
            title: "London Visual Diary · demo data",
            items: [
              { label: "Followers", value: fmtNumber(k.followers), delta: `+${fmtNumber(k.followers7d)} this week`, tone: "up" },
              { label: "Engagement (7d)", value: fmtPercent(k.engagement7d), delta: `${engagementUp ? "+" : ""}${(k.engagement7d - k.engagementPrev7d).toFixed(1)} pts`, tone: engagementUp ? "up" : "down" },
              { label: "Website visitors (30d)", value: fmtNumber(k.visitors30d), delta: `${visitorsChange >= 0 ? "+" : ""}${visitorsChange.toFixed(0)}%`, tone: visitorsChange >= 0 ? "up" : "down" },
              { label: "Enquiries (30d)", value: String(k.enquiries30d), delta: `${k.newEnquiries} new` },
            ],
          },
          { type: "links", links: [{ label: "Open London Visual Diary", href: "/projects/lvd" }] },
        ],
        suggestions: newOnes[0] ? [`Draft a reply to ${newOnes[0].clientName.split(" ")[0]}`, "What's on my schedule today?"] : undefined,
      });
    },
  },
  {
    id: "missed_yesterday",
    examples: ["What did I miss yesterday?", "Catch me up"],
    match: (c) => /\b(miss|missed|catch me up|catch up|overnight|since yesterday)\b/.test(c.norm) || /what happened yesterday/.test(c.norm),
    run: (c) => {
      const y = yesterdaySummary(S(c), c.deps.now);
      const overnight = S(c).messages.filter((m) => dateOf(m.receivedAt) === c.today && new Date(m.receivedAt) <= c.deps.now);
      const lines: string[] = [];
      if (y.messages.length) lines.push(`${countOf(y.messages.length, "message")} came in: ${joinList(y.messages.map((m) => `${m.fromName} about "${m.subject}"`))}.`);
      if (overnight.length) lines.push(`Since then, ${countOf(overnight.length, "more message")} arrived this morning (${joinList(overnight.map((m) => m.fromName))}).`);
      if (y.enquiries.length) lines.push(`${capitalise(countOf(y.enquiries.length, "new photography enquiry", "new photography enquiries"))}: ${joinList(y.enquiries.map((e) => e.clientName))}.`);
      if (y.completed.length) lines.push(`You completed ${joinList(y.completed.map((t) => `"${t.title}"`))}.`);
      if (y.events.length) lines.push(`You had ${countOf(y.events.length, "commitment")}: ${joinList(y.events.slice(0, 4).map((e) => e.title))}.`);
      return reply("missed_yesterday", lines.length ? `Here's what happened ${fmtDate(y.date)}:\n\n${lines.map((l) => `• ${l}`).join("\n")}${exclusionNote(c)}` : "Yesterday was quiet: nothing new came in.", {
        blocks: y.messages.length ? [{ type: "messages", messageIds: y.messages.map((m) => m.id).slice(0, 5) }] : undefined,
      });
    },
  },
  {
    id: "priorities",
    examples: ["What should I prioritise?", "What should I focus on?"],
    match: (c) => /\b(prioriti[sz]e|priorities|priority|focus|most important|what should i (do|work on|tackle)|where should i start)\b/.test(c.norm),
    run: (c) => {
      const top = sortTasksSmart(openTasks(S(c)), c.deps.now).slice(0, 3);
      const attention = openNotifications(S(c)).filter((n) => n.severity === "urgent" && !n.links.some((l) => top.some((t) => t.id === l.id)));
      if (!top.length) return reply("priorities", "You have no open tasks. Enjoy it!");
      const [first, ...rest] = top;
      const text =
        `Your highest-priority task is **${first.title}** (${shortName(S(c), first.projectId)}, ${first.dueDate && first.dueDate < c.today ? "overdue" : `due ${fmtDayLower(first.dueDate ?? c.today, c.deps.now)}`}).` +
        `${rest.length ? ` After that: ${joinList(rest.map((t) => taskLine(S(c), t, c.deps.now)))}.` : ""}` +
        `${attention.length ? ` Also urgent: ${joinList(attention.slice(0, 2).map((n) => n.title.toLowerCase()))}.` : ""}${exclusionNote(c)}`;
      return reply("priorities", text, {
        speech: text.replace(/\*\*/g, ""),
        blocks: [{ type: "tasks", taskIds: top.map((t) => t.id) }],
        suggestions: ["What's on my schedule today?", `Mark "${first.title.split(" ").slice(0, 3).join(" ")}" as done`],
      });
    },
  },
  {
    id: "briefing",
    examples: ["Give me my morning briefing", "Brief me"],
    match: (c) => /\b(brief|briefing|rundown|run-down|run down|summary of (my|the) day|update me|daily update|morning report|what'?s (going on|happening) today)\b/.test(c.norm),
    run: (c) => {
      const excluded = excludedByPrivacy(c.deps.fullState).map((p) => p.shortName);
      const b = buildBriefing(S(c), c.deps.now, { userName: name(c), excludedNames: excluded });
      const section = (id: string) => b.sections.find((s) => s.id === id)?.items ?? [];
      const text =
        `${b.headline}\n\n` +
        `**Still to come today:** ${section("schedule").map((i) => i.text.replace(/\s{2,}/, " ")).join("; ")}.\n\n` +
        `**Top priorities:** ${section("priorities").map((i) => i.text).join("; ")}.\n\n` +
        (section("attention").length ? `**Needs your attention:** ${section("attention").map((i) => i.text).join("; ")}.\n\n` : "") +
        `**Across your projects:** ${section("projects").map((i) => i.text).join(" ")}` +
        (b.excludedNote ? `\n\n${b.excludedNote}` : "");
      return reply("briefing", text, {
        speech: b.speech,
        blocks: [{ type: "tasks", title: "Top priorities", taskIds: b.topTasks.map((t) => t.id) }],
        suggestions: ["What should I focus on?", "What did I miss yesterday?", "How is London Visual Diary performing?"],
      });
    },
  },
  {
    id: "schedule",
    examples: ["What's on my schedule today?", "Show me my upcoming meetings", "What's on tomorrow?"],
    match: (c) => /\b(schedule|calendar|meetings?|agenda|appointments?|diary|what'?s on|am i free|busy|events?|plans)\b/.test(c.norm),
    run: (c) => {
      const excluded = excludedMention(c);
      if (excluded) return excludedReply(excluded);
      const proj = matchProject(c.norm, S(c));
      const inScope = (e: { projectId?: string }) => !proj || e.projectId === proj.id;
      const upcomingMeetings = /\bupcoming|next few days|coming up|this week\b/.test(c.norm) && /\bmeetings?\b/.test(c.norm);
      const when = parseWhen(c.norm, c.today);
      if (upcomingMeetings || (when?.kind === "range" && /meeting/.test(c.norm))) {
        const start = when?.kind === "range" ? when.start : c.today;
        const end = when?.kind === "range" ? when.end : addDaysISO(c.today, 7);
        const items = itemsBetween(S(c), start, end).filter((e) => ["meeting", "call"].includes(e.kind) && new Date(e.end) > c.deps.now && !/stand-up/i.test(e.title) && inScope(e));
        const standups = itemsBetween(S(c), start, end).filter((e) => /stand-up/i.test(e.title) && new Date(e.end) > c.deps.now && inScope(e)).length;
        return reply(
          "schedule",
          items.length
            ? `You have ${countOf(items.length, "meeting")} coming up${standups ? ` (plus ${countOf(standups, "daily stand-up")})` : ""}:\n\n${items.map((e) => `• ${fmtDay(e.start, c.deps.now)} ${fmtTime(e.start)}: ${e.title} (${shortName(S(c), e.projectId)})`).join("\n")}${exclusionNote(c)}`
            : `No meetings coming up.${exclusionNote(c)}`,
          { blocks: items.length ? [{ type: "events", eventIds: items.map((e) => e.id) }] : undefined },
        );
      }
      if (when?.kind === "range" || when?.kind === "weekend") {
        const start = when.kind === "weekend" ? when.sat : when.start;
        const end = when.kind === "weekend" ? addDaysISO(when.sat, 1) : when.end;
        const items = itemsBetween(S(c), start, end).filter((e) => (isCommitment(e) || e.kind === "deadline") && inScope(e));
        return reply(
          "schedule",
          items.length
            ? `Here's ${when.label}:\n\n${items.map((e) => `• ${fmtDay(e.start, c.deps.now)} ${e.allDay ? "" : fmtTime(e.start) + " "}${e.title}`).join("\n")}${exclusionNote(c)}`
            : `Nothing is planned for ${when.label}.${exclusionNote(c)}`,
          { blocks: items.length ? [{ type: "events", eventIds: items.slice(0, 8).map((e) => e.id) }] : undefined },
        );
      }
      const day = when?.kind === "day" ? when.date : c.today;
      const isToday = day === c.today;
      const wantsMeetings = /\bmeetings?\b/.test(c.norm) && !!proj;
      const items = itemsOnDay(S(c), day).filter((e) => (isCommitment(e) || e.kind === "cleaning" || e.kind === "focus") && inScope(e) && (!wantsMeetings || ["meeting", "call", "shoot"].includes(e.kind)));
      const remaining = isToday ? items.filter((e) => new Date(e.end) > c.deps.now) : items;
      const done = isToday ? items.length - remaining.length : 0;
      const label = isToday ? "today" : fmtDayInSentence(day, c.deps.now);
      if (!items.length) return reply("schedule", `Your calendar is clear ${label}.${exclusionNote(c)}`);
      const meetings = items.filter((e) => ["meeting", "call", "shoot"].includes(e.kind)).length;
      const text =
        `You have ${countOf(items.length, "thing")} in your calendar ${label}${meetings ? `, including ${countOf(meetings, "meeting or shoot", "meetings and shoots")}` : ""}` +
        `${done ? ` (${done} already done)` : ""}:\n\n${remaining.map((e) => `• ${fmtTime(e.start)} ${e.title} · ${shortName(S(c), e.projectId)}`).join("\n")}${exclusionNote(c)}`;
      return reply("schedule", text, {
        speech: `You have ${countOf(remaining.length, "thing")} ${isToday ? "still to come today" : label}. ${remaining
          .slice(0, 4)
          .map((e) => `${e.title} at ${fmtTime(e.start)}`)
          .join(". ")}.`,
        blocks: [{ type: "events", eventIds: remaining.map((e) => e.id) }],
      });
    },
  },
  {
    id: "project_tasks",
    examples: ["What are my outstanding HMRC tasks?", "What's on my to-do list?"],
    match: (c) => /\b(tasks?|to-?dos?|to do list|actions|outstanding|overdue|due today|what do i (need|have) to do)\b/.test(c.norm),
    run: (c) => {
      const excluded = excludedMention(c);
      if (excluded) return excludedReply(excluded);
      const project = matchProject(c.norm, S(c));
      let tasks = sortTasksSmart(openTasks(S(c)), c.deps.now);
      let scope = "across all your projects";
      if (project) {
        tasks = tasks.filter((t) => t.projectId === project.id);
        scope = `for ${project.shortName}`;
      }
      if (/overdue/.test(c.norm)) {
        tasks = tasks.filter((t) => t.dueDate && t.dueDate < c.today);
        scope = `overdue ${scope}`;
      } else if (/due today|today/.test(c.norm)) {
        tasks = tasks.filter((t) => t.dueDate && t.dueDate <= c.today);
        scope = `due today or overdue ${scope}`;
      }
      if (!tasks.length) return reply("project_tasks", `You have no open tasks ${scope}.`);
      const shown = tasks.slice(0, 6);
      return reply(
        "project_tasks",
        `You have ${countOf(tasks.length, "open task")} ${scope}. ${tasks.length > shown.length ? "The most important are:" : ""}\n\n${shown.map((t) => `• ${taskLine(S(c), t, c.deps.now)}`).join("\n")}${project ? "" : exclusionNote(c)}`,
        { blocks: [{ type: "tasks", taskIds: shown.map((t) => t.id) }], speech: `You have ${countOf(tasks.length, "open task")} ${scope}. The top one is ${shown[0].title}.` },
      );
    },
  },
  {
    id: "inbox",
    examples: ["Any new messages?", "What's in my inbox?"],
    match: (c) => /\b(emails?|messages?|inbox|unread|dms?|whatsapps?|mail)\b/.test(c.norm),
    run: (c) => {
      const excluded = excludedMention(c);
      if (excluded) return excludedReply(excluded);
      const unread = unreadMessages(S(c));
      if (!unread.length) return reply("inbox", `You're all caught up. No unread messages.${exclusionNote(c)}`);
      return reply(
        "inbox",
        `You have ${countOf(unread.length, "unread message")}:\n\n${unread.map((m) => `• ${m.fromName}: "${m.subject}" (${shortName(S(c), m.projectId)})`).join("\n")}${exclusionNote(c)}`,
        { blocks: [{ type: "messages", messageIds: unread.slice(0, 5).map((m) => m.id) }], suggestions: unread[0]?.contactId ? [`Draft a reply to ${unread[0].fromName.split(" ")[0]}`] : undefined },
      );
    },
  },
  {
    id: "attention",
    examples: ["What needs my attention?"],
    match: (c) => /\b(attention|alerts?|notifications?|urgent|anything important)\b/.test(c.norm),
    run: (c) => {
      const items = openNotifications(S(c));
      if (!items.length) return reply("attention", "Nothing needs your attention right now.");
      return reply("attention", `${capitalise(countOf(items.length, "item"))} need${items.length === 1 ? "s" : ""} your attention:\n\n${items.map((n) => `• ${n.title}`).join("\n")}${exclusionNote(c)}`, {
        blocks: [{ type: "links", links: [{ label: "Review on the dashboard", href: "/#attention" }] }],
      });
    },
  },
  {
    id: "approvals",
    examples: ["What's waiting for my approval?"],
    match: (c) => /\bapprov/.test(c.norm),
    run: (c) => {
      const items = pendingApprovals(S(c));
      if (!items.length) return reply("approvals", "Nothing is waiting for your approval.");
      return reply("approvals", `${capitalise(countOf(items.length, "action"))} ${items.length === 1 ? "is" : "are"} waiting for your approval:\n\n${items.map((a) => `• ${a.title}`).join("\n")}\n\nApproving only updates Alfred's demo data. Nothing is sent to real services.`, {
        blocks: [{ type: "links", links: [{ label: "Open Approvals", href: "/approvals" }] }],
      });
    },
  },
  {
    id: "news",
    examples: ["Read me the news", "What are today's headlines?"],
    match: (c) => /\bnews\b|headlines/.test(c.norm),
    run: async (c) => {
      if (!c.deps.news) {
        return reply("news", "I can't reach a news service from here right now, so I can't read you the headlines.", {
          suggestions: ["Give me the full briefing", "What should I focus on?"],
        });
      }
      try {
        const feed = await c.deps.news();
        const top = feed.items.slice(0, 5);
        if (!top.length) throw new Error("No headlines");
        const lead = ["First", "Next", "Then", "Also", "And finally"];
        const text =
          `Here are the latest headlines from ${feed.source}:\n\n` +
          top.map((h) => `• **${h.title}**${h.summary ? ` ${h.summary}` : ""}`).join("\n");
        const speech =
          `Here's the latest from ${feed.source}. ` +
          top.map((h, i) => `${lead[i] ?? "Also"}, ${h.title.replace(/[.!?]$/, "")}.${h.summary ? ` ${h.summary}` : ""}`).join(" ") +
          " That's the news for now.";
        return reply("news", text, { speech, suggestions: ["Give me the full briefing", "What should I focus on?"] });
      } catch {
        return reply("news", "I couldn't reach the news service just now. Please check the internet connection and try again.");
      }
    },
  },
];

const FALLBACK_SUGGESTIONS = ["Good morning, Alfred", "What should I prioritise?", "When is the next Airbnb checkout?", "What's holding up the flat sale?"];

/** Picks the first matching intent and runs it. Unsupported requests get an honest answer. */
export async function routeMessage(req: AssistantRequest, deps: AssistantDeps): Promise<AssistantReply> {
  const text = req.message.trim();
  const ctx: IntentContext = { text, norm: normaliseForRouting(text), req, deps, today: toISODate(deps.now) };
  if (!ctx.norm) return reply("empty", "I'm listening. What can I do for you?", { suggestions: FALLBACK_SUGGESTIONS });
  const intent = INTENTS.find((i) => i.match(ctx));
  if (intent) return await intent.run(ctx);
  return reply(
    "fallback",
    "I'm sorry, I can't help with that yet. In this demo I understand questions about your day, tasks, messages and projects, and I can carry out a few local actions. Here are some things to try:",
    { suggestions: FALLBACK_SUGGESTIONS },
  );
}

function normaliseForRouting(text: string): string {
  return text
    .toLowerCase()
    .replace(/[’‘]/g, "'")
    .replace(/\balfred\b[,!.]?/g, " ")
    .replace(/[?!.]+$/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

