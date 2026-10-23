import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, Edit2, AlertCircle } from "lucide-react";
import { requireSession } from "@/lib/session";
import { getPaperForWizardEdit, getLanguageQuestionCounts } from "../../actions";
import { PaperBuilderWizard } from "../../new/paper-builder-wizard";
import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import { UnpublishPaperButton } from "./unpublish-button";

interface PageProps {
  params: Promise<{ id: string }>;
  searchParams?: Promise<Record<string, string | string[] | undefined>>;
}

export const metadata: Metadata = {
  title: "Edit Paper",
  description: "Edit questions, pattern, and layout of an unpublished paper.",
};

export default async function EditPaperPage({ params, searchParams }: PageProps) {
  await requireSession();
  const { id } = await params;
  const sp = searchParams ? await searchParams : {};
  const rawStep = typeof sp?.step === "string" ? parseInt(sp.step, 10) : undefined;
  const initialStep = rawStep && rawStep >= 1 && rawStep <= 7 ? rawStep : undefined;

  const [paper, counts] = await Promise.all([

    getPaperForWizardEdit(id),
    getLanguageQuestionCounts(["ENGLISH", "GUJARATI"]).catch(() => ({
      englishCount: 0,
      gujaratiCount: 0,
      totalForSelected: 0,
    })),
  ]);

  if (!paper) {
    notFound();
  }

  // If paper is published, show clear guidance with unpublish action
  if (paper.status === "PUBLISHED") {
    return (
      <div className="space-y-6 max-w-4xl mx-auto py-8">
        <div className="flex items-center gap-3 text-sm text-muted-foreground">
          <Link
            href="/dashboard/papers"
            className="inline-flex items-center gap-1.5 hover:text-foreground transition-colors"
          >
            <ArrowLeft className="h-4 w-4" />
            <span>Back to Papers</span>
          </Link>
        </div>

        <div className="rounded-2xl border border-amber-500/30 bg-amber-500/10 p-6 sm:p-8 space-y-5">
          <div className="flex items-center gap-3">
            <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-amber-500/20 text-amber-600 dark:text-amber-400 border border-amber-500/30">
              <AlertCircle className="h-6 w-6" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <Badge
                  variant="outline"
                  className="bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border-emerald-500/30 text-xs font-bold py-0.5 px-2.5 rounded-full"
                >
                  Published Paper
                </Badge>
              </div>
              <h2 className="font-heading text-xl font-bold tracking-tight text-foreground mt-1">
                Paper is Published — Editing is Locked
              </h2>
            </div>
          </div>

          <p className="text-sm text-muted-foreground leading-relaxed">
            The paper <strong className="text-foreground">"{paper.title}"</strong> is currently in
            published status. Exam papers can be edited as per flow when unpublished. To modify
            questions, sections, language, or layout, please unpublish the paper first.
          </p>

          <div className="flex flex-wrap items-center gap-3 pt-2">
            <UnpublishPaperButton paperId={paper.id} />
            <Link
              href="/dashboard/papers"
              className={buttonVariants({ variant: "outline" })}
            >
              Back to Paper Listing
            </Link>
          </div>
        </div>
      </div>
    );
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
            <Edit2 className="h-7 w-7 text-primary" />
            Edit Paper
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Modify exam details, questions, layout, and instructions for{" "}
            <span className="font-semibold text-foreground">"{paper.title}"</span>.
          </p>
        </div>
      </div>

      {/* Multi-step Paper Builder Wizard pre-loaded with paper data */}
      <PaperBuilderWizard initialCounts={counts} initialPaper={paper} initialStep={initialStep} />
    </div>
  );
}
