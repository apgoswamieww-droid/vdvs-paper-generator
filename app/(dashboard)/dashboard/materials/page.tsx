import type { Metadata } from "next";
import { redirect } from "next/navigation";
import prisma from "@/lib/prisma";
import { requireSession } from "@/lib/session";
import { getTaxonomyTree } from "../questions/actions";
import { MaterialsClient } from "./materials-client";

export const metadata: Metadata = {
  title: "Textbooks & Materials",
  description:
    "Upload standard-wise textbooks and study materials, chunk them, and generate RAG-grounded exam questions.",
};

export default async function MaterialsPage() {
  const session = await requireSession();
  if (session.role !== "SCHOOL_ADMIN" && session.role !== "TEACHER") {
    redirect("/dashboard");
  }

  const [tree, materials] = await Promise.all([
    getTaxonomyTree(),
    prisma.studyMaterial.findMany({
      where: { schoolId: session.schoolId },
      orderBy: { createdAt: "desc" },
      select: {
        id: true,
        title: true,
        medium: true,
        fileName: true,
        mimeType: true,
        fileSize: true,
        status: true,
        errorMessage: true,
        chunkCount: true,
        totalPages: true,
        createdAt: true,
        classLevel: { select: { id: true, name: true } },
        subject: { select: { id: true, name: true, code: true } },
        chapter: { select: { id: true, name: true } },
        uploadedBy: { select: { id: true, name: true } },
      },
    }),
  ]);

  return (
    <MaterialsClient
      initialMaterials={materials.map((m) => ({
        ...m,
        createdAt: m.createdAt.toISOString(),
      }))}
      tree={tree}
      isAdmin={session.role === "SCHOOL_ADMIN"}
    />
  );
}
