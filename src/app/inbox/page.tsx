"use client";

import { ArrowLeft, Camera, CheckCheck, Globe, KeyRound, ListPlus, Mail, MailOpen, MessageCircle, PenLine, Send, Sparkles, Trash2 } from "lucide-react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import * as React from "react";
import { FilterChip, PageHeader } from "@/components/shared/page-header";
import { ProjectBadge, ProjectDot } from "@/components/shared/project-bits";
import { RelatedLinks } from "@/components/shared/related";
import { Button } from "@/components/ui/button";
import { Badge, Card, EmptyState, Textarea } from "@/components/ui/primitives";
import { firstName, fmtDate, fmtRelative, fmtTime } from "@/core/format";
import { projectById } from "@/core/queries";
import type { Channel, Message } from "@/core/types";
import { cn } from "@/lib/utils";
import { useAlfred } from "@/store/alfred-store";
import { useUi } from "@/store/ui-store";

const CHANNEL: Record<Channel, { label: string; icon: React.ReactNode }> = {
  email: { label: "Email", icon: <Mail /> },
  whatsapp: { label: "WhatsApp", icon: <MessageCircle /> },
  instagram: { label: "Instagram DM", icon: <Camera /> },
  airbnb: { label: "Airbnb message", icon: <KeyRound /> },
  website: { label: "Website form", icon: <Globe /> },
};

type Filter = "all" | "unread" | "reply" | "done";

export default function InboxPage() {
  return (
    <React.Suspense>
      <Inbox />
    </React.Suspense>
  );
}

function Inbox() {
  const { scoped, now } = useAlfred();
  const params = useSearchParams();
  const router = useRouter();
  const [filter, setFilter] = React.useState<Filter>("all");
  const [project, setProject] = React.useState("all");
  const selectedId = params.get("message");
  const messages = scoped.messages
    .filter((m) => project === "all" || m.projectId === project)
    .filter((m) => (filter === "unread" ? m.status === "unread" : filter === "reply" ? m.status === "unread" || m.status === "read" : filter === "done" ? m.status === "reviewed" || m.status === "replied" : true))
    .sort((a, b) => b.receivedAt.localeCompare(a.receivedAt));
  const selected = scoped.messages.find((m) => m.id === selectedId);
  const select = (id: string | null) => router.replace(id ? `/inbox?message=${id}` : "/inbox", { scroll: false });

  return (
    <div className="mx-auto max-w-6xl">
      <PageHeader title="Inbox" description="Email, WhatsApp, Instagram, Airbnb and website messages in one place. All messages are fictional, and nothing you draft here is ever sent." />
      <div className="mb-4 flex flex-wrap gap-2">
        {(
          [
            ["all", "All"],
            ["unread", `Unread · ${scoped.messages.filter((m) => m.status === "unread").length}`],
            ["reply", "Needs a reply"],
            ["done", "Reviewed"],
          ] as [Filter, string][]
        ).map(([f, label]) => (
          <FilterChip key={f} active={filter === f} onClick={() => setFilter(f)}>
            {label}
          </FilterChip>
        ))}
        <span className="mx-1 h-5 w-px bg-line" />
        <FilterChip active={project === "all"} onClick={() => setProject("all")}>
          All projects
        </FilterChip>
        {scoped.projects.filter((p) => scoped.messages.some((m) => m.projectId === p.id)).map((p) => (
          <FilterChip key={p.id} active={project === p.id} onClick={() => setProject(p.id)}>
            <ProjectDot project={p} /> {p.shortName}
          </FilterChip>
        ))}
      </div>
      <div className="grid gap-4 lg:grid-cols-[minmax(0,380px)_minmax(0,1fr)]">
        <Card className={cn("overflow-hidden", selected && "hidden lg:block")}>
          {messages.length === 0 && <EmptyState icon={<MailOpen />} title="No messages here" />}
          <ul className="divide-y divide-line">
            {messages.map((m) => (
              <li key={m.id}>
                <button
                  onClick={() => select(m.id)}
                  className={cn("flex w-full gap-3 px-4 py-3 text-left transition hover:bg-surface-2/60", selected?.id === m.id && "bg-surface-2")}
                >
                  <span className="mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-full bg-surface-3 text-[12px] font-semibold text-fg-2">{m.fromName.charAt(0)}</span>
                  <span className="min-w-0 flex-1">
                    <span className="flex items-center justify-between gap-2">
                      <span className={cn("truncate text-[13.5px]", m.status === "unread" ? "font-semibold text-fg" : "text-fg-2")}>{m.fromName}</span>
                      <span className="shrink-0 text-[11.5px] text-muted">{fmtRelative(m.receivedAt, now)}</span>
                    </span>
                    <span className={cn("block truncate text-[13px]", m.status === "unread" ? "text-fg" : "text-fg-2")}>{m.subject}</span>
                    <span className="mt-0.5 block truncate text-[12px] text-muted">{m.body.replace(/\n+/g, " ")}</span>
                    <span className="mt-1.5 flex items-center gap-2 text-[11.5px] text-muted [&_svg]:size-3">
                      <span className="inline-flex items-center gap-1">{CHANNEL[m.channel].icon}{CHANNEL[m.channel].label}</span>
                      <ProjectBadge project={projectById(scoped, m.projectId)} />
                      {m.status === "replied" && <Badge tone="good">Replied (simulated)</Badge>}
                      {m.draft && m.status !== "replied" && <Badge tone="demo">Draft</Badge>}
                    </span>
                  </span>
                  {m.status === "unread" && <span className="mt-2 size-2 shrink-0 rounded-full bg-accent" aria-label="Unread" />}
                </button>
              </li>
            ))}
          </ul>
        </Card>
        <div className={cn(!selected && "hidden lg:block")}>
          {selected ? (
            <MessageDetail key={selected.id} message={selected} onBack={() => select(null)} startDraft={params.get("draft") === "1"} />
          ) : (
            <Card className="flex h-full min-h-[320px] items-center justify-center">
              <EmptyState icon={<Mail />} title="Select a message" description="Alfred can draft replies for you to review. Nothing is ever sent from this demo." />
            </Card>
          )}
        </div>
      </div>
    </div>
  );
}

