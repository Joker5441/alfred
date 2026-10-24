"use client";

import {
  Activity,
  BookOpen,
  CalendarDays,
  Inbox,
  LayoutDashboard,
  ListTodo,
  Lock,
  PanelLeftClose,
  PanelLeftOpen,
  Plus,
  Settings,
  ShieldCheck,
  Sparkles,
} from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import * as React from "react";
import { ProjectIcon } from "@/components/shared/project-bits";
import { Tooltip } from "@/components/ui/overlays";
import { DemoBadge } from "@/components/ui/primitives";
import { appConfig } from "@/config/app";
import { toISODate } from "@/core/dates";
import { isProjectIncluded } from "@/core/privacy";
import { openTasks, pendingApprovals, unreadMessages } from "@/core/queries";
import { cn } from "@/lib/utils";
import { useAlfred } from "@/store/alfred-store";
import { AlfredOrb } from "../alfred/orb";

interface NavItem {
  href: string;
  label: string;
  icon: React.ReactNode;
  badge?: number;
}

function NavLink({ item, collapsed, active, onNavigate }: { item: NavItem; collapsed: boolean; active: boolean; onNavigate?: () => void }) {
  const link = (
    <Link
      href={item.href}
      onClick={onNavigate}
      aria-current={active ? "page" : undefined}
      className={cn(
        "group relative flex h-9 items-center gap-3 rounded-[10px] px-2.5 text-[13.5px] font-medium transition-colors [&>svg]:size-[18px] [&>svg]:shrink-0",
        active ? "bg-surface-2 text-fg shadow-[inset_0_0_0_1px_var(--border)]" : "text-fg-2 hover:bg-surface-2/70 hover:text-fg",
        collapsed && "justify-center px-0",
      )}
    >
      {item.icon}
      {!collapsed && <span className="flex-1 truncate">{item.label}</span>}
      {!!item.badge && (
        <span
          className={cn(
            "flex h-[18px] min-w-[18px] items-center justify-center rounded-full bg-accent px-1 text-[10.5px] font-semibold text-white tabular-nums",
            collapsed && "absolute -top-0.5 -right-0.5 h-4 min-w-4 text-[9.5px]",
          )}
        >
          {item.badge}
        </span>
      )}
    </Link>
  );
  return collapsed ? (
    <Tooltip content={item.label} side="right">
      {link}
    </Tooltip>
  ) : (
    link
  );
}

