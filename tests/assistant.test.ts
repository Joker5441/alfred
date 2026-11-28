import { describe, expect, it } from "vitest";
import { matchContact, matchProject } from "@/core/assistant/mock/nlp";
import { checkAvailability, weekendStay } from "@/core/queries";
import { addDaysISO, toISODate } from "@/core/dates";
import { buildSeedState } from "@/mock-data";
import { harness, MONDAY, SATURDAY, SUNDAY } from "./helpers";

describe("Alfred demo assistant: answers come from the data", () => {
  it("greets in the scripted format and offers the news", async () => {
    const h = harness();
    const hello = await h.ask("Good morning, Alfred.");
    expect(hello.intent).toBe("greeting");
    expect(hello.text).toBe(
      "Good morning, Sir. Today your schedule includes the HMRC daily stand-up at half past nine, the requirements review with Operations at two o'clock, " +
        "the call with Hannah Reid at half past five this evening and dinner with Ravi and Jess at half past seven, with two tasks due today. " +
        "London Visual Diary have gained 2 followers overnight. Would you like a rundown of the news?",
    );
    const news = { source: "Test News", items: [{ title: "Bridge reopens", summary: "Traffic flows again.", link: "https://example.com/a" }] };
    const yes = await h.ask("Yes", hello.followUp, { news: async () => news });
    expect(yes.intent).toBe("news");
    expect(yes.text).toContain("Bridge reopens");
    expect(yes.speech).toContain("Here's the latest from Test News");
  });

  it("uses the weekend schedule and the chosen form of address", async () => {
    const h = harness(SATURDAY);
    h.exec({ type: "settings.update", patch: { addressAs: "Shalin" } });
    const hello = await h.ask("Good morning, Alfred");
    expect(hello.text).toMatch(/^Good morning, Shalin\. Today your schedule includes the portrait session with Amara Okafor at ten o'clock/);
    expect(hello.text).toContain("with two tasks due today");
  });

  it("is honest when the news can't be fetched", async () => {
    const h = harness();
    const offline = await h.ask("Read me the news", undefined, { news: async () => Promise.reject(new Error("offline")) });
    expect(offline.text).toMatch(/couldn't reach the news service/);
  });

  it("lists today's schedule", async () => {
    const r = await harness().ask("What's on my schedule today?");
    expect(r.intent).toBe("schedule");
    expect(r.text).toContain("Requirements review with Operations");
    expect(r.text).toContain("Call with Hannah Reid");
  });

  it("prioritises the HMRC meeting prep on a weekday", async () => {
    const r = await harness().ask("What should I prioritise?");
    expect(r.intent).toBe("priorities");
    expect(r.text).toMatch(/highest-priority task is \*\*Prepare slides for the requirements review\*\*/);
  });

  it("summarises yesterday", async () => {
    const r = await harness().ask("What did I miss yesterday?");
    expect(r.intent).toBe("missed_yesterday");
    expect(r.text).toContain("Grace Adeyemi");
  });

  it("explains what is holding up the flat sale", async () => {
    const r = await harness().ask("What's holding up the flat sale?");
    expect(r.intent).toBe("flat_sale");
    expect(r.text).toContain("leasehold management pack");
    expect(r.text).toContain("FENSA");
  });

  it("reports London Visual Diary performance with demo figures", async () => {
    const r = await harness().ask("How is London Visual Diary performing?");
    expect(r.intent).toBe("lvd_performance");
    expect(r.text).toContain("12,480");
    expect(r.text).toContain("demo figures");
  });

  it("finds the next Airbnb checkout", async () => {
    const r = await harness().ask("When is the next Airbnb checkout?");
    expect(r.intent).toBe("airbnb_checkout");
    expect(r.text).toContain("Elena & Marco Rossi");
    expect(r.text).toContain("tomorrow");
  });

  it("lists outstanding HMRC tasks", async () => {
    const r = await harness().ask("What are my outstanding HMRC tasks?");
    expect(r.intent).toBe("project_tasks");
    expect(r.text).toContain("for HMRC");
    expect(r.text).toContain("Prepare slides for the requirements review");
  });

  it("shows upcoming meetings", async () => {
    const r = await harness().ask("Show me my upcoming meetings.");
    expect(r.intent).toBe("schedule");
    expect(r.text).toContain("Programme steering group");
  });

  it("understands the weekend scenario too", async () => {
    const r = await harness(SATURDAY).ask("What's on my schedule today?");
    expect(r.text).toContain("Portrait session: Amara Okafor");
    expect(r.text).not.toContain("stand-up");
  });
});

describe("Alfred demo assistant: actions change the local data", () => {
  it("creates a task in the right project", async () => {
    const h = harness();
    const r = await h.ask("Create a task to follow up with the estate agent");
    expect(r.intent).toBe("create_task");
    const task = h.state.tasks.find((t) => t.title === "Follow up with the estate agent");
    expect(task?.projectId).toBe("flat-sale");
    expect(task?.dueDate).toBe(toISODate(MONDAY));
  });

  it("completes the cleaning task everywhere", async () => {
    const h = harness();
    const r = await h.ask("Mark the cleaning task as complete");
    expect(r.intent).toBe("complete_task");
    expect(h.state.tasks.find((t) => t.id === "t-air-clean")?.status).toBe("done");
    expect(h.state.notifications.find((n) => n.id === "nt-air-checkout")?.status).toBe("resolved");
  });

  it("proposes a Morning News project and creates it on confirm", async () => {
    const h = harness();
    const r = await h.ask("Alfred, create a new project called Morning News. I want to build an automated daily news podcast.");
    expect(r.intent).toBe("create_project");
    expect(r.proposal?.command.type).toBe("project.create");
    if (r.proposal?.command.type !== "project.create") throw new Error("unexpected");
    expect(r.proposal.command.name).toBe("Morning News");
    expect(r.proposal.command.template).toBe("content");
    h.exec(r.proposal.command);
    const project = h.state.projects.find((p) => p.name === "Morning News");
    expect(project).toBeDefined();
    expect(h.state.tasks.some((t) => t.projectId === project!.id && /news sources/.test(t.title))).toBe(true);
    expect(project!.spec?.markdown).toContain("Morning News");
  });

  it("checks availability before reserving next weekend, and needs confirmation", async () => {
    const h = harness();
    const r = await h.ask("Alfred, reserve the flat for next weekend.");
    expect(r.intent).toBe("airbnb_block");
    expect(r.proposal?.command.type).toBe("airbnb.blockDates");
    const stay = weekendStay(toISODate(MONDAY), 1);
    expect(checkAvailability(h.state, "prop-larkspur", stay.checkIn, stay.checkOut).available).toBe(true);
    h.exec(r.proposal!.command);
    expect(checkAvailability(h.state, "prop-larkspur", stay.checkIn, stay.checkOut).available).toBe(false);
  });

  it("offers an alternative when this weekend is booked", async () => {
    const r = await harness().ask("Reserve the flat this weekend");
    expect(r.text).toContain("isn't free");
    expect(r.proposal?.command.type).toBe("airbnb.blockDates");
  });

  it("drafts a reply without sending it", async () => {
    const r = await harness().ask("Draft a reply to Hannah");
    expect(r.intent).toBe("draft_reply");
    expect(r.proposal?.canQueue).toBe(true);
    expect(r.proposal?.simulatedNote).toMatch(/Simulated/);
  });
});

describe("Alfred demo assistant: privacy and honesty", () => {
  it("excludes professional work from answers when switched off", async () => {
    const h = harness();
    h.exec({ type: "settings.update", patch: { includeProfessional: false } });
    const tasks = await h.ask("What are my outstanding HMRC tasks?");
    expect(tasks.intent).toBe("privacy_excluded");
    const schedule = await h.ask("What's on my schedule today?");
    expect(schedule.text).not.toContain("stand-up");
    expect(schedule.text).toContain("excluded");
    const priorities = await h.ask("What should I prioritise?");
    expect(priorities.text).not.toContain("Prepare slides");
  });

  it("admits when it can't help", async () => {
    const r = await harness().ask("What's the weather like in Paris?");
    expect(r.intent).toBe("fallback");
    expect(r.text).toMatch(/can't help with that yet/);
  });

  it("is honest about news and real-world actions", async () => {
    const h = harness();
    expect((await h.ask("Read me the news")).intent).toBe("news");
    expect((await h.ask("Post the florist photo on Instagram")).intent).toBe("outside_action");
  });
});

describe("Alfred demo assistant: review fixes", () => {
  it("answers questions about tasks without changing anything", async () => {
    for (const q of ["Have I finished the slides?", "Is the cleaning complete?"]) {
      const h = harness();
      const before = JSON.stringify(h.state.tasks);
      const r = await h.ask(q);
      expect(r.intent).toBe("task_status");
      expect(r.text).toMatch(/^Not yet\./);
      expect(JSON.stringify(h.state.tasks)).toBe(before);
    }
  });

  it("does not create tasks from questions", async () => {
    const h = harness();
    const count = h.state.tasks.length;
    await h.ask("What's the new action plan for HMRC?");
    expect(h.state.tasks.length).toBe(count);
  });

  it("still acts on polite requests and on 'yes' after a status question", async () => {
    const h = harness();
    await h.ask("Can you mark the cleaning task as complete?");
    expect(h.state.tasks.find((t) => t.id === "t-air-clean")?.status).toBe("done");

    const h2 = harness();
    const status = await h2.ask("Have I finished the slides?");
    await h2.ask("Yes", status.followUp);
    expect(h2.state.tasks.find((t) => t.id === "t-hmrc-slides")?.status).toBe("done");
  });

  it("keeps flat-sale questions out of the Airbnb answers", async () => {
    const h = harness();
    expect((await h.ask("Has the leasehold pack arrived?")).intent).toBe("flat_sale");
    expect((await h.ask("When will the FENSA certificate arrive?")).intent).toBe("flat_sale");
    expect((await h.ask("When is the next guest checking out?")).intent).toBe("airbnb_checkout");
    expect((await h.ask("Who is arriving next at the flat?")).intent).toBe("airbnb_checkin");
  });

  it("lists checkout preparation from the data instead of hard-coded names", async () => {
    const r = await harness().ask("When is the next Airbnb checkout?");
    expect(r.text).toContain('Still to do first: "Confirm Maria for tomorrow\'s turnover"');
  });

  it("never proposes reserving nights that have already passed", async () => {
    const r = await harness(SUNDAY).ask("Reserve the flat this weekend");
    if (r.proposal?.command.type !== "airbnb.blockDates") throw new Error("expected a block proposal");
    expect(r.proposal.command.checkIn >= "2026-10-25").toBe(true);
    expect(r.text).toContain("already over");
  });

  it("copes with contact names that contain regex characters", async () => {
    const h = harness();
    h.state = { ...h.state, contacts: [...h.state.contacts, { id: "c-mum", name: "(Mum)+ Lee", role: "Family", organisation: "Family", projectIds: ["personal"], kind: "personal" }] };
    const r = await h.ask("What should I prioritise?");
    expect(r.intent).toBe("priorities");
  });
});

describe("Alfred demo assistant: audit fixes", () => {
  it("does not complete a task from a negated statement (finding 1)", async () => {
    const h = harness();
    const r = await h.ask("I haven't finished the slides");
    expect(r.intent).not.toBe("complete_task");
    expect(h.state.tasks.find((t) => t.id === "t-hmrc-slides")?.status).not.toBe("done");
  });

  it("ignores \"don't mark … complete\" (finding 1)", async () => {
    const h = harness();
    const r = await h.ask("Don't mark the Maria confirmation complete");
    expect(r.intent).not.toBe("complete_task");
    expect(h.state.tasks.find((t) => t.id === "t-air-confirm")?.status).toBe("todo");
  });

  it("completes the task in the named project (finding 5)", async () => {
    const h = harness();
    const personal = h.exec({ type: "task.create", projectId: "personal", title: "Check invoice", dueDate: toISODate(MONDAY) });
    const hmrc = h.exec({ type: "task.create", projectId: "hmrc", title: "Check invoice", dueDate: addDaysISO(toISODate(MONDAY), 1) });
    await h.ask("Mark the HMRC Check invoice task as done");
    expect(h.state.tasks.find((t) => t.id === hmrc.ref!.id)?.status).toBe("done");
    expect(h.state.tasks.find((t) => t.id === personal.ref!.id)?.status).toBe("todo");
  });

  it("next week's meetings exclude this week (finding 7)", async () => {
    const h = harness();
    const r = await h.ask("What meetings do I have next week?");
    expect(r.intent).toBe("schedule");
    expect(r.text.toLowerCase()).not.toContain("requirements review");
  });

  it("adds the stated task, not \"List\", from an add-to-list phrasing (finding 8)", async () => {
    const h = harness();
    const r = await h.ask("Add call Tom to my task list");
    expect(r.intent).toBe("create_task");
    expect(h.state.tasks.some((t) => /^call tom$/i.test(t.title))).toBe(true);
    expect(h.state.tasks.some((t) => t.title === "List")).toBe(false);
  });
});

describe("Alfred demo assistant: v1.8.0 fixes", () => {
  it("ignores a plain-'not' negative statement (retest 1)", async () => {
    const h = harness();
    const r = await h.ask("I am not finished with the slides");
    expect(r.intent).not.toBe("complete_task");
    expect(h.state.tasks.find((t) => t.id === "t-hmrc-slides")?.status).not.toBe("done");
  });

  it("treats a status-check question as a question, not a completion (retest 2)", async () => {
    const h = harness();
    const r = await h.ask("Can you check if the cleaning task is complete?");
    expect(r.intent).not.toBe("complete_task");
    expect(h.state.tasks.find((t) => t.id === "t-air-confirm")?.status).toBe("todo");
  });

  it("creates a task whose text contains 'without' or 'never' (retest 6 regression)", async () => {
    const h = harness();
    const r1 = await h.ask("Create a task to call the solicitor without delay");
    expect(r1.intent).toBe("create_task");
    expect(h.state.tasks.some((t) => /call the solicitor without delay/i.test(t.title))).toBe(true);
    const r2 = await h.ask("Create a task called Never forget passport renewal");
    expect(r2.intent).toBe("create_task");
    expect(h.state.tasks.some((t) => /never forget passport renewal/i.test(t.title))).toBe(true);
  });

  it("does not complete a same-named task in another project (retest 3)", async () => {
    const h = harness();
    const personal = h.exec({ type: "task.create", projectId: "personal", title: "Check invoice", dueDate: toISODate(MONDAY) });
    await h.ask("Mark the HMRC Check invoice task as done");
    expect(h.state.tasks.find((t) => t.id === personal.ref!.id)?.status).toBe("todo");
  });

  it("treats 'increase by £20' as a relative change (add 2)", async () => {
    const h = harness();
    const before = h.state.properties[0].weekendRate;
    const r = await h.ask("Increase the weekend rate by £20");
    expect(r.proposal?.command).toMatchObject({ type: "airbnb.setRates", weekendRate: before + 20 });
  });

  it("routes 'managing agent' to Crestway, not the estate agent (add 3)", () => {
    const s = buildSeedState(MONDAY);
    expect(matchContact("draft a reply to the managing agent", s)?.id).toBe("c-crestway");
    expect(matchContact("reply to the estate agent", s)?.id).toBe("c-hannah");
  });

  it("matches project names by whole words, not substrings (add 6)", () => {
    const s = buildSeedState(MONDAY);
    const base = s.projects.find((p) => p.id === "personal")!;
    const withAi = { ...s, projects: [...s.projects, { ...base, id: "ai", name: "AI", shortName: "AI", builtIn: false, professional: false, status: "active" as const }] };
    expect(matchProject("create a task to email hannah", withAi)?.id).not.toBe("ai");
    expect(matchProject("add this to the AI project", withAi)?.id).toBe("ai");
  });

  it("project-specific calendar questions exclude other projects (add 7)", async () => {
    const h = harness();
    const r = await h.ask("What HMRC meetings do I have today?");
    expect(r.intent).toBe("schedule");
    expect(r.text.toLowerCase()).not.toContain("dinner");
    expect(r.text.toLowerCase()).not.toContain("hannah reid");
  });
});
