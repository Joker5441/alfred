/**
 * Fictional professional workspaces (HMRC and the UK Nuclear Agency placeholder).
 * Ordinary business-analysis content only: no real, sensitive or classified data.
 * Work meetings are placed on working days, so weekends stay free of them.
 */
import type { AlfredState } from "@/core/types";
import { event, message, notification, ref, task } from "./builders";
import type { SeedContext } from "./context";

type Fragment = Partial<Pick<AlfredState, "tasks" | "events" | "messages" | "notifications" | "milestones" | "documents" | "risks">>;

export function seedHmrc(c: SeedContext): Fragment {
  const P = "hmrc";
  const from = (name: string, local: string, contactId: string) => ({ name, address: `${local}@hmrc-programme.example`, contactId });
  const tomMailAt = c.isWeekend ? c.wat(-1, "16:05") : c.at(0, "07:41");

  const standups = [-2, -1, 0, 1, 2, 3, 4].map((n) =>
    event(`ev-hmrc-standup-${n + 2}`, P, "HMRC daily stand-up", "meeting", c.wat(n, "09:30"), c.wat(n, "09:45"), {
      location: "Microsoft Teams (demo link)",
      description: "Quick sync with the Alpha squad: yesterday, today, blockers.",
      attendeeIds: ["c-priya", "c-grace", "c-daniel", "c-leah"],
    }),
  );

  return {
    milestones: [
      { id: "ms-hmrc-1", projectId: P, title: "Discovery complete", dueDate: c.d(-70), status: "done", completedAt: c.d(-71), order: 1 },
      { id: "ms-hmrc-2", projectId: P, title: "Current-state process maps signed off", dueDate: c.d(-28), status: "done", completedAt: c.d(-29), order: 2 },
      { id: "ms-hmrc-3", projectId: P, title: "Requirements baseline v1.0", description: "Agree and baseline the requirements catalogue with the Product Owner.", dueDate: c.wd(4), status: "in_progress", order: 3 },
      { id: "ms-hmrc-4", projectId: P, title: "Pilot: scanning & triage at Site A", dueDate: c.d(30), status: "upcoming", order: 4 },
      { id: "ms-hmrc-5", projectId: P, title: "Alpha assessment", dueDate: c.d(56), status: "upcoming", order: 5 },
      { id: "ms-hmrc-6", projectId: P, title: "Private beta go / no-go", dueDate: c.d(95), status: "upcoming", order: 6 },
    ],
    events: [
      ...standups,
      event("ev-hmrc-review", P, "Requirements review with Operations", "meeting", c.wat(0, "14:00"), c.wat(0, "15:00"), {
        location: "Microsoft Teams (demo link)",
        description: "Walk Operations through requirements catalogue v0.9 and agree the three open decisions (REQ-041, REQ-057, REQ-063).",
        attendeeIds: ["c-tom", "c-grace", "c-priya"],
        links: [ref("task", "t-hmrc-slides"), ref("message", "msg-hmrc-grace")],
      }),
      event("ev-hmrc-1to1", P, "1:1 with Priya", "meeting", c.wat(1, "16:00"), c.wat(1, "16:30"), { attendeeIds: ["c-priya"] }),
      event("ev-hmrc-steerco", P, "Programme steering group", "meeting", c.wat(2, "10:00"), c.wat(2, "11:00"), {
        description: "Monthly steering group. Shalin presents the BA section: current state, key requirement decisions and pilot scope.",
        attendeeIds: ["c-priya", "c-tom", "c-daniel"],
        links: [ref("task", "t-hmrc-steerco")],
      }),
      event("ev-hmrc-showtell", P, "Alpha show & tell", "meeting", c.wat(7, "15:00"), c.wat(7, "16:00"), { attendeeIds: ["c-leah", "c-grace"] }),
      event("ev-hmrc-workshop", P, "Triage workshop", "meeting", c.wat(-2, "10:00"), c.wat(-2, "12:00"), { attendeeIds: ["c-tom", "c-leah"] }),
    ],
    tasks: [
      task(c, "t-hmrc-slides", P, "Prepare slides for the requirements review", "urgent", c.wd(0), {
        status: "in_progress",
        tags: ["meeting-prep"],
        notes: "Cover the three open decisions from Grace's comments, the scanning volumes picture and next steps to baseline.",
        links: [ref("event", "ev-hmrc-review"), ref("document", "doc-hmrc-slides")],
      }),
      task(c, "t-hmrc-catalogue", P, "Work through Grace's comments on requirements v0.9", "high", c.wd(1), {
        links: [ref("message", "msg-hmrc-grace"), ref("document", "doc-hmrc-reqs")],
      }),
      task(c, "t-hmrc-volumes", P, "Follow up with Tom on scanning volume data", "high", c.wd(-1), {
        status: "waiting",
        links: [ref("contact", "c-tom"), ref("message", "msg-hmrc-tom")],
      }),
      task(c, "t-hmrc-steerco", P, "Draft the BA section of the steering group pack", "high", c.wd(1), {
        links: [ref("message", "msg-hmrc-priya"), ref("document", "doc-hmrc-steerco")],
      }),
      task(c, "t-hmrc-processmap", P, "Update the to-be process map for misrouted post", "medium", c.wd(3)),
      task(c, "t-hmrc-stories", P, "Draft user stories for exception handling", "medium", c.wd(5)),
      task(c, "t-hmrc-room", P, "Book a room for the Alpha show & tell", "low", c.wd(6)),
      task(c, "t-hmrc-notes", P, "Circulate notes from the triage workshop", "medium", c.d(-1), { status: "done", completedAt: c.at(-1, "15:02") }),
      task(c, "t-hmrc-raid", P, "Update the RAID log", "low", c.d(-2), { status: "done", completedAt: c.at(-2, "17:10") }),
    ],
    messages: [
      message(
        "msg-hmrc-grace",
        P,
        "email",
        from("Grace Adeyemi", "grace.adeyemi", "c-grace"),
        "Comments on requirements catalogue v0.9",
        "Hi Shalin,\n\nI've added 23 comments to the v0.9 catalogue. Most are small wording changes, but three need a decision before we baseline:\n\n1. REQ-041: should misrouted post go back to the scanning queue, or straight to the right team?\n2. REQ-057: retention period for scanned images (we've seen both 6 and 7 years quoted).\n3. REQ-063: do handwritten envelopes go through OCR at all in the pilot?\n\nCould we cover these at the requirements review? Happy to grab 15 minutes beforehand if useful.\n\nThanks,\nGrace",
        c.at(-1, "17:42"),
        {
          important: true,
          links: [ref("task", "t-hmrc-catalogue"), ref("event", "ev-hmrc-review")],
          suggestedReply:
            "Hi Grace,\n\nThanks, really helpful. I'll put REQ-041, 057 and 063 at the top of the requirements review agenda with options for each, and I'll work through the smaller wording changes before then.\n\nA 15-minute pre-chat would be great. Does 13:30 work?\n\nBest,\nShalin",
        },
      ),
      message(
        "msg-hmrc-tom",
        P,
        "email",
        from("Tom Whitfield", "tom.whitfield", "c-tom"),
        "Re: Scanning volumes",
        "Morning Shalin,\n\nApologies for the delay: the September volume figures are still with the MI team. I've chased and expect them in the next couple of days. In the meantime, the August numbers are on the shared drive (Volumes_Aug_v2.xlsx).\n\nTom",
        tomMailAt,
        { status: "unread", links: [ref("task", "t-hmrc-volumes")], suggestedReply: "Thanks Tom, the August figures will do for the review. I'll flag September as pending. Shalin" },
      ),
      message(
        "msg-hmrc-priya",
        P,
        "email",
        from("Priya Shah", "priya.shah", "c-priya"),
        "Steering group pack: BA section",
        "Hi Shalin,\n\nCould you pull together the BA section for the steering group pack: a current-state summary, the top five requirement decisions and the pilot scope? A draft ahead of the meeting would give me time to review.\n\nThanks,\nPriya",
        c.wat(-1, "11:20"),
        { links: [ref("task", "t-hmrc-steerco")] },
      ),
      message(
        "msg-hmrc-daniel",
        P,
        "email",
        from("Daniel Hughes", "daniel.hughes", "c-daniel"),
        "Options for automatic document classification",
        "Shalin,\n\nAs discussed, three options for classifying scanned post:\n\nA) Supplier OCR plus business rules: quickest, least flexible.\nB) A machine-learning classification service: best accuracy, needs training data.\nC) Manual triage with assisted tagging: lowest risk for the pilot.\n\nI'd suggest C for the pilot and B for beta. Can we capture this as a decision in the catalogue?\n\nDaniel",
        c.at(-3, "10:05"),
      ),
    ],
    documents: [
      { id: "doc-hmrc-asis", projectId: P, title: "Current-state process maps: inbound post", kind: "deliverable", format: "vsdx", status: "approved", owner: "Shalin", version: "1.2", updatedAt: c.at(-29, "16:00") },
      { id: "doc-hmrc-reqs", projectId: P, title: "Requirements catalogue v0.9", kind: "deliverable", format: "xlsx", status: "in_review", owner: "Shalin", version: "0.9", updatedAt: c.at(-1, "17:42"), dueDate: c.wd(4) },
      { id: "doc-hmrc-slides", projectId: P, title: "Requirements review: slides", kind: "deliverable", format: "pptx", status: "draft", owner: "Shalin", updatedAt: c.at(-1, "18:30"), dueDate: c.wd(0) },
      { id: "doc-hmrc-steerco", projectId: P, title: "Steering group pack: BA section", kind: "deliverable", format: "pptx", status: "not_started", owner: "Shalin", updatedAt: c.at(-1, "11:20"), dueDate: c.wd(1) },
      { id: "doc-hmrc-classification", projectId: P, title: "Data classification matrix", kind: "deliverable", format: "xlsx", status: "draft", owner: "Raj Malhotra", updatedAt: c.at(-5, "12:00") },
      { id: "doc-hmrc-benefits", projectId: P, title: "Benefits realisation model", kind: "deliverable", format: "xlsx", status: "not_started", owner: "Shalin", updatedAt: c.at(-20, "12:00") },
      { id: "doc-hmrc-tor", projectId: P, title: "Programme terms of reference", kind: "reference", format: "pdf", status: "approved", owner: "Priya Shah", updatedAt: c.at(-110, "12:00") },
    ],
    risks: [
      { id: "rk-hmrc-1", projectId: P, type: "risk", title: "Scanning supplier capacity during peak season", description: "Peak volumes in January may exceed the supplier's contracted capacity.", impact: "high", likelihood: "medium", owner: "Tom Whitfield", status: "mitigating", mitigation: "Model peak volumes; agree a surge plan with the supplier.", raisedAt: c.d(-40) },
      { id: "rk-hmrc-2", projectId: P, type: "issue", title: "Sample post data delayed by access approvals", description: "Real sample data for classification testing is waiting on data-access approval.", impact: "medium", owner: "Raj Malhotra", status: "open", mitigation: "Using synthetic samples in the meantime; escalated to the programme board.", raisedAt: c.d(-12) },
      { id: "rk-hmrc-3", projectId: P, type: "risk", title: "Caseworker adoption: change fatigue", description: "Several teams are absorbing other changes this year.", impact: "medium", likelihood: "high", owner: "Leah Morgan", status: "mitigating", mitigation: "Early show & tells and a champions network.", raisedAt: c.d(-30) },
      { id: "rk-hmrc-4", projectId: P, type: "dependency", title: "Identity & access platform upgrade", description: "Routing to caseworker queues depends on the access platform upgrade planned for next quarter.", impact: "medium", owner: "Daniel Hughes", status: "open", raisedAt: c.d(-25) },
    ],
    notifications: [
      notification(
        "nt-hmrc-slides",
        P,
        "deadline",
        c.isWeekend ? "attention" : "urgent",
        "Requirements review slides are still in draft",
        "The review with Operations needs the three open decisions from Grace's comments.",
        c.at(0, "06:00"),
        [ref("task", "t-hmrc-slides"), ref("event", "ev-hmrc-review")],
      ),
      notification(
        "nt-hmrc-tom",
        P,
        "email",
        "info",
        "New email from Tom Whitfield",
        "September scanning volumes are delayed; August figures are on the shared drive.",
        tomMailAt,
        [ref("message", "msg-hmrc-tom"), ref("task", "t-hmrc-volumes")],
        ["review", "draft_reply", "resolve"],
      ),
    ],
  };
}

