/** Personal admin, ideas, plus the cross-project approvals and activity history. */
import type { AlfredState } from "@/core/types";
import { PROPERTY_ID } from "./airbnb";
import { event, ref, task } from "./builders";
import type { SeedContext } from "./context";

export function seedPersonal(c: SeedContext): Partial<AlfredState> {
  const P = "personal";
  return {
    tasks: [
      task(c, "t-per-course", P, "Claude course: finish module 1", "medium", c.d(3), { notes: "Practise by asking Claude Code to make a small change to Alfred." }),
      task(c, "t-per-gift", P, "Order a birthday present for Ravi", "medium", c.d(4)),
      task(c, "t-per-dentist", P, "Book a dentist check-up", "low", c.d(10)),
      task(c, "t-per-passport", P, "Renew passport (expires in four months)", "medium", c.d(14)),
    ],
    notes: [
      {
        id: "note-ideas",
        projectId: P,
        title: "Ideas backlog",
        body: "• Morning News: a short daily news podcast, generated each morning\n• A printed photo book of London Visual Diary's best portraits of the year\n• Automatic welcome messages for Airbnb guests\n• An expenses tracker for the side businesses",
        createdAt: c.at(-20, "21:00"),
        updatedAt: c.at(-2, "22:10"),
        pinned: true,
      },
      {
        id: "note-claude",
        projectId: P,
        title: "Learning Claude Code",
        body: "• CLAUDE.md is the project's memory: Claude reads it at the start of every session\n• An MCP server is a plug that lets Claude talk to another app (email, calendar…)\n• Ask for small changes, check them in the browser, then ask for the next one",
        createdAt: c.at(-5, "20:00"),
        updatedAt: c.at(-5, "20:00"),
      },
    ],
    events: [
      event("ev-per-dinner", P, "Dinner with Ravi & Jess", "personal", c.at(0, "19:30"), c.at(0, "21:30"), { location: "Dishoom, King's Cross (illustrative)" }),
      event("ev-per-course", P, "Claude course: live session", "personal", c.at(2, "19:00"), c.at(2, "20:00"), { location: "Online" }),
    ],
  };
}

export function seedApprovals(c: SeedContext): Pick<AlfredState, "approvals"> {
  return {
    approvals: [
      {
        id: "ap-hannah",
        projectId: "flat-sale",
        kind: "send_message",
        title: "Send reply to Hannah Reid (estate agent)",
        summary: "Confirms you'll upgrade the bathroom extractor fan before completion, with a £400 allowance as a fallback.",
        details: ["To: hannah.reid@marlowfinch.example (fictional)", "Drafted by Alfred from Hannah's email this morning"],
        command: {
          type: "message.sendReply",
          messageId: "msg-sale-hannah",
          body: "Hi Hannah,\n\nThanks for this. I'm happy to have the extractor fan upgraded before completion. I'll get a quote this week and confirm a date. If timing gets tight, a £400 allowance is fine as a fallback.\n\nCould you let the Holloways know?\n\nThanks,\nShalin",
        },
        status: "pending",
        requestedBy: "alfred",
        createdAt: c.at(0, "08:20"),
      },
      {
        id: "ap-price",
        projectId: "airbnb",
        kind: "change_price",
        title: "Raise the weekend rate from £175 to £185",
        summary: "Weekend nights have been almost fully booked for two months (demo data). A £10 rise adds roughly £80 a month.",
        details: ["Applies to Friday and Saturday nights", "Weekday rate stays at £145", "Changes the local demo calendar only"],
        command: { type: "airbnb.setRates", propertyId: PROPERTY_ID, weekendRate: 185 },
        status: "pending",
        requestedBy: "alfred",
        createdAt: c.at(-1, "09:30"),
      },
      {
        id: "ap-website",
        projectId: "lvd",
        kind: "publish_website",
        title: "Publish the packages page update",
        summary: "Leads with 'Portrait sessions from £150' and adds a 'Book a session' button. Simulated: the real website is never touched.",
        details: ["Page: /packages", "Prepared by Alfred from the website analytics"],
        command: { type: "website.publishChange", changeId: "wc-packages" },
        status: "pending",
        requestedBy: "alfred",
        createdAt: c.at(-1, "20:12"),
      },
      {
        id: "ap-post",
        projectId: "lvd",
        kind: "publish_post",
        title: "Schedule Instagram post: Portrait of the week",
        summary: "Schedules 'The florist of Columbia Road' for tomorrow at 19:00. Simulated: nothing is posted to Instagram.",
        details: ["Format: single photo", "Caption is ready in the content planner"],
        command: { type: "post.setStatus", postId: "post-florist", status: "scheduled" },
        status: "pending",
        requestedBy: "alfred",
        createdAt: c.at(0, "07:00"),
      },
      {
        id: "ap-old-rate",
        projectId: "airbnb",
        kind: "change_price",
        title: "Lower the weekday rate to £129",
        summary: "Suggested to fill a quiet fortnight.",
        details: [],
        command: { type: "airbnb.setRates", propertyId: PROPERTY_ID, weekdayRate: 129 },
        status: "rejected",
        requestedBy: "alfred",
        createdAt: c.at(-9, "09:00"),
        decidedAt: c.at(-8, "19:00"),
        resultSummary: "Rejected. Nothing changed.",
      },
    ],
  };
}

