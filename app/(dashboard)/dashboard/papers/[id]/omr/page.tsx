import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, ScanLine } from "lucide-react";
import { requireSession } from "@/lib/session";
import { getPaperForOmrGenerator } from "../../actions";
import { OmrGeneratorWizard } from "./omr-generator-wizard";
import { Badge } from "@/components/ui/badge";

interface PageProps {
  params: Promise<{ id: string }>;
}

export const metadata: Metadata = {
  title: "Custom OMR Generator",
  description: "Customize and generate printable OMR answer sheets and master answer keys for paper.",
};

export default async function PaperOmrPage({ params }: PageProps) {
  await requireSession();
  const { id } = await params;

  const paper = await getPaperForOmrGenerator(id);

  if (!paper) {
    notFound();
  }

  return (
    <div className="space-y-6 max-w-7xl mx-auto py-4 sm:py-6 animate-in fade-in duration-300">
      {/* Top Breadcrumb & Paper Info Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 pb-4 border-b border-border/60">
        <div>
          <div className="flex items-center gap-2 mb-1.5">
            <Link
              href="/dashboard/papers"
              className="inline-flex items-center gap-1.5 text-xs text-muted-foreground hover:text-foreground font-medium transition-colors"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              <span>Back to Papers</span>
            </Link>
            <span className="text-muted-foreground/40">•</span>
            <span className="text-xs font-semibold text-purple-600 dark:text-purple-400 uppercase tracking-wider flex items-center gap-1">
              <ScanLine className="h-3.5 w-3.5" />
              <span>OMR Generator</span>
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <h1 className="font-heading text-2xl font-bold tracking-tight text-foreground">
              {paper.title}
            </h1>
            <Badge
              variant="outline"
              className="text-xs bg-purple-500/10 text-purple-600 dark:text-purple-400 border-purple-500/30 font-bold"
            >
              {paper.totalQuestions} Questions
            </Badge>
            {paper.subjectName && (
              <Badge variant="secondary" className="text-xs font-medium">
                {paper.subjectName}
              </Badge>
            )}
            {paper.className && (
              <Badge variant="outline" className="text-xs text-muted-foreground">
                {paper.className}
              </Badge>
            )}
            <Badge variant="secondary" className="text-xs font-mono">
              {paper.totalMarks} Marks
            </Badge>
          </div>
        </div>
      </div>

      {/* Interactive Step-Wise OMR Wizard */}
      <OmrGeneratorWizard paper={paper} />
    </div>
  );
}
