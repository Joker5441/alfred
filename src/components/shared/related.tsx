"use client";

import { Calendar, CheckSquare, FileText, Flag, Folder, Inbox, KeyRound, Link2, Mail, ShieldCheck, Sparkles, User } from "lucide-react";
import Link from "next/link";
import { entityHref, entityLabel } from "@/core/queries";
import type { EntityKind, EntityRef } from "@/core/types";
import { useAlfred } from "@/store/alfred-store";
import { useUi } from "@/store/ui-store";

const ICONS: Partial<Record<EntityKind, React.ReactNode>> = {
  task: <CheckSquare />,
  message: <Mail />,
  event: <Calendar />,
  booking: <KeyRound />,
  document: <FileText />,
  milestone: <Flag />,
  contact: <User />,
  approval: <ShieldCheck />,
  project: <Folder />,
  enquiry: <Inbox />,
  post: <Sparkles />,
};

/** Chips linking to records related to this one (the connected data model, made visible). */
export function RelatedLinks({ links, title = "Related" }: { links: EntityRef[]; title?: string }) {
  const { scoped } = useAlfred();
  const { openTask, openEvent } = useUi();
  const items = links.map((ref) => ({ ref, label: entityLabel(scoped, ref) })).filter((x) => x.label);
  if (!items.length) return null;
  return (
    <div>
      <p className="mb-1.5 text-[11px] font-semibold uppercase tracking-[0.08em] text-muted">{title}</p>
      <div className="flex flex-wrap gap-1.5">
        {items.map(({ ref, label }) => {
          const cls =
            "inline-flex max-w-full items-center gap-1.5 rounded-lg border border-line bg-surface-2/60 px-2 py-1 text-[12px] text-fg-2 transition hover:border-line-strong hover:text-fg [&_svg]:size-3.5 [&_svg]:shrink-0";
          const content = (
            <>
              {ICONS[ref.kind] ?? <Link2 />}
              <span className="truncate">{label}</span>
            </>
          );
          if (ref.kind === "task")
            return (
              <button key={`${ref.kind}-${ref.id}`} className={cls} onClick={() => openTask(ref.id)}>
                {content}
              </button>
            );
          if (ref.kind === "event")
            return (
              <button key={`${ref.kind}-${ref.id}`} className={cls} onClick={() => openEvent(ref.id)}>
                {content}
              </button>
            );
          return (
            <Link key={`${ref.kind}-${ref.id}`} href={entityHref(scoped, ref)} className={cls}>
              {content}
            </Link>
          );
        })}
      </div>
    </div>
  );
}
