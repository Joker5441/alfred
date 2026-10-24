"use client";

import { CircleDot, LayoutDashboard } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Tooltip } from "@/components/ui/overlays";
import { useAlfred } from "@/store/alfred-store";

/** Switches between the minimal and classic layouts (saved in settings, so it sticks). */
export function LayoutToggle() {
  const { state, dispatch } = useAlfred();
  const minimal = state.settings.uiStyle === "minimal";
  const label = minimal ? "Switch to classic layout" : "Switch to minimal layout";
  return (
    <Tooltip content={label}>
      <Button
        variant="ghost"
        size="icon-sm"
        aria-label={label}
        onClick={() => dispatch({ type: "settings.update", patch: { uiStyle: minimal ? "classic" : "minimal" } }, { message: minimal ? "Classic layout." : "Minimal layout." })}
      >
        {minimal ? <LayoutDashboard /> : <CircleDot />}
      </Button>
    </Tooltip>
  );
}
