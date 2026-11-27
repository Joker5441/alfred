"use client";

import { Command as Cmdk } from "cmdk";
import { CornerDownLeft, Expand, Menu, Moon, Plus, Search, Sun, Trash2, X } from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import * as React from "react";
import { AlfredOrb } from "@/components/alfred/orb";
import { ChatThread, Composer } from "@/components/alfred/chat";
import { AppDialogs } from "@/components/shared/dialogs";
import { ProjectIcon } from "@/components/shared/project-bits";
import { WelcomeTour } from "@/components/shared/welcome-tour";
import { Button } from "@/components/ui/button";
import { Dialog, SheetContent, Tooltip } from "@/components/ui/overlays";
import { Kbd } from "@/components/ui/primitives";
import { cn, readLocal, writeLocal } from "@/lib/utils";
import { useAlfred } from "@/store/alfred-store";
import { useChat } from "@/store/chat-store";
import { useUi } from "@/store/ui-store";
import { MinimalTopbar } from "@/components/minimal/topbar";
import { LayoutToggle } from "./layout-toggle";
import { SidebarContent } from "./sidebar";

export function ChatPanel() {
  const { open, setOpen, clear, messages } = useChat();
  const router = useRouter();
  const pathname = usePathname();
  React.useEffect(() => {
    if (pathname === "/assistant") setOpen(false);
  }, [pathname, setOpen]);
  if (!open) return null;
  return (
    <aside
      className="fixed inset-y-0 right-0 z-40 flex w-full flex-col border-l border-line bg-bg/95 shadow-float backdrop-blur-xl animate-slide-in-right sm:w-[420px]"
      aria-label="Alfred assistant"
    >
      <div className="flex h-14 shrink-0 items-center gap-2.5 border-b border-line px-4">
        <AlfredOrb size={24} />
        <div className="min-w-0 flex-1">
          <p className="text-[14px] font-semibold text-fg">Alfred</p>
          <p className="truncate text-[11px] text-muted">Demo assistant · answers from fictional data</p>
        </div>
        {messages.length > 0 && (
          <Tooltip content="Clear conversation">
            <Button variant="ghost" size="icon-sm" onClick={clear} aria-label="Clear conversation">
              <Trash2 />
            </Button>
          </Tooltip>
        )}
        <Tooltip content="Open full page">
          <Button variant="ghost" size="icon-sm" onClick={() => router.push("/assistant")} aria-label="Open full page">
            <Expand />
          </Button>
        </Tooltip>
        <Button variant="ghost" size="icon-sm" onClick={() => setOpen(false)} aria-label="Close Alfred">
          <X />
        </Button>
      </div>
      <div className="scroll-thin min-h-0 flex-1 overflow-y-auto">
        <ChatThread />
      </div>
      <div className="shrink-0 p-3 pt-0">
        <Composer autoFocus />
      </div>
    </aside>
  );
}

