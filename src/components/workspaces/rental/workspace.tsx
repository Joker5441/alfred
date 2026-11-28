"use client";

import { BedDouble, CalendarRange, ChevronLeft, ChevronRight, Lock, PoundSterling, Sparkles, Star, Users, Wrench } from "lucide-react";
import * as React from "react";
import { Bars } from "@/components/shared/charts";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/overlays";
import { Badge, Card, CardHeader, DemoBadge, EmptyState, Input, Label } from "@/components/ui/primitives";
import { addDaysISO, eachNight, parseDate, startOfWeekISO, toISODate } from "@/core/dates";
import { fmtDate, fmtDay, fmtDayLower, fmtMoney, fmtPercent, fmtRange } from "@/core/format";
import { checkAvailability, confirmedBookings, currentStay, nextCheckin, nextCheckout, nightlyRate, occupancy, revenueByMonth } from "@/core/queries";
import type { Booking, Project, Property } from "@/core/types";
import { cn } from "@/lib/utils";
import { useAlfred } from "@/store/alfred-store";
import { useChat } from "@/store/chat-store";
import { StatStrip, TasksSection } from "../sections";

function bookingOn(bookings: Booking[], night: string) {
  return bookings.find((b) => b.checkIn <= night && night < b.checkOut);
}

function Overview({ property }: { property: Property }) {
  const { scoped, now } = useAlfred();
  const { send, setOpen } = useChat();
  const today = toISODate(now);
  const occ = occupancy(scoped, addDaysISO(today, -29), today);
  const months = revenueByMonth(scoped, now, 6);
  const stay = currentStay(scoped, now);
  const out = nextCheckout(scoped, now);
  const inb = nextCheckin(scoped, now);
  const upcoming = confirmedBookings(scoped).filter((b) => b.checkOut >= today).slice(0, 6);
  const ask = (q: string) => {
    setOpen(true);
    void send(q);
  };
  return (
    <div className="space-y-5">
      <StatStrip
        items={[
          { label: "Occupancy (30 days)", value: fmtPercent(occ, 0), hint: "guest nights booked" },
          { label: "Revenue this month", value: fmtMoney(months[months.length - 1]?.revenue ?? 0), hint: "demo figures" },
          { label: "Next checkout", value: out ? fmtDay(out.checkOut, now) : "—", hint: out ? `${out.guestName} · ${property.checkOutTime}` : "none booked" },
          { label: "Guest rating", value: `${property.rating} ★`, hint: `${property.reviewCount} reviews (demo)` },
        ]}
      />
      <div className="grid gap-5 lg:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)]">
        <Card>
          <CardHeader title="Monthly revenue" description="Guest nights × nightly rate, last 6 months (fictional)" icon={<PoundSterling />} action={<DemoBadge />} />
          <div className="px-4 pb-4">
            <Bars data={months.map((m) => ({ label: m.label, value: m.revenue, note: `${m.occupancy}% occupied` }))} color="var(--p-magenta)" format={(v) => fmtMoney(v)} yTicks height={200} />
          </div>
        </Card>
        <Card>
          <CardHeader title="Right now" icon={<BedDouble />} />
          <div className="space-y-3 px-5 pb-5 text-[13.5px]">
            <p className="text-fg-2">{stay ? <>Guests staying: <span className="font-medium text-fg">{stay.guestName}</span> until {fmtDate(stay.checkOut)}.</> : "The flat is empty tonight."}</p>
            {inb && (
              <p className="text-fg-2">
                Next arrival: <span className="font-medium text-fg">{inb.guestName}</span>, {fmtDayLower(inb.checkIn, now)} from {property.checkInTime}.
              </p>
            )}
            <p className="text-fg-2">
              Tonight&apos;s rate: <span className="font-medium text-fg">{fmtMoney(nightlyRate(property, today).rate)}</span> ({nightlyRate(property, today).reason.toLowerCase()}).
            </p>
            <div className="flex flex-wrap gap-2 pt-1">
              <Button size="sm" variant="secondary" onClick={() => ask("When is the next guest checking out?")}>
                <Sparkles /> Next checkout?
              </Button>
              <Button size="sm" variant="secondary" onClick={() => ask("Reserve the flat for next weekend")}>
                <Sparkles /> Reserve next weekend
              </Button>
            </div>
          </div>
        </Card>
      </div>
      <Card>
        <CardHeader title="Upcoming check-ins & checkouts" icon={<CalendarRange />} />
        <div className="divide-y divide-line border-t border-line">
          {upcoming.map((b) => (
            <div key={b.id} className="flex flex-wrap items-center gap-3 px-5 py-3">
              <span className={cn("size-2 rounded-full", b.type === "guest" ? "bg-p-magenta" : "bg-muted")} />
              <span className="min-w-0 flex-1 truncate text-[13.5px] font-medium text-fg">{b.guestName}</span>
              <span className="text-[12.5px] text-fg-2 tabular-nums">{fmtRange(b.checkIn, b.checkOut)}</span>
              <span className="w-20 text-right text-[12.5px] text-muted">{eachNight(b.checkIn, b.checkOut).length} nights</span>
              <span className="w-16 text-right text-[12.5px] text-fg tabular-nums">{b.total ? fmtMoney(b.total) : "—"}</span>
            </div>
          ))}
        </div>
      </Card>
    </div>
  );
}

function BookingCalendar({ property }: { property: Property }) {
  const { scoped, dispatch, now } = useAlfred();
  const today = toISODate(now);
  const [offset, setOffset] = React.useState(0);
  const [range, setRange] = React.useState<{ start: string; end?: string } | null>(null);
  const [confirm, setConfirm] = React.useState(false);
  const bookings = confirmedBookings(scoped).filter((b) => b.propertyId === property.id);
  const first = parseDate(today);
  first.setDate(1);
  first.setMonth(first.getMonth() + offset);
  const gridStart = startOfWeekISO(toISODate(first));
  const days = Array.from({ length: 42 }, (_, i) => addDaysISO(gridStart, i));
  const selStart = range?.start;
  const selEnd = range?.end ?? range?.start;
  const checkOut = selEnd ? addDaysISO(selEnd, 1) : undefined;
  const availability = selStart && checkOut ? checkAvailability(scoped, property.id, selStart, checkOut) : undefined;

  const click = (d: string) => {
    if (d < today) return;
    if (!range || range.end) setRange({ start: d });
    else if (d < range.start) setRange({ start: d });
    else setRange({ start: range.start, end: d });
  };

  return (
    <Card>
      <CardHeader
        title={first.toLocaleString("en-GB", { month: "long", year: "numeric" })}
        description="Click a first and last night to reserve them for yourself"
        icon={<CalendarRange />}
        action={
          <div className="flex gap-1">
            <Button size="icon-sm" variant="ghost" onClick={() => setOffset(offset - 1)} aria-label="Previous month">
              <ChevronLeft />
            </Button>
            <Button size="icon-sm" variant="ghost" onClick={() => setOffset(offset + 1)} aria-label="Next month">
              <ChevronRight />
            </Button>
          </div>
        }
      />
      <div className="px-4 pb-4">
        <div className="grid grid-cols-7 gap-1 text-center text-[11px] text-muted uppercase">
          {["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].map((d) => (
            <div key={d} className="py-1">
              {d}
            </div>
          ))}
        </div>
        <div className="grid grid-cols-7 gap-1">
          {days.map((d) => {
            const b = bookingOn(bookings, d);
            const inMonth = parseDate(d).getMonth() === first.getMonth();
            const selected = selStart && selEnd && d >= selStart && d <= selEnd;
            const past = d < today;
            const rate = nightlyRate(property, d);
            return (
              <button
                key={d}
                onClick={() => click(d)}
                disabled={past}
                className={cn(
                  "relative flex h-16 flex-col items-start justify-between rounded-lg border p-1.5 text-left transition",
                  !inMonth && "opacity-40",
                  past && "cursor-default opacity-40",
                  b?.type === "guest" && "border-p-magenta/30 bg-p-magenta/10",
                  b?.type === "owner" && "border-p-violet/40 bg-p-violet/15",
                  b?.type === "maintenance" && "border-line-strong bg-surface-3",
                  !b && "border-line hover:border-line-strong",
                  selected && "ring-2 ring-accent",
                  d === today && "border-fg/40",
                )}
                title={b ? `${b.guestName} (${fmtRange(b.checkIn, b.checkOut)})` : `Free · ${fmtMoney(rate.rate)} (${rate.reason})`}
              >
                <span className={cn("text-[12px] tabular-nums", d === today ? "font-semibold text-fg" : "text-fg-2")}>{parseDate(d).getDate()}</span>
                {b ? (
                  <span className="w-full truncate text-[10px] text-fg-2">{b.type === "guest" ? b.guestName.split(" ")[0] : b.type === "owner" ? "Reserved" : "Maintenance"}</span>
                ) : (
                  <span className="text-[10px] text-muted tabular-nums">{fmtMoney(rate.rate)}</span>
                )}
              </button>
            );
          })}
        </div>
        <div className="mt-3 flex flex-wrap items-center gap-3 text-[11.5px] text-muted">
          <span className="flex items-center gap-1.5"><span className="size-2.5 rounded-sm bg-p-magenta/40" /> Guest booking</span>
          <span className="flex items-center gap-1.5"><span className="size-2.5 rounded-sm bg-p-violet/50" /> Reserved by you</span>
          <span className="flex items-center gap-1.5"><span className="size-2.5 rounded-sm bg-surface-3" /> Maintenance</span>
          <span>Free nights show the nightly rate</span>
        </div>
        {range && selStart && checkOut && (
          <div className="mt-4 flex flex-wrap items-center gap-3 rounded-xl border border-line bg-surface-2/50 p-3">
            <p className="flex-1 text-[13px] text-fg">
              {fmtRange(selStart, checkOut)} · {eachNight(selStart, checkOut).length} night{eachNight(selStart, checkOut).length === 1 ? "" : "s"}{" "}
              {availability?.available ? <span className="text-good">· available</span> : <span className="text-critical">· clashes with {availability?.conflicts.map((c) => c.guestName).join(", ")}</span>}
            </p>
            <Button size="sm" variant="primary" disabled={!availability?.available} onClick={() => setConfirm(true)}>
              <Lock /> Reserve these nights
            </Button>
            <Button size="sm" variant="ghost" onClick={() => setRange(null)}>
              Clear
            </Button>
          </div>
        )}
        <div className="mt-4 space-y-1">
          {bookings
            .filter((b) => b.type !== "guest" && b.checkOut >= today)
            .map((b) => (
              <div key={b.id} className="flex items-center gap-3 rounded-lg px-2 py-1.5 text-[13px]">
                <Lock className="size-3.5 text-muted" />
                <span className="flex-1 text-fg-2">
                  {b.guestName}: {fmtRange(b.checkIn, b.checkOut)}
                </span>
                {b.type === "owner" && (
                  <Button size="sm" variant="ghost" onClick={() => dispatch({ type: "airbnb.removeBlock", bookingId: b.id })}>
                    Release
                  </Button>
                )}
              </div>
            ))}
        </div>
      </div>
      <Dialog open={confirm} onOpenChange={setConfirm}>
        {selStart && checkOut && (
          <DialogContent title="Reserve the flat?" description={`${fmtRange(selStart, checkOut)} at ${property.name}`}>
            <div className="space-y-4 p-5 text-[13.5px] text-fg-2">
              <p>
                These nights are free. At current rates they would earn about <span className="font-medium text-fg">{fmtMoney(availability?.estimatedValue ?? 0)}</span>.
              </p>
              <p className="rounded-lg border border-p-yellow/30 bg-p-yellow/10 px-3 py-2 text-[12.5px]">Demo: this blocks the dates in Alfred&apos;s calendar only. Airbnb is not contacted.</p>
              <div className="flex justify-end gap-2">
                <Button variant="ghost" onClick={() => setConfirm(false)}>
                  Cancel
                </Button>
                <Button
                  variant="primary"
                  onClick={async () => {
                    await dispatch({ type: "airbnb.blockDates", propertyId: property.id, checkIn: selStart, checkOut, reason: "Reserved for Shalin" });
                    setConfirm(false);
                    setRange(null);
                  }}
                >
                  Confirm reservation
                </Button>
              </div>
            </div>
          </DialogContent>
        )}
      </Dialog>
    </Card>
  );
}

