"use client";

import { ArrowUpRight } from "lucide-react";
import Link from "next/link";
import * as React from "react";
import { AreaTrend } from "@/components/shared/charts";
import { ProjectIcon } from "@/components/shared/project-bits";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/overlays";
import { Card, DemoBadge, StatTile } from "@/components/ui/primitives";
import { fmtDate, fmtNumber, fmtPercent } from "@/core/format";
import { lvdKpis, projectById } from "@/core/queries";
import { useAlfred } from "@/store/alfred-store";

type Metric = "followers" | "engagementRate" | "websiteVisitors";

const METRICS: Record<Metric, { label: string; format: (v: number) => string; unit?: string }> = {
  followers: { label: "Followers", format: (v) => fmtNumber(v) },
  engagementRate: { label: "Engagement", format: (v) => fmtPercent(v) },
  websiteVisitors: { label: "Website visitors", format: (v) => fmtNumber(v), unit: "per day" },
};

/** London Visual Diary at a glance: fictional analytics, clearly labelled as demo data. */
export function LvdBanner() {
  const { scoped, state, now } = useAlfred();
  const [metric, setMetric] = React.useState<Metric>("followers");
  const kpis = lvdKpis(scoped, now);
  const project = projectById(state, "lvd");
  if (!kpis || !project) return null;
  const data = scoped.metrics.slice(-30).map((m) => ({ label: fmtDate(m.date), value: m[metric] }));
  const visitorsChange = kpis.visitorsPrev30d ? ((kpis.visitors30d - kpis.visitorsPrev30d) / kpis.visitorsPrev30d) * 100 : 0;
  const engagementDelta = kpis.engagement7d - kpis.engagementPrev7d;

  return (
    <Card className="relative animate-rise overflow-hidden @container [animation-delay:60ms]">
      <div className="pointer-events-none absolute -top-20 right-0 h-56 w-96 rounded-full bg-[radial-gradient(closest-side,color-mix(in_oklab,var(--p-orange)_16%,transparent),transparent)] blur-2xl" aria-hidden />
      <div className="relative grid gap-6 p-5 @3xl:grid-cols-[minmax(0,1fr)_minmax(0,1.15fr)]">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2.5">
            <ProjectIcon project={project} />
            <div className="min-w-0">
              <Link href="/projects/lvd" className="group inline-flex items-center gap-1 text-[15px] font-semibold tracking-tight text-fg">
                London Visual Diary <ArrowUpRight className="size-4 text-muted transition group-hover:text-fg" />
              </Link>
              <p className="text-[12px] text-muted">Instagram & website performance</p>
            </div>
            <DemoBadge className="ml-auto" label="Demo analytics" />
          </div>
          <div className="mt-5 grid grid-cols-2 gap-x-6 gap-y-5">
            <StatTile label="Instagram followers" value={fmtNumber(kpis.followers)} delta={`+${fmtNumber(kpis.followers7d)} this week`} tone="up" />
            <StatTile label="Engagement (7 days)" value={fmtPercent(kpis.engagement7d)} delta={`${engagementDelta >= 0 ? "+" : ""}${engagementDelta.toFixed(1)} pts vs last week`} tone={engagementDelta >= 0 ? "up" : "down"} />
            <StatTile label="Website visitors (30 days)" value={fmtNumber(kpis.visitors30d)} delta={`${visitorsChange >= 0 ? "+" : ""}${visitorsChange.toFixed(0)}% vs prior 30 days`} tone={visitorsChange >= 0 ? "up" : "down"} />
            <StatTile label="Photography enquiries" value={kpis.enquiries30d} delta={`${kpis.newEnquiries} awaiting reply`} tone={kpis.newEnquiries ? "up" : "flat"} hint="30 days" />
          </div>
        </div>
        <div className="min-w-0">
          <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
            <p className="text-[12.5px] text-muted">{METRICS[metric].label} · last 30 days</p>
            <Tabs value={metric} onValueChange={(v) => setMetric(v as Metric)}>
              <TabsList className="p-0.5">
                {(Object.keys(METRICS) as Metric[]).map((m) => (
                  <TabsTrigger key={m} value={m} className="h-6 px-2 text-[12px]">
                    {METRICS[m].label}
                  </TabsTrigger>
                ))}
              </TabsList>
            </Tabs>
          </div>
          <AreaTrend data={data} color="var(--p-orange)" height={170} format={METRICS[metric].format} unit={METRICS[metric].unit} />
        </div>
      </div>
    </Card>
  );
}
