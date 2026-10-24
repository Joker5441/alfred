"use client";

import { ArrowLeft, ArrowRight, BarChart3, Camera, Globe, Heart, Image as ImageIcon, Inbox, MapPin, MessageCircle, Send, Sparkles, Users } from "lucide-react";
import Link from "next/link";
import * as React from "react";
import { AreaTrend, Bars } from "@/components/shared/charts";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/overlays";
import { Badge, Card, CardHeader, DemoBadge, EmptyState } from "@/components/ui/primitives";
import { dateOf, parseDate, startOfWeekISO, toISODate } from "@/core/dates";
import { fmtCompact, fmtDate, fmtDay, fmtMoney, fmtNumber, fmtPercent, fmtRelative, fmtTime } from "@/core/format";
import { lvdKpis } from "@/core/queries";
import type { ContentPost, Enquiry, EnquiryStage, Project } from "@/core/types";
import { cn } from "@/lib/utils";
import { useAlfred } from "@/store/alfred-store";
import { useChat } from "@/store/chat-store";
import { EventsSection, StatStrip, TasksSection } from "../sections";

const COLOR = "var(--p-orange)";

/** 7-day rolling average of engagement, which reads more clearly than noisy daily values. */
function rolling(metrics: { date: string; engagementRate: number }[], days: number) {
  return metrics.map((d, i) => {
    const window = metrics.slice(Math.max(0, i - days + 1), i + 1);
    return { label: fmtDate(d.date), value: Number((window.reduce((s, x) => s + x.engagementRate, 0) / window.length).toFixed(2)) };
  });
}

function Analytics() {
  const { scoped, now } = useAlfred();
  const { send, setOpen } = useChat();
  const k = lvdKpis(scoped, now);
  const m = scoped.metrics;
  if (!k) return null;
  const last90 = m.slice(-90);
  const weekly = new Map<string, number>();
  for (const d of last90) weekly.set(startOfWeekISO(d.date), (weekly.get(startOfWeekISO(d.date)) ?? 0) + d.websiteVisitors);
  const monthly = new Map<string, number>();
  for (const d of m) monthly.set(d.date.slice(0, 7), (monthly.get(d.date.slice(0, 7)) ?? 0) + d.enquiries);
  const posts = scoped.posts.filter((p) => p.status === "published" && p.performance);
  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <DemoBadge label="All analytics are fictional demo data" />
        <Button
          size="sm"
          variant="secondary"
          onClick={() => {
            setOpen(true);
            void send("How is London Visual Diary performing?");
          }}
        >
          <Sparkles /> Ask Alfred how it&apos;s going
        </Button>
      </div>
      <StatStrip
        items={[
          { label: "Instagram followers", value: fmtNumber(k.followers), hint: `+${fmtNumber(k.followers30d)} in 30 days` },
          { label: "Engagement (7 days)", value: fmtPercent(k.engagement7d), hint: `${fmtPercent(k.engagementPrev7d)} the week before` },
          { label: "Profile visits (30 days)", value: fmtCompact(k.profileVisits30d), hint: `${fmtNumber(k.visitors30d)} website visitors` },
          { label: "Pipeline value", value: fmtMoney(k.pipelineValue), hint: `${fmtMoney(k.bookedValue)} booked` },
        ]}
      />
      <div className="grid gap-5 lg:grid-cols-2">
        <Card>
          <CardHeader title="Followers" description="Last 90 days" icon={<Users />} />
          <div className="px-4 pb-4">
            <AreaTrend data={last90.map((d) => ({ label: fmtDate(d.date), value: d.followers }))} color={COLOR} height={200} />
          </div>
        </Card>
        <Card>
          <CardHeader title="Engagement rate" description="7-day average, last 90 days" icon={<Heart />} />
          <div className="px-4 pb-4">
            <AreaTrend data={rolling(m, 7).slice(-90)} color={COLOR} height={200} format={(v) => fmtPercent(v)} />
          </div>
        </Card>
        <Card>
          <CardHeader title="Website visitors" description="Per week" icon={<Globe />} />
          <div className="px-4 pb-4">
            <Bars data={[...weekly.entries()].map(([w, v]) => ({ label: fmtDate(w), value: v }))} color={COLOR} height={200} yTicks />
          </div>
        </Card>
        <Card>
          <CardHeader title="Photography enquiries" description="Per month" icon={<Inbox />} />
          <div className="px-4 pb-4">
            <Bars data={[...monthly.entries()].map(([mo, v]) => ({ label: parseDate(`${mo}-01`).toLocaleString("en-GB", { month: "short" }), value: v }))} color={COLOR} height={200} yTicks />
          </div>
        </Card>
      </div>
      <Card>
        <CardHeader title="Recent posts" description="Reach and interactions (demo)" icon={<BarChart3 />} />
        <div className="divide-y divide-line border-t border-line">
          {posts.map((p) => (
            <div key={p.id} className="flex items-center gap-4 px-5 py-3">
              <Thumb post={p} className="size-11" />
              <div className="min-w-0 flex-1">
                <p className="truncate text-[13.5px] font-medium text-fg">{p.title}</p>
                <p className="text-[12px] text-muted">
                  {p.format} · {fmtDay(p.scheduledFor, now)}
                </p>
              </div>
              <div className="grid grid-cols-3 gap-4 text-right text-[12px] tabular-nums">
                <span><span className="block text-[13.5px] font-semibold text-fg">{fmtCompact(p.performance!.reach)}</span><span className="text-muted">reach</span></span>
                <span><span className="block text-[13.5px] font-semibold text-fg">{fmtNumber(p.performance!.likes)}</span><span className="text-muted">likes</span></span>
                <span><span className="block text-[13.5px] font-semibold text-fg">{p.performance!.saves}</span><span className="text-muted">saves</span></span>
              </div>
            </div>
          ))}
        </div>
      </Card>
    </div>
  );
}

