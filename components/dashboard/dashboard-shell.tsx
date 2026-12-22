"use client";

// ============================================================
//  Dashboard shell — sidebar + content column.
//
//  The sidebar is `lg:fixed`, so the content column has to pad itself by
//  exactly the sidebar's width. That width changes when the sidebar
//  collapses, so the two must share one piece of state: when the sidebar
//  held it alone, collapsing left the content still padded to the expanded
//  width and a blank strip appeared where the sidebar used to be.
//
//  This is a client component so it can hold that state. The layout stays
//  a server component and only passes through the avatar it already loaded.
// ============================================================

import { useState, type ReactNode } from "react";
import { cn } from "@/lib/utils";
import { DashboardSidebar } from "./sidebar";
import { DashboardHeader } from "./header";

/** Kept in sync with the sidebar's width classes below. */
const EXPANDED = "lg:pl-60"; // 15rem
const COLLAPSED = "lg:pl-16"; // 4rem

export function DashboardShell({
  avatarUrl,
  brand,
  children,
}: {
  avatarUrl: string | null;
  brand?: {
    brandName?: string;
    logoUrl?: string;
    darkLogoUrl?: string;
    primaryColor?: string;
    secondaryColor?: string;
    hidePlatformBranding?: boolean;
  } | null;
  children: ReactNode;
}) {
  const [collapsed, setCollapsed] = useState(false);

  return (
    <div className="min-vh-100 bg-body-tertiary">
      <DashboardSidebar
        brand={brand}
        collapsed={collapsed}
        onToggleCollapsed={() => setCollapsed((o) => !o)}
      />

      {/* Content column — offset by the sidebar's current width. */}
      <div
        data-collapsed={collapsed ? "true" : "false"}
        className={cn(
          "d-flex flex-column flex-grow-1 min-vh-100 transition-all duration-200",
          collapsed ? COLLAPSED : EXPANDED
        )}
      >
        <DashboardHeader avatarUrl={avatarUrl} />

        <main className="flex-grow-1 overflow-auto p-3 p-lg-4">
          <div className="container-fluid px-0">{children}</div>
        </main>
      </div>
    </div>
  );
}
