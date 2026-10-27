"use client";

import { useEffect, useRef } from "react";
import {
  BarChart3,
  Bell,
  Bot,
  Building2,
  Calendar,
  ClipboardList,
  Database,
  FileText,
  FlaskConical,
  Folder,
  Key,
  LayoutDashboard,
  LogOut,
  PlayCircle,
  Settings,
  Shield,
  SlidersHorizontal,
  Target,
  TrendingUp,
  X,
} from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";
import { useAuth } from "@/providers/auth-provider";
import { Button } from "@/components/ui/button";

const navGroups = [
  {
    heading: "Workspace",
    items: [
      { label: "Overview", href: "/dashboard", icon: LayoutDashboard },
      { label: "Projects", href: "/projects", icon: Folder },
    ],
  },
  {
    heading: "Evaluate & test",
    items: [
      { label: "Evaluations", href: "/evaluations", icon: Target },
      { label: "Evaluation runs", href: "/runs", icon: PlayCircle },
      { label: "Agent runs", href: "/agents/runs", icon: Bot },
      { label: "Red team", href: "/redteam/definitions", icon: Shield },
      { label: "Attack runs", href: "/redteam/runs", icon: PlayCircle },
      { label: "Experiments", href: "/experiments", icon: FlaskConical },
      { label: "Datasets", href: "/datasets", icon: Database },
      { label: "Profiles", href: "/profiles", icon: SlidersHorizontal },
      { label: "Metrics", href: "/metrics", icon: BarChart3 },
    ],
  },
  {
    heading: "Insights",
    items: [
      { label: "Analytics", href: "/analytics", icon: TrendingUp },
      { label: "Reports", href: "/reports", icon: FileText },
    ],
  },
  {
    heading: "Manage",
    items: [
      { label: "Organizations", href: "/organizations", icon: Building2 },
      { label: "Schedules", href: "/schedules", icon: Calendar },
      { label: "API keys", href: "/api-keys", icon: Key },
      { label: "Notifications", href: "/notifications", icon: Bell },
      { label: "Audit logs", href: "/audit", icon: ClipboardList },
      { label: "Settings", href: "/settings", icon: Settings },
    ],
  },
];

export function Sidebar({ open, onClose }: { open: boolean; onClose: () => void }) {
  const pathname = usePathname();
  const { logout } = useAuth();
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const element = dialog.current;
    if (open && !element?.open) element?.showModal();
    if (!open && element?.open) element.close();
  }, [open]);
  useEffect(() => {
    const desktop = window.matchMedia("(min-width: 1024px)");
    const closeOnDesktop = () => {
      if (desktop.matches && open) onClose();
    };
    closeOnDesktop();
    desktop.addEventListener("change", closeOnDesktop);
    return () => desktop.removeEventListener("change", closeOnDesktop);
  }, [open, onClose]);

  const content = (
    <>
      <div className="flex h-20 shrink-0 items-center justify-between px-5">
        <Link
          href="/dashboard"
          onClick={onClose}
          className="flex items-center gap-3"
          aria-label="RedOps overview"
        >
          <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-rose-500 text-white shadow-lg shadow-rose-950/20">
            <Shield className="h-5 w-5" />
          </span>
          <span>
            <span className="block text-xl font-semibold tracking-tight text-white">
              RedOps<span className="text-rose-400">.</span>
            </span>
            <span className="block text-[10px] font-medium tracking-[0.16em] text-slate-400 uppercase">
              AI evaluation platform
            </span>
          </span>
        </Link>
        <Button
          variant="ghost"
          size="icon"
          className="text-slate-300 lg:hidden"
          onClick={onClose}
          aria-label="Close navigation"
        >
          <X />
        </Button>
      </div>
      <nav
        aria-label="Main navigation"
        className="min-h-0 flex-1 space-y-6 overflow-y-auto px-3 py-4"
      >
        {navGroups.map((group) => (
          <div key={group.heading}>
            <h2 className="mb-2 px-3 text-[10px] font-semibold tracking-[0.14em] text-slate-400 uppercase">
              {group.heading}
            </h2>
            <div className="space-y-0.5">
              {group.items.map((item) => {
                const active = pathname === item.href || pathname.startsWith(item.href + "/");
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    onClick={onClose}
                    aria-current={active ? "page" : undefined}
                    className={cn(
                      "flex items-center gap-3 rounded-lg border px-3 py-2 text-[13px] font-medium transition-colors",
                      active
                        ? "border-rose-400/20 bg-rose-400/10 text-rose-200"
                        : "border-transparent text-slate-300 hover:bg-white/5 hover:text-white",
                    )}
                  >
                    <item.icon
                      aria-hidden="true"
                      className={cn(
                        "h-4 w-4 shrink-0",
                        active ? "text-rose-400" : "text-slate-400",
                      )}
                    />
                    <span>{item.label}</span>
                    {active && (
                      <span
                        aria-hidden="true"
                        className="ml-auto h-1.5 w-1.5 rounded-full bg-rose-400"
                      />
                    )}
                  </Link>
                );
              })}
            </div>
          </div>
        ))}
      </nav>
      <div className="shrink-0 border-t border-white/10 p-3">
        <Button
          variant="ghost"
          size="sm"
          className="w-full justify-start text-slate-300 hover:bg-white/5 hover:text-white"
          onClick={() => {
            logout();
            onClose();
          }}
        >
          <LogOut />
          Sign out
        </Button>
      </div>
    </>
  );
  return (
    <>
      <aside className="hidden h-dvh w-64 shrink-0 flex-col border-r border-slate-800 bg-slate-950 lg:flex">
        {content}
      </aside>
      <dialog
        ref={dialog}
        aria-label="Navigation"
        onClick={(event) => {
          if (event.target === event.currentTarget) onClose();
        }}
        onCancel={onClose}
        onClose={onClose}
        className="fixed inset-y-0 left-0 m-0 h-dvh max-h-none w-72 max-w-[85vw] border-0 bg-slate-950 p-0 text-white shadow-2xl backdrop:bg-slate-950/60 backdrop:backdrop-blur-sm"
      >
        <div className="flex h-full flex-col">{open ? content : null}</div>
      </dialog>
    </>
  );
}
