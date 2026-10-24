/**
 * Project identity colours.
 *
 * These eight slots come from a palette validated for colour-blind safety in
 * both light and dark mode (see docs/ARCHITECTURE.md → "Design system").
 * The actual hex values live in src/app/globals.css as --p-<name> variables,
 * so each slot adapts to the theme. Colour is never the only signal: project
 * names always appear beside a coloured mark.
 */
import type { ProjectColor } from "@/core/types";

export const COLOR_ORDER: ProjectColor[] = ["blue", "orange", "aqua", "yellow", "magenta", "green", "violet", "red"];

interface ColorTokens {
  label: string;
  /** Solid fill for dots, bars and progress. */
  fill: string;
  /** Subtle tinted background. */
  soft: string;
  /** Tinted border. */
  border: string;
  /** Icon / mark tint (never used for running text). */
  icon: string;
  /** CSS value for charts and inline styles. */
  css: string;
}

export const PROJECT_COLORS: Record<ProjectColor, ColorTokens> = {
  blue: { label: "Blue", fill: "bg-p-blue", soft: "bg-p-blue/10", border: "border-p-blue/30", icon: "text-p-blue", css: "var(--p-blue)" },
  orange: { label: "Orange", fill: "bg-p-orange", soft: "bg-p-orange/10", border: "border-p-orange/30", icon: "text-p-orange", css: "var(--p-orange)" },
  aqua: { label: "Aqua", fill: "bg-p-aqua", soft: "bg-p-aqua/10", border: "border-p-aqua/30", icon: "text-p-aqua", css: "var(--p-aqua)" },
  yellow: { label: "Yellow", fill: "bg-p-yellow", soft: "bg-p-yellow/10", border: "border-p-yellow/30", icon: "text-p-yellow", css: "var(--p-yellow)" },
  magenta: { label: "Magenta", fill: "bg-p-magenta", soft: "bg-p-magenta/10", border: "border-p-magenta/30", icon: "text-p-magenta", css: "var(--p-magenta)" },
  green: { label: "Green", fill: "bg-p-green", soft: "bg-p-green/10", border: "border-p-green/30", icon: "text-p-green", css: "var(--p-green)" },
  violet: { label: "Violet", fill: "bg-p-violet", soft: "bg-p-violet/10", border: "border-p-violet/30", icon: "text-p-violet", css: "var(--p-violet)" },
  red: { label: "Red", fill: "bg-p-red", soft: "bg-p-red/10", border: "border-p-red/30", icon: "text-p-red", css: "var(--p-red)" },
};

export function colorTokens(color: ProjectColor | undefined): ColorTokens {
  return PROJECT_COLORS[color ?? "blue"] ?? PROJECT_COLORS.blue;
}

/** Status colours are reserved for state (priority, health) and always paired with a label. */
export const STATUS_COLORS = {
  good: "var(--status-good)",
  warning: "var(--status-warning)",
  serious: "var(--status-serious)",
  critical: "var(--status-critical)",
} as const;