export function seedActivity(c: SeedContext): Pick<AlfredState, "activity"> {
  const workAt = c.isWeekend ? c.wat(-1, "16:05") : c.at(0, "07:41");
  const items: AlfredState["activity"] = [
    { id: "ac-1", at: c.at(0, "08:20"), actor: "alfred", projectId: "flat-sale", summary: "Drafted a reply to Hannah Reid and added it to Approvals", icon: "alfred", links: [ref("approval", "ap-hannah")] },
    { id: "ac-2", at: c.at(0, "08:14"), actor: "contact", actorName: "Hannah Reid", projectId: "flat-sale", summary: "Emailed about the buyers' survey", icon: "message", links: [ref("message", "msg-sale-hannah")] },
    { id: "ac-3", at: c.at(0, "08:10"), actor: "contact", actorName: "Maria Lopes", projectId: "airbnb", summary: "Offered to clean tomorrow 11:30–14:00 (WhatsApp)", icon: "message", links: [ref("message", "msg-air-maria")] },
    { id: "ac-4", at: workAt, actor: "contact", actorName: "Tom Whitfield", projectId: "hmrc", summary: "Replied about scanning volumes", icon: "message", links: [ref("message", "msg-hmrc-tom")] },
    { id: "ac-5", at: c.at(0, "07:00"), actor: "alfred", projectId: "lvd", summary: "Queued 'Portrait of the week' for approval", icon: "alfred", links: [ref("approval", "ap-post")] },
    { id: "ac-6", at: c.at(0, "06:52"), actor: "contact", actorName: "Amelia Clarke", projectId: "lvd", summary: "New enquiry via the website: personal branding shoot", icon: "message", links: [ref("enquiry", "enq-amelia")] },
    { id: "ac-7", at: c.at(0, "06:00"), actor: "alfred", summary: "Prepared your daily briefing", icon: "alfred", links: [] },
    { id: "ac-8", at: c.at(-1, "21:14"), actor: "contact", actorName: "Jonah Reyes", projectId: "lvd", summary: "Asked about a couples shoot (Instagram DM)", icon: "message", links: [ref("message", "msg-lvd-jonah")] },
    { id: "ac-9", at: c.at(-1, "20:12"), actor: "alfred", projectId: "lvd", summary: "Prepared a packages-page update for review", icon: "website", links: [ref("websiteChange", "wc-packages")] },
    { id: "ac-10", at: c.at(-1, "19:22"), actor: "contact", actorName: "Lukas Becker", projectId: "airbnb", summary: "Asked about early check-in", icon: "message", links: [ref("message", "msg-air-lukas")] },
    { id: "ac-11", at: c.at(-1, "17:42"), actor: "contact", actorName: "Grace Adeyemi", projectId: "hmrc", summary: "Sent 23 comments on requirements v0.9", icon: "message", links: [ref("message", "msg-hmrc-grace")] },
    { id: "ac-12", at: c.at(-1, "16:20"), actor: "contact", actorName: "Oliver Brennan", projectId: "flat-sale", summary: "Forwarded 5 outstanding enquiries", icon: "message", links: [ref("message", "msg-sale-oliver")] },
    { id: "ac-13", at: c.at(-1, "15:02"), actor: "shalin", projectId: "hmrc", summary: "Completed 'Circulate notes from the triage workshop'", icon: "task", links: [ref("task", "t-hmrc-notes")] },
    { id: "ac-14", at: c.at(-1, "10:30"), actor: "shalin", projectId: "lvd", summary: "Completed 'Back up the Brick Lane shoot to cloud storage'", icon: "task", links: [ref("task", "t-lvd-backup")] },
    { id: "ac-15", at: c.at(-1, "09:30"), actor: "alfred", projectId: "airbnb", summary: "Suggested raising the weekend rate to £185", icon: "alfred", links: [ref("approval", "ap-price")] },
    { id: "ac-16", at: c.at(-2, "12:00"), actor: "system", projectId: "lvd", summary: "Published 'Faces of Brick Lane, part 3' (demo)", icon: "post", links: [ref("post", "post-bricklane")] },
    { id: "ac-17", at: c.at(-3, "15:10"), actor: "system", projectId: "airbnb", summary: "Elena & Marco Rossi checked in", icon: "booking", links: [ref("booking", "bk-rossi")] },
    { id: "ac-18", at: c.at(-3, "09:00"), actor: "system", projectId: "lvd", summary: "Instagram passed 12,000 followers (demo data)", icon: "analytics", links: [] },
  ];
  return { activity: items };
}