export function CommandPalette() {
  const { paletteOpen, setPaletteOpen, openNewTask } = useUi();
  const { state, dispatch } = useAlfred();
  const { send, setOpen } = useChat();
  const router = useRouter();
  const [search, setSearch] = React.useState("");
  const go = (href: string) => {
    setPaletteOpen(false);
    router.push(href);
  };
  const pages: [string, string][] = [
    ["Home", "/"],
    ["Alfred AI", "/assistant"],
    ["Calendar", "/calendar"],
    ["Tasks", "/tasks"],
    ["Inbox", "/inbox"],
    ["Approvals", "/approvals"],
    ["Activity", "/activity"],
    ["All projects", "/projects"],
    ["Settings & privacy", "/settings"],
    ["Handover guide", "/handover"],
  ];
  const item = "flex cursor-pointer items-center gap-2.5 rounded-lg px-3 py-2 text-[13.5px] text-fg-2 data-[selected=true]:bg-surface-2 data-[selected=true]:text-fg";
  return (
    <Cmdk.Dialog
      open={paletteOpen}
      onOpenChange={(o) => {
        setPaletteOpen(o);
        if (!o) setSearch("");
      }}
      label="Search and commands"
      overlayClassName="fixed inset-0 z-50 bg-black/50 backdrop-blur-[2px]"
      contentClassName="card fixed top-[14vh] left-1/2 z-50 w-[calc(100vw-32px)] max-w-xl -translate-x-1/2 overflow-hidden !rounded-2xl shadow-float"
    >
      <div className="flex items-center gap-2 border-b border-line px-4">
        <Search className="size-4 text-muted" />
        <Cmdk.Input value={search} onValueChange={setSearch} placeholder="Search pages and projects, or ask Alfred…" className="h-12 flex-1 bg-transparent text-[14.5px] text-fg outline-none placeholder:text-muted" />
        <Kbd>Esc</Kbd>
      </div>
      <Cmdk.List className="scroll-thin max-h-[52vh] overflow-y-auto p-2">
        <Cmdk.Empty className="px-3 py-6 text-center text-[13px] text-muted">No matches. Press Enter on &quot;Ask Alfred&quot; to ask instead.</Cmdk.Empty>
        {search.trim() && (
          <Cmdk.Group heading="Ask Alfred" className="mb-1 text-[11px] text-muted [&_[cmdk-group-heading]]:px-3 [&_[cmdk-group-heading]]:py-1.5">
            <Cmdk.Item
              value={`ask ${search}`}
              onSelect={() => {
                setPaletteOpen(false);
                setOpen(true);
                void send(search);
                setSearch("");
              }}
              className={item}
            >
              <AlfredOrb size={18} />
              <span className="flex-1 truncate">Ask Alfred: &quot;{search}&quot;</span>
              <CornerDownLeft className="size-3.5 text-muted" />
            </Cmdk.Item>
          </Cmdk.Group>
        )}
        <Cmdk.Group heading="Projects" className="mb-1 text-[11px] text-muted [&_[cmdk-group-heading]]:px-3 [&_[cmdk-group-heading]]:py-1.5">
          {state.projects
            .filter((p) => p.status === "active")
            .map((p) => (
              <Cmdk.Item key={p.id} value={`project ${p.name}`} onSelect={() => go(`/projects/${p.id}`)} className={item}>
                <ProjectIcon project={p} size="sm" />
                {p.name}
              </Cmdk.Item>
            ))}
        </Cmdk.Group>
        <Cmdk.Group heading="Pages" className="mb-1 text-[11px] text-muted [&_[cmdk-group-heading]]:px-3 [&_[cmdk-group-heading]]:py-1.5">
          {pages.map(([label, href]) => (
            <Cmdk.Item key={href} value={`page ${label}`} onSelect={() => go(href)} className={item}>
              {label}
            </Cmdk.Item>
          ))}
        </Cmdk.Group>
        <Cmdk.Group heading="Actions" className="text-[11px] text-muted [&_[cmdk-group-heading]]:px-3 [&_[cmdk-group-heading]]:py-1.5">
          <Cmdk.Item
            value="new task"
            onSelect={() => {
              setPaletteOpen(false);
              openNewTask();
            }}
            className={item}
          >
            <Plus className="size-4" /> New task
          </Cmdk.Item>
          <Cmdk.Item value="new project" onSelect={() => go("/projects/new")} className={item}>
            <Plus className="size-4" /> New project
          </Cmdk.Item>
          <Cmdk.Item
            value="toggle theme dark light"
            onSelect={() => {
              setPaletteOpen(false);
              void dispatch({ type: "settings.update", patch: { theme: state.settings.theme === "dark" ? "light" : "dark" } }, { toast: false });
            }}
            className={item}
          >
            {state.settings.theme === "dark" ? <Sun className="size-4" /> : <Moon className="size-4" />} Switch to {state.settings.theme === "dark" ? "light" : "dark"} mode
          </Cmdk.Item>
        </Cmdk.Group>
      </Cmdk.List>
    </Cmdk.Dialog>
  );
}