export function seedNuclear(c: SeedContext): Fragment {
  const P = "nuclear";
  const from = (name: string, local: string, contactId: string) => ({ name, address: `${local}@ukna-programme.example`, contactId });
  const claireAt = c.isWeekend ? c.wat(-1, "08:05") : c.at(0, "08:05");
  return {
    milestones: [
      { id: "ms-nuc-1", projectId: P, title: "Project initiation document approved", dueDate: c.d(-45), status: "done", completedAt: c.d(-46), order: 1 },
      { id: "ms-nuc-2", projectId: P, title: "As-is process workshops (3 teams)", dueDate: c.d(-12), status: "done", completedAt: c.d(-12), order: 2 },
      { id: "ms-nuc-3", projectId: P, title: "Pain-point analysis report", description: "At risk: finance system reports are still waiting on IT approval.", dueDate: c.wd(3), status: "at_risk", order: 3 },
      { id: "ms-nuc-4", projectId: P, title: "To-be process design", dueDate: c.d(24), status: "upcoming", order: 4 },
      { id: "ms-nuc-5", projectId: P, title: "Business case for workflow tooling", dueDate: c.d(40), status: "upcoming", order: 5 },
      { id: "ms-nuc-6", projectId: P, title: "Implementation roadmap sign-off", dueDate: c.d(65), status: "upcoming", order: 6 },
    ],
    events: [
      event("ev-nuc-review", P, "Procure-to-pay process review", "meeting", c.wat(1, "11:00"), c.wat(1, "12:00"), {
        location: "Meeting room 2B / Teams (demo)",
        description: "Review the consolidated pain points with Procurement and Finance, and agree the top three to quantify.",
        attendeeIds: ["c-marcus", "c-aisha", "c-helen"],
        links: [ref("task", "t-nuc-agenda")],
      }),
      event("ev-nuc-pmo", P, "Weekly status call with PMO", "call", c.wat(1, "09:00"), c.wat(1, "09:25"), { attendeeIds: ["c-claire"] }),
      event("ev-nuc-onboarding", P, "Supplier onboarding walkthrough", "meeting", c.wat(3, "13:00"), c.wat(3, "14:00"), { attendeeIds: ["c-marcus"] }),
      event("ev-nuc-steering", P, "Steering call", "call", c.wat(-2, "15:00"), c.wat(-2, "15:30"), { attendeeIds: ["c-helen"] }),
    ],
    tasks: [
      task(c, "t-nuc-agenda", P, "Prepare the agenda for the process review", "high", c.wd(1), { links: [ref("event", "ev-nuc-review")], tags: ["meeting-prep"] }),
      task(c, "t-nuc-painlog", P, "Consolidate workshop outputs into the pain-point log", "high", c.wd(1), { status: "in_progress", links: [ref("document", "doc-nuc-painlog")] }),
      task(c, "t-nuc-finance", P, "Send follow-up questions to the Finance team", "medium", c.wd(1), { links: [ref("contact", "c-aisha")] }),
      task(c, "t-nuc-matrix", P, "Reconcile the two versions of the approval matrix", "high", c.wd(2), { links: [ref("risk", "rk-nuc-4"), ref("message", "msg-nuc-marcus")] }),
      task(c, "t-nuc-status", P, "Submit the weekly status report to the PMO", "medium", c.wd(2), { links: [ref("message", "msg-nuc-claire")] }),
      task(c, "t-nuc-raci", P, "Draft a RACI for supplier onboarding", "medium", c.wd(4)),
      task(c, "t-nuc-actionlog", P, "Update the action log after the steering call", "low", c.wd(-2), { status: "done", completedAt: c.wat(-2, "16:10") }),
    ],
    messages: [
      message(
        "msg-nuc-helen",
        P,
        "email",
        from("Helen Carter", "helen.carter", "c-helen"),
        "Pain-point report: structure looks good",
        "Hi Shalin,\n\nThe structure works. Could you lead with the three biggest delays (approval routing, duplicate data entry and supplier set-up) and quantify them where you can? Rough estimates are fine at this stage.\n\nHelen",
        c.wat(-1, "15:10"),
        { important: true, links: [ref("task", "t-nuc-painlog")] },
      ),
      message(
        "msg-nuc-marcus",
        P,
        "email",
        from("Marcus Bell", "marcus.bell", "c-marcus"),
        "Supplier onboarding forms: current versions",
        "Shalin,\n\nAttached are the onboarding forms we found. There are four versions in circulation, and two different approval matrices (v3 and v4). Worth a look before the walkthrough.\n\nMarcus",
        c.at(-2, "13:45"),
        { links: [ref("task", "t-nuc-matrix")] },
      ),
      message(
        "msg-nuc-claire",
        P,
        "email",
        from("Claire Dunmore", "claire.dunmore", "c-claire"),
        "Reminder: weekly status report",
        "Hi all,\n\nFriendly reminder that weekly status reports are due to the PMO by end of the week. Please use the updated template.\n\nThanks,\nClaire",
        claireAt,
        { status: "unread", links: [ref("task", "t-nuc-status")] },
      ),
    ],
    documents: [
      { id: "doc-nuc-pid", projectId: P, title: "Project initiation document", kind: "deliverable", format: "docx", status: "approved", version: "1.2", owner: "Shalin", updatedAt: c.at(-46, "12:00") },
      { id: "doc-nuc-asis", projectId: P, title: "As-is process maps: procure-to-pay", kind: "deliverable", format: "vsdx", status: "approved", owner: "Shalin", updatedAt: c.at(-12, "17:00") },
      { id: "doc-nuc-painlog", projectId: P, title: "Pain-point log (working)", kind: "deliverable", format: "xlsx", status: "draft", owner: "Shalin", updatedAt: c.at(-1, "16:30"), dueDate: c.wd(3) },
      { id: "doc-nuc-stakeholders", projectId: P, title: "Stakeholder map", kind: "reference", format: "pptx", status: "approved", owner: "Shalin", updatedAt: c.at(-40, "12:00") },
      { id: "doc-nuc-matrix", projectId: P, title: "Approval matrix: v3 vs v4 comparison", kind: "report", format: "xlsx", status: "in_review", owner: "Marcus Bell", updatedAt: c.at(-2, "13:45") },
      { id: "doc-nuc-template", projectId: P, title: "Weekly status report template", kind: "template", format: "docx", status: "approved", owner: "Claire Dunmore", updatedAt: c.at(-9, "12:00") },
    ],
    risks: [
      { id: "rk-nuc-1", projectId: P, type: "dependency", title: "Access to finance system reports", description: "Quantifying delays needs finance reports; access is pending IT approval.", impact: "high", owner: "Owen Price", status: "open", mitigation: "Using sample exports from Aisha until access is granted.", raisedAt: c.d(-10) },
      { id: "rk-nuc-2", projectId: P, type: "risk", title: "Low workshop attendance from site teams", description: "Two site teams sent one person each instead of three.", impact: "medium", likelihood: "medium", owner: "Helen Carter", status: "mitigating", mitigation: "Follow-up interviews booked.", raisedAt: c.d(-15) },
      { id: "rk-nuc-3", projectId: P, type: "risk", title: "Scope creep into records management", description: "Stakeholders keep raising records-management issues outside scope.", impact: "medium", likelihood: "high", owner: "Shalin", status: "open", mitigation: "Park in a separate backlog; raise at steering.", raisedAt: c.d(-8) },
      { id: "rk-nuc-4", projectId: P, type: "issue", title: "Two conflicting approval matrices in circulation", description: "Versions 3 and 4 give different approval limits.", impact: "high", owner: "Marcus Bell", status: "open", raisedAt: c.d(-2) },
    ],
    notifications: [
      notification(
        "nt-nuc-status",
        P,
        "deadline",
        "attention",
        "Weekly status report due to the PMO",
        "Claire sent a reminder; the report uses the updated template.",
        claireAt,
        [ref("task", "t-nuc-status"), ref("message", "msg-nuc-claire")],
      ),
    ],
  };
}
