import { createHash } from "node:crypto";

import prisma from "@/lib/prisma";
import { parseWhiteLabelConfig } from "@/lib/plans";

export const PLATFORM_NAME = "SchoolPaperGen";
export const DEFAULT_PRIMARY_COLOR = "#4F46E5";
export const DEFAULT_SECONDARY_COLOR = "#F59E0B";
export const DEFAULT_LOGIN_TITLE = "Welcome back";
export const DEFAULT_LOGIN_SUBTITLE = "Sign in to your school account";

const HEX_COLOR = /^#(?:[0-9a-f]{3}|[0-9a-f]{6}|[0-9a-f]{8})$/i;
const SCHOOL_SLUG = /^[a-z0-9][a-z0-9-]{0,63}$/;
const MAX_EMBEDDED_IMAGE_LENGTH = 64_000;

export type BrandingSchoolRow = {
  id: string;
  name: string;
  slug: string;
  logoUrl: string | null;
  isActive: boolean;
  whiteLabelConfig: unknown;
};

export type PublicSchool = {
  id: string;
  slug: string;
  name: string;
  logoUrl: string | null;
};

export type ResolvedBranding = {
  enabled: boolean;
  brandName: string;
  primaryColor: string;
  secondaryColor: string;
  headerBgColor: string;
  logoUrl: string | null;
  loginTitle: string;
  loginSubtitle: string;
  loginBannerUrl: string | null;
  supportEmail: string | null;
  supportPhone: string | null;
  footerText: string | null;
  hidePlatformBranding: boolean;
};

export type PublicSchoolBranding = {
  version: string;
  school: PublicSchool;
  branding: ResolvedBranding;
};

export function normalizeSchoolSlug(value: string | null | undefined): string | null {
  const slug = value?.trim().toLowerCase();
  if (!slug || !SCHOOL_SLUG.test(slug)) return null;
  return slug;
}

function validColor(value: string | undefined, fallback: string): string {
  const color = value?.trim();
  if (!color || !HEX_COLOR.test(color)) return fallback;
  return color.toUpperCase();
}

/**
 * `School.logoUrl` can be a self-uploaded data-URL. Keep the public boot
 * payload small by ignoring anything above a reasonable embedded-image size.
 */
function safeImageUrl(value: string | null | undefined): string | null {
  const url = value?.trim();
  if (!url) return null;
  if (/^https?:\/\//i.test(url)) return url;
  if (/^data:image\//i.test(url)) {
    return url.length <= MAX_EMBEDDED_IMAGE_LENGTH ? url : null;
  }
  return null;
}

function trimmed(value: string | undefined): string | null {
  const text = value?.trim();
  return text ? text : null;
}

/**
 * Pure resolver shared by the public branding API and the mobile login
 * response. It never throws for missing/invalid white-label fields; the
 * platform defaults win instead.
 */
export function resolveSchoolBranding(school: BrandingSchoolRow): PublicSchoolBranding {
  const config = parseWhiteLabelConfig(school.whiteLabelConfig);
  const enabled = config.enabled;

  const primaryColor = enabled
    ? validColor(config.primaryColor, DEFAULT_PRIMARY_COLOR)
    : DEFAULT_PRIMARY_COLOR;
  const secondaryColor = enabled
    ? validColor(config.secondaryColor, DEFAULT_SECONDARY_COLOR)
    : DEFAULT_SECONDARY_COLOR;
  const headerBgColor = enabled
    ? validColor(config.headerBgColor, primaryColor)
    : primaryColor;
  const brandName = (enabled ? config.brandName || school.name : PLATFORM_NAME).trim();

  const branding: ResolvedBranding = {
    enabled,
    brandName: brandName || PLATFORM_NAME,
    primaryColor,
    secondaryColor,
    headerBgColor,
    logoUrl: enabled
      ? safeImageUrl(config.logoUrl) ?? safeImageUrl(school.logoUrl)
      : null,
    loginTitle: (enabled ? config.loginTitle : undefined) || DEFAULT_LOGIN_TITLE,
    loginSubtitle:
      (enabled ? config.loginSubtitle : undefined) || DEFAULT_LOGIN_SUBTITLE,
    loginBannerUrl: enabled ? safeImageUrl(config.loginBannerUrl) : null,
    supportEmail: enabled ? trimmed(config.supportEmail) : null,
    supportPhone: enabled ? trimmed(config.supportPhone) : null,
    footerText: enabled ? trimmed(config.footerText) : null,
    hidePlatformBranding: enabled ? config.hidePlatformBranding : false,
  };

  const payloadWithoutVersion = {
    school: {
      id: school.id,
      slug: school.slug,
      name: school.name,
      logoUrl: safeImageUrl(school.logoUrl),
    },
    branding,
  };

  const version = createHash("sha256")
    .update(JSON.stringify(payloadWithoutVersion))
    .digest("hex")
    .slice(0, 16);

  return {
    version,
    ...payloadWithoutVersion,
  };
}

export async function getSchoolBrandingBySlug(
  rawSlug: string | null | undefined
): Promise<PublicSchoolBranding | null> {
  const slug = normalizeSchoolSlug(rawSlug);
  if (!slug) return null;

  const school = await prisma.school.findUnique({
    where: { slug },
    select: {
      id: true,
      name: true,
      slug: true,
      logoUrl: true,
      isActive: true,
      whiteLabelConfig: true,
    },
  });

  if (!school || !school.isActive) return null;
  return resolveSchoolBranding(school);
}
