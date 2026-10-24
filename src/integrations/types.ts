/**
 * Integration interfaces: the "plugs" real services will use later.
 *
 * Today every connector is a mock that serves the fictional scenario. To connect
 * a real service (e.g. Google Calendar), write a class that implements the same
 * interface, register it in ./registry.ts, and have it sync records into the
 * local store. The rest of Alfred keeps working unchanged because screens and
 * the assistant only ever read Alfred's own records.
 *
 * Outbound actions (sending, publishing, price changes) must go through the
 * OutboundGateway, and only after an approval. The demo gateway simulates them.
 */
import type { Command } from "@/core/commands/schema";
import type { Booking, CalendarEvent, DailyMetric, ISODate, Message } from "@/core/types";

export interface CalendarSource {
  id: string;
  /** Events between two days (inclusive). */
  listEvents(from: ISODate, to: ISODate): Promise<CalendarEvent[]>;
}

export interface MessageSource {
  id: string;
  /** Messages received since a moment in time. */
  listMessages(since: string): Promise<Message[]>;
}

export interface SocialAnalyticsSource {
  id: string;
  dailyMetrics(days: number): Promise<DailyMetric[]>;
}

export interface RentalChannel {
  id: string;
  listBookings(from: ISODate, to: ISODate): Promise<Booking[]>;
}

export interface OutboundResult {
  delivered: boolean;
  simulated: boolean;
  detail: string;
}

/** The single exit door for anything that would affect the outside world. */
export interface OutboundGateway {
  id: string;
  perform(command: Command): Promise<OutboundResult>;
}

export type IntegrationStatus = "demo" | "not_connected" | "connected";

export interface IntegrationInfo {
  id: string;
  name: string;
  category: "Email" | "Calendar" | "Social" | "Messaging" | "Property" | "Website" | "AI";
  description: string;
  status: IntegrationStatus;
  /** What Alfred would read or do once connected. */
  wouldEnable: string[];
  /** Plain-English steps for connecting it in future. */
  howToConnect: string[];
  /** Interface the real connector would implement. */
  implements: string;
}