export function SidebarContent({ collapsed, onToggle, onNavigate }: { collapsed: boolean; onToggle?: () => void; onNavigate?: () => void }) {
  const pathname = usePathname();
  const { state, scoped, now } = useAlfred();
  const today = toISODate(now);
  const dueCount = openTasks(scoped).filter((t) => t.dueDate && t.dueDate <= today).length;

  const main: NavItem[] = [
    { href: "/", label: "Home", icon: <LayoutDashboard /> },
    { href: "/assistant", label: "Alfred AI", icon: <Sparkles /> },
    { href: "/calendar", label: "Calendar", icon: <CalendarDays /> },
    { href: "/tasks", label: "Tasks", icon: <ListTodo />, badge: dueCount },
    { href: "/inbox", label: "Inbox", icon: <Inbox />, badge: unreadMessages(scoped).length },
    { href: "/approvals", label: "Approvals", icon: <ShieldCheck />, badge: pendingApprovals(scoped).length },
    { href: "/activity", label: "Activity", icon: <Activity /> },
  ];
  const projects = state.projects.filter((p) => p.status === "active");
  const isActive = (href: string) => (href === "/" ? pathname === "/" : pathname === href || pathname.startsWith(`${href}/`));

  return (
    <div className="flex h-full flex-col">
      <div className={cn("flex h-14 items-center gap-2.5 px-4", collapsed && "justify-center px-0")}>
        <Link href="/" onClick={onNavigate} className="flex items-center gap-2.5" aria-label={`${appConfig.name} home`}>
          <AlfredOrb size={26} />
          {!collapsed && <span className="text-[16px] font-semibold tracking-tight text-fg">{state.settings.assistantName}</span>}
        </Link>
        {!collapsed && onToggle && (
          <button onClick={onToggle} className="ml-auto rounded-lg p-1.5 text-muted transition hover:bg-surface-2 hover:text-fg" aria-label="Collapse sidebar">
            <PanelLeftClose className="size-4" />
          </button>
        )}
      </div>

      <nav className="scroll-thin flex-1 space-y-6 overflow-y-auto px-3 pt-2 pb-4" aria-label="Main">
        <div className="space-y-0.5">
          {main.map((item) => (
            <NavLink key={item.href} item={item} collapsed={collapsed} active={isActive(item.href)} onNavigate={onNavigate} />
          ))}
        </div>

        <div>
          {!collapsed ? (
            <div className="mb-1.5 flex items-center justify-between px-2.5">
              <Link href="/projects" onClick={onNavigate} className="text-[11px] font-semibold uppercase tracking-[0.08em] text-muted hover:text-fg">
                Projects
              </Link>
              <Link href="/projects/new" onClick={onNavigate} className="rounded-md p-0.5 text-muted transition hover:bg-surface-2 hover:text-fg" aria-label="New project">
                <Plus className="size-4" />
              </Link>
            </div>
          ) : (
            <div className="mx-auto mb-2 h-px w-6 bg-line" />
          )}
          <div className="space-y-0.5">
            {projects.map((p) => {
              const included = isProjectIncluded(state.settings, p);
              const open = scoped.tasks.filter((t) => t.projectId === p.id && t.status !== "done").length;
              const active = pathname === `/projects/${p.id}`;
              const link = (
                <Link
                  key={p.id}
                  href={`/projects/${p.id}`}
                  onClick={onNavigate}
                  aria-current={active ? "page" : undefined}
                  className={cn(
                    "flex h-9 items-center gap-2.5 rounded-[10px] px-2 text-[13px] transition-colors",
                    active ? "bg-surface-2 text-fg shadow-[inset_0_0_0_1px_var(--border)]" : "text-fg-2 hover:bg-surface-2/70 hover:text-fg",
                    !included && "opacity-55",
                    collapsed && "justify-center px-0",
                  )}
                >
                  <ProjectIcon project={p} size="sm" />
                  {!collapsed && (
                    <>
                      <span className="flex-1 truncate">{p.shortName}</span>
                      {included ? (
                        open > 0 && <span className="text-[11.5px] tabular-nums text-muted">{open}</span>
                      ) : (
                        <Lock className="size-3.5 text-muted" aria-label="Excluded by privacy settings" />
                      )}
                    </>
                  )}
                </Link>
              );
              return collapsed ? (
                <Tooltip key={p.id} content={`${p.shortName}${included ? "" : " (excluded)"}`} side="right">
                  {link}
                </Tooltip>
              ) : (
                link
              );
            })}
            {!collapsed && (
              <Link
                href="/projects/new"
                onClick={onNavigate}
                className="flex h-9 items-center gap-2.5 rounded-[10px] px-2 text-[13px] text-muted transition hover:bg-surface-2/70 hover:text-fg"
              >
                <span className="flex size-6 items-center justify-center rounded-md border border-dashed border-line-strong">
                  <Plus className="size-3.5" />
                </span>
                New project
              </Link>
            )}
          </div>
        </div>
      </nav>

      <div className="space-y-0.5 border-t border-line px-3 py-3">
        <NavLink item={{ href: "/handover", label: "Handover guide", icon: <BookOpen /> }} collapsed={collapsed} active={isActive("/handover")} onNavigate={onNavigate} />
        <NavLink item={{ href: "/settings", label: "Settings", icon: <Settings /> }} collapsed={collapsed} active={isActive("/settings")} onNavigate={onNavigate} />
        <div className={cn("flex items-center gap-2.5 px-2.5 pt-2", collapsed && "flex-col px-0")}>
          <span className="flex size-7 shrink-0 items-center justify-center rounded-full bg-surface-3 text-[12px] font-semibold text-fg">{state.settings.userName.charAt(0)}</span>
          {!collapsed && (
            <div className="min-w-0 flex-1">
              <p className="truncate text-[13px] font-medium text-fg">{state.settings.userName}</p>
              <DemoBadge className="mt-0.5" label="Demo mode" />
            </div>
          )}
          {collapsed && onToggle && (
            <button onClick={onToggle} className="rounded-lg p-1.5 text-muted transition hover:bg-surface-2 hover:text-fg" aria-label="Expand sidebar">
              <PanelLeftOpen className="size-4" />
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
