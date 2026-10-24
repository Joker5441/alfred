/**
 * The Larkspur Flat: a fictional short-let. Bookings are generated so that
 * "this weekend" is always booked and "next weekend" is always free, which
 * makes the "reserve the flat for next weekend" demo reliable on any day.
 */
import { addDaysISO, eachNight } from "@/core/dates";
import type { AlfredState, Booking, Property } from "@/core/types";
import { event, message, notification, ref, task } from "./builders";
import type { SeedContext } from "./context";

const P = "airbnb";
export const PROPERTY_ID = "prop-larkspur";

const GUESTS = [
  "Hannes Vogel", "Chloe Martin", "Arjun Mehta", "Sofia Alvarez", "Liam O'Connor", "Yuki Sato", "Emma Johansson",
  "Noah Williams", "Fatima Zahra", "Lucas Moreau", "Isla Campbell", "Mateo Rossi", "Ava Thompson", "Kenji Watanabe",
  "Zara Ahmed", "Oscar Nilsson", "Grace Kim", "Leo Fischer", "Mia Novak", "Samuel Okoro", "Ines Duarte",
];

function nightlyFor(property: Property, nights: string[]): number {
  const total = nights.reduce((sum, n) => {
    const dow = new Date(`${n}T12:00:00`).getDay();
    return sum + (dow === 5 || dow === 6 ? property.weekendRate : property.weekdayRate);
  }, 0);
  return Math.round(total / Math.max(nights.length, 1));
}

function guestBooking(
  c: SeedContext,
  property: Property,
  id: string,
  guestName: string,
  guests: number,
  checkIn: string,
  checkOut: string,
  extra: Partial<Booking> = {},
): Booking {
  const nights = eachNight(checkIn, checkOut);
  const nightlyRate = nightlyFor(property, nights);
  return {
    id,
    propertyId: property.id,
    projectId: P,
    type: "guest",
    status: "confirmed",
    guestName,
    guests,
    checkIn,
    checkOut,
    nightlyRate,
    total: nightlyRate * nights.length + property.cleaningFee,
    channel: "Airbnb (demo)",
    createdAt: c.at(-30, "12:00"),
    ...extra,
  };
}

