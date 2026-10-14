import { DashboardShell } from "@/components/dashboard/dashboard-shell";
import prisma from "@/lib/prisma";
import { getSession } from "@/lib/session";
import { parseWhiteLabelConfig } from "@/lib/plans";

export default async function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  // The avatar may be a large self-uploaded data-URL, so it is served from the
  // DB here instead of the session cookie (a big cookie breaks sign-in).
  const session = await getSession();
  let avatarUrl: string | null = null;
  let brand: {
    brandName?: string;
    logoUrl?: string;
    darkLogoUrl?: string;
    primaryColor?: string;
    secondaryColor?: string;
    hidePlatformBranding?: boolean;
  } | null = null;

  if (session?.id) {
    const me = await prisma.user.findUnique({
      where: { id: session.id },
      select: {
        avatarUrl: true,
        school: {
          select: {
            name: true,
            logoUrl: true,
            whiteLabelConfig: true,
          },
        },
      },
    });
    avatarUrl = me?.avatarUrl ?? null;
    if (me?.school) {
      const wl = parseWhiteLabelConfig(me.school.whiteLabelConfig);
      if (wl.enabled) {
        brand = {
          brandName: wl.brandName || me.school.name,
          logoUrl: wl.logoUrl || me.school.logoUrl || undefined,
          darkLogoUrl: wl.darkLogoUrl || undefined,
          primaryColor: wl.primaryColor,
          secondaryColor: wl.secondaryColor,
          hidePlatformBranding: wl.hidePlatformBranding,
        };
      }
    }
  }

  return (
    <DashboardShell avatarUrl={avatarUrl} brand={brand}>
      {children}
    </DashboardShell>
  );
}