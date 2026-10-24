/** The fictional sale of Flat 7, Whitlock House. */
import type { AlfredState } from "@/core/types";
import { event, message, notification, ref, task } from "./builders";
import type { SeedContext } from "./context";

export function seedFlatSale(c: SeedContext): Partial<AlfredState> {
  const P = "flat-sale";
  const hannahCallStart = c.isWeekend ? c.at(0, "12:00") : c.at(0, "17:30");
  const hannahCallEnd = c.isWeekend ? c.at(0, "12:15") : c.at(0, "17:45");
  let order = 0;
  const item = (group: string, label: string, done: boolean, doneAt?: string) => ({
    id: `cl-${(order += 1)}`,
    projectId: P,
    group,
    label,
    done,
    doneAt,
    order,
  });
  return {
    milestones: [
      { id: "ms-sale-1", projectId: P, title: "Property listed", description: "Listed with Marlow & Finch at £475,000.", dueDate: c.d(-78), status: "done", completedAt: c.d(-78), order: 1 },
      { id: "ms-sale-2", projectId: P, title: "Offer accepted", description: "£465,000 from James & Nadia Holloway (first-time buyers, mortgage agreed in principle).", dueDate: c.d(-47), status: "done", completedAt: c.d(-47), order: 2 },
      { id: "ms-sale-3", projectId: P, title: "Solicitors instructed", description: "Brennan Clarke LLP for you; Ashworth Legal for the buyers.", dueDate: c.d(-41), status: "done", completedAt: c.d(-41), order: 3 },
      { id: "ms-sale-4", projectId: P, title: "Enquiries", description: "9 of 14 additional enquiries answered. Waiting on the leasehold pack and the FENSA certificate.", dueDate: c.d(10), status: "in_progress", order: 4 },
      { id: "ms-sale-5", projectId: P, title: "Exchange of contracts", description: "Target date, subject to enquiries being resolved.", dueDate: c.d(24), status: "upcoming", order: 5 },
      { id: "ms-sale-6", projectId: P, title: "Completion", description: "Target completion; keys handed to the agent.", dueDate: c.d(38), status: "upcoming", order: 6 },
    ],
    documents: [
      { id: "doc-sale-mos", projectId: P, title: "Memorandum of sale", kind: "legal", format: "pdf", status: "received", owner: "Marlow & Finch", updatedAt: c.at(-46, "10:00") },
      { id: "doc-sale-epc", projectId: P, title: "Energy Performance Certificate (EPC)", kind: "certificate", format: "pdf", status: "received", owner: "Shalin", updatedAt: c.at(-80, "10:00") },
      { id: "doc-sale-ta6", projectId: P, title: "TA6 Property Information Form", kind: "form", format: "pdf", status: "signed", owner: "Shalin", updatedAt: c.at(-30, "10:00") },
      { id: "doc-sale-ta7", projectId: P, title: "TA7 Leasehold Information Form", kind: "form", format: "pdf", status: "signed", owner: "Shalin", updatedAt: c.at(-30, "10:00") },
      { id: "doc-sale-ta10", projectId: P, title: "TA10 Fittings & Contents Form", kind: "form", format: "pdf", status: "signed", owner: "Shalin", updatedAt: c.at(-30, "10:00") },
      { id: "doc-sale-lpe1", projectId: P, title: "Leasehold management pack (LPE1)", kind: "legal", format: "pdf", status: "outstanding", owner: "Crestway Property Management", updatedAt: c.at(-19, "10:00"), note: "Requested 19 days ago; chased twice. Needed for 3 of the 5 open enquiries." },
      { id: "doc-sale-fensa", projectId: P, title: "FENSA certificate (2019 windows)", kind: "certificate", format: "pdf", status: "outstanding", owner: "Shalin", updatedAt: c.at(-1, "16:20"), note: "Probably in the 2019 paperwork folder, or downloadable from FENSA." },
      { id: "doc-sale-replies1", projectId: P, title: "Replies to enquiries (batch 1)", kind: "legal", format: "pdf", status: "sent", owner: "Oliver Brennan", updatedAt: c.at(-8, "10:00") },
      { id: "doc-sale-survey", projectId: P, title: "Buyers' survey summary", kind: "report", format: "pdf", status: "received", owner: "Marlow & Finch", updatedAt: c.at(0, "08:14") },
      { id: "doc-sale-contract", projectId: P, title: "Draft contract", kind: "legal", format: "pdf", status: "in_review", owner: "Ashworth Legal", updatedAt: c.at(-12, "10:00") },
      { id: "doc-sale-tr1", projectId: P, title: "Transfer deed (TR1)", kind: "legal", format: "pdf", status: "not_started", owner: "Oliver Brennan", updatedAt: c.at(-12, "10:00") },
    ],
    checklist: [
      item("Marketing", "Instruct estate agent", true, c.at(-80, "10:00")),
      item("Marketing", "Book the EPC", true, c.at(-80, "10:00")),
      item("Marketing", "Photos and floorplan", true, c.at(-79, "10:00")),
      item("Offer", "Accept offer", true, c.at(-47, "10:00")),
      item("Offer", "Memorandum of sale issued", true, c.at(-46, "10:00")),
      item("Legal", "Instruct solicitor", true, c.at(-41, "10:00")),
      item("Legal", "ID and anti-money-laundering checks", true, c.at(-39, "10:00")),
      item("Legal", "Complete TA6, TA7 and TA10 forms", true, c.at(-30, "10:00")),
      item("Legal", "Supply the leasehold management pack", false),
      item("Legal", "Provide the FENSA certificate", false),
      item("Legal", "Answer additional enquiries (5 left)", false),
      item("Exchange & completion", "Agree a completion date", false),
      item("Exchange & completion", "Sign the contract and TR1", false),
      item("Exchange & completion", "Book removals", false),
      item("Exchange & completion", "Arrange final meter readings", false),
      item("Exchange & completion", "Hand the keys to the agent", false),
    ],
    tasks: [
      task(c, "t-sale-crestway", P, "Chase Crestway for the leasehold management pack", "high", c.d(-1), {
        notes: "Reference LPE1-20931. Requested 19 days ago; promised within 10 working days.",
        links: [ref("document", "doc-sale-lpe1"), ref("contact", "c-crestway"), ref("message", "msg-sale-crestway")],
      }),
      task(c, "t-sale-survey", P, "Decide on the bathroom ventilation point from the survey", "high", c.isWeekend ? c.d(0) : c.d(1), { links: [ref("message", "msg-sale-hannah"), ref("milestone", "ms-sale-4")] }),
      task(c, "t-sale-fensa", P, "Find the FENSA certificate for the 2019 windows", "high", c.d(1), { links: [ref("document", "doc-sale-fensa"), ref("message", "msg-sale-oliver")] }),
      task(c, "t-sale-replies", P, "Review and sign replies to enquiries (batch 2)", "medium", c.d(3), { links: [ref("milestone", "ms-sale-4")] }),
      task(c, "t-sale-removals", P, "Get two removals quotes for completion week", "low", c.d(20)),
      task(c, "t-sale-forms", P, "Return the signed TA6, TA7 and TA10 forms", "medium", c.d(-30), { status: "done", completedAt: c.at(-30, "10:00") }),
    ],
    events: [
      event("ev-sale-hannah", P, "Call with Hannah Reid (estate agent)", "call", hannahCallStart, hannahCallEnd, {
        description: "Agree how to respond to the survey point and check the exchange timeline.",
        attendeeIds: ["c-hannah"],
        links: [ref("message", "msg-sale-hannah")],
      }),
      event("ev-sale-exchange", P, "Target: exchange of contracts", "deadline", c.at(24, "09:00"), c.at(24, "09:30"), { allDay: true, links: [ref("milestone", "ms-sale-5")] }),
      event("ev-sale-completion", P, "Target: completion", "deadline", c.at(38, "09:00"), c.at(38, "09:30"), { allDay: true, links: [ref("milestone", "ms-sale-6")] }),
    ],
    messages: [
      message(
        "msg-sale-hannah",
        P,
        "email",
        { name: "Hannah Reid", address: "hannah.reid@marlowfinch.example", contactId: "c-hannah" },
        "Buyers' survey: bathroom ventilation",
        "Morning Shalin,\n\nThe Holloways' surveyor flagged condensation in the bathroom and recommends upgrading the extractor fan. The buyers aren't asking for a price reduction. They'd just like it sorted before completion, or a small allowance (they mentioned £400).\n\nThey're still keen to exchange as soon as the leasehold pack arrives. Let me know how you'd like to play it and I'll go back to them.\n\nBest,\nHannah\nMarlow & Finch (fictional)",
        c.at(0, "08:14"),
        {
          status: "unread",
          important: true,
          links: [ref("task", "t-sale-survey"), ref("milestone", "ms-sale-4"), ref("document", "doc-sale-survey")],
          suggestedReply:
            "Hi Hannah,\n\nThanks for this. I'm happy to have the extractor fan upgraded before completion. I'll get a quote this week and confirm a date. If timing gets tight, a £400 allowance is fine as a fallback.\n\nCould you let the Holloways know?\n\nThanks,\nShalin",
        },
      ),
      message(
        "msg-sale-oliver",
        P,
        "email",
        { name: "Oliver Brennan", address: "oliver.brennan@brennanclarke.example", contactId: "c-oliver" },
        "Additional enquiries from the buyer's solicitor",
        "Dear Shalin,\n\nWe've received 14 additional enquiries from Ashworth Legal and have answered 9 from the file. The remaining 5 need input from you or the managing agent:\n\n• FENSA certificate for the replacement windows (2019)\n• Service-charge budget for the current year (in the LPE1 pack)\n• Any planned major works (LPE1 pack)\n• Confirmation that no structural alterations were made to the bathroom\n• Ground rent receipts for the last three years (LPE1 pack)\n\nThe leasehold pack from Crestway is now the main hold-up. Could you chase them as well? We'll push from our side too.\n\nKind regards,\nOliver Brennan\nBrennan Clarke LLP (fictional)",
        c.at(-1, "16:20"),
        { important: true, links: [ref("milestone", "ms-sale-4"), ref("task", "t-sale-crestway"), ref("task", "t-sale-fensa")] },
      ),
      message(
        "msg-sale-crestway",
        P,
        "email",
        { name: "Crestway Property Management", address: "leasehold@crestway.example", contactId: "c-crestway" },
        "Management pack request LPE1-20931",
        "Thank you for your request for a leasehold management pack (ref LPE1-20931). Packs are normally issued within 10 working days of payment. We will email the pack to your solicitor when it is ready.\n\nCrestway Property Management (fictional)",
        c.at(-4, "11:02"),
        {
          status: "reviewed",
          links: [ref("document", "doc-sale-lpe1"), ref("task", "t-sale-crestway")],
          suggestedReply:
            "Hello,\n\nI'm following up on management pack request LPE1-20931, which was requested 19 days ago. The sale can't exchange without it. Could you confirm when it will be issued to Brennan Clarke LLP?\n\nMany thanks,\nShalin",
        },
      ),
      message(
        "msg-sale-hannah2",
        P,
        "email",
        { name: "Hannah Reid", address: "hannah.reid@marlowfinch.example", contactId: "c-hannah" },
        "Holloways keen to exchange this month",
        "Hi Shalin, quick note: the Holloways' mortgage offer is through and they're hoping to exchange within the month. The leasehold pack is the one thing everyone is waiting on. Hannah",
        c.at(-6, "12:30"),
        { status: "reviewed", links: [ref("milestone", "ms-sale-5")] },
      ),
    ],
    notifications: [
      notification(
        "nt-sale-lpe1",
        P,
        "sale",
        "urgent",
        "Flat sale held up: leasehold pack still outstanding",
        "Crestway's management pack was requested 19 days ago. Exchange can't happen until it arrives.",
        c.at(-1, "16:25"),
        [ref("document", "doc-sale-lpe1"), ref("task", "t-sale-crestway"), ref("message", "msg-sale-crestway")],
        ["review", "draft_reply", "resolve", "open_project"],
      ),
      notification(
        "nt-sale-hannah",
        P,
        "email",
        "attention",
        "New email from Hannah Reid (estate agent)",
        "The buyers' survey flagged bathroom ventilation. They'd like it fixed or a £400 allowance.",
        c.at(0, "08:14"),
        [ref("message", "msg-sale-hannah"), ref("task", "t-sale-survey")],
        ["review", "draft_reply", "resolve"],
      ),
    ],
  };
}
