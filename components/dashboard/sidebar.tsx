"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useSession } from "next-auth/react";
import { cn } from "@/lib/utils";
import { Sheet, SheetContent, SheetTitle } from "@/components/ui/sheet";
import {
  LayoutDashboard,
  FileText,
  HelpCircle,
  FolderTree,
  Settings,
  PanelLeftClose,
  PanelLeft,
  GraduationCap,
  Building2,
  Users,
  ClipboardCheck,
  ClipboardList,
  FileCheck,
  PenLine,
  Award,
  Sparkles,
  Smartphone,
  ShieldCheck,
  Briefcase,
  ChevronDown,
} from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { ThemeToggle } from "@/components/theme/theme-toggle";

export type NavSubItem = {
  label: string;
  href: string;
  icon?: LucideIcon;
};

export type NavItem = {
  label: string;
  href?: string;
  icon: LucideIcon;
  children?: ReadonlyArray<NavSubItem>;
};

const NAV_ITEMS: ReadonlyArray<NavItem> = [
  { label: "Dashboard", href: "/dashboard", icon: LayoutDashboard },
  { label: "Papers", href: "/dashboard/papers", icon: FileText },
  { label: "Question Bank", href: "/dashboard/questions", icon: HelpCircle },
  { label: "Curriculum", href: "/dashboard/taxonomy", icon: FolderTree },
] as const;

const TEACHER_ITEMS: ReadonlyArray<NavItem> = [
  { label: "Dashboard", href: "/dashboard/teacher", icon: LayoutDashboard },
  { label: "Papers", href: "/dashboard/papers", icon: FileText },
  { label: "Question Bank", href: "/dashboard/questions", icon: HelpCircle },
  { label: "Curriculum", href: "/dashboard/taxonomy", icon: FolderTree },
  { label: "Assignments", href: "/dashboard/teacher/assignments", icon: ClipboardList },
  { label: "Grading", href: "/dashboard/teacher/grading", icon: PenLine },
  { label: "Submissions", href: "/dashboard/teacher/submissions", icon: FileCheck },
  { label: "Review Questions", href: "/dashboard/teacher/questions/review", icon: ClipboardCheck },
] as const;

const STUDENT_ITEMS: ReadonlyArray<NavItem> = [
  { label: "Dashboard", href: "/dashboard/student", icon: LayoutDashboard },
  { label: "My Exams", href: "/dashboard/student/exams", icon: ClipboardList },
  { label: "My Results", href: "/dashboard/student/results", icon: Award },
] as const;

const SCHOOL_ADMIN_ITEMS: ReadonlyArray<NavItem> = [
  { label: "Dashboard", href: "/dashboard", icon: LayoutDashboard },
  {
    label: "Users",
    icon: Users,
    children: [
      { label: "Students", href: "/dashboard/admin/students", icon: GraduationCap },
      { label: "Teachers & Staff", href: "/dashboard/admin/teachers", icon: Briefcase },
    ],
  },
  { label: "Roles & Permissions", href: "/dashboard/admin/roles", icon: ShieldCheck },
  { label: "Classes & Sections", href: "/dashboard/admin/classes", icon: Building2 },
  // AI Generator option hidden as requested:
  // { label: "AI Generator", href: "/dashboard/admin/ai-generator", icon: Sparkles },
  { label: "Review Questions", href: "/dashboard/teacher/questions/review", icon: ClipboardCheck },
  { label: "Papers", href: "/dashboard/papers", icon: FileText },
  { label: "Question Bank", href: "/dashboard/questions", icon: HelpCircle },
  { label: "Curriculum", href: "/dashboard/taxonomy", icon: FolderTree },
] as const;

const SUPER_ADMIN_ITEMS: ReadonlyArray<NavItem> = [
  { label: "Platform", href: "/dashboard/super-admin", icon: Building2 },
  { label: "App Config", href: "/dashboard/super-admin/app-config", icon: Smartphone },
] as const;

