import type { Metadata } from "next";
import Link from "next/link";
import { Lock, ArrowRight } from "lucide-react";
import prisma from "@/lib/prisma";
import { requireSession } from "@/lib/session";
import { ProfileClient } from "../admin/profile/profile-client";

export const metadata: Metadata = {
  title: "Settings",
  description: "Manage your personal account details and password.",
};

// Personal account settings — available to every signed-in role (see middleware.ts).
// Reuses the same client as the school-admin profile page so there is one implementation.
export default async function SettingsPage({
  searchParams,
}: {
  searchParams?: Promise<{ force?: string }>;
}) {
  const session = await requireSession();
  const params = searchParams ? await searchParams : {};

  const me = await prisma.user.findUnique({
    where: { id: session.id },
    select: {
      name: true,
      email: true,
      avatarUrl: true,
      createdAt: true,
      mustChangePassword: true,
      role: true,
    },
  });

  if (!me) {
    return (
      <div className="rounded-lg border border-red-500/30 bg-red-500/10 p-4 text-sm text-red-300">
        Account not found. Please sign out and back in.
      </div>
    );
  }

  const isForced = params.force === "1" || me.mustChangePassword || session.mustChangePassword;
  const destination = me.role === "STUDENT" ? "/dashboard/student" : "/dashboard";

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="font-[Rasa] text-3xl font-bold tracking-tight">Settings</h1>
          <p className="font-[Nunito] mt-1 text-sm text-muted-foreground">
            Manage your personal details and secure your account.
          </p>
        </div>
        {me.role === "STUDENT" && (
          <Link
            href="/dashboard/student"
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-primary hover:underline"
          >
            ← Back to Student Dashboard
          </Link>
        )}
      </div>

      {isForced && (
        <div className="rounded-2xl border border-amber-500/40 bg-gradient-to-r from-amber-500/15 via-orange-500/10 to-amber-500/15 p-4 sm:p-5 shadow-sm">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-start gap-3">
              <div className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-amber-500/20 text-amber-600 dark:text-amber-400">
                <Lock className="h-5 w-5" />
              </div>
              <div>
                <h3 className="font-semibold text-amber-900 dark:text-amber-200">
                  Password Update Required
                </h3>
                <p className="mt-0.5 text-xs sm:text-sm text-amber-800/80 dark:text-amber-300/80">
                  You are currently using an initial temporary password. Please set a new personal password below.
                </p>
              </div>
            </div>
            <Link
              href={destination}
              className="inline-flex items-center justify-center rounded-xl border border-amber-500/40 bg-background/80 px-3.5 py-1.5 text-xs font-semibold text-foreground shadow-sm hover:bg-accent shrink-0"
            >
              Continue to Dashboard
              <ArrowRight className="ml-1.5 h-3.5 w-3.5" />
            </Link>
          </div>
        </div>
      )}

      <ProfileClient
        profile={{
          name: me.name ?? "",
          email: me.email,
          avatarUrl: me.avatarUrl ?? "",
          memberSince: me.createdAt.getFullYear(),
        }}
        forcePasswordChange={Boolean(isForced)}
        userRole={me.role}
      />
    </div>
  );
}