function MessageDetail({ message: m, onBack, startDraft }: { message: Message; onBack: () => void; startDraft: boolean }) {
  const { state, dispatch, now } = useAlfred();
  const { openNewTask } = useUi();
  const project = projectById(state, m.projectId);
  const suggestion = m.suggestedReply ?? `Hi ${firstName(m.fromName)},\n\nThanks for your message. I'll get back to you shortly.\n\nBest,\n${state.settings.userName}`;
  const [draft, setDraft] = React.useState<string | null>(m.draft?.body ?? (startDraft ? suggestion : null));

  React.useEffect(() => {
    if (m.status === "unread") void dispatch({ type: "message.markRead", messageId: m.id }, { toast: false });
  }, [m.id, m.status, dispatch]);

  const queue = async () => {
    if (!draft?.trim()) return;
    await dispatch({ type: "message.saveDraft", messageId: m.id, body: draft }, { toast: false });
    await dispatch(
      {
        type: "approval.create",
        projectId: m.projectId,
        kind: "send_message",
        title: `Send reply to ${m.fromName}`,
        summary: `Re: ${m.subject}`,
        details: [draft.slice(0, 160) + (draft.length > 160 ? "…" : ""), "Simulated: approving records the reply but nothing is actually sent."],
        command: { type: "message.sendReply", messageId: m.id, body: draft },
        requestedBy: "shalin",
      },
      { message: "Reply added to Approvals. Nothing has been sent." },
    );
  };

  return (
    <Card className="animate-fade-in overflow-hidden">
      <div className="border-b border-line px-5 py-4">
        <button onClick={onBack} className="mb-3 inline-flex items-center gap-1 text-[12.5px] text-muted hover:text-fg lg:hidden">
          <ArrowLeft className="size-3.5" /> All messages
        </button>
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0">
            <h2 className="text-[17px] font-semibold tracking-tight text-fg">{m.subject}</h2>
            <p className="mt-1 text-[13px] text-fg-2">
              {m.fromName} <span className="text-muted">· {m.fromAddress}</span>
            </p>
            <div className="mt-2 flex flex-wrap items-center gap-2 text-[12px] text-muted [&_svg]:size-3.5">
              <Badge tone="outline">
                {CHANNEL[m.channel].icon}
                {CHANNEL[m.channel].label} (demo)
              </Badge>
              <ProjectBadge project={project} link />
              <span>
                {fmtDate(m.receivedAt)} at {fmtTime(m.receivedAt)}
              </span>
            </div>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {m.status !== "reviewed" && m.status !== "replied" && (
              <Button size="sm" variant="secondary" onClick={() => dispatch({ type: "message.markReviewed", messageId: m.id })}>
                <CheckCheck /> Mark reviewed
              </Button>
            )}
            <Button size="sm" variant="ghost" onClick={() => openNewTask({ projectId: m.projectId, title: `Reply to ${firstName(m.fromName)} about ${m.subject.replace(/^(re:\s*)/i, "").toLowerCase()}` })}>
              <ListPlus /> Create task
            </Button>
          </div>
        </div>
      </div>
      <div className="space-y-5 px-5 py-5">
        <p className="text-[14px] leading-relaxed whitespace-pre-wrap text-fg">{m.body}</p>
        {m.thread.map((t) => (
          <div key={t.id} className="rounded-xl border border-good/30 bg-good/5 p-4">
            <p className="mb-2 flex items-center gap-2 text-[12px] text-fg-2">
              <Send className="size-3.5 text-good" /> Your reply · {fmtRelative(t.at, now)}
              {t.simulated && <Badge tone="demo">Simulated, not actually sent</Badge>}
            </p>
            <p className="text-[13.5px] leading-relaxed whitespace-pre-wrap text-fg">{t.body}</p>
          </div>
        ))}
        <RelatedLinks links={m.links} title="Linked to" />
      </div>
      <div className="border-t border-line bg-surface-2/40 px-5 py-4">
        {draft === null ? (
          <div className="flex flex-wrap items-center gap-2">
            <Button variant="primary" onClick={() => setDraft(suggestion)}>
              <Sparkles /> Draft reply with Alfred
            </Button>
            <Button variant="ghost" onClick={() => setDraft("")}>
              <PenLine /> Write my own
            </Button>
            {project && (
              <Button variant="ghost" asChild>
                <Link href={`/projects/${project.id}`}>Open {project.shortName}</Link>
              </Button>
            )}
          </div>
        ) : (
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <p className="text-[12.5px] font-medium text-fg">Reply to {m.fromName}</p>
              <Badge tone="demo">Simulated draft · will not be sent</Badge>
            </div>
            <Textarea rows={8} value={draft} onChange={(e) => setDraft(e.target.value)} aria-label="Reply draft" />
            <div className="flex flex-wrap items-center gap-2">
              <Button variant="primary" onClick={queue} disabled={!draft.trim()}>
                <Send /> Send for approval
              </Button>
              <Button variant="secondary" onClick={() => dispatch({ type: "message.saveDraft", messageId: m.id, body: draft })} disabled={!draft.trim()}>
                Save draft
              </Button>
              <Button
                variant="ghost"
                onClick={() => {
                  if (m.draft) void dispatch({ type: "message.discardDraft", messageId: m.id }, { toast: false });
                  setDraft(null);
                }}
              >
                <Trash2 /> Discard
              </Button>
            </div>
            <p className="text-[12px] text-muted">&quot;Send for approval&quot; puts the reply in your Approvals queue. Approving it only records it as sent in this demo. No email, WhatsApp or Airbnb message is delivered.</p>
          </div>
        )}
      </div>
    </Card>
  );
}
