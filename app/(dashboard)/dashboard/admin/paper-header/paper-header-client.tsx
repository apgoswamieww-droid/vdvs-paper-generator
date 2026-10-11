"use client";

import { useMemo, useState } from "react";
import { toast } from "sonner";
import { useRouter } from "next/navigation";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { ShieldAlert, Save, X } from "lucide-react";
import { updateSchoolSettings } from "../settings/actions";
import {
  deleteHeaderTemplate,
  saveHeaderTemplate,
  type HeaderTemplateDTO,
} from "../../papers/actions";
import { HeaderBuilderCanvas } from "@/components/paper/header-builder-canvas";
import {
  buildHeaderContext,
  defaultCanvasFromSchool,
  type HeaderConfig,
} from "@/lib/paper-header";

export type PaperHeaderSchoolValue = {
  name: string;
  logoUrl: string;
  board: "GSEB" | "CBSE";
  address: string;
  phone: string;
  academicYear: string;
  defaultInstructions: string;
  watermarkText: string;
  headerConfig: HeaderConfig | null;
};

export function PaperHeaderClient({
  school,
  templates: initialTemplates,
  auditSchoolId,
}: {
  school: PaperHeaderSchoolValue;
  templates: HeaderTemplateDTO[];
  auditSchoolId: string | null;
}) {
  const router = useRouter();

  const [papers, setPapers] = useState({
    defaultInstructions: school.defaultInstructions,
    watermarkText: school.watermarkText,
  });

  const schoolProfile = {
    name: school.name,
    logoUrl: school.logoUrl || null,
    address: school.address || null,
    phone: school.phone || null,
    board: school.board,
    academicYear: school.academicYear || null,
  };

  const initialHeader: HeaderConfig = school.headerConfig ?? {
    rows: [],
    canvas: defaultCanvasFromSchool(schoolProfile),
  };
  const [headerConfig, setHeaderConfig] = useState<HeaderConfig>(initialHeader);

  const [templates, setTemplates] = useState<HeaderTemplateDTO[]>(initialTemplates);
  const [templateName, setTemplateName] = useState("");
  const [templateBusy, setTemplateBusy] = useState(false);
  const [savingSection, setSavingSection] = useState<string | null>(null);

  async function saveCurrentAsTemplate() {
    const name = templateName.trim();
    if (!name) {
      toast.error("Give the template a name first.");
      return;
    }
    setTemplateBusy(true);
    try {
      const saved = await saveHeaderTemplate({ name, config: headerConfig });
      if ("error" in saved) {
        toast.error(saved.error);
      } else {
        setTemplates((prev) => [
          ...prev.filter((t) => t.id !== saved.id && t.name !== saved.name),
          saved,
        ]);
        setTemplateName("");
        toast.success(`Template "${saved.name}" saved.`);
      }
    } catch {
      toast.error("Could not save the template.");
    } finally {
      setTemplateBusy(false);
    }
  }

  async function removeTemplate(template: HeaderTemplateDTO) {
    if (!window.confirm(`Delete the template "${template.name}"? Papers using it fall back to the school default header.`)) {
      return;
    }
    setTemplateBusy(true);
    try {
      const result = await deleteHeaderTemplate(template.id);
      if (result.success) {
        setTemplates((prev) => prev.filter((t) => t.id !== template.id));
        toast.success("Template deleted.");
      } else {
        toast.error(result.error || "Could not delete the template.");
      }
    } catch {
      toast.error("Could not delete the template.");
    } finally {
      setTemplateBusy(false);
    }
  }

  const headerContext = useMemo(
    () =>
      buildHeaderContext({
        paperTitle: "",
        date: null,
        className: "",
        subjectName: "",
        totalMarks: 0,
        duration: null,
        school: schoolProfile,
      }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    []
  );

  async function savePapers(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setSavingSection("papers");
    const result = await updateSchoolSettings({
      section: "papers",
      ...papers,
      headerConfig,
      schoolId: auditSchoolId ?? undefined,
    });
    setSavingSection(null);
    if (!result.success) {
      toast.error(result.error ?? "Could not save the settings.");
      return;
    }
    toast.success("Settings saved.");
    router.refresh();
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-[Rasa] text-3xl font-bold tracking-tight">Paper Header Design</h1>
        <p className="font-[Nunito] mt-1 text-sm text-muted-foreground">
          Design default paper headers and manage templates for {school.name}.
        </p>
      </div>

      {auditSchoolId && (
        <div className="flex items-center gap-2.5 rounded-lg border border-amber-500/30 bg-amber-500/10 px-4 py-3 text-sm text-amber-300">
          <ShieldAlert className="h-4 w-4 shrink-0" />
          Audit mode — editing <strong className="font-semibold">{school.name}</strong> as a super admin.
        </div>
      )}

      <Card className="border-border/50">
        <CardHeader>
          <CardTitle className="font-[Rasa] text-lg font-semibold">Paper Defaults</CardTitle>
          <CardDescription className="font-[Nunito] text-xs">
            Pre-filled into every new paper and used by the PDF engine. Teachers can override per paper.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={savePapers} className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="p-instructions">Default Instructions</Label>
              <Textarea
                id="p-instructions"
                rows={5}
                value={papers.defaultInstructions}
                onChange={(e) => setPapers({ ...papers, defaultInstructions: e.target.value })}
                placeholder={"Answer all questions.\nEach question carries the marks shown beside it.\nCalculators are not allowed."}
              />
              <p className="text-[11px] text-muted-foreground">Printed in the instructions box on page 1 of every paper.</p>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="p-watermark">Watermark Text</Label>
              <Input
                id="p-watermark"
                value={papers.watermarkText}
                onChange={(e) => setPapers({ ...papers, watermarkText: e.target.value })}
                placeholder="e.g. CONFIDENTIAL — SCHOOL NAME"
                maxLength={100}
              />
              <p className="text-[11px] text-muted-foreground">Repeated diagonally across every page of the PDF.</p>
            </div>

            <div className="space-y-2 border-t border-border/50 pt-4">
              <div>
                <Label>Default Header Design</Label>
                <p className="text-[11px] text-muted-foreground">
                  New papers start from this layout. Drag blocks, resize them and pick a preview — then save.
                </p>
              </div>
              <HeaderBuilderCanvas
                value={headerConfig}
                onChange={setHeaderConfig}
                context={headerContext}
                logoUrl={schoolProfile.logoUrl}
                schoolDefault={initialHeader}
                schoolProfile={schoolProfile}
              />
            </div>

            {/* ── Heading template library ── */}
            <div className="space-y-3 border-t border-border/50 pt-4">
              <div>
                <Label>Saved Heading Templates</Label>
                <p className="text-[11px] text-muted-foreground">
                  Save any design as a named template, then pick it on a paper (Create Paper →
                  Heading Template, or Customize on the paper page).
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <Input
                  value={templateName}
                  onChange={(e) => setTemplateName(e.target.value)}
                  placeholder="Template name, e.g. Unit Test — GSEB"
                  maxLength={80}
                  className="h-9 max-w-xs flex-1"
                />
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => void saveCurrentAsTemplate()}
                  disabled={templateBusy}
                  className="gap-1.5"
                >
                  <Save className="h-4 w-4" />
                  {templateBusy ? "Saving…" : "Save current design as template"}
                </Button>
              </div>

              {templates.length === 0 ? (
                <p className="rounded-lg border border-dashed border-border/60 p-3 text-xs text-muted-foreground">
                  No templates yet — the design you are editing can be saved above.
                </p>
              ) : (
                <ul className="divide-y divide-border/50 rounded-lg border border-border/60">
                  {templates.map((t) => (
                    <li key={t.id} className="flex flex-wrap items-center justify-between gap-2 p-2.5">
                      <span className="flex items-center gap-2 text-sm">
                        {t.name}
                        <span
                          className={`rounded px-1.5 py-0.5 text-[10px] uppercase tracking-wide ${
                            t.kind === "EXAM"
                              ? "bg-violet-500/15 text-violet-300"
                              : "bg-sky-500/15 text-sky-300"
                          }`}
                        >
                          {t.kind === "EXAM" ? "Exam" : "Custom"}
                        </span>
                      </span>
                      <span className="flex items-center gap-1.5">
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          disabled={templateBusy}
                          onClick={() => {
                            setHeaderConfig(t.config);
                            toast.info(`Loaded "${t.name}" into the editor.`);
                          }}
                        >
                          Load into editor
                        </Button>
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          disabled={templateBusy}
                          className="text-red-400 hover:text-red-300"
                          onClick={() => void removeTemplate(t)}
                        >
                          <X className="h-3.5 w-3.5" />
                        </Button>
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            <div className="flex items-center justify-end gap-3 border-t border-border/50 pt-4">
              <Button type="submit" disabled={savingSection === "papers"} className="gap-1.5 font-[Nunito]">
                <Save className="h-4 w-4" />
                {savingSection === "papers" ? "Saving…" : "Save paper defaults"}
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