// Personal account settings — reachable by every signed-in role (see middleware.ts).
const BOTTOM_NAV_ITEMS: ReadonlyArray<NavItem> = [
  { label: "Settings", href: "/dashboard/settings", icon: Settings },
] as const;

// Role home pages must match exactly, otherwise the generic `startsWith` check in
// isActive() would also light up "Dashboard" while a nested page like
// /dashboard/teacher/grading is open.
const EXACT_MATCH_HREFS = new Set([
  "/dashboard",
  "/dashboard/settings",
  "/dashboard/super-admin",
  "/dashboard/teacher",
  "/dashboard/student",
]);

const SCHOOL_ADMIN_BOTTOM_ITEMS = [
  { label: "School Settings", href: "/dashboard/admin/settings", icon: Settings },
] as const;

export type SchoolBrand = {
  brandName?: string;
  logoUrl?: string;
  darkLogoUrl?: string;
  primaryColor?: string;
  secondaryColor?: string;
  hidePlatformBranding?: boolean;
} | null;

function SidebarContent({
  collapsed,
  onNavClick,
  brand,
}: {
  collapsed?: boolean;
  onNavClick?: () => void;
  brand?: SchoolBrand;
}) {
  const pathname = usePathname();
  const { data: session } = useSession();
  const role = (session?.user as { role?: string } | undefined)?.role;
  let navItems: ReadonlyArray<NavItem> = NAV_ITEMS;
  let bottomNavItems: ReadonlyArray<NavItem> =
    BOTTOM_NAV_ITEMS;
  if (role === "SUPER_ADMIN") {
    navItems = SUPER_ADMIN_ITEMS;
  } else if (role === "SCHOOL_ADMIN") {
    navItems = SCHOOL_ADMIN_ITEMS;
    bottomNavItems = SCHOOL_ADMIN_BOTTOM_ITEMS;
  } else if (role === "TEACHER") {
    navItems = TEACHER_ITEMS;
  } else if (role === "STUDENT") {
    navItems = STUDENT_ITEMS;
  }

  function isActive(href?: string) {
    if (!href) return false;
    if (EXACT_MATCH_HREFS.has(href)) return pathname === href;
    return pathname.startsWith(href);
  }

  const [openMenus, setOpenMenus] = useState<Record<string, boolean>>({});

  return (
    <div className="flex h-full flex-col">
      {/* Logo */}
      <div
        className={cn(
          "flex h-14 items-center gap-2.5 border-b border-sidebar-border px-4 transition-all duration-200",
          collapsed && "justify-center px-0"
        )}
      >
        {brand?.logoUrl ? (
          <img
            src={brand.logoUrl}
            alt={brand.brandName || "Logo"}
            className="h-8 w-8 shrink-0 rounded-lg object-contain bg-background border border-border p-0.5"
          />
        ) : (
          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-primary ring-1 ring-secondary/20">
            <GraduationCap className="h-4.5 w-4.5 text-secondary" />
          </div>
        )}
        {!collapsed && (
          <span className="font-[Rasa] text-sm font-bold tracking-tight text-sidebar-foreground truncate">
            {brand?.brandName || "PaperGen"}
          </span>
        )}
      </div>

      {/* Navigation */}
      <nav className="flex-1 space-y-1 px-3 py-4">
        {navItems.map((item) => {
          const hasChildren = Boolean(item.children && item.children.length > 0);
          const isChildActive = Boolean(item.children?.some((c) => isActive(c.href)));
          const active = item.href ? isActive(item.href) : isChildActive;
          const isOpen = openMenus[item.label] ?? isChildActive;

          if (hasChildren && item.children) {
            if (collapsed) {
              const firstHref = item.children[0]?.href ?? "/dashboard";
              return (
                <Link
                  key={item.label}
                  href={firstHref}
                  onClick={onNavClick}
                  className={cn(
                    "group flex items-center justify-center rounded-lg px-0 py-2 font-[Nunito] text-sm font-medium transition-all duration-150",
                    isChildActive
                      ? "bg-sidebar-accent text-sidebar-primary"
                      : "text-sidebar-foreground/60 hover:bg-sidebar-accent/50 hover:text-sidebar-foreground"
                  )}
                  title={item.label}
                >
                  <item.icon
                    className={cn(
                      "h-4.5 w-4.5 shrink-0 transition-colors",
                      isChildActive
                        ? "text-sidebar-primary"
                        : "text-sidebar-foreground/60 group-hover:text-sidebar-foreground"
                    )}
                  />
                </Link>
              );
            }

            return (
              <div key={item.label} className="space-y-1">
                <button
                  type="button"
                  onClick={() =>
                    setOpenMenus((prev) => ({
                      ...prev,
                      [item.label]: !isOpen,
                    }))
                  }
                  className={cn(
                    "group flex w-full items-center justify-between rounded-lg px-3 py-2 font-[Nunito] text-sm font-medium transition-all duration-150 cursor-pointer select-none",
                    isChildActive
                      ? "bg-sidebar-accent/50 text-sidebar-primary font-semibold"
                      : "text-sidebar-foreground/70 hover:bg-sidebar-accent/50 hover:text-sidebar-foreground"
                  )}
                >
                  <div className="flex items-center gap-3">
                    <item.icon
                      className={cn(
                        "h-4.5 w-4.5 shrink-0 transition-colors",
                        isChildActive
                          ? "text-sidebar-primary"
                          : "text-sidebar-foreground/60 group-hover:text-sidebar-foreground"
                      )}
                    />
                    <span>{item.label}</span>
                  </div>
                  <ChevronDown
                    className={cn(
                      "h-4 w-4 shrink-0 transition-transform duration-200 text-sidebar-foreground/50",
                      isOpen ? "rotate-0" : "-rotate-90"
                    )}
                  />
                </button>

                {isOpen && (
                  <div className="ml-5 border-l border-sidebar-border/80 pl-2.5 my-1 space-y-1">
                    {item.children.map((child) => {
                      const childActive = isActive(child.href);
                      const ChildIcon = child.icon;
                      return (
                        <Link
                          key={child.href}
                          href={child.href}
                          onClick={onNavClick}
                          className={cn(
                            "group flex items-center gap-2.5 rounded-md px-2.5 py-1.5 font-[Nunito] text-xs font-medium transition-all duration-150",
                            childActive
                              ? "bg-sidebar-accent text-sidebar-primary font-semibold shadow-xs"
                              : "text-sidebar-foreground/60 hover:bg-sidebar-accent/40 hover:text-sidebar-foreground"
                          )}
                        >
                          {ChildIcon && (
                            <ChildIcon
                              className={cn(
                                "h-3.5 w-3.5 shrink-0 transition-colors",
                                childActive
                                  ? "text-sidebar-primary"
                                  : "text-sidebar-foreground/50 group-hover:text-sidebar-foreground"
                              )}
                            />
                          )}
                          <span>{child.label}</span>
                        </Link>
                      );
                    })}
                  </div>
                )}
              </div>
            );
          }

          return (
            <Link
              key={item.href ?? item.label}
              href={item.href ?? "#"}
              onClick={onNavClick}
              className={cn(
                "group flex items-center gap-3 rounded-lg px-3 py-2 font-[Nunito] text-sm font-medium transition-all duration-150",
                collapsed && "justify-center px-0",
                active
                  ? "bg-sidebar-accent text-sidebar-primary"
                  : "text-sidebar-foreground/60 hover:bg-sidebar-accent/50 hover:text-sidebar-foreground"
              )}
              title={collapsed ? item.label : undefined}
            >
              <item.icon
                className={cn(
                  "h-4.5 w-4.5 shrink-0 transition-colors",
                  active
                    ? "text-sidebar-primary"
                    : "text-sidebar-foreground/60 group-hover:text-sidebar-foreground"
                )}
              />
              {!collapsed && <span>{item.label}</span>}
            </Link>
          );
        })}
      </nav>

      {/* Bottom nav */}
      {bottomNavItems.length > 0 && (
        <div className="border-t border-sidebar-border px-3 py-4 space-y-1">
          {bottomNavItems.map((item) => {
          const active = isActive(item.href);
          return (
            <Link
              key={item.href ?? item.label}
              href={item.href ?? "#"}
              onClick={onNavClick}
              className={cn(
                "group flex items-center gap-3 rounded-lg px-3 py-2 font-[Nunito] text-sm font-medium transition-all duration-150",
                collapsed && "justify-center px-0",
                active
                  ? "bg-sidebar-accent text-sidebar-primary"
                  : "text-sidebar-foreground/60 hover:bg-sidebar-accent/50 hover:text-sidebar-foreground"
              )}
              title={collapsed ? item.label : undefined}
            >
              <item.icon
                className={cn(
                  "h-4.5 w-4.5 shrink-0 transition-colors",
                  active
                    ? "text-sidebar-primary"
                    : "text-sidebar-foreground/60 group-hover:text-sidebar-foreground"
                )}
              />
              {!collapsed && <span>{item.label}</span>}
            </Link>
          );
        })}

          <div className={cn("pt-2", collapsed && "flex justify-center")}>
            <ThemeToggle
              showLabel={!collapsed}
              className={cn(
                collapsed ? "w-9 px-0 justify-center" : "w-full justify-between"
              )}
            />
          </div>
        </div>
      )}
    </div>
  );
}