function Guests({ property }: { property: Property }) {
  const { scoped, now } = useAlfred();
  const today = toISODate(now);
  const guests = confirmedBookings(scoped)
    .filter((b) => b.propertyId === property.id && b.type === "guest")
    .sort((a, b) => b.checkIn.localeCompare(a.checkIn));
  const upcoming = guests.filter((g) => g.checkOut >= today).reverse();
  const past = guests.filter((g) => g.checkOut < today).slice(0, 12);
  const Row = ({ b }: { b: Booking }) => (
    <div className="flex flex-wrap items-center gap-3 px-5 py-3">
      <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-surface-3 text-[12px] font-semibold text-fg-2">{b.guestName.charAt(0)}</span>
      <div className="min-w-0 flex-1">
        <p className="truncate text-[13.5px] font-medium text-fg">{b.guestName}</p>
        <p className="truncate text-[12px] text-muted">
          {b.guests} guest{b.guests === 1 ? "" : "s"} · {b.channel}
          {b.notes ? ` · ${b.notes}` : ""}
        </p>
      </div>
      <span className="text-[12.5px] text-fg-2 tabular-nums">{fmtRange(b.checkIn, b.checkOut)}</span>
      <span className="w-16 text-right text-[12.5px] text-fg tabular-nums">{b.total ? fmtMoney(b.total) : ""}</span>
      {b.checkIn <= today && today < b.checkOut && <Badge tone="good">Staying now</Badge>}
    </div>
  );
  return (
    <div className="space-y-5">
      <Card>
        <CardHeader title="Upcoming guests" icon={<Users />} />
        <div className="divide-y divide-line border-t border-line">{upcoming.length ? upcoming.map((b) => <Row key={b.id} b={b} />) : <EmptyState title="No upcoming guests" />}</div>
      </Card>
      <Card>
        <CardHeader title="Recent guests" description="Fictional guest records" icon={<Star />} />
        <div className="divide-y divide-line border-t border-line">
          {past.map((b) => (
            <Row key={b.id} b={b} />
          ))}
        </div>
      </Card>
    </div>
  );
}

