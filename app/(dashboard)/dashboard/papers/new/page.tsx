import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { ArrowLeft, FileText } from "lucide-react";
import { PaperBuilderWizard } from "./paper-builder-wizard";
import { getLanguageQuestionCounts } from "../actions";

export const metadata: Metadata = {
  title: "Create Paper",
  description: "Create and configure a new exam paper.",
};

interface PageProps {
  searchParams?: Promise<Record<string, string | string[] | undefined>>;
}

export default async function CreatePaperPage({ searchParams }: PageProps) {
  const sp = searchParams ? await searchParams : {};
  const editId =
    typeof sp?.edit === "string"
      ? sp.edit
      : typeof sp?.paperId === "string"
      ? sp.paperId
      : null;

  if (editId) {
    redirect(`/dashboard/papers/${editId}/edit`);
  }

  const rawStep = typeof sp?.step === "string" ? parseInt(sp.step, 10) : undefined;
  const initialStep = rawStep && rawStep >= 1 && rawStep <= 7 ? rawStep : undefined;

  let initialCounts = {
    englishCount: 0,
    gujaratiCount: 0,
    totalForSelected: 0,
  };

  try {
    initialCounts = await getLanguageQuestionCounts(["ENGLISH"]);
  } catch (err) {
    console.error("Could not load initial language question counts:", err);
  }

  return (
    <div className="space-y-6">
      {/* Top Navigation & Breadcrumb */}
      <div className="flex items-center gap-3 text-sm text-muted-foreground">
        <Link
          href="/dashboard/papers"
          className="inline-flex items-center gap-1.5 hover:text-foreground transition-colors"
        >
          <ArrowLeft className="h-4 w-4" />
          <span>Back to Papers</span>
        </Link>
      </div>

      {/* Page Title Header */}
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between border-b border-border/60 pb-5">
        <div>
          <h1 className="font-heading text-3xl font-bold tracking-tight text-foreground flex items-center gap-2.5">
            <FileText className="h-7 w-7 text-primary" />
            Create New Paper
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Configure exam details, select medium, and build your customized question paper.
          </p>
        </div>
      </div>

      {/* Multi-step Paper Builder Wizard */}
      <PaperBuilderWizard initialCounts={initialCounts} initialStep={initialStep} />
    </div>
  );
}

