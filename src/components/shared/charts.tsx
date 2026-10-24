"use client";

/**
 * Chart wrappers (Recharts). Single-series by design: the title names the
 * series, gridlines are hairlines, marks are thin, and every chart has a hover
 * tooltip. Colours come from the project palette via CSS variables.
 */
import * as React from "react";
import { Area, AreaChart, Bar, BarChart, CartesianGrid, Cell, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { cn } from "@/lib/utils";

const noopSubscribe = () => () => {};

/** False during server rendering, true in the browser (charts need real dimensions). */
function useMounted() {
  return React.useSyncExternalStore(noopSubscribe, () => true, () => false);
}

interface Point {
  label: string;
  value: number;
  /** Optional per-bar colour (e.g. weekend vs weekday pricing). */
  color?: string;
  note?: string;
}

function ChartTooltip({ active, payload, format, unit }: { active?: boolean; payload?: { payload: Point }[]; format: (v: number) => string; unit?: string }) {
  if (!active || !payload?.length) return null;
  const p = payload[0].payload;
  return (
    <div className="rounded-lg border border-line bg-surface px-2.5 py-1.5 text-[12px] shadow-float">
      <p className="text-muted">{p.label}</p>
      <p className="font-semibold text-fg tabular-nums">
        {format(p.value)}
        {unit && <span className="ml-1 font-normal text-muted">{unit}</span>}
      </p>
      {p.note && <p className="text-muted">{p.note}</p>}
    </div>
  );
}

export function AreaTrend({
  data,
  color,
  height = 160,
  format = (v) => v.toLocaleString("en-GB"),
  unit,
  showAxis = true,
  className,
}: {
  data: Point[];
  color: string;
  height?: number;
  format?: (v: number) => string;
  unit?: string;
  showAxis?: boolean;
  className?: string;
}) {
  const mounted = useMounted();
  const id = React.useId().replace(/:/g, "");
  if (!mounted) return <div className={cn("skeleton", className)} style={{ height }} />;
  return (
    <div className={className} style={{ height }}>
      <ResponsiveContainer width="100%" height="100%" initialDimension={{ width: 600, height }}>
        <AreaChart data={data} margin={{ top: 6, right: 4, bottom: 0, left: 4 }}>
          <defs>
            <linearGradient id={`g-${id}`} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor={color} stopOpacity={0.22} />
              <stop offset="100%" stopColor={color} stopOpacity={0} />
            </linearGradient>
          </defs>
          {showAxis && <CartesianGrid vertical={false} stroke="var(--grid)" strokeWidth={1} />}
          <XAxis dataKey="label" hide={!showAxis} tickLine={false} axisLine={false} tick={{ fill: "var(--muted)", fontSize: 11 }} interval="preserveStartEnd" minTickGap={28} />
          <YAxis hide domain={["dataMin - 5%", "dataMax + 5%"]} />
          <Tooltip content={<ChartTooltip format={format} unit={unit} />} cursor={{ stroke: "var(--border-strong)", strokeWidth: 1 }} />
          <Area type="monotone" dataKey="value" stroke={color} strokeWidth={2} fill={`url(#g-${id})`} dot={false} activeDot={{ r: 4, strokeWidth: 2, stroke: "var(--surface)", fill: color }} isAnimationActive />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}

export function Bars({
  data,
  color,
  height = 180,
  format = (v) => v.toLocaleString("en-GB"),
  unit,
  className,
  yTicks = false,
}: {
  data: Point[];
  color: string;
  height?: number;
  format?: (v: number) => string;
  unit?: string;
  className?: string;
  yTicks?: boolean;
}) {
  const mounted = useMounted();
  if (!mounted) return <div className={cn("skeleton", className)} style={{ height }} />;
  return (
    <div className={className} style={{ height }}>
      <ResponsiveContainer width="100%" height="100%" initialDimension={{ width: 600, height }}>
        <BarChart data={data} margin={{ top: 6, right: 4, bottom: 0, left: yTicks ? 0 : 4 }} barCategoryGap="22%">
          <CartesianGrid vertical={false} stroke="var(--grid)" strokeWidth={1} />
          <XAxis dataKey="label" tickLine={false} axisLine={{ stroke: "var(--border-strong)" }} tick={{ fill: "var(--muted)", fontSize: 11 }} interval="preserveStartEnd" minTickGap={8} />
          <YAxis hide={!yTicks} tickLine={false} axisLine={false} tick={{ fill: "var(--muted)", fontSize: 11 }} width={44} tickFormatter={(v: number) => format(v)} />
          <Tooltip content={<ChartTooltip format={format} unit={unit} />} cursor={{ fill: "var(--surface-2)" }} />
          <Bar dataKey="value" radius={[4, 4, 0, 0]} maxBarSize={24} fill={color}>
            {data.map((d, i) => (
              <Cell key={i} fill={d.color ?? color} />
            ))}
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