function Pricing({ property }: { property: Property }) {
  const { scoped, dispatch, now } = useAlfred();
  const today = toISODate(now);
  const [weekday, setWeekday] = React.useState(String(property.weekdayRate));
  const [weekend, setWeekend] = React.useState(String(property.weekendRate));
  const nights = Array.from({ length: 30 }, (_, i) => addDaysISO(today, i));
  const bookings = confirmedBookings(scoped).filter((b) => b.propertyId === property.id);
  const data = nights.map((n) => {
    const r = nightlyRate(property, n);
    const booked = bookingOn(bookings, n);
    return {
      label: fmtDate(n),
      value: r.rate,
      note: booked ? `Booked: ${booked.guestName}` : r.reason,
      color: r.reason === "Weekend rate" ? "var(--p-magenta)" : r.reason === "Weekday rate" ? "color-mix(in oklab, var(--p-magenta) 45%, var(--surface-3))" : "var(--p-violet)",
    };
  });
  const propose = () => {
    const wd = Math.round(Number(weekday));
    const we = Math.round(Number(weekend));
    if (!wd || !we) return;
    void dispatch(
      {
        type: "approval.create",
        projectId: property.projectId,
        kind: "change_price",
        title: `Change nightly rates to ${fmtMoney(wd)} weekday / ${fmtMoney(we)} weekend`,
        summary: `Currently ${fmtMoney(property.weekdayRate)} weekday and ${fmtMoney(property.weekendRate)} weekend.`,
        details: ["Changes Alfred's demo pricing only. Nothing changes on Airbnb."],
        command: { type: "airbnb.setRates", propertyId: property.id, weekdayRate: wd, weekendRate: we },
        requestedBy: "shalin",
      },
      { message: "Price change sent to Approvals." },
    );
  };
  return (
    <div className="space-y-5">
      <Card>
        <CardHeader title="Nightly pricing: next 30 nights" description="Weekday, weekend and custom-priced nights (demo)" icon={<PoundSterling />} />
        <div className="px-4 pb-2">
          <Bars data={data} color="var(--p-magenta)" format={(v) => fmtMoney(v)} height={190} yTicks />
        </div>
        <div className="flex flex-wrap gap-3 px-5 pb-4 text-[11.5px] text-muted">
          <span className="flex items-center gap-1.5"><span className="size-2.5 rounded-sm bg-p-magenta" /> Weekend rate (Fri & Sat)</span>
          <span className="flex items-center gap-1.5"><span className="size-2.5 rounded-sm bg-p-magenta/45" /> Weekday rate</span>
          <span className="flex items-center gap-1.5"><span className="size-2.5 rounded-sm bg-p-violet" /> Custom price</span>
        </div>
      </Card>
      <div className="grid gap-5 lg:grid-cols-2">
        <Card>
          <CardHeader title="Base rates" description="Changes go to Approvals first" icon={<PoundSterling />} />
          <form
            className="grid gap-3 px-5 pb-5 sm:grid-cols-2"
            onSubmit={(e) => {
              e.preventDefault();
              propose();
            }}
          >
            <div>
              <Label htmlFor="wd">Weekday (£)</Label>
              <Input id="wd" inputMode="decimal" value={weekday} onChange={(e) => setWeekday(e.target.value.replace(/[^\d.]/g, ""))} />
            </div>
            <div>
              <Label htmlFor="we">Weekend (£)</Label>
              <Input id="we" inputMode="decimal" value={weekend} onChange={(e) => setWeekend(e.target.value.replace(/[^\d.]/g, ""))} />
            </div>
            <p className="text-[12px] text-muted sm:col-span-2">Cleaning fee {fmtMoney(property.cleaningFee)} · minimum stay {property.minNights} nights</p>
            <Button type="submit" variant="secondary" className="sm:col-span-2" disabled={Number(weekday) === property.weekdayRate && Number(weekend) === property.weekendRate}>
              Propose price change
            </Button>
          </form>
        </Card>
        <Card>
          <CardHeader title="Custom prices" icon={<CalendarRange />} />
          <div className="divide-y divide-line border-t border-line">
            {property.priceOverrides.map((o) => (
              <div key={o.id} className="flex items-center gap-3 px-5 py-3">
                <div className="min-w-0 flex-1">
                  <p className="text-[13.5px] font-medium text-fg">
                    {fmtMoney(o.rate)}/night · {fmtRange(o.start, addDaysISO(o.end, 1))}
                  </p>
                  <p className="text-[12px] text-muted">{o.reason}</p>
                </div>
                <Button size="sm" variant="ghost" onClick={() => dispatch({ type: "airbnb.removePriceOverride", propertyId: property.id, overrideId: o.id })}>
                  Remove
                </Button>
              </div>
            ))}
            {!property.priceOverrides.length && <EmptyState title="No custom prices" description='Try asking Alfred: "Set the price to £160 for next weekend".' />}
          </div>
        </Card>
      </div>
      <p className="text-[12px] text-muted">All prices and bookings are fictional. Changes affect Alfred&apos;s demo data only.</p>
    </div>
  );
}

