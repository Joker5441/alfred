import { describe, expect, it } from "vitest";
import { prepareSpeech, spokenClock, spokenEvent, splitForSpeech } from "@/core/speech";

describe("natural speech", () => {
  it("says times the way people do", () => {
    expect(spokenClock(9, 30)).toBe("half past nine");
    expect(spokenClock(14, 0)).toBe("two o'clock");
    expect(spokenClock(12, 0)).toBe("noon");
    expect(spokenClock(17, 45)).toBe("quarter to six");
    expect(spokenClock(10, 10)).toBe("10:10");
  });

  it("describes calendar items naturally", () => {
    const at = (h: number, m: number) => new Date(2026, 9, 26, h, m).toISOString();
    expect(spokenEvent("Portrait session: Amara Okafor", at(10, 0))).toBe("the portrait session with Amara Okafor at ten o'clock");
    expect(spokenEvent("Call with Hannah Reid (estate agent)", at(12, 0))).toBe("the call with Hannah Reid at noon");
    expect(spokenEvent("Dinner with Ravi & Jess", at(19, 30))).toBe("dinner with Ravi and Jess at half past seven this evening");
    expect(spokenEvent("HMRC daily stand-up", at(9, 30))).toBe("the HMRC daily stand-up at half past nine");
  });

  it("turns written shorthand into speakable text", () => {
    expect(prepareSpeech("Blocked 2 nights (Fri 30 Oct – Sun 1 Nov) for £350 · 11:30–14:00 **today**")).toBe(
      "Blocked 2 nights, Friday 30 October to Sunday 1 November, for 350 pounds, half past eleven to two o'clock today",
    );
    expect(prepareSpeech("Here's the plan:\n\n• Chase Crestway\n• Find the FENSA certificate")).toBe("Here's the plan: Chase Crestway. Find the FENSA certificate.");
  });

  it("splits long replies into sentence-sized chunks", () => {
    const text = "One sentence here. Another one follows. " + "A much longer sentence that keeps going and going. ".repeat(8);
    const chunks = splitForSpeech(text, 120);
    expect(chunks.length).toBeGreaterThan(2);
    expect(chunks.every((c) => c.length <= 120 || !c.slice(0, -1).includes("."))).toBe(true);
    expect(chunks.join(" ")).toBe(text.trim());
  });
});
