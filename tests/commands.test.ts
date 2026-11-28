import { describe, expect, it } from "vitest";
import { buildBriefing } from "@/core/briefing";
import { addDaysISO, toISODate } from "@/core/dates";
import { CommandError, executeCommand } from "@/core/commands";
import { findEntity } from "@/core/queries";
import { scopeState } from "@/core/privacy";
import { buildSeedState } from "@/mock-data";
import { rollForward, withDefaultSettings } from "@/server/store";
import { harness, MONDAY } from "./helpers";

describe("seed data", () => {
  it("has no broken links between records", () => {
    const s = buildSeedState(MONDAY);
    for (const coll of ["tasks", "events", "messages", "notifications", "activity"] as const) {
      for (const record of s[coll]) {
        for (const link of record.links) expect(findEntity(s, link), `${record.id} → ${link.kind}:${link.id}`).toBeDefined();
      }
    }
  });

  it("never double-books the flat", () => {
    for (const day of [24, 25, 26, 27, 28, 29, 30]) {
      const s = buildSeedState(new Date(2026, 9, day, 9));
      const b = s.bookings.filter((x) => x.status === "confirmed").sort((x, y) => x.checkIn.localeCompare(y.checkIn));
      for (let i = 1; i < b.length; i += 1) expect(b[i].checkIn >= b[i - 1].checkOut, `${b[i - 1].id} / ${b[i].id}`).toBe(true);
    }
  });
});

describe("commands", () => {
  it("never mutates the input state", () => {
    const s = buildSeedState(MONDAY);
    const before = JSON.stringify(s);
    executeCommand(s, { type: "task.complete", taskId: "t-hmrc-slides" }, { now: MONDAY, actor: "shalin" });
    expect(JSON.stringify(s)).toBe(before);
  });

  it("completing a task resolves its notification and logs activity", () => {
    const h = harness();
    const r = h.exec({ type: "task.complete", taskId: "t-air-confirm" });
    expect(r.undo).toEqual({ type: "task.reopen", taskId: "t-air-confirm" });
    expect(h.state.notifications.find((n) => n.id === "nt-air-cleaner")?.status).toBe("resolved");
    expect(h.state.activity[0].summary).toContain("Confirm Maria");
  });

  it("a new HMRC task shows up in the dashboard briefing data", () => {
    const h = harness();
    h.exec({ type: "task.create", projectId: "hmrc", title: "Send revised agenda to Grace", priority: "urgent", dueDate: "2026-10-26" });
    const briefing = buildBriefing(scopeState(h.state), MONDAY, { userName: "Shalin" });
    expect(briefing.topTasks.map((t) => t.title)).toContain("Send revised agenda to Grace");
  });

  it("approving an approval runs its command locally", () => {
    const h = harness();
    const r = h.exec({ type: "approval.approve", approvalId: "ap-price" });
    expect(r.simulated).toBe(true);
    expect(h.state.properties[0].weekendRate).toBe(185);
    expect(h.state.approvals.find((a) => a.id === "ap-price")?.status).toBe("approved");
    expect(() => h.exec({ type: "approval.approve", approvalId: "ap-price" })).toThrow(CommandError);
  });

  it("approving a reply records a simulated send", () => {
    const h = harness();
    h.exec({ type: "approval.approve", approvalId: "ap-hannah" });
    const m = h.state.messages.find((x) => x.id === "msg-sale-hannah")!;
    expect(m.status).toBe("replied");
    expect(m.thread[0].simulated).toBe(true);
  });

  it("refuses to block dates that clash with a booking", () => {
    const h = harness();
    expect(() => h.exec({ type: "airbnb.blockDates", propertyId: "prop-larkspur", checkIn: "2026-10-26", checkOut: "2026-10-28" })).toThrow(/clash/);
  });

  it("creates a project with starter content and keeps it unique", () => {
    const h = harness();
    h.exec({ type: "project.create", name: "Garden Plan", template: "general" });
    h.exec({ type: "project.create", name: "Garden Plan", template: "general" });
    const ids = h.state.projects.filter((p) => p.name === "Garden Plan").map((p) => p.id);
    expect(ids).toEqual(["garden-plan", "garden-plan-2"]);
    expect(h.state.tasks.filter((t) => t.projectId === "garden-plan").length).toBeGreaterThan(0);
  });

  it("privacy settings remove professional data from the scoped state", () => {
    const h = harness();
    h.exec({ type: "settings.update", patch: { projectAccess: { hmrc: false } } });
    const scoped = scopeState(h.state);
    expect(scoped.tasks.some((t) => t.projectId === "hmrc")).toBe(false);
    expect(scoped.tasks.some((t) => t.projectId === "nuclear")).toBe(true);
    expect(h.state.tasks.some((t) => t.projectId === "hmrc")).toBe(true);
  });

  it("rejects invalid commands with a friendly error", () => {
    const s = buildSeedState(MONDAY);
    expect(() => executeCommand(s, { type: "task.create", projectId: "hmrc", title: "" }, { now: MONDAY, actor: "shalin" })).toThrow(CommandError);
    expect(() => executeCommand(s, { type: "nope" }, { now: MONDAY, actor: "shalin" })).toThrow(CommandError);
  });
});

