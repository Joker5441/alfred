/**
 * London Visual Diary: fictional analytics, clients, content plan and website data.
 * Every number is invented for the demo and is not real Instagram or website data.
 */
import { dateOf, dayOfWeek } from "@/core/dates";
import type { AlfredState, DailyMetric, Enquiry } from "@/core/types";
import { event, message, notification, ref, task } from "./builders";
import type { SeedContext } from "./context";

type Fragment = Partial<AlfredState>;

export function seedLvd(c: SeedContext): Fragment {
  const P = "lvd";
  // Amara's shoot is today at weekends, otherwise on the coming Saturday.
  const amaraDay = c.isWeekend ? 0 : dayOffset(c, c.thisSat);
  const amaraStart = c.at(amaraDay, "10:00");
  const amaraEnd = c.at(amaraDay, "11:15");

  const enquiries: Enquiry[] = [
    { id: "enq-amelia", projectId: P, clientName: "Amelia Clarke", email: "amelia.clarke@example.com", source: "Website", package: "Personal Branding (2 hrs)", value: 420, receivedAt: c.at(0, "06:52"), stage: "new", notes: "Launching a ceramics studio in Hackney; needs portraits plus workspace shots. Prefers a weekday morning in early November.", messageId: "msg-lvd-amelia", contactId: "c-amelia" },
    { id: "enq-jonah", projectId: P, clientName: "Jonah Reyes & Mei Lin", email: "jonah.reyes@example.com", source: "Instagram", package: "Couples Session (75 min)", value: 260, receivedAt: c.at(-1, "21:14"), stage: "new", notes: "Saw the Greenwich sunset reel. Anniversary in mid-November.", messageId: "msg-lvd-jonah", contactId: "c-jonah" },
    { id: "enq-olivia", projectId: P, clientName: "Olivia Bennett", email: "olivia.bennett@example.com", source: "Referral", package: "Headshots (45 min)", value: 150, receivedAt: c.at(-4, "12:30"), stage: "contacted", notes: "Referred by Rebecca Lowe. Sent availability; awaiting reply.", contactId: "c-olivia" },
    { id: "enq-harbour", projectId: P, clientName: "The Harbour Collective", email: "sam@harbour-collective.example", source: "Email", package: "Team Portraits (6 people)", value: 680, receivedAt: c.at(-6, "10:15"), stage: "contacted", notes: "Small design studio; wants consistent portraits for their new website.", messageId: "msg-lvd-harbour", contactId: "c-sam" },
    { id: "enq-amara", projectId: P, clientName: "Amara Okafor", email: "amara.okafor@example.com", source: "Instagram", package: "Portrait Session (60 min)", value: 180, receivedAt: c.at(-12, "19:40"), stage: "booked", shootDate: amaraStart, location: "Southbank, by the river", contactId: "c-amara" },
    { id: "enq-ethan", projectId: P, clientName: "Ethan & Sofia Marsh", email: "ethan.marsh@example.com", source: "Website", package: "Engagement Shoot (90 min)", value: 320, receivedAt: c.at(-15, "08:05"), stage: "booked", shootDate: c.at(9, "15:00"), location: "Hampstead Heath", contactId: "c-ethan" },
    { id: "enq-kwame", projectId: P, clientName: "Kwame Mensah", email: "kwame.mensah@example.com", source: "Instagram", package: "Street Portrait Walk (90 min)", value: 240, receivedAt: c.at(-20, "13:00"), stage: "shot", shootDate: c.at(-5, "14:00"), location: "Shoreditch", notes: "Editing: 38 selects to deliver.", contactId: "c-kwame" },
    { id: "enq-rebecca", projectId: P, clientName: "Rebecca Lowe", email: "rebecca.lowe@example.com", source: "Referral", package: "Family Session (60 min)", value: 300, receivedAt: c.at(-34, "09:20"), stage: "delivered", shootDate: c.at(-18, "10:00"), location: "Victoria Park", notes: "Gallery delivered. Asked for a review.", contactId: "c-rebecca" },
  ];

  return {
    metrics: buildMetrics(c, enquiries),
    enquiries,
    posts: [
      { id: "post-bridge", projectId: P, title: "Golden hour on the Millennium Bridge", caption: "Ten minutes of perfect light, a thousand strangers, one city. #londonvisualdiary", format: "Reel", status: "published", scheduledFor: c.at(-6, "18:30"), location: "Millennium Bridge", hashtags: ["londonvisualdiary", "goldenhour", "londonlife"], palette: ["#f59e0b", "#7c3aed"], performance: { likes: 1842, comments: 64, saves: 210, reach: 21400 } },
      { id: "post-bricklane", projectId: P, title: "Faces of Brick Lane, part 3", caption: "Part three of the Brick Lane series: the market traders who make Sunday mornings. Swipe for their stories.", format: "Carousel", status: "published", scheduledFor: c.at(-2, "12:00"), location: "Brick Lane", hashtags: ["streetportrait", "bricklane", "londonvisualdiary"], palette: ["#ef4444", "#f59e0b"], performance: { likes: 968, comments: 41, saves: 133, reach: 9800 } },
      { id: "post-florist", projectId: P, title: "Portrait of the week: the florist of Columbia Road", caption: "Thirty-one years on the same corner. 'The flowers change, the people don't,' she told me. Portrait of the week.", format: "Photo", status: "draft", scheduledFor: c.at(1, "19:00"), location: "Columbia Road", hashtags: ["portraitoftheweek", "columbiaroad", "londonvisualdiary"], palette: ["#ec4899", "#22c55e"] },
      { id: "post-rain", projectId: P, title: "Behind the scenes: shooting in the rain", caption: "Rain is the best reflector London has. A behind-the-scenes look at last week's shoot.", format: "Reel", status: "draft", scheduledFor: c.at(2, "18:00"), hashtags: ["behindthescenes", "londonrain"], palette: ["#0ea5e9", "#1e293b"] },
      { id: "post-kwame", projectId: P, title: "Client spotlight: Kwame's street portrait walk", caption: "Ninety minutes, four neighbourhoods, one very patient client. (Shared with Kwame's permission.)", format: "Carousel", status: "scheduled", scheduledFor: c.at(3, "12:30"), location: "Shoreditch", hashtags: ["clientspotlight", "streetportrait"], palette: ["#a855f7", "#f97316"] },
      { id: "post-fog", projectId: P, title: "London in fog: a new series", caption: "", format: "Photo", status: "idea", scheduledFor: c.at(6, "08:00"), hashtags: ["londonfog"], palette: ["#94a3b8", "#334155"] },
      { id: "post-wear", projectId: P, title: "What to wear for a portrait session", caption: "", format: "Carousel", status: "idea", scheduledFor: c.at(9, "12:00"), hashtags: ["portraittips"], palette: ["#eab308", "#78350f"] },
    ],
    websitePages: [
      { id: "wp-home", projectId: P, path: "/", title: "Home", visitors30d: 1846, avgTimeSec: 72, bounceRate: 46, enquiries30d: 5, lastUpdated: c.d(-21), health: "good" },
      { id: "wp-portfolio", projectId: P, path: "/portfolio", title: "Portfolio", visitors30d: 1214, avgTimeSec: 128, bounceRate: 31, enquiries30d: 2, lastUpdated: c.d(-9), health: "good" },
      { id: "wp-packages", projectId: P, path: "/packages", title: "Packages & pricing", visitors30d: 642, avgTimeSec: 41, bounceRate: 63, enquiries30d: 1, lastUpdated: c.d(-64), health: "needs_attention", suggestion: "62% of visitors leave without scrolling. Show starting prices at the top and add a clear 'Book a session' button." },
      { id: "wp-about", projectId: P, path: "/about", title: "About", visitors30d: 405, avgTimeSec: 64, bounceRate: 38, enquiries30d: 0, lastUpdated: c.d(-120), health: "good" },
      { id: "wp-contact", projectId: P, path: "/enquire", title: "Enquire", visitors30d: 388, avgTimeSec: 95, bounceRate: 52, enquiries30d: 4, lastUpdated: c.d(-64), health: "needs_attention", suggestion: "The enquiry form has 9 fields. Cutting it to 5 could lift completed enquiries." },
      { id: "wp-journal", projectId: P, path: "/journal", title: "Journal", visitors30d: 291, avgTimeSec: 143, bounceRate: 29, enquiries30d: 0, lastUpdated: c.d(-47), health: "needs_attention", suggestion: "The last post was 47 days ago. Publishing the Brick Lane series write-up would add fresh content." },
    ],
    websiteChanges: [
      {
        id: "wc-packages",
        projectId: P,
        pageId: "wp-packages",
        title: "Packages page: starting prices and a booking button",
        rationale: "Most visitors leave the packages page before reaching any prices. Leading with a starting price and one clear call to action should keep more of them.",
        before: ["Heading: 'Packages'", "Three paragraphs of introduction", "Prices at the bottom of each package card", "No booking button above the fold"],
        after: ["Heading: 'Portrait sessions from £150'", "One-line introduction", "Price shown first on each package card", "'Book a session' button at the top and after each package"],
        status: "pending_approval",
        createdAt: c.at(-1, "20:10"),
      },
      {
        id: "wc-form",
        projectId: P,
        pageId: "wp-contact",
        title: "Shorter enquiry form (9 → 5 fields)",
        rationale: "Remove optional fields (budget, how did you hear, instagram handle, second phone) and keep name, email, session type, preferred dates and message.",
        before: ["9 fields, 4 of them optional"],
        after: ["5 fields: name, email, session type, preferred dates, message"],
        status: "draft",
        createdAt: c.at(-3, "21:00"),
      },
    ],
    tasks: [
      task(c, "t-lvd-amelia", P, "Reply to Amelia Clarke's personal-branding enquiry", "high", c.d(1), { links: [ref("enquiry", "enq-amelia"), ref("message", "msg-lvd-amelia")] }),
      task(c, "t-lvd-caption", P, "Finalise the caption for 'Portrait of the week'", "medium", c.d(1), { links: [ref("post", "post-florist")] }),
      task(c, "t-lvd-jonah", P, "Send couples-session availability to Jonah & Mei", "medium", c.d(1), { links: [ref("enquiry", "enq-jonah"), ref("message", "msg-lvd-jonah")] }),
      task(c, "t-lvd-kwame", P, "Deliver Kwame's edited gallery (38 selects)", "high", c.d(2), { status: "in_progress", links: [ref("enquiry", "enq-kwame")] }),
      task(c, "t-lvd-review", P, "Ask Rebecca Lowe for a Google review", "low", c.d(3), { links: [ref("enquiry", "enq-rebecca")] }),
      task(c, "t-lvd-journal", P, "Write the Brick Lane series journal post", "low", c.d(7)),
      task(c, "t-lvd-backup", P, "Back up the Brick Lane shoot to cloud storage", "medium", c.d(-1), { status: "done", completedAt: c.at(-1, "10:30") }),
    ],
    events: [
      event("ev-lvd-amara", P, "Portrait session: Amara Okafor", "shoot", amaraStart, amaraEnd, {
        location: "Southbank, by the river",
        description: "60-minute portrait session. Amara wants relaxed, natural-light portraits for her new website.",
        attendeeIds: ["c-amara"],
        links: [ref("enquiry", "enq-amara")],
      }),
      event("ev-lvd-edit", P, "Edit & cull: Kwame's street walk", "focus", c.at(1, "19:30"), c.at(1, "21:00"), { links: [ref("task", "t-lvd-kwame")] }),
      event("ev-lvd-ethan", P, "Engagement shoot: Ethan & Sofia", "shoot", c.at(9, "15:00"), c.at(9, "16:30"), { location: "Hampstead Heath", attendeeIds: ["c-ethan"], links: [ref("enquiry", "enq-ethan")] }),
      event("ev-lvd-kwame", P, "Street portrait walk: Kwame Mensah", "shoot", c.at(-5, "14:00"), c.at(-5, "15:30"), { location: "Shoreditch", attendeeIds: ["c-kwame"] }),
    ],
    messages: [
      message(
        "msg-lvd-amelia",
        P,
        "website",
        { name: "Amelia Clarke", address: "Website enquiry form (demo)", contactId: "c-amelia" },
        "Enquiry: personal branding shoot",
        "Hi!\n\nI'm launching a small ceramics studio in Hackney and need portraits plus a few shots of the workspace for my website and Instagram. Do you have availability on a weekday morning in early November? And what's included in the personal branding package?\n\nThanks,\nAmelia",
        c.at(0, "06:52"),
        {
          status: "unread",
          important: true,
          links: [ref("enquiry", "enq-amelia"), ref("task", "t-lvd-amelia")],
          suggestedReply:
            "Hi Amelia,\n\nCongratulations on the new studio! Personal Branding is a two-hour session: portraits plus detail and workspace shots, with around 40 edited images delivered within a week.\n\nI have weekday mornings free in the first two weeks of November. Would a short call help to plan the shot list?\n\nBest,\nShalin\nLondon Visual Diary",
        },
      ),
      message(
        "msg-lvd-jonah",
        P,
        "instagram",
        { name: "Jonah Reyes", address: "Instagram DM (demo)", contactId: "c-jonah" },
        "Couples shoot for our anniversary?",
        "Hey! Loved your Greenwich sunset reel. My partner Mei and I are celebrating our anniversary in mid-November. Do you do couples shoots, and what would it cost?",
        c.at(-1, "21:14"),
        {
          status: "unread",
          links: [ref("enquiry", "enq-jonah"), ref("task", "t-lvd-jonah")],
          suggestedReply:
            "Hi Jonah, thank you! Yes, couples sessions are 75 minutes and £260, including 30+ edited images. Mid-November works well; I'll send a few dates shortly. Shalin",
        },
      ),
      message(
        "msg-lvd-harbour",
        P,
        "email",
        { name: "Sam Ortiz", address: "sam@harbour-collective.example", contactId: "c-sam" },
        "Team portraits for our new website",
        "Hi Shalin,\n\nWe're a six-person design studio refreshing our website. Could you quote for consistent team portraits at our office? Ideally before the end of next month.\n\nSam",
        c.at(-6, "10:15"),
        { status: "reviewed", links: [ref("enquiry", "enq-harbour")] },
      ),
    ],
    notifications: [
      notification(
        "nt-lvd-amelia",
        P,
        "enquiry",
        "attention",
        "New photography enquiry from Amelia Clarke",
        "Personal branding shoot (£420) via the website. She'd like a weekday morning in early November.",
        c.at(0, "06:52"),
        [ref("message", "msg-lvd-amelia"), ref("enquiry", "enq-amelia")],
        ["review", "draft_reply", "open_project"],
      ),
      notification(
        "nt-lvd-milestone",
        P,
        "system",
        "info",
        "Instagram passed 12,000 followers (demo data)",
        "Growth picked up after the Millennium Bridge reel.",
        c.at(-3, "09:00"),
        [ref("post", "post-bridge")],
        ["resolve", "open_project"],
      ),
    ],
  };
}