const STAGES: { id: EnquiryStage; label: string }[] = [
  { id: "new", label: "New enquiry" },
  { id: "contacted", label: "Contacted" },
  { id: "booked", label: "Booked" },
  { id: "shot", label: "Shoot done" },
  { id: "delivered", label: "Photos delivered" },
];

function Pipeline() {
  const { scoped, dispatch, now } = useAlfred();
  const move = (e: Enquiry, dir: number) => {
    const idx = STAGES.findIndex((s) => s.id === e.stage) + dir;
    if (idx < 0 || idx >= STAGES.length) return;
    void dispatch({ type: "enquiry.setStage", enquiryId: e.id, stage: STAGES[idx].id });
  };
  return (
    <div className="scroll-thin -mx-1 overflow-x-auto px-1 pb-2">
      <div className="grid min-w-[900px] grid-cols-5 gap-3">
        {STAGES.map((stage) => {
          const items = scoped.enquiries.filter((e) => e.stage === stage.id);
          return (
            <div key={stage.id} className="rounded-2xl border border-line bg-surface-2/40 p-2">
              <div className="flex items-center justify-between px-2 py-1.5">
                <p className="text-[12.5px] font-semibold text-fg">{stage.label}</p>
                <span className="text-[11.5px] text-muted tabular-nums">
                  {items.length} · {fmtMoney(items.reduce((s, e) => s + e.value, 0))}
                </span>
              </div>
              <div className="space-y-2">
                {items.map((e) => (
                  <div key={e.id} className="card rounded-xl! p-3">
                    <p className="text-[13px] font-semibold text-fg">{e.clientName}</p>
                    <p className="mt-0.5 text-[12px] text-fg-2">{e.package}</p>
                    <p className="mt-1 text-[11.5px] text-muted">
                      {fmtMoney(e.value)} · via {e.source} · {fmtRelative(e.receivedAt, now)}
                    </p>
                    {e.shootDate && (
                      <p className="mt-1 flex items-center gap-1 text-[11.5px] text-fg-2">
                        <Camera className="size-3" /> {fmtDay(e.shootDate, now)} {fmtTime(e.shootDate)}
                        {e.location ? ` · ${e.location}` : ""}
                      </p>
                    )}
                    {e.notes && <p className="mt-1.5 line-clamp-3 text-[11.5px] leading-snug text-muted">{e.notes}</p>}
                    <div className="mt-2 flex items-center justify-between">
                      <button onClick={() => move(e, -1)} disabled={e.stage === "new"} className="rounded-md p-1 text-muted hover:bg-surface-2 hover:text-fg disabled:opacity-30" aria-label="Move back a stage">
                        <ArrowLeft className="size-3.5" />
                      </button>
                      {e.messageId && (
                        <Link href={`/inbox?message=${e.messageId}&draft=1`} className="inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 text-[11.5px] text-fg-2 hover:bg-surface-2 hover:text-fg">
                          <MessageCircle className="size-3" /> Reply
                        </Link>
                      )}
                      <button onClick={() => move(e, 1)} disabled={e.stage === "delivered"} className="rounded-md p-1 text-muted hover:bg-surface-2 hover:text-fg disabled:opacity-30" aria-label="Move forward a stage">
                        <ArrowRight className="size-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
                {!items.length && <p className="px-2 py-4 text-center text-[12px] text-muted">Empty</p>}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

function Thumb({ post, className }: { post: ContentPost; className?: string }) {
  return (
    <span
      className={cn("relative flex shrink-0 items-center justify-center overflow-hidden rounded-lg", className)}
      style={{ background: `linear-gradient(135deg, ${post.palette[0]}, ${post.palette[1]})` }}
      aria-hidden
    >
      <span className="absolute inset-0 bg-[radial-gradient(circle_at_30%_25%,rgba(255,255,255,0.35),transparent_55%)]" />
      <ImageIcon className="relative size-4 text-white/80" />
    </span>
  );
}

const POST_TONE = { idea: "neutral", draft: "warning", scheduled: "accent", published: "good" } as const;

function ContentPlanner() {
  const { scoped, dispatch, now } = useAlfred();
  const posts = [...scoped.posts].sort((a, b) => a.scheduledFor.localeCompare(b.scheduledFor));
  const today = toISODate(now);
  return (
    <div className="space-y-3">
      <p className="text-[12.5px] text-muted">Instagram content calendar. Scheduling or publishing here is simulated: nothing is posted to Instagram.</p>
      <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
        {posts.map((p) => (
          <Card key={p.id} className={cn("overflow-hidden", dateOf(p.scheduledFor) < today && p.status === "published" && "opacity-80")}>
            <Thumb post={p} className="h-28 w-full rounded-none" />
            <div className="p-4">
              <div className="flex items-center justify-between gap-2">
                <Badge tone={POST_TONE[p.status]} className="capitalize">
                  {p.status}
                </Badge>
                <span className="text-[12px] text-muted">
                  {fmtDay(p.scheduledFor, now)} · {fmtTime(p.scheduledFor)}
                </span>
              </div>
              <p className="mt-2 text-[13.5px] font-semibold text-fg">{p.title}</p>
              <p className="mt-0.5 text-[11.5px] text-muted">
                {p.format}
                {p.location ? ` · ${p.location}` : ""}
              </p>
              <p className="mt-2 line-clamp-3 text-[12.5px] leading-relaxed text-fg-2">{p.caption || <span className="text-muted italic">No caption yet</span>}</p>
              {p.hashtags.length > 0 && <p className="mt-1.5 truncate text-[11.5px] text-accent">{p.hashtags.map((h) => `#${h}`).join(" ")}</p>}
              {p.status !== "published" && (
                <div className="mt-3 flex gap-1.5">
                  {p.status === "idea" && (
                    <Button size="sm" variant="secondary" className="h-7 text-[12px]" onClick={() => dispatch({ type: "post.setStatus", postId: p.id, status: "draft" })}>
                      Start draft
                    </Button>
                  )}
                  {p.status === "draft" && (
                    <Button size="sm" variant="secondary" className="h-7 text-[12px]" onClick={() => dispatch({ type: "post.setStatus", postId: p.id, status: "scheduled" })}>
                      Schedule (simulated)
                    </Button>
                  )}
                  {p.status === "scheduled" && (
                    <Button size="sm" variant="ghost" className="h-7 text-[12px]" onClick={() => dispatch({ type: "post.setStatus", postId: p.id, status: "draft" })}>
                      Unschedule
                    </Button>
                  )}
                </div>
              )}
            </div>
          </Card>
        ))}
      </div>
    </div>
  );
}

function Website() {
  const { scoped, dispatch, now } = useAlfred();
  const pages = scoped.websitePages;
  const changes = scoped.websiteChanges;
  return (
    <div className="space-y-5">
      <Card>
        <CardHeader title="Website pages" description="Mock panel for londonvd.com: traffic is demo data, and the real site is never accessed or changed" icon={<Globe />} action={<DemoBadge />} />
        <div className="scroll-thin overflow-x-auto border-t border-line">
          <table className="w-full min-w-[640px] text-left text-[13px]">
            <thead className="text-[11.5px] text-muted">
              <tr className="border-b border-line">
                <th className="px-5 py-2 font-medium">Page</th>
                <th className="px-3 py-2 text-right font-medium">Visitors (30d)</th>
                <th className="px-3 py-2 text-right font-medium">Avg. time</th>
                <th className="px-3 py-2 text-right font-medium">Bounce</th>
                <th className="px-3 py-2 text-right font-medium">Enquiries</th>
                <th className="px-5 py-2 font-medium">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {pages.map((p) => (
                <tr key={p.id}>
                  <td className="px-5 py-2.5">
                    <p className="font-medium text-fg">{p.title}</p>
                    <p className="text-[11.5px] text-muted">
                      {p.path} · updated {fmtRelative(`${p.lastUpdated}T12:00:00`, now)}
                    </p>
                    {p.suggestion && <p className="mt-1 max-w-md text-[12px] text-fg-2">💡 {p.suggestion}</p>}
                  </td>
                  <td className="px-3 py-2.5 text-right tabular-nums">{fmtNumber(p.visitors30d)}</td>
                  <td className="px-3 py-2.5 text-right tabular-nums">
                    {Math.floor(p.avgTimeSec / 60)}:{String(p.avgTimeSec % 60).padStart(2, "0")}
                  </td>
                  <td className="px-3 py-2.5 text-right tabular-nums">{p.bounceRate}%</td>
                  <td className="px-3 py-2.5 text-right tabular-nums">{p.enquiries30d}</td>
                  <td className="px-5 py-2.5">{p.health === "good" ? <Badge tone="good">Good</Badge> : <Badge tone="warning">Needs attention</Badge>}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>
      <div className="grid gap-5 lg:grid-cols-2">
        {changes.map((c) => (
          <Card key={c.id}>
            <CardHeader
              title={c.title}
              description={`Prepared by Alfred · ${fmtRelative(c.createdAt, now)}`}
              icon={<Sparkles />}
              action={
                <Badge tone={c.status === "published" ? "good" : c.status === "pending_approval" ? "warning" : c.status === "rejected" ? "critical" : "neutral"}>
                  {c.status === "pending_approval" ? "Awaiting approval" : c.status === "published" ? "Published (simulated)" : c.status}
                </Badge>
              }
            />
            <div className="space-y-3 px-5 pb-5 text-[13px]">
              <p className="leading-relaxed text-fg-2">{c.rationale}</p>
              <div className="grid gap-3 sm:grid-cols-2">
                <div className="rounded-xl border border-line bg-surface-2/40 p-3">
                  <p className="mb-1 text-[11px] font-semibold text-muted uppercase">Before</p>
                  <ul className="space-y-0.5 text-fg-2">{c.before.map((b) => <li key={b}>• {b}</li>)}</ul>
                </div>
                <div className="rounded-xl border border-accent/30 bg-accent-soft/40 p-3">
                  <p className="mb-1 text-[11px] font-semibold text-muted uppercase">After</p>
                  <ul className="space-y-0.5 text-fg">{c.after.map((b) => <li key={b}>• {b}</li>)}</ul>
                </div>
              </div>
              {c.status === "draft" && (
                <Button size="sm" variant="primary" onClick={() => dispatch({ type: "website.requestPublish", changeId: c.id })}>
                  <Send /> Send for approval
                </Button>
              )}
              {c.status === "pending_approval" && (
                <Button size="sm" variant="secondary" asChild>
                  <Link href="/approvals">Review in Approvals</Link>
                </Button>
              )}
              {c.status === "published" && <p className="text-[12px] text-muted">Recorded as published {c.publishedAt ? fmtRelative(c.publishedAt, now) : ""}. Simulated: the real website was not changed.</p>}
            </div>
          </Card>
        ))}
      </div>
    </div>
  );
}

function Bookings({ project }: { project: Project }) {
  const { scoped, now } = useAlfred();
  const booked = scoped.enquiries.filter((e) => e.shootDate && (e.stage === "booked" || e.stage === "shot")).sort((a, b) => a.shootDate!.localeCompare(b.shootDate!));
  return (
    <div className="grid gap-5 lg:grid-cols-2">
      <EventsSection project={project} title="Upcoming photoshoots & edits" days={30} />
      <Card>
        <CardHeader title="Booked clients" icon={<Camera />} />
        <div className="divide-y divide-line border-t border-line">
          {booked.map((e) => (
            <div key={e.id} className="flex items-center gap-3 px-5 py-3">
              <div className="min-w-0 flex-1">
                <p className="text-[13.5px] font-medium text-fg">{e.clientName}</p>
                <p className="flex items-center gap-1 text-[12px] text-muted">
                  <MapPin className="size-3" /> {e.location ?? "Location TBC"} · {e.package}
                </p>
              </div>
              <div className="text-right">
                <p className="text-[12.5px] text-fg">{fmtDay(e.shootDate!, now)}</p>
                <p className="text-[11.5px] text-muted">{fmtTime(e.shootDate!)}</p>
              </div>
            </div>
          ))}
          {!booked.length && <EmptyState title="No booked shoots" />}
        </div>
      </Card>
    </div>
  );
}

export function PhotographyWorkspace({ project }: { project: Project }) {
  return (
    <Tabs defaultValue="analytics" className="space-y-5">
      <TabsList>
        <TabsTrigger value="analytics">Analytics</TabsTrigger>
        <TabsTrigger value="clients">Clients</TabsTrigger>
        <TabsTrigger value="bookings">Bookings</TabsTrigger>
        <TabsTrigger value="content">Content planner</TabsTrigger>
        <TabsTrigger value="website">Website</TabsTrigger>
        <TabsTrigger value="tasks">Tasks</TabsTrigger>
      </TabsList>
      <TabsContent value="analytics">
        <Analytics />
      </TabsContent>
      <TabsContent value="clients">
        <Pipeline />
      </TabsContent>
      <TabsContent value="bookings">
        <Bookings project={project} />
      </TabsContent>
      <TabsContent value="content">
        <ContentPlanner />
      </TabsContent>
      <TabsContent value="website">
        <Website />
      </TabsContent>
      <TabsContent value="tasks">
        <TasksSection project={project} />
      </TabsContent>
    </Tabs>
  );
}
