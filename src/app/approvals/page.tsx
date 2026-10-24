"use client";

import { Check, ChevronDown, Globe, ImageIcon, KeyRound, Mail, PoundSterling, ShieldCheck, X } from "lucide-react";
import * as React from "react";
import { PageHeader } from "@/components/shared/page-header";
import { ProjectBadge } from "@/components/shared/project-bits";
import { Button } from "@/components/ui/button";
import { Badge, Card, EmptyState } from "@/components/ui/primitives";
import { fmtRange, fmtRelative } from "@/core/format";
import { pendingApprovals, projectById } from "@/core/queries";
import type { Approval, ApprovalKind } from "@/core/types";
import { cn } from "@/lib/utils";
import { useAlfred } from "@/store/alfred-store";

const KIND: Record<ApprovalKind, { label: string; icon: React.ReactNode; service: string }> = {
  send_message: { label: "Send message", icon: <Mail />, service: "email / messaging" },
  block_dates: { label: "Block dates", icon: <KeyRound />, service: "Airbnb" },
  change_price: { label: "Change price", icon: <PoundSterling />, service: "Airbnb" },
  publish_website: { label: "Publish website change", icon: <Globe />, service: "the London Visual Diary website" },
  publish_post: { label: "Instagram post", icon: <ImageIcon />, service: "Instagram" },
  other: { label: "Action", icon: <ShieldCheck />, service: "any outside service" },
};

function describeCommand(a: Approval): string[] {
  const c = a.command;
  switch (c.type) {
    case "message.sendReply":
      return [c.body];
    case "airbnb.blockDates":
      return [`Block ${fmtRange(c.checkIn, c.checkOut)} in the demo calendar`];
    case "airbnb.setRates":
      return [c.weekendRate ? `New weekend rate: £${c.weekendRate}` : "", c.weekdayRate ? `New weekday rate: £${c.weekdayRate}` : ""].filter(Boolean);
    case "airbnb.setPriceOverride":
      return [`£${c.rate}/night for ${fmtRange(c.start, c.end)}`];
    case "website.publishChange":
      return ["Mark the prepared page change as published"];
    case "post.setStatus":
      return [`Set the post to "${c.status}"`];
    default:
      return [];
  }
}

function ApprovalCard({ a }: { a: Approval }) {
  const { state, dispatch, now } = useAlfred();
  const [open, setOpen] = React.useState(false);
  const kind = KIND[a.kind];
  const change = a.command.type === "website.publishChange" ? state.websiteChanges.find((w) => a.command.type === "website.publishChange" && w.id === a.command.changeId) : undefined;
  return (
    <Card id={a.id} className="animate-rise scroll-mt-24 overflow-hidden">
      <div className="flex items-start gap-4 p-5">
        <span className="flex size-10 shrink-0 items-center justify-center rounded-xl border border-line bg-surface-2 text-fg-2 [&_svg]:size-[18px]">{kind.icon}</span>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <Badge tone="outline">{kind.label}</Badge>
            <ProjectBadge project={projectById(state, a.projectId)} />
            <span className="text-[12px] text-muted">
              {a.requestedBy === "alfred" ? "Suggested by Alfred" : "Requested by you"} · {fmtRelative(a.createdAt, now)}
            </span>
          </div>
          <h3 className="mt-2 text-[15px] font-semibold tracking-tight text-fg">{a.title}</h3>
          <p className="mt-1 text-[13.5px] leading-relaxed text-fg-2">{a.summary}</p>
          {a.details.length > 0 && (
            <ul className="mt-2 space-y-0.5 text-[12.5px] text-muted">
              {a.details.map((d) => (
                <li key={d}>• {d}</li>
              ))}
            </ul>
          )}
          <button onClick={() => setOpen(!open)} className="mt-3 inline-flex items-center gap-1 text-[12.5px] font-medium text-fg-2 hover:text-fg" aria-expanded={open}>
            Review details <ChevronDown className={cn("size-3.5 transition", open && "rotate-180")} />
          </button>
          {open && (
            <div className="mt-3 space-y-3 rounded-xl border border-line bg-surface-2/50 p-4 text-[13px]">
              {describeCommand(a).map((d, i) => (
                <p key={i} className="leading-relaxed whitespace-pre-wrap text-fg">
                  {d}
                </p>
              ))}
              {change && (
                <div className="grid gap-3 sm:grid-cols-2">
                  <div>
                    <p className="mb-1 text-[11px] font-semibold text-muted uppercase">Before</p>
                    <ul className="space-y-0.5 text-fg-2">{change.before.map((b) => <li key={b}>• {b}</li>)}</ul>
                  </div>
                  <div>
                    <p className="mb-1 text-[11px] font-semibold text-muted uppercase">After</p>
                    <ul className="space-y-0.5 text-fg">{change.after.map((b) => <li key={b}>• {b}</li>)}</ul>
                  </div>
                </div>
              )}
              <p className="text-[12px] text-muted">What approving does: Alfred updates its local demo data only. Nothing is sent to {kind.service}.</p>
            </div>
          )}
        </div>
      </div>
      <div className="flex flex-wrap items-center gap-2 border-t border-line bg-surface-2/40 px-5 py-3">
        <Button variant="primary" size="sm" onClick={() => dispatch({ type: "approval.approve", approvalId: a.id })}>
          <Check /> Approve
        </Button>
        <Button variant="secondary" size="sm" onClick={() => dispatch({ type: "approval.reject", approvalId: a.id })}>
          <X /> Reject
        </Button>
        <span className="ml-auto text-[12px] text-muted">Simulated · no real-world action</span>
      </div>
    </Card>
  );
}

export default function ApprovalsPage() {
  const { scoped, state, now } = useAlfred();
  const pending = pendingApprovals(scoped);
  const decided = scoped.approvals.filter((a) => a.status !== "pending").sort((a, b) => (b.decidedAt ?? "").localeCompare(a.decidedAt ?? ""));
  return (
    <div className="mx-auto max-w-3xl">
      <PageHeader
        title="Approvals"
        description="Anything that would affect the outside world waits here for your decision: sending messages, changing prices, blocking dates or publishing. In this demo, approving only changes Alfred's own data."
      />
      <div className="space-y-4">
        {pending.length === 0 && (
          <Card>
            <EmptyState icon={<ShieldCheck />} title="Nothing waiting for approval" description="When Alfred prepares an action, or you queue one from the chat or inbox, it appears here." />
          </Card>
        )}
        {pending.map((a) => (
          <ApprovalCard key={a.id} a={a} />
        ))}
      </div>
      {decided.length > 0 && (
        <section className="mt-10">
          <h2 className="mb-3 text-[12px] font-semibold tracking-[0.08em] text-muted uppercase">History</h2>
          <Card className="divide-y divide-line">
            {decided.map((a) => (
              <div key={a.id} className="flex items-start gap-3 px-5 py-3">
                <span className={cn("mt-0.5 flex size-6 items-center justify-center rounded-full [&_svg]:size-3.5", a.status === "approved" ? "bg-good/15 text-good" : "bg-surface-3 text-muted")}>
                  {a.status === "approved" ? <Check /> : <X />}
                </span>
                <div className="min-w-0 flex-1">
                  <p className="text-[13.5px] text-fg">{a.title}</p>
                  <p className="text-[12px] text-muted">
                    {a.status === "approved" ? "Approved" : "Rejected"} {a.decidedAt ? fmtRelative(a.decidedAt, now) : ""} · {a.resultSummary}
                  </p>
                </div>
                <ProjectBadge project={projectById(state, a.projectId)} />
              </div>
            ))}
          </Card>
        </section>
      )}
    </div>
  );
}
