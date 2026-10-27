"use client";

import { Bell, ChevronRight, Menu, Moon, Sun } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useTheme } from "@/providers/theme-provider";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/providers/auth-provider";

export function TopNav({ onMenuToggle }: { onMenuToggle: () => void }) {
  const { toggleTheme, theme } = useTheme();
  const { user } = useAuth();
  const section = usePathname().split("/")[1] || "dashboard";
  const title =
    section === "dashboard"
      ? "Overview"
      : section === "redteam"
        ? "Red team"
        : section === "api-keys"
          ? "API keys"
          : section.replaceAll("-", " ");
  return (
    <header className="bg-card flex h-16 shrink-0 items-center justify-between gap-3 border-b px-4 sm:px-6 lg:px-8">
      <div className="flex min-w-0 items-center gap-3 text-sm">
        <Button
          variant="ghost"
          size="icon"
          className="lg:hidden"
          onClick={onMenuToggle}
          aria-label="Open navigation"
        >
          <Menu />
        </Button>
        <Link href="/dashboard" className="text-muted-foreground hidden sm:inline">
          Workspace
        </Link>
        <ChevronRight
          aria-hidden="true"
          className="text-muted-foreground hidden h-3.5 w-3.5 sm:block"
        />
        <span className="truncate font-medium capitalize">{title}</span>
      </div>
      <div className="flex items-center gap-1 sm:gap-2">
        <Button variant="ghost" size="icon" asChild>
          <Link href="/notifications" aria-label="Notifications">
            <Bell />
          </Link>
        </Button>
        <Button
          variant="ghost"
          size="icon"
          onClick={toggleTheme}
          aria-label={theme === "dark" ? "Switch to light theme" : "Switch to dark theme"}
        >
          {theme === "dark" ? <Sun /> : <Moon />}
        </Button>
        <Link
          href="/settings"
          className="ml-2 flex items-center gap-2.5 border-l pl-4"
          aria-label="Account settings"
        >
          <span
            aria-hidden="true"
            className="bg-secondary text-secondary-foreground flex h-8 w-8 items-center justify-center rounded-full text-xs font-semibold"
          >
            {(user?.name || "Guest").slice(0, 2).toUpperCase()}
          </span>
          <span className="hidden max-w-36 truncate text-sm font-medium md:inline">
            {user?.name ?? "Guest"}
          </span>
        </Link>
      </div>
    </header>
  );
}