export function DashboardSidebar({
  collapsed,
  onToggleCollapsed,
  brand,
}: {
  /**
   * Collapse state, owned by the layout shell. It has to live above the
   * sidebar because the content column pads itself by the sidebar's width —
   * if the sidebar alone held this, the content would keep reserving the
   * expanded width and leave a blank strip behind on collapse.
   */
  collapsed?: boolean;
  onToggleCollapsed?: () => void;
  brand?: SchoolBrand;
} = {}) {
  // Fall back to local state so the sidebar still works standalone.
  const [ownCollapsed, setOwnCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);

  const isCollapsed = collapsed ?? ownCollapsed;
  const toggleCollapsed =
    onToggleCollapsed ?? (() => setOwnCollapsed((o) => !o));

  useEffect(() => {
    const handler = () => setMobileOpen((o) => !o);
    window.addEventListener("toggle-sidebar", handler);
    return () => window.removeEventListener("toggle-sidebar", handler);
  }, []);

  return (
    <>
      {/* Desktop */}
      <aside
        className={cn(
          "hidden lg:flex lg:flex-col lg:fixed lg:inset-y-0 lg:z-30 border-r border-sidebar-border bg-sidebar transition-all duration-200",
          isCollapsed ? "lg:w-16" : "lg:w-60"
        )}
      >
        <SidebarContent collapsed={isCollapsed} brand={brand} />
        <button
          type="button"
          onClick={toggleCollapsed}
          aria-label={isCollapsed ? "Expand sidebar" : "Collapse sidebar"}
          title={isCollapsed ? "Expand sidebar" : "Collapse sidebar"}
          aria-expanded={!isCollapsed}
          className="absolute -right-3 top-16 z-40 flex h-6 w-6 items-center justify-center rounded-full border border-sidebar-border bg-sidebar text-sidebar-foreground/60 shadow-md transition-all hover:bg-sidebar-accent hover:text-sidebar-foreground"
        >
          {isCollapsed ? (
            <PanelLeft className="h-3 w-3" />
          ) : (
            <PanelLeftClose className="h-3 w-3" />
          )}
        </button>
      </aside>

      {/* Mobile — opened from header toggle, rendered as full overlay */}
      <div className="lg:hidden">
        <Sheet open={mobileOpen} onOpenChange={setMobileOpen}>
          <SheetContent side="left" className="w-60 p-0 bg-sidebar border-sidebar-border">
            <SheetTitle className="sr-only">Navigation</SheetTitle>
            <SidebarContent onNavClick={() => setMobileOpen(false)} brand={brand} />
          </SheetContent>
        </Sheet>
      </div>
    </>
  );
}
