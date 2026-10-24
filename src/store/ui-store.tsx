"use client";

/** Opens the app-wide dialogs (task details, new task, event details) from anywhere. */
import * as React from "react";

export interface NewTaskDefaults {
  projectId?: string;
  title?: string;
  dueDate?: string;
}

interface UiStore {
  taskId: string | null;
  openTask: (id: string | null) => void;
  newTask: NewTaskDefaults | null;
  openNewTask: (defaults?: NewTaskDefaults) => void;
  closeNewTask: () => void;
  eventId: string | null;
  openEvent: (id: string | null) => void;
  paletteOpen: boolean;
  setPaletteOpen: (open: boolean) => void;
  mobileNavOpen: boolean;
  setMobileNavOpen: (open: boolean) => void;
}

const Ctx = React.createContext<UiStore | null>(null);

export function UiProvider({ children }: { children: React.ReactNode }) {
  const [taskId, openTask] = React.useState<string | null>(null);
  const [newTask, setNewTask] = React.useState<NewTaskDefaults | null>(null);
  const [eventId, openEvent] = React.useState<string | null>(null);
  const [paletteOpen, setPaletteOpen] = React.useState(false);
  const [mobileNavOpen, setMobileNavOpen] = React.useState(false);
  const value = React.useMemo<UiStore>(
    () => ({
      taskId,
      openTask,
      newTask,
      openNewTask: (d = {}) => setNewTask(d),
      closeNewTask: () => setNewTask(null),
      eventId,
      openEvent,
      paletteOpen,
      setPaletteOpen,
      mobileNavOpen,
      setMobileNavOpen,
    }),
    [taskId, newTask, eventId, paletteOpen, mobileNavOpen],
  );
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useUi(): UiStore {
  const ctx = React.useContext(Ctx);
  if (!ctx) throw new Error("useUi must be used inside <UiProvider>");
  return ctx;
}
