/**
 * Privacy scoping.
 *
 * When professional work is switched off (globally or per project), that data
 * is removed from the state *before* any dashboard summary or assistant query
 * sees it. This is real exclusion, not just hiding things in the UI.
 * Archived projects are excluded the same way.
 */
import type { AlfredState, ID, Project, Settings } from "./types";

export function isProjectIncluded(settings: Settings, project: Project): boolean {
  if (project.status === "archived") return false;
  if (!project.professional) return true;
  if (!settings.includeProfessional) return false;
  return settings.projectAccess[project.id] !== false;
}

/** Professional projects currently switched off by the privacy settings. */
export function excludedByPrivacy(state: AlfredState): Project[] {
  return state.projects.filter((p) => p.status === "active" && p.professional && !isProjectIncluded(state.settings, p));
}

export function includedProjectIds(state: AlfredState): Set<ID> {
  return new Set(state.projects.filter((p) => isProjectIncluded(state.settings, p)).map((p) => p.id));
}

/** Returns a copy of the state containing only records from included projects. */
export function scopeState(state: AlfredState): AlfredState {
  const ids = includedProjectIds(state);
  const keep = <T extends { projectId?: ID }>(items: T[]) => items.filter((i) => !i.projectId || ids.has(i.projectId));
  return {
    ...state,
    projects: state.projects.filter((p) => ids.has(p.id)),
    tasks: keep(state.tasks),
    events: keep(state.events),
    messages: keep(state.messages),
    contacts: state.contacts.filter((c) => c.projectIds.some((id) => ids.has(id))),
    notifications: keep(state.notifications),
    activity: keep(state.activity),
    approvals: keep(state.approvals),
    milestones: keep(state.milestones),
    documents: keep(state.documents),
    risks: keep(state.risks),
    notes: keep(state.notes),
    checklist: keep(state.checklist),
    properties: keep(state.properties),
    bookings: keep(state.bookings),
    metrics: ids.has("lvd") ? state.metrics : [],
    enquiries: keep(state.enquiries),
    posts: keep(state.posts),
    websitePages: keep(state.websitePages),
    websiteChanges: keep(state.websiteChanges),
  };
}