export function seedAirbnb(c: SeedContext): Partial<AlfredState> {
  const property: Property = {
    id: PROPERTY_ID,
    projectId: P,
    name: "The Larkspur Flat",
    address: "Flat 3, 18 Larkspur Court, London N1 (fictional address)",
    summary: "Bright one-bedroom flat near the canal. Sleeps 3. Self check-in with key safe.",
    bedrooms: 1,
    bathrooms: 1,
    maxGuests: 3,
    weekdayRate: 145,
    weekendRate: 175,
    cleaningFee: 45,
    minNights: 2,
    checkInTime: "15:00",
    checkOutTime: "11:00",
    rating: 4.92,
    reviewCount: 87,
    priceOverrides: [{ id: "po-conference", start: c.d(16), end: c.d(18), rate: 210, reason: "Large conference nearby (illustrative)" }],
  };

  const bookings: Booking[] = [
    guestBooking(c, property, "bk-rossi", "Elena & Marco Rossi", 2, c.d(-3), c.d(1), { contactId: "c-elena", notes: "Celebrating Elena's birthday. Asked for canal-walk recommendations." }),
    guestBooking(c, property, "bk-becker", "Lukas Becker", 1, c.d(1), c.d(4), { contactId: "c-lukas", notes: "Lands at Heathrow mid-morning; asked about early check-in." }),
  ];

  // Make sure both nights of "this weekend" (Fri & Sat) are booked.
  const weekendNights = [addDaysISO(c.thisSat, -1), c.thisSat];
  const covered = (night: string) => bookings.some((b) => b.checkIn <= night && night < b.checkOut);
  const firstGap = weekendNights.find((n) => !covered(n));
  if (firstGap) {
    const sunday = addDaysISO(c.thisSat, 1);
    const twoNights = addDaysISO(firstGap, 2);
    const checkOut = sunday > twoNights ? sunday : twoNights;
    bookings.push(guestBooking(c, property, "bk-turner", "Chloe & Sam Turner", 2, firstGap, checkOut));
  }

  // A boiler-service block midweek, then guests after next weekend (which stays free).
  const nextSat = addDaysISO(c.thisSat, 7);
  const maintenanceNight = addDaysISO(c.thisSat, 3);
  if (!covered(maintenanceNight)) {
    bookings.push({
      id: "bk-boiler",
      propertyId: PROPERTY_ID,
      projectId: P,
      type: "maintenance",
      status: "confirmed",
      guestName: "Boiler service (maintenance block)",
      guests: 0,
      checkIn: maintenanceNight,
      checkOut: addDaysISO(maintenanceNight, 1),
      channel: "Owner block",
      notes: "Annual boiler service. Engineer visiting 09:00–11:00.",
      createdAt: c.at(-2, "18:00"),
    });
  }
  bookings.push(guestBooking(c, property, "bk-tanaka", "Hiroshi Tanaka", 2, addDaysISO(nextSat, 2), addDaysISO(nextSat, 6)));
  bookings.push(guestBooking(c, property, "bk-ellis", "Sarah & Tom Ellis", 3, addDaysISO(nextSat, 13), addDaysISO(nextSat, 16)));
  bookings.push(guestBooking(c, property, "bk-dubois", "Camille Dubois", 1, addDaysISO(nextSat, 19), addDaysISO(nextSat, 23)));

  // Past stays, walking backwards from the Rossis' arrival, for occupancy and revenue history.
  let cursor = c.d(-3);
  let i = 0;
  while (cursor > c.d(-185)) {
    const gap = c.int(0, 3);
    const length = c.int(2, 5);
    const checkOut = addDaysISO(cursor, -gap);
    const checkIn = addDaysISO(checkOut, -length);
    bookings.push(
      guestBooking(c, property, `bk-past-${i}`, GUESTS[i % GUESTS.length], c.int(1, 3), checkIn, checkOut, {
        createdAt: `${addDaysISO(checkIn, -21)}T12:00:00.000Z`,
      }),
    );
    cursor = checkIn;
    i += 1;
  }

  const maintenanceBooked = bookings.some((b) => b.id === "bk-boiler");

  return {
    properties: [property],
    bookings,
    tasks: [
      task(c, "t-air-confirm", P, "Confirm Maria for tomorrow's turnover", "high", c.d(0), {
        tags: ["cleaning"],
        notes: "Maria (BrightNest) offered 11:30–14:00. The next guest checks in at 15:00.",
        links: [ref("message", "msg-air-maria"), ref("booking", "bk-rossi"), ref("contact", "c-maria")],
      }),
      task(c, "t-air-lukas", P, "Reply to Lukas about early check-in", "medium", c.d(1), { notes: "He lands at 10:30, so reply first thing.", links: [ref("message", "msg-air-lukas"), ref("booking", "bk-becker")] }),
      task(c, "t-air-clean", P, "Turnover clean after the Rossis check out", "high", c.d(1), {
        dueTime: "11:30",
        tags: ["cleaning"],
        assignee: "Maria Lopes (BrightNest)",
        notes: "Full turnover: linen change, bathroom, kitchen, restock. Must finish by 14:30.",
        links: [ref("booking", "bk-rossi"), ref("booking", "bk-becker"), ref("event", "ev-air-clean")],
      }),
      task(c, "t-air-restock", P, "Restock coffee pods, toiletries and bin bags", "medium", c.d(1), { tags: ["supplies"] }),
      task(c, "t-air-clean2", P, "Turnover clean after Lukas checks out", "medium", c.d(4), {
        dueTime: "11:30",
        tags: ["cleaning"],
        assignee: "Maria Lopes (BrightNest)",
        links: [ref("booking", "bk-becker")],
      }),
      task(c, "t-air-fan", P, "Replace the bathroom extractor fan filter", "medium", c.d(6), { tags: ["maintenance"] }),
      task(c, "t-air-window", P, "Fix the sticking bedroom window latch", "low", c.d(9), { tags: ["maintenance"], assignee: "Dev Sharma (FixRight)" }),
      task(c, "t-air-guide", P, "Send the check-in guide to the Rossis", "medium", c.d(-4), { status: "done", completedAt: c.at(-4, "18:00") }),
    ],
    events: [
      event("ev-air-clean", P, "Turnover clean: Maria (BrightNest)", "cleaning", c.at(1, "11:30"), c.at(1, "14:00"), {
        location: "The Larkspur Flat",
        links: [ref("task", "t-air-clean")],
      }),
      ...(maintenanceBooked
        ? [event("ev-air-boiler", P, "Boiler service: engineer visit", "appointment", `${maintenanceNight}T09:00:00`, `${maintenanceNight}T11:00:00`, { location: "The Larkspur Flat", links: [ref("booking", "bk-boiler")] })]
        : []),
    ].map((e) => ({ ...e, start: normalise(e.start), end: normalise(e.end) })),
    messages: [
      message(
        "msg-air-lukas",
        P,
        "airbnb",
        { name: "Lukas Becker", address: "Airbnb message (demo)", contactId: "c-lukas" },
        "Early check-in tomorrow?",
        "Hi Shalin, I land at Heathrow at 10:30 tomorrow. Any chance of an early check-in, or somewhere to leave my bag? Thanks! Lukas",
        c.at(-1, "19:22"),
        {
          status: "unread",
          links: [ref("booking", "bk-becker"), ref("task", "t-air-lukas")],
          suggestedReply:
            "Hi Lukas, great to hear from you! Check-in is from 15:00 as the flat is being cleaned after the previous guests, but you're welcome to drop your bag from 12:30. I'll send the key-safe details tomorrow morning. Safe travels, Shalin",
        },
      ),
      message(
        "msg-air-maria",
        P,
        "whatsapp",
        { name: "Maria Lopes", address: "WhatsApp · 07700 900412 (demo)", contactId: "c-maria" },
        "Tomorrow's turnover",
        "Hi Shalin, I can do tomorrow's turnover between 11:30 and 2. Can you confirm by this evening? Thanks, Maria",
        c.at(0, "08:10"),
        {
          status: "unread",
          important: true,
          links: [ref("task", "t-air-confirm")],
          suggestedReply: "Hi Maria, yes please, 11:30 to 2 is perfect. The next guest arrives at 3. Thank you! Shalin",
        },
      ),
      message(
        "msg-air-elena",
        P,
        "airbnb",
        { name: "Elena Rossi", address: "Airbnb message (demo)", contactId: "c-elena" },
        "Thank you!",
        "Thank you for the recommendations. The canal walk to Broadway Market was lovely!",
        c.at(-2, "20:40"),
        { status: "reviewed", links: [ref("booking", "bk-rossi")] },
      ),
    ],
    notifications: [
      notification(
        "nt-air-cleaner",
        P,
        "cleaning",
        "urgent",
        "Confirm the cleaner for tomorrow's turnover",
        "Maria (BrightNest) can clean 11:30–14:00. Lukas Becker checks in at 15:00.",
        c.at(0, "08:11"),
        [ref("task", "t-air-confirm"), ref("message", "msg-air-maria")],
        ["review", "draft_reply", "resolve", "open_project"],
      ),
      notification(
        "nt-air-checkout",
        P,
        "booking",
        "info",
        "Checkout tomorrow: Elena & Marco Rossi",
        "Checkout at 11:00, same-day turnover before Lukas arrives at 15:00.",
        c.at(0, "06:00"),
        [ref("task", "t-air-clean"), ref("booking", "bk-rossi")],
        ["review", "resolve", "open_project"],
      ),
    ],
  };
}

/** Local "YYYY-MM-DDTHH:mm:ss" → full ISO string. */
function normalise(value: string): string {
  return value.endsWith("Z") ? value : new Date(value).toISOString();
}