function Topbar({ onMenu }: { onMenu: () => void }) {
  const { state, dispatch } = useAlfred();
  const { setPaletteOpen } = useUi();
  const { open, setOpen } = useChat();
  const pathname = usePathname();
  const dark = state.settings.theme === "dark";
  return (
    <header className="sticky top-0 z-30 flex h-14 shrink-0 items-center gap-3 border-b border-line bg-bg/80 px-4 backdrop-blur-xl sm:px-6">
      <button onClick={onMenu} className="rounded-lg p-1.5 text-fg-2 transition hover:bg-surface-2 lg:hidden" aria-label="Open navigation">
        <Menu className="size-5" />
      </button>
      <Link href="/" className="flex items-center gap-2 lg:hidden" aria-label="Home">
        <AlfredOrb size={22} />
        <span className="font-semibold tracking-tight">Alfred</span>
      </Link>
      <button
        onClick={() => setPaletteOpen(true)}
        className="ml-auto hidden h-9 w-full max-w-xs items-center gap-2 rounded-[10px] border border-line bg-surface-2/60 px-3 text-[13px] text-muted transition hover:border-line-strong hover:text-fg-2 md:flex lg:ml-0"
      >
        <Search className="size-4" />
        <span className="flex-1 text-left">Search or jump to…</span>
        <Kbd>⌘K</Kbd>
      </button>
      <div className="ml-auto flex items-center gap-1.5">
        <LayoutToggle />
        <Tooltip content={dark ? "Light mode" : "Dark mode"}>
          <Button variant="ghost" size="icon-sm" onClick={() => dispatch({ type: "settings.update", patch: { theme: dark ? "light" : "dark" } }, { toast: false })} aria-label="Toggle theme">
            {dark ? <Sun /> : <Moon />}
          </Button>
        </Tooltip>
        {pathname !== "/assistant" && (
          <Button variant={open ? "secondary" : "primary"} size="sm" onClick={() => setOpen(!open)} className="gap-2 rounded-full pl-1.5">
            <AlfredOrb size={20} />
            <span>{open ? "Hide Alfred" : "Ask Alfred"}</span>
            <Kbd className="hidden border-transparent bg-white/15 text-current sm:inline-flex">⌘J</Kbd>
          </Button>
        )}
      </div>
    </header>
  );
}

export function AppShell({ children }: { children: React.ReactNode }) {
  const { state } = useAlfred();
  const minimal = state.settings.uiStyle === "minimal";
  const [collapsed, setCollapsed] = React.useState(false);
  const { mobileNavOpen, setMobileNavOpen, setPaletteOpen } = useUi();
  const { open, setOpen } = useChat();
  const pathname = usePathname();

  React.useEffect(() => {
    // Browser-only storage can only be read after hydration.
    const saved = readLocal("alfred.sidebar.collapsed", false);
    const id = window.setTimeout(() => setCollapsed(saved), 0);
    return () => window.clearTimeout(id);
  }, []);
  React.useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setPaletteOpen(true);
      }
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "j") {
        e.preventDefault();
        if (pathname !== "/assistant") setOpen(!open);
      }
      if (e.key === "Escape" && open) setOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, pathname, setOpen, setPaletteOpen]);

  const toggle = () => {
    setCollapsed((c) => {
      writeLocal("alfred.sidebar.collapsed", !c);
      return !c;
    });
  };

  const floatingAlfred = !open && pathname !== "/assistant" && !(minimal && pathname === "/") && (
    <button
      onClick={() => setOpen(true)}
      className="fixed right-5 bottom-5 z-30 flex size-14 items-center justify-center rounded-full border border-line bg-surface shadow-float transition hover:scale-105 sm:hidden"
      aria-label="Ask Alfred"
    >
      <AlfredOrb size={36} />
    </button>
  );

  if (minimal) {
    return (
      <div className="min-h-dvh">
        <div className={cn("flex min-h-dvh flex-col transition-[padding] duration-300", open && "xl:pr-[420px]")}>
          <MinimalTopbar />
          <main id="main" className="w-full flex-1 px-5 pt-2 pb-12 sm:px-8">
            {children}
          </main>
        </div>
        <ChatPanel />
        {floatingAlfred}
        <CommandPalette />
        <AppDialogs />
        <WelcomeTour />
      </div>
    );
  }

  return (
    <div className="flex min-h-dvh">
      <aside className={cn("sticky top-0 hidden h-dvh shrink-0 border-r border-line bg-surface/40 transition-[width] duration-200 lg:block", collapsed ? "w-[68px]" : "w-[248px]")}>
        <SidebarContent collapsed={collapsed} onToggle={toggle} />
      </aside>
      <Dialog open={mobileNavOpen} onOpenChange={setMobileNavOpen}>
        <SheetContent label="Navigation">
          <SidebarContent collapsed={false} onNavigate={() => setMobileNavOpen(false)} />
        </SheetContent>
      </Dialog>
      <div className={cn("flex min-w-0 flex-1 flex-col transition-[padding] duration-300", open && "xl:pr-[420px]")}>
        <Topbar onMenu={() => setMobileNavOpen(true)} />
        <main id="main" className="w-full flex-1 px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
          {children}
        </main>
      </div>
      <ChatPanel />
      {floatingAlfred}
      <CommandPalette />
      <AppDialogs />
      <WelcomeTour />
    </div>
  );
}
