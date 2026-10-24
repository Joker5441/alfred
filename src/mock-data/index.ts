/**
 * Builds the complete fictional starting state for Alfred.
 *
 * Everything here is invented demo content. Replace or delete these files when
 * real integrations take over (see docs/HANDOVER.md → "Change the sample data").
 */
import { appConfig } from "@/config/app";
import { toISODate } from "@/core/dates";
import type { AlfredState, Settings } from "@/core/types";
import { seedAirbnb } from "./airbnb";
import { createSeedContext } from "./context";
import { seedFlatSale } from "./flat-sale";
import { seedLvd } from "./lvd";
import { seedActivity, seedApprovals, seedPersonal } from "./personal";
import { seedContacts, seedProjects } from "./projects";
import { seedHmrc, seedNuclear } from "./work";

export const DEFAULT_SETTINGS: Settings = {
  userName: appConfig.ownerName,
  addressAs: "Sir",
  assistantName: appConfig.name,
  theme: "dark",
  uiStyle: "minimal",
  includeProfessional: true,
  projectAccess: { hmrc: true, nuclear: true },
  voice: { autoSpeak: false, voiceName: "", rate: 1, engine: "natural" },
  assistantProvider: "mock",
  rollingDates: true,
};

export function buildSeedState(now: Date = new Date()): AlfredState {
  const c = createSeedContext(now);
  const state: AlfredState = {
    meta: {
      schemaVersion: appConfig.schemaVersion,
      anchorDate: toISODate(now),
      seededAt: now.toISOString(),
      scenario: appConfig.scenarioName,
    },
    settings: structuredClone(DEFAULT_SETTINGS),
    projects: seedProjects(c),
    contacts: seedContacts(),
    tasks: [],
    events: [],
    messages: [],
    notifications: [],
    activity: [],
    approvals: [],
    milestones: [],
    documents: [],
    risks: [],
    notes: [],
    checklist: [],
    properties: [],
    bookings: [],
    metrics: [],
    enquiries: [],
    posts: [],
    websitePages: [],
    websiteChanges: [],
  };

  const fragments: Partial<AlfredState>[] = [
    seedHmrc(c),
    seedNuclear(c),
    seedLvd(c),
    seedAirbnb(c),
    seedFlatSale(c),
    seedPersonal(c),
    seedApprovals(c),
    seedActivity(c),
  ];

  for (const fragment of fragments) {
    for (const [key, value] of Object.entries(fragment)) {
      if (key === "meta" || key === "settings" || !Array.isArray(value)) continue;
      const k = key as keyof AlfredState;
      (state[k] as unknown[]).push(...value);
    }
  }
  return state;
}
