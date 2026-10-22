"use server";

import { revalidatePath } from "next/cache";
import prisma from "@/lib/prisma";
import { requireSession } from "@/lib/session";
import { normalizeStoredHeaderConfig, type HeaderConfig } from "@/lib/paper-header";
import type { ActionState } from "@/lib/validations";
import { Prisma } from "@prisma/client";

export type HeaderTemplateDTO = {
  id: string;
  name: string;
  kind: "CUSTOM" | "EXAM";
  config: HeaderConfig;
  updatedAt: string;
};

const templateSelect = {
  id: true,
  name: true,
  kind: true,
  config: true,
  updatedAt: true,
} as const;

export async function listHeaderTemplates(): Promise<HeaderTemplateDTO[]> {
  const { schoolId } = await requireSession();
  const rows = await prisma.headerTemplate.findMany({
    where: { schoolId },
    orderBy: [{ kind: "asc" }, { name: "asc" }],
    select: templateSelect,
  });

  return rows.map((r) => ({
    id: r.id,
    name: r.name,
    kind: r.kind,
    config: normalizeStoredHeaderConfig(r.config),
    updatedAt: r.updatedAt.toISOString(),
  }));
}

export async function saveHeaderTemplate(
  input: { id?: string; name: string; kind?: "CUSTOM" | "EXAM"; config: HeaderConfig }
): Promise<HeaderTemplateDTO | { error: string }> {
  const { schoolId } = await requireSession();
  const name = String(input.name ?? "").trim();
  if (!name) return { error: "Template name is required." };
  if (name.length > 80) return { error: "Template name must be 80 characters or fewer." };

  const config = normalizeStoredHeaderConfig(input.config);
  const kind: "CUSTOM" | "EXAM" = input.kind === "EXAM" ? "EXAM" : "CUSTOM";

  try {
    const scoped = input.id
      ? await prisma.headerTemplate.findFirst({
          where: { id: input.id, schoolId },
          select: { id: true },
        })
      : null;
    const byName = await prisma.headerTemplate.findFirst({
      where: { schoolId, name },
      select: { id: true },
    });
    const targetId = scoped?.id ?? byName?.id ?? null;
    if (input.id && !scoped) {
      return { error: "Template not found." };
    }

    const data = {
      name,
      kind,
      config: config as unknown as Prisma.InputJsonValue,
    };
    const row = targetId
      ? await prisma.headerTemplate.update({
          where: { id: targetId },
          data,
          select: templateSelect,
        })
      : await prisma.headerTemplate.create({
          data: { ...data, schoolId },
          select: templateSelect,
        });

    revalidatePath("/dashboard/admin/paper-header");
    return {
      id: row.id,
      name: row.name,
      kind: row.kind,
      config: normalizeStoredHeaderConfig(row.config),
      updatedAt: row.updatedAt.toISOString(),
    };
  } catch {
    return { error: "Could not save the template. Please try again." };
  }
}

export async function deleteHeaderTemplate(id: string): Promise<ActionState> {
  const { schoolId } = await requireSession();
  try {
    await prisma.headerTemplate.deleteMany({ where: { id, schoolId } });
    revalidatePath("/dashboard/admin/paper-header");
    return { success: true, message: "Template deleted." };
  } catch {
    return { success: false, error: "Could not delete the template." };
  }
}