describe("review fixes", () => {
  it("only resolves a notification from its own subject", () => {
    const h = harness();
    h.exec({ type: "message.markReviewed", messageId: "msg-sale-crestway" });
    expect(h.state.notifications.find((n) => n.id === "nt-sale-lpe1")?.status).toBe("open");
    h.exec({ type: "message.markReviewed", messageId: "msg-air-maria" });
    expect(h.state.notifications.find((n) => n.id === "nt-air-cleaner")?.status).toBe("open");
    h.exec({ type: "message.markReviewed", messageId: "msg-sale-hannah" });
    expect(h.state.notifications.find((n) => n.id === "nt-sale-hannah")?.status).toBe("resolved");
  });

  it("refuses to block or price dates in the past", () => {
    const h = harness();
    expect(() => h.exec({ type: "airbnb.blockDates", propertyId: "prop-larkspur", checkIn: "2026-01-05", checkOut: "2026-01-07" })).toThrow(/past/);
    expect(() => h.exec({ type: "airbnb.setPriceOverride", propertyId: "prop-larkspur", start: "2026-01-05", end: "2026-01-06", rate: 150, reason: "x" })).toThrow(/today onwards/);
  });
});

describe("layouts", () => {
  it("gives older data files the new layout setting without touching other settings", () => {
    const old = buildSeedState(MONDAY);
    old.settings.theme = "light";
    delete (old.settings as Partial<typeof old.settings>).uiStyle;
    const upgraded = withDefaultSettings(old);
    expect(upgraded.settings.uiStyle).toBe("minimal");
    expect(upgraded.settings.theme).toBe("light");
    expect(withDefaultSettings(upgraded)).toBe(upgraded);
  });

  it("switches between minimal and classic", () => {
    const h = harness();
    h.exec({ type: "settings.update", patch: { uiStyle: "classic" } });
    expect(h.state.settings.uiStyle).toBe("classic");
  });
});

describe("rolling dates", () => {
  it("moves the whole scenario forward so it stays current", () => {
    const s = buildSeedState(MONDAY);
    const rolled = rollForward(s, 3, "2026-10-29");
    const before = s.tasks.find((t) => t.id === "t-air-confirm")!.dueDate;
    const after = rolled.tasks.find((t) => t.id === "t-air-confirm")!.dueDate;
    expect(before).toBe("2026-10-26");
    expect(after).toBe("2026-10-29");
    expect(rolled.meta.anchorDate).toBe("2026-10-29");
  });
});

describe("audit fixes", () => {
  it("a one-night price override keeps the rest of an existing range (finding 3)", () => {
    const h = harness();
    const propertyId = h.state.properties[0].id;
    const d = (n: number) => addDaysISO(toISODate(MONDAY), n);
    h.exec({ type: "airbnb.setPriceOverride", propertyId, start: d(40), end: d(42), rate: 210, reason: "Conference" });
    h.exec({ type: "airbnb.setPriceOverride", propertyId, start: d(41), end: d(41), rate: 160, reason: "Midweek" });
    const overrides = h.state.properties[0].priceOverrides;
    const rateOn = (day: string) => overrides.find((o) => o.start <= day && day <= o.end)?.rate;
    expect(rateOn(d(40))).toBe(210);
    expect(rateOn(d(41))).toBe(160);
    expect(rateOn(d(42))).toBe(210);
  });

  it("setting a task to done via task.update resolves its notification (finding 6)", () => {
    const h = harness();
    h.exec({ type: "task.update", taskId: "t-air-confirm", patch: { status: "done" } });
    expect(h.state.notifications.find((n) => n.id === "nt-air-cleaner")?.status).toBe("resolved");
  });

  it("deleting a task resolves its notification (finding 11)", () => {
    const h = harness();
    h.exec({ type: "task.delete", taskId: "t-air-confirm" });
    expect(h.state.notifications.find((n) => n.id === "nt-air-cleaner")?.status).toBe("resolved");
    expect(h.state.tasks.find((t) => t.id === "t-air-confirm")).toBeUndefined();
  });
});

describe("v1.8.0 fixes", () => {
  it("reopening a completed task restores its alert (retest 7)", () => {
    const h = harness();
    h.exec({ type: "task.complete", taskId: "t-air-confirm" });
    expect(h.state.notifications.find((n) => n.id === "nt-air-cleaner")?.status).toBe("resolved");
    h.exec({ type: "task.reopen", taskId: "t-air-confirm" });
    expect(h.state.notifications.find((n) => n.id === "nt-air-cleaner")?.status).toBe("open");
  });

  it("deleting a project resolves alerts for the tasks it removes (add 5)", () => {
    const h = harness();
    const proj = h.exec({ type: "project.create", name: "Temporary", template: "general" });
    const pid = proj.ref!.id;
    h.exec({ type: "task.update", taskId: "t-air-confirm", patch: { projectId: pid } });
    h.exec({ type: "project.delete", projectId: pid });
    expect(h.state.tasks.find((t) => t.id === "t-air-confirm")).toBeUndefined();
    expect(h.state.notifications.find((n) => n.id === "nt-air-cleaner")?.status).toBe("resolved");
  });
});
