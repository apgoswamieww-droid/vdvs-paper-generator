import type { Metadata } from "next";
import Link from "next/link";
import { Plus, FilePlus, ArrowRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { listPapers } from "./actions";
import { PapersClient } from "./papers-client";

export const metadata: Metadata = {
  title: "Papers",
  description: "Create, manage, and export exam papers.",
};

export default async function PapersPage() {
  const result = await listPapers({ page: 1, pageSize: 20 });

  if (result.items.length > 0) {
    return <PapersClient initialData={result} />;
  }

  // When no papers exist, show initial empty state with Create Paper CTA
  return (
    <div className="space-y-6">
      {/* Header section with Create Paper button */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="font-heading text-3xl font-bold tracking-tight text-foreground">
            Papers
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Create, manage, and export question papers for exams and assessments.
          </p>
        </div>

        <Link href="/dashboard/papers/new" id="create-paper-button-link">
          <Button
            id="create-paper-btn"
            size="lg"
            className="gap-2 shadow-md hover:shadow-lg transition-all duration-200 cursor-pointer font-medium"
          >
            <Plus className="h-4 w-4" />
            Create Paper
          </Button>
        </Link>
      </div>

      {/* Main Empty / Starter State with Call-To-Action */}
      <div className="relative overflow-hidden rounded-2xl border border-dashed border-border/80 bg-gradient-to-b from-card/60 via-card/30 to-background/50 p-12 text-center backdrop-blur-md shadow-sm">
        <div className="mx-auto flex h-20 w-20 items-center justify-center rounded-3xl bg-primary/10 text-primary shadow-inner ring-1 ring-primary/20 mb-5">
          <FilePlus className="h-10 w-10 stroke-[1.75]" />
        </div>

        <h2 className="text-xl font-bold text-foreground">No papers generated yet</h2>
        <p className="mx-auto mt-2 max-w-md text-sm text-muted-foreground leading-relaxed">
          Get started by creating your first exam paper. You can configure sections, questions, marks, and layout step-by-step.
        </p>

        <div className="mt-6 flex items-center justify-center gap-3">
          <Link href="/dashboard/papers/new">
            <Button
              id="empty-state-create-paper-btn"
              size="lg"
              className="gap-2 cursor-pointer font-medium shadow-sm hover:shadow"
            >
              <Plus className="h-4 w-4" />
              Create Paper
              <ArrowRight className="h-4 w-4 opacity-70" />
            </Button>
          </Link>
        </div>
      </div>
    </div>
  );
}
