"use client";

import { ActivityCard, AttentionCard, BriefingCard, ProjectsCard, TodaySchedule, TodoCard } from "@/components/dashboard/cards";
import { DashboardHero } from "@/components/dashboard/hero";
import { LvdBanner } from "@/components/dashboard/lvd-banner";
import { MinimalHome } from "@/components/minimal/home";
import { useAlfred } from "@/store/alfred-store";

/** Home: the minimal greeting-and-voice view, or the classic dashboard (Settings → Layout). */
export default function HomePage() {
  const { state } = useAlfred();
  if (state.settings.uiStyle === "minimal") return <MinimalHome />;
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
