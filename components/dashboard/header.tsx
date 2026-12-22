"use client";

import Link from "next/link";
import { useSession, signOut } from "next-auth/react";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import {
  Bell,
  LogOut,
  User,
  ChevronDown,
  PanelLeft,
} from "lucide-react";
import { toast } from "sonner";
import { useNotifications, timeAgo } from "@/components/dashboard/use-notifications";
import { metaFor } from "@/components/dashboard/notification-meta";
import { ThemeToggle } from "@/components/theme/theme-toggle";

const ROLE_LABELS: Record<string, string> = {
  SUPER_ADMIN: "Super Admin",
  SCHOOL_ADMIN: "School Admin",
  TEACHER: "Teacher",
  STUDENT: "Student",
};

export function DashboardHeader({ avatarUrl }: { avatarUrl?: string | null }) {
  const { data: session, status } = useSession();
  const {
    items,
    unreadCount,
    markRead,
    markAllRead,
    push,
    enablePush,
    disablePush,
    pushBusy,
  } = useNotifications();
  const user = (session?.user ?? null) as Record<string, unknown> | null;
  const name = typeof user?.name === "string" ? user.name : "User";
  const email = typeof user?.email === "string" ? user.email : "";
  const avatarImg = avatarUrl ?? "";
  const role = typeof user?.role === "string" ? user.role : "";
  const roleLabel = role ? (ROLE_LABELS[role] ?? role) : "User";
  const nameParts = name.trim().split(/\s+/).filter(Boolean);
  const initials =
    nameParts.length > 1
      ? (nameParts[0][0] + nameParts[nameParts.length - 1][0]).toUpperCase()
      : (name[0] ?? "U").toUpperCase();

  async function handleSignOut() {
    await signOut({ redirect: false });
    window.location.assign("/login");
  }

  async function handleTogglePush() {
    if (push.subscribed) {
      await disablePush();
      toast.success("Browser push notifications turned off.");
      return;
    }
    const ok = await enablePush();
    if (ok) {
      toast.success("Push notifications are on — you'll hear from us even when this tab is closed.");
    } else {
      toast.error(
        push.permission === "denied"
          ? "Notifications are blocked. Allow them for this site in your browser settings."
          : "Could not turn on push notifications."
      );
    }
  }

  const showPushPrompt = push.supported && !push.subscribed;
  const shownItems = items.slice(0, 8);

  return (
    <header
      className="saas-topbar sticky-top z-20 d-flex align-items-center justify-content-between px-3 px-lg-4"
      style={{ height: 56 }}
    >
      {/* Left: mobile sidebar toggle */}
      <Button
        variant="ghost"
        size="icon-sm"
        className="flex-shrink-0 lg:hidden"
        onClick={() => window.dispatchEvent(new CustomEvent("toggle-sidebar"))}
      >
        <PanelLeft size={20} />
      </Button>

      {/* Left: desktop spacer */}
      <div className="d-none d-lg-block" />

      {/* Right: theme toggle + notification + profile */}
      <div className="d-flex align-items-center gap-2">
        {/* ── Dark / Light / System Mode Toggle ── */}
        <ThemeToggle />

        {/* ── Notification Bell Dropdown ── */}
        <DropdownMenu>
          <DropdownMenuTrigger
            aria-label="Notifications"
            render={
              <button
                type="button"
                aria-label="Notifications"
                className="btn btn-outline-secondary btn-sm position-relative d-inline-flex align-items-center justify-content-center rounded-circle border"
                style={{ width: 36, height: 36 }}
              />
            }
          >
            <Bell size={17} />
            {unreadCount > 0 && (
              <span
                className="position-absolute top-0 start-100 translate-middle badge rounded-pill bg-danger"
                style={{ fontSize: 10 }}
              >
                {unreadCount > 99 ? "99+" : unreadCount}
              </span>
            )}
          </DropdownMenuTrigger>

          <DropdownMenuContent align="end" className="p-0" style={{ width: 320 }}>
            <DropdownMenuGroup>
              <DropdownMenuLabel className="d-flex align-items-center justify-content-between px-3 py-2 border-bottom">
                <span className="fw-bold text-body small">Notifications</span>
                {unreadCount > 0 && (
                  <button
                    type="button"
                    onClick={() => void markAllRead()}
                    className="btn btn-link btn-sm p-0 text-decoration-none fw-semibold"
                    style={{ fontSize: 11 }}
                  >
                    Mark all read
                  </button>
                )}
              </DropdownMenuLabel>
            </DropdownMenuGroup>

            {/* Push opt-in — only shown until the browser is subscribed */}
            {showPushPrompt && (
              <div className="border-b border-border bg-muted/40 px-4 py-2.5">
                {push.permission === "denied" ? (
                  <p className="font-[Nunito] text-[11px] leading-snug text-muted-foreground">
                    Push notifications are blocked. Allow notifications for this site in your
                    browser settings to get alerted outside this tab.
                  </p>
                ) : (
                  <div className="flex items-center justify-between gap-3">
                    <p className="font-[Nunito] text-[11px] leading-snug text-muted-foreground">
                      Get a browser notification when something is assigned to you — even with
                      this tab closed.
                    </p>
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      disabled={pushBusy}
                      onClick={() => void handleTogglePush()}
                      className="h-7 shrink-0 font-[Nunito] text-[11px]"
                    >
                      {pushBusy ? "Enabling…" : "Turn on"}
                    </Button>
                  </div>
                )}
              </div>
            )}

            {/* Notification list */}
            <div className="max-h-80 overflow-y-auto">
              {shownItems.length === 0 && (
                <div className="px-4 py-6 text-center">
                  <p className="font-[Nunito] text-sm font-semibold">No notifications yet</p>
                  <p className="font-[Nunito] text-xs text-muted-foreground mt-1">
                    Questions assigned to you for review will show up here.
                  </p>
                </div>
              )}

              {shownItems.map((item) => {
                const meta = metaFor(item.type);
                const Icon = meta.icon;
                const unread = !item.readAt;
                return (
                  <DropdownMenuItem
                    key={item.id}
                    render={
                      <Link href={item.url ?? "/dashboard/notifications"} />
                    }
                    onClick={() => {
                      if (unread) void markRead(item.id);
                    }}
                    className={`items-start gap-3 rounded-none px-4 py-3 ${
                      unread ? "bg-secondary/5" : ""
                    }`}
                  >
                    <div
                      className={`mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg ${meta.bg}`}
                    >
                      <Icon className={`h-4 w-4 ${meta.color}`} />
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2">
                        <p className="font-[Nunito] text-sm font-semibold truncate">{item.title}</p>
                        {unread && (
                          <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-secondary" />
                        )}
                      </div>
                      {item.body && (
                        <p className="font-[Nunito] text-xs text-muted-foreground truncate">
                          {item.body}
                        </p>
                      )}
                      <p className="font-[Nunito] text-[10px] text-muted-foreground/70 mt-0.5">
                        {timeAgo(item.createdAt)}
                      </p>
                    </div>
                  </DropdownMenuItem>
                );
              })}
            </div>

            <DropdownMenuSeparator />
            <div className="p-2">
              <Link
                href="/dashboard/notifications"
                className="flex w-full items-center justify-center gap-1.5 rounded-md px-2 py-1.5 font-[Nunito] text-xs text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
              >
                View all notifications
              </Link>
            </div>
          </DropdownMenuContent>
        </DropdownMenu>

        {/* Divider */}
        <div className="vr mx-1 my-2" />

        {/* ── Profile Dropdown ── */}
        <DropdownMenu>
          <DropdownMenuTrigger
            render={
              <button
                type="button"
                className="btn btn-sm d-inline-flex align-items-center gap-2 rounded-pill border bg-body px-2 py-1 text-start"
              />
            }
          >
            <Avatar size="sm">
              <AvatarImage src={avatarImg || undefined} alt={name} />
              <AvatarFallback className="bg-primary text-white fw-bold" style={{ fontSize: 11 }}>
                {initials}
              </AvatarFallback>
            </Avatar>
            <div className="d-none d-sm-flex flex-column text-start lh-1 pe-1" style={{ maxWidth: 140 }}>
              <span className="fw-semibold text-body text-truncate" style={{ fontSize: 12 }}>
                {status === "loading" ? "…" : name}
              </span>
              <span className="text-body-secondary text-truncate" style={{ fontSize: 10 }}>
                {status === "loading" ? "…" : roleLabel}
              </span>
            </div>
            <ChevronDown size={14} className="d-none d-sm-block text-body-secondary flex-shrink-0" />
          </DropdownMenuTrigger>

          <DropdownMenuContent align="end" style={{ minWidth: 230 }}>
            <DropdownMenuGroup>
              <DropdownMenuLabel className="p-3">
                <div className="d-flex align-items-center gap-2">
                  <Avatar>
                    <AvatarImage src={avatarImg || undefined} alt={name} />
                    <AvatarFallback className="bg-primary text-white fw-bold small">
                      {initials}
                    </AvatarFallback>
                  </Avatar>
                  <div className="min-w-0">
                    <p className="fw-bold text-body mb-0 small text-truncate">{name}</p>
                    <p className="text-body-secondary mb-0 text-truncate" style={{ fontSize: 11 }}>
                      {email || roleLabel}
                    </p>
                  </div>
                </div>
              </DropdownMenuLabel>
            </DropdownMenuGroup>
            <DropdownMenuSeparator />
            <DropdownMenuItem render={<Link href="/dashboard/settings" />}>
              <User size={15} />
              Profile &amp; Settings
            </DropdownMenuItem>
            <DropdownMenuItem variant="destructive" onClick={() => void handleSignOut()}>
              <LogOut size={15} />
              Sign Out
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    </header>
  );
}