function dayOffset(c: SeedContext, date: string): number {
  let n = 0;
  while (c.d(n) !== date && n < 8) n += 1;
  return n;
}

/** 120 days of plausible, deterministic analytics ending today. */
function buildMetrics(c: SeedContext, enquiries: Enquiry[]): DailyMetric[] {
  const days = 120;
  const metrics: DailyMetric[] = [];
  let followers = 10_880;
  const recentEnquiries = new Map<string, number>();
  for (const e of enquiries) {
    const day = dateOf(e.receivedAt);
    recentEnquiries.set(day, (recentEnquiries.get(day) ?? 0) + 1);
  }
  for (let i = days - 1; i >= 0; i -= 1) {
    const date = c.d(-i);
    const viral = i <= 6 && i >= 3 ? 1 : 0; // the Millennium Bridge reel, six days ago
    const weekday = dayOfWeek(date);
    const weekendBoost = weekday === 0 || weekday === 6 ? 1.15 : 1;
    // A quiet night: the demo greeting reports "2 followers overnight".
    const growth = i === 0 ? 2 : 7 + c.rand() * 12 + viral * (40 + c.rand() * 30);
    followers += Math.round(growth);
    const reach = Math.round((5200 + c.rand() * 3800) * weekendBoost + viral * 9000);
    metrics.push({
      date,
      followers,
      engagementRate: Number((4.4 + c.rand() * 1.6 + viral * 1.4).toFixed(2)),
      profileVisits: Math.round((210 + c.rand() * 160) * weekendBoost + viral * 380),
      websiteVisitors: Math.round((88 + c.rand() * 60) * weekendBoost + viral * 70),
      reach,
      enquiries: i < 40 ? (recentEnquiries.get(date) ?? 0) : c.rand() < 0.22 ? 1 : 0,
    });
  }
  // Land on a tidy, memorable number for today.
  const last = metrics[metrics.length - 1];
  const offset = 12_480 - last.followers;
  return metrics.map((m) => ({ ...m, followers: m.followers + offset }));
}
