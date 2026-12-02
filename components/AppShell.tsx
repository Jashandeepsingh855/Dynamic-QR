"use client";

import { useState, type ReactNode } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  LayoutGrid,
  PlusCircle,
  LogOut,
  Search,
  Menu,
  X,
  Nfc,
  Receipt,
  FilePlus2,
  ClipboardCheck,
  BarChart3,
  Settings,
} from "lucide-react";
import { createClient } from "@/lib/supabase/client";

interface AppShellProps {
  userEmail: string;
  searchQuery?: string;
  onSearchChange?: (value: string) => void;
  children: ReactNode;
}

export function AppShell({
  userEmail,
  searchQuery,
  onSearchChange,
  children,
}: AppShellProps) {
  const pathname = usePathname();
  const router = useRouter();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [signingOut, setSigningOut] = useState(false);

  const initials = userEmail.slice(0, 2).toUpperCase() || "TR";
  const isBillingSection = pathname.startsWith("/bills");
  const isTrackerSection = pathname.startsWith("/tracker");
  const isInvoiceOrTracker = isBillingSection || isTrackerSection;

  async function handleSignOut() {
    setSigningOut(true);
    try {
      if (typeof window !== "undefined") {
        Object.keys(window.localStorage)
          .filter((k) => k.startsWith("tapreview_billing_"))
          .forEach((k) => window.localStorage.removeItem(k));
      }
      const supabase = createClient();
      await supabase.auth.signOut();
      router.push("/login");
      router.refresh();
    } finally {
      setSigningOut(false);
    }
  }

  const navSections = [
    {
      title: "QR & NFC Cards",
      items: [
        {
          href: "/dashboard",
          label: "Dashboard & Cards",
          icon: LayoutGrid,
          active: pathname === "/dashboard",
        },
        {
          href: "/cards/new",
          label: "Create New Card",
          icon: PlusCircle,
          active: pathname.startsWith("/cards/new"),
        },
      ],
    },
    {
      title: "Billing & Invoices",
      items: [
        {
          href: "/bills/new",
          label: "New Invoice",
          icon: FilePlus2,
          active: pathname.startsWith("/bills/new"),
        },
        {
          href: "/bills",
          label: "All Invoices",
          icon: Receipt,
          active: pathname === "/bills",
        },
      ],
    },
    {
      title: "Agency Tracker",
      items: [
        {
          href: "/tracker",
          label: "Job & Payment Tracker",
          icon: ClipboardCheck,
          active: pathname === "/tracker",
        },
        {
          href: "/tracker/sales",
          label: "Monthly Sales & Services",
          icon: BarChart3,
          active: pathname.startsWith("/tracker/sales"),
        },
      ],
    },
  ];

  return (
    <div className="min-h-screen bg-[#F8FAFC] text-[#0F172A]">
      {/* Mobile backdrop */}
      {mobileOpen && (
        <div
          className="fixed inset-0 z-40 bg-slate-950/50 backdrop-blur-xs lg:hidden print:hidden"
          onClick={() => setMobileOpen(false)}
        />
      )}

      {/* Sidebar (260px fixed on desktop) */}
      <aside
        data-lenis-prevent
        className={`fixed left-0 top-0 h-full w-[260px] bg-white border-r border-slate-200 z-50 flex flex-col justify-between select-none transition-transform duration-200 overflow-y-auto overscroll-contain print:hidden ${
          mobileOpen ? "translate-x-0" : "-translate-x-full lg:translate-x-0"
        }`}
      >
        <div className="flex flex-col">
          <div className="h-16 px-4 flex items-center justify-between border-b border-slate-200">
            <Link
              href="/dashboard"
              className="flex items-center gap-2.5"
              onClick={() => setMobileOpen(false)}
            >
              <div className="w-8 h-8 rounded-lg bg-[#2563EB] flex items-center justify-center text-white shadow-xs">
                <Nfc className="w-4 h-4" />
              </div>
              <span className="font-heading text-[15px] font-bold text-slate-900 tracking-tight">
                TapReview
              </span>
            </Link>
            <div className="flex items-center gap-1.5">
              <span className="px-2 py-0.5 rounded border border-slate-200 bg-slate-100 text-slate-700 font-mono text-[10px] font-semibold uppercase tracking-wider">
                Console
              </span>
              <button
                type="button"
                aria-label="Close navigation menu"
                onClick={() => setMobileOpen(false)}
                className="lg:hidden p-1 rounded text-slate-500 hover:bg-slate-100"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          <nav className="flex flex-col gap-3.5 p-2.5 mt-1 overflow-y-auto">
            {navSections.map((section, idx) => (
              <div
                key={section.title}
                className={idx > 0 ? "pt-3 border-t border-slate-100" : ""}
              >
                <p className="px-3 pb-1.5 font-mono text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                  {section.title}
                </p>
                <div className="flex flex-col gap-1">
                  {section.items.map((item) => {
                    const Icon = item.icon;
                    return (
                      <Link
                        key={item.href}
                        href={item.href}
                        onClick={() => setMobileOpen(false)}
                        className={`flex items-center gap-2.5 px-3 py-2.5 rounded-lg text-sm transition-all ${
                          item.active
                            ? "bg-[#0F172A] text-white font-semibold shadow-xs"
                            : "text-slate-600 hover:bg-slate-100 hover:text-slate-900 font-medium"
                        }`}
                      >
                        <Icon
                          className={`w-[18px] h-[18px] ${
                            item.active ? "text-slate-200" : "text-slate-400"
                          }`}
                        />
                        <span>{item.label}</span>
                      </Link>
                    );
                  })}
                </div>
              </div>
            ))}
          </nav>
        </div>

        {/* User Footer Card */}
        <div className="p-2.5 border-t border-slate-200">
          <div className="p-2.5 bg-slate-50 border border-slate-200 rounded-lg flex flex-col gap-2">
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-md bg-[#2563EB] text-white font-bold text-xs flex items-center justify-center shrink-0">
                {initials}
              </div>
              <div className="flex-1 min-w-0">
                <div className="flex items-center justify-between gap-1">
                  <p className="text-[13px] font-semibold text-slate-900 truncate">
                    Reseller Admin
                  </p>
                  <span className="px-1.5 py-0.5 rounded border border-emerald-200 bg-emerald-50 text-emerald-700 font-mono text-[9px] uppercase tracking-wide font-semibold">
                    Live
                  </span>
                </div>
                <p className="text-[11px] text-slate-500 truncate">
                  {userEmail}
                </p>
              </div>
            </div>
            <div className="pt-1.5 border-t border-slate-200 space-y-1">
              <Link
                href="/settings"
                onClick={() => setMobileOpen(false)}
                className={`w-full flex items-center justify-center gap-1.5 py-1.5 px-2 rounded text-xs font-medium transition-colors ${
                  pathname === "/settings"
                    ? "bg-[#0F172A] text-white font-semibold"
                    : "text-slate-700 hover:bg-slate-200/70"
                }`}
              >
                <Settings className="w-3.5 h-3.5" />
                <span>UPI &amp; Brand Settings</span>
              </Link>
              <button
                type="button"
                disabled={signingOut}
                onClick={handleSignOut}
                className="w-full flex items-center justify-center gap-1.5 py-1.5 px-2 rounded text-slate-600 hover:text-rose-700 hover:bg-rose-50 font-mono text-[11px] font-medium transition-colors"
              >
                <LogOut className="w-3.5 h-3.5" />
                <span>{signingOut ? "Signing out..." : "Log Out"}</span>
              </button>
            </div>
          </div>
        </div>
      </aside>

      {/* Main Content Wrapper */}
      <div className="lg:pl-[260px] print:pl-0 min-w-0 overflow-x-hidden">
        <header className="fixed top-0 left-0 lg:left-[260px] right-0 h-16 bg-white/95 backdrop-blur-md border-b border-slate-200 z-30 flex items-center justify-between gap-2 px-3 sm:px-6 print:hidden">
          <div className="flex items-center gap-2 sm:gap-3 flex-1 min-w-0 max-w-md">
            <button
              type="button"
              aria-label="Open navigation menu"
              onClick={() => setMobileOpen(true)}
              className="lg:hidden p-2 rounded-lg text-slate-600 hover:bg-slate-100 border border-slate-200 shrink-0"
            >
              <Menu className="w-4 h-4" />
            </button>

            {onSearchChange ? (
              <div className="relative w-full min-w-0">
                <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                <input
                  type="text"
                  value={searchQuery ?? ""}
                  onChange={(e) => onSearchChange(e.target.value)}
                  placeholder={
                    isTrackerSection
                      ? "Search client, #, slug..."
                      : isBillingSection
                      ? "Search invoice #, client..."
                      : "Search business, slug..."
                  }
                  className="w-full pl-9 pr-2.5 py-1.5 bg-slate-50 rounded-lg text-xs sm:text-sm text-slate-900 placeholder:text-slate-400 border border-slate-200 focus:border-[#2563EB] focus:bg-white focus:outline-none transition-all"
                />
              </div>
            ) : (
              <div className="flex items-center gap-1.5 sm:gap-2 text-xs text-slate-500 font-medium truncate">
                <span className="hidden sm:inline">TapReview Manager</span>
                <span className="hidden sm:inline text-slate-300">/</span>
                <span className="text-slate-800 font-semibold truncate">
                  {isTrackerSection
                    ? "Agency Tracker"
                    : isBillingSection
                    ? "Billing & Invoices"
                    : pathname === "/settings"
                    ? "UPI & Brand Settings"
                    : "QR & NFC Studio"}
                </span>
              </div>
            )}
          </div>

          <div className="flex items-center gap-2 sm:gap-3 shrink-0">
            <div className="hidden md:flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-emerald-50 border border-emerald-200">
              <span className="w-1.5 h-1.5 rounded-full bg-[#10B981] animate-pulse" />
              <span className="font-mono text-[11px] text-emerald-800 font-medium">
                Cloud Sync Active
              </span>
            </div>
            <Link
              href={isInvoiceOrTracker ? "/bills/new" : "/cards/new"}
              className="inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 sm:py-2 rounded-lg bg-[#2563EB] hover:bg-blue-700 text-white text-xs font-semibold shadow-xs transition-colors whitespace-nowrap"
            >
              {isInvoiceOrTracker ? (
                <FilePlus2 className="w-3.5 h-3.5 shrink-0" />
              ) : (
                <PlusCircle className="w-3.5 h-3.5 shrink-0" />
              )}
              <span className="hidden xs:inline sm:inline">
                {isInvoiceOrTracker ? "New Invoice" : "New Card"}
              </span>
              <span className="xs:hidden sm:hidden">
                {isInvoiceOrTracker ? "Invoice" : "Card"}
              </span>
            </Link>
          </div>
        </header>

        <main className="pt-16 min-h-screen print:pt-0">{children}</main>
      </div>
    </div>
  );
}
