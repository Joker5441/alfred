"use client";

import { ActivityCard, AttentionCard, BriefingCard, ProjectsCard, TodaySchedule, TodoCard } from "@/components/dashboard/cards";
import { DashboardHero } from "@/components/dashboard/hero";
import { LvdBanner } from "@/components/dashboard/lvd-banner";

/** Home: Alfred's command centre. */
export default function HomePage() {
  return (
    <div className="mx-auto max-w-[1400px] space-y-6 @container">
      <DashboardHero />
      <LvdBanner />
      <div className="grid gap-6 @5xl:grid-cols-[minmax(0,1fr)_360px]">
        <div className="min-w-0 space-y-6 @container">
          <BriefingCard />
          <div className="grid gap-6 @2xl:grid-cols-2">
            <TodaySchedule />
            <TodoCard />
          </div>
        </div>
        <div className="min-w-0 space-y-6">
          <AttentionCard />
          <ProjectsCard />
          <ActivityCard />
        </div>
      </div>
    </div>
  );
}
