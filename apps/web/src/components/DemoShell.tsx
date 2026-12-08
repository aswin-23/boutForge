"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import {
  CalendarDays,
  Home,
  LayoutDashboard,
  Menu,
  Network,
  PlusCircle,
  Settings,
  Shield,
  Trophy,
  Upload,
  Users,
  X,
} from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { APP_NAME } from "@boutforge/shared";
import { MOCK_CLUB, MOCK_PROFILE } from "@/lib/mock-data";

const DEMO_NAV: { href: string; label: string; icon: LucideIcon }[] = [
  { href: "/demo", label: "Overview", icon: Home },
  { href: "/demo/dashboard", label: "Dashboard", icon: LayoutDashboard },
  { href: "/demo/fighters", label: "Fighters", icon: Users },
  { href: "/demo/fixtures", label: "Fixtures", icon: Trophy },
  { href: "/demo/fixtures/new", label: "Create Fixture", icon: PlusCircle },
  { href: "/demo/fixtures/preview", label: "Bracket Preview", icon: Network },
  { href: "/demo/events", label: "Events", icon: CalendarDays },
  { href: "/demo/import", label: "Import", icon: Upload },
  { href: "/demo/settings", label: "Settings", icon: Settings },
  { href: "/demo/admin", label: "Admin", icon: Shield },
];

export function DemoShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const [navOpen, setNavOpen] = useState(false);

  // Close the phone menu after navigating.
  useEffect(() => setNavOpen(false), [pathname]);

  // Highlight only the most specific matching item (e.g. "Bracket Preview", not also "Fixtures").
  const activeHref = DEMO_NAV.filter(
    (item) =>
      pathname === item.href || (item.href !== "/demo" && pathname.startsWith(`${item.href}/`))
  ).sort((a, b) => b.href.length - a.href.length)[0]?.href;

  return (
    <div className="flex min-h-screen min-h-[100dvh]">
      {navOpen && (
        <button
          type="button"
          aria-label="Close navigation menu"
          className="no-print fixed inset-0 z-40 bg-black/50 lg:hidden"
          onClick={() => setNavOpen(false)}
        />
      )}

      <aside
        className={`no-print fixed inset-y-0 left-0 z-50 flex w-[min(100vw-3rem,16rem)] shrink-0 flex-col bg-navy text-white transition-transform duration-200 ease-out lg:static lg:z-auto lg:min-h-screen lg:w-64 lg:translate-x-0 ${
          navOpen ? "translate-x-0" : "-translate-x-full"
        }`}
      >
        <div className="border-b border-white/10 p-4 sm:p-6">
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0">
              <h1 className="text-lg font-bold sm:text-xl">{APP_NAME}</h1>
              <p className="mt-1 truncate text-sm text-white/60">{MOCK_CLUB.name}</p>
              <span className="mt-2 inline-block rounded bg-yellow-500/20 px-2 py-0.5 text-xs text-yellow-200">
                Demo Mode
              </span>
            </div>
            <button
              type="button"
              aria-label="Close menu"
              onClick={() => setNavOpen(false)}
              className="rounded-lg p-2 text-white/70 hover:bg-white/10 hover:text-white lg:hidden"
            >
              <X className="h-5 w-5" aria-hidden />
            </button>
          </div>
        </div>
        <nav className="flex-1 space-y-1 overflow-y-auto p-3 sm:p-4">
          {DEMO_NAV.map((item) => {
            const Icon = item.icon;
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`flex items-center gap-3 rounded-lg px-4 py-3 text-sm font-medium transition-colors sm:py-2 ${
                  item.href === activeHref
                    ? "bg-boxing text-white"
                    : "text-white/70 hover:bg-white/10 hover:text-white"
                }`}
              >
                <Icon className="h-4 w-4 shrink-0" aria-hidden />
                {item.label}
              </Link>
            );
          })}
        </nav>
        <div className="space-y-2 border-t border-white/10 p-3 sm:p-4">
          <Link href="/login" className="block text-center text-sm text-white/70 hover:text-white">
            Real login →
          </Link>
        </div>
      </aside>

      <main className="flex min-w-0 flex-1 flex-col overflow-auto">
        <header className="no-print sticky top-0 z-30 flex items-center justify-between gap-3 border-b border-gray-200 bg-white px-4 py-3 sm:px-6 lg:px-8 lg:py-4">
          <div className="flex min-w-0 items-center gap-3">
            <button
              type="button"
              aria-label="Open navigation menu"
              aria-expanded={navOpen}
              onClick={() => setNavOpen(true)}
              className="rounded-lg border border-gray-200 p-2 text-navy hover:bg-gray-50 lg:hidden"
            >
              <Menu className="h-5 w-5" aria-hidden />
            </button>
            <p className="truncate text-sm text-gray-500">
              <span className="font-medium text-navy lg:hidden">Demo · </span>
              <span className="hidden sm:inline">Mock data preview — no backend required</span>
              <span className="sm:hidden">Mock data</span>
            </p>
          </div>
          <div className="shrink-0 text-xs text-gray-600 sm:text-sm">
            <span className="hidden sm:inline">{MOCK_PROFILE.full_name} · </span>club admin
          </div>
        </header>
        <div className="page-content">{children}</div>
      </main>
    </div>
  );
}
