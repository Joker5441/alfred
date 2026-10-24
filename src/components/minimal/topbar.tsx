"use client";

import { Menu, MessageCircle, Moon, Search, Settings, Sun } from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { AlfredOrb } from "@/components/alfred/orb";
import { LayoutToggle } from "@/components/layout/layout-toggle";
import { Button } from "@/components/ui/button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger, Tooltip } from "@/components/ui/overlays";
import { pendingApprovals, unreadMessages } from "@/core/queries";
import { useAlfred } from "@/store/alfred-store";
import { useChat } from "@/store/chat-store";
import { useUi } from "@/store/ui-store";

/** The minimal layout's only chrome: a quiet bar with the essentials and a menu for everything else. */
export function MinimalTopbar() {
  const { state, scoped, dispatch } = useAlfred();
  const { setPaletteOpen } = useUi();
  const { open, setOpen } = useChat();
  const router = useRouter();
  const pathname = usePathname();
  const dark = state.settings.theme === "dark";
  const unread = unreadMessages(scoped).length;
  const approvals = pendingApprovals(scoped).length;
  const pages: [string, string, number?][] = [
    ["Projects", "/projects"],
    ["Tasks", "/tasks"],
    ["Calendar", "/calendar"],
    ["Inbox", "/inbox", unread],
    ["Approvals", "/approvals", approvals],
    ["Activity", "/activity"],
    ["Alfred conversation", "/assistant"],
  ];

  return (
    <header className="sticky top-0 z-30 flex h-16 shrink-0 items-center gap-2 bg-bg/75 px-5 backdrop-blur-xl sm:px-8">
      <Link href="/" className="flex items-center gap-2.5" aria-label="Alfred home">
        <AlfredOrb size={22} />
        <span className="text-[15px] font-semibold tracking-tight text-fg">{state.settings.assistantName}</span>
      </Link>
      <div className="ml-auto flex items-center gap-0.5">
        <Tooltip content="Search (⌘K)">
          <Button variant="ghost" size="icon-sm" onClick={() => setPaletteOpen(true)} aria-label="Search">
            <Search />
          </Button>
        </Tooltip>
        {pathname !== "/assistant" && (
          <Tooltip content={open ? "Hide conversation (⌘J)" : "Conversation with Alfred (⌘J)"}>
            <Button variant="ghost" size="icon-sm" onClick={() => setOpen(!open)} aria-label="Conversation with Alfred" aria-pressed={open}>
              <MessageCircle />
            </Button>
          </Tooltip>
        )}
        <Tooltip content={dark ? "Light mode" : "Dark mode"}>
          <Button variant="ghost" size="icon-sm" onClick={() => dispatch({ type: "settings.update", patch: { theme: dark ? "light" : "dark" } }, { toast: false })} aria-label="Toggle theme">
            {dark ? <Sun /> : <Moon />}
          </Button>
        </Tooltip>
        <LayoutToggle />
        <Tooltip content="Settings">
          <Button variant="ghost" size="icon-sm" asChild>
            <Link href="/settings" aria-label="Settings">
              <Settings />
            </Link>
          </Button>
        </Tooltip>
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="ghost" size="icon-sm" aria-label="All pages" className="relative">
              <Menu />
              {unread + approvals > 0 && <span className="absolute top-1.5 right-1.5 size-1.5 rounded-full bg-accent" aria-hidden />}
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent className="min-w-52">
            {pages.map(([label, href, count]) => (
              <DropdownMenuItem key={href} onSelect={() => router.push(href)}>
                <span className="flex-1">{label}</span>
                {!!count && <span className="rounded-full bg-accent px-1.5 text-[10.5px] font-semibold text-white tabular-nums">{count}</span>}
              </DropdownMenuItem>
            ))}
            <DropdownMenuSeparator />
            <DropdownMenuItem onSelect={() => router.push("/handover")}>Handover guide</DropdownMenuItem>
            <DropdownMenuItem onSelect={() => router.push("/settings")}>Settings</DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    </header>
  );
}
