/**
 * Mock connectors. They serve the fictional scenario through the same
 * interfaces real connectors will implement, so swapping one in later is a
 * contained change. Nothing here touches the network.
 */
import type { Command } from "@/core/commands/schema";
import type { AlfredState } from "@/core/types";
import { buildSeedState } from "@/mock-data";
import type { CalendarSource, MessageSource, OutboundGateway, RentalChannel, SocialAnalyticsSource } from "./types";

function scenario(state?: AlfredState): AlfredState {
  return state ?? buildSeedState(new Date());
}

export function mockCalendar(state?: AlfredState): CalendarSource {
  return {
    id: "mock-calendar",
    async listEvents(from, to) {
      return scenario(state).events.filter((e) => e.start.slice(0, 10) >= from && e.start.slice(0, 10) <= to);
    },
  };
}

export function mockMail(state?: AlfredState): MessageSource {
  return {
    id: "mock-mail",
    async listMessages(since) {
      return scenario(state).messages.filter((m) => m.receivedAt >= since);
    },
  };
}

export function mockInstagram(state?: AlfredState): SocialAnalyticsSource {
  return {
    id: "mock-instagram",
    async dailyMetrics(days) {
      return scenario(state).metrics.slice(-days);
    },
  };
}

export function mockAirbnb(state?: AlfredState): RentalChannel {
  return {
    id: "mock-airbnb",
    async listBookings(from, to) {
      return scenario(state).bookings.filter((b) => b.checkOut >= from && b.checkIn <= to);
    },
  };
}

/** Demo gateway: records that an action WOULD have happened, and does nothing else. */
export const simulatedGateway: OutboundGateway = {
  id: "simulated",
  async perform(command: Command) {
    return { delivered: false, simulated: true, detail: `Simulated "${command.type}". No outside service was contacted.` };
  },
};