export function RentalWorkspace({ project }: { project: Project }) {
  const { scoped } = useAlfred();
  const property = scoped.properties.find((p) => p.projectId === project.id);
  if (!property) return <EmptyState title="No property set up" />;
  const cleaner = scoped.contacts.find((c) => c.projectIds.includes(project.id) && /clean/i.test(c.role));
  return (
    <Tabs defaultValue="overview" className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <TabsList>
          <TabsTrigger value="overview">Overview</TabsTrigger>
          <TabsTrigger value="calendar">Booking calendar</TabsTrigger>
          <TabsTrigger value="guests">Guests</TabsTrigger>
          <TabsTrigger value="cleaning">Cleaning & maintenance</TabsTrigger>
          <TabsTrigger value="pricing">Pricing</TabsTrigger>
        </TabsList>
        <p className="text-[12px] text-muted">{property.address}</p>
      </div>
      <TabsContent value="overview">
        <Overview property={property} />
      </TabsContent>
      <TabsContent value="calendar">
        <BookingCalendar property={property} />
      </TabsContent>
      <TabsContent value="guests">
        <Guests property={property} />
      </TabsContent>
      <TabsContent value="cleaning" className="space-y-5">
        {cleaner && (
          <Card className="flex flex-wrap items-center gap-3 p-4">
            <span className="flex size-9 items-center justify-center rounded-full bg-surface-3 text-[13px] font-semibold">{cleaner.name.charAt(0)}</span>
            <div className="min-w-0 flex-1">
              <p className="text-[13.5px] font-medium text-fg">
                {cleaner.name} · {cleaner.organisation}
              </p>
              <p className="text-[12px] text-muted">
                {[cleaner.phone && `${cleaner.phone} (fictional)`, cleaner.notes].filter(Boolean).join(" · ")}
              </p>
            </div>
            <Badge tone="outline">Cleaner</Badge>
          </Card>
        )}
        <TasksSection project={project} title="Cleaning schedule" tag="cleaning" />
        <TasksSection project={project} title="Maintenance" tag="maintenance" />
        <TasksSection project={project} title="Supplies" tag="supplies" showDone={false} />
        <Card className="flex items-center gap-3 p-4 text-[12.5px] text-muted">
          <Wrench className="size-4" /> Completing a cleaning task here also ticks it off your unified to-do list and the dashboard.
        </Card>
      </TabsContent>
      <TabsContent value="pricing">
        <Pricing property={property} />
      </TabsContent>
    </Tabs>
  );
}
