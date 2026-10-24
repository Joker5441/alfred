/**
 * The contract every assistant "brain" implements.
 *
 * Today Alfred ships with a rule-based MockProvider (no AI, no API key).
 * A real Claude provider can implement the same interface and reuse the same
 * queries and commands as tools. The UI never needs to know which one answered.
 */
import type { CommandResult } from "../commands";
import type { Command } from "../commands/schema";
import type { AlfredState, ID } from "../types";

/** Rich content shown under Alfred's text. IDs are rendered live from the store. */
export type ReplyBlock =
  | { type: "tasks"; title?: string; taskIds: ID[] }
  | { type: "events"; title?: string; eventIds: ID[] }
  | { type: "messages"; title?: string; messageIds: ID[] }
  | { type: "metrics"; title?: string; items: { label: string; value: string; delta?: string; tone?: "up" | "down" | "flat" }[] }
  | { type: "booking"; bookingId: ID }
  | { type: "project"; projectId: ID }
  | { type: "stages"; projectId: ID }
  | { type: "links"; links: { label: string; href: string }[] }
  | { type: "notice"; tone: "info" | "warning"; text: string };

/** An action Alfred suggests but will only run after Shalin confirms. */
export interface Proposal {
  id: string;
  title: string;
  description: string;
  details?: string[];
  command: Command;
  confirmLabel: string;
  /** Offer "Add to Approvals" as well as "Confirm". */
  canQueue: boolean;
  approvalKind: "send_message" | "block_dates" | "change_price" | "publish_website" | "publish_post" | "other";
  projectId: ID;
  /** Shown when the action stands in for a real-world action. */
  simulatedNote?: string;
  /** Open a page instead of running a command (e.g. customise in the builder). */
  alternative?: { label: string; href: string };
}

/** Something Alfred is waiting to hear "yes" or "no" about. */
export interface PendingFollowUp {
  /** The message to act on if Shalin says yes. */
  yesPrompt: string;
}

export interface AssistantReply {
  id: string;
  text: string;
  /** Optional shorter version for text-to-speech. */
  speech?: string;
  blocks?: ReplyBlock[];
  suggestions?: string[];
  proposal?: Proposal;
  /** Navigate the app to this path after replying. */
  navigate?: string;
  followUp?: PendingFollowUp;
  intent: string;
  provider: "mock" | "claude";
  /** Results of actions Alfred carried out while answering. */
  actions?: CommandResult[];
}

export interface ChatTurn {
  role: "user" | "assistant";
  text: string;
}

export interface AssistantRequest {
  message: string;
  history: ChatTurn[];
  pending?: PendingFollowUp;
}

export interface Headline {
  title: string;
  summary: string;
  link: string;
}

export interface NewsFeed {
  source: string;
  items: Headline[];
}

export interface AssistantDeps {
  /** Everything, including excluded projects (used only to explain exclusions). */
  fullState: AlfredState;
  /** What Alfred is allowed to see: professional work removed if switched off. */
  scoped: AlfredState;
  now: Date;
  /** Runs a safe local command immediately and returns its result. */
  run: (command: Command) => CommandResult;
  /** Live headlines (server only). Absent in tests and offline, so Alfred says news is unavailable. */
  news?: () => Promise<NewsFeed>;
}

export interface AssistantProvider {
  id: "mock" | "claude";
  label: string;
  respond(request: AssistantRequest, deps: AssistantDeps): Promise<AssistantReply>;
}
