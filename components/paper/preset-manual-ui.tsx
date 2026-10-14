"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Badge } from "@/components/ui/badge";
import { KaTeXRenderer } from "@/components/shared/katex-text";
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion";
import { Save, ArrowRight } from "lucide-react";
import { type ExamPreset } from "@/lib/exam-presets";
import { type TaxonomyNode, type QuestionListDTO } from "@/app/(dashboard)/dashboard/questions/actions";
import { MEDIUMS } from "@/lib/validations";

interface PresetManualUIProps {
  preset: ExamPreset;
  sections: { id: string; title: string; questionIds: string[]; questionType?: string }[];
  toggleQuestion: (q: QuestionListDTO) => void;
  taxonomy: TaxonomyNode[];
  questionDetails: Record<string, QuestionListDTO>;
  
  // Search state & dispatch
  qMedium: string;
  setQMedium: (m: string) => void;
  qSubjectId: string;
  setQSubjectId: (m: string) => void;
  qChapterId: string;
  setQChapterId: (m: string) => void;
  qType: string;
  setQType: (m: string) => void;
  qDifficulty: string;
  setQDifficulty: (m: string) => void;
  searchQuestions: (page?: number, overrides?: { subjectId?: string; chapterId?: string }) => void;
  questionResults: QuestionListDTO[];
  questionTotal: number;
  questionPage: number;
  isSearching: boolean;

  // Save / Next Step callbacks
  onSavePaper?: () => void;
  onNextStep?: () => void;
  isSaving?: boolean;
}

export function PresetManualUI({
  preset,
  sections,
  toggleQuestion,
  taxonomy,
  questionDetails,
  qMedium, setQMedium,
  qSubjectId, setQSubjectId,
  qChapterId, setQChapterId,
  qType, setQType,
  qDifficulty, setQDifficulty,
  searchQuestions,
  questionResults,
  questionTotal,
  questionPage,
  isSearching,
  onSavePaper,
  onNextStep,
  isSaving = false,
}: PresetManualUIProps) {
  const [showOptions, setShowOptions] = useState(false);
  const [showSolution, setShowSolution] = useState(false);

  const subjects = Array.from(new Set(preset.sections.map((s) => s.title.split(" — ")[0])));
  const [activeSubjectTab, setActiveSubjectTab] = useState(subjects[0]);
  
  const handleSubjectTabChange = (subj: string) => {
    setActiveSubjectTab(subj);
    setQSubjectId("");
    setQChapterId("");
    setQType("");
    setQDifficulty("");
  };

  const classesWithSubject = taxonomy.filter(c => 
    c.children.some(s => s.name === activeSubjectTab && (!qMedium || s.medium === qMedium))
  );

  return (
    <div className="space-y-4 mt-4">
      <div className="flex justify-between items-center bg-card p-2 rounded-lg border">
        <div className="flex gap-2">
          {subjects.map(subj => {
            const subjectSections = preset.sections.filter(s => s.title.startsWith(subj));
            const subjectMaxMarksEach = subjectSections[0]?.marksEach || 4;
            const selectedCount = sections.filter(s => s.title.startsWith(subj)).reduce((n, s) => n + s.questionIds.length, 0);
            return (
              <Button 
                key={subj} 
                variant={activeSubjectTab === subj ? "default" : "outline"}
                onClick={() => handleSubjectTabChange(subj)}
              >
                {subj} ({selectedCount} x {subjectMaxMarksEach} = {selectedCount * subjectMaxMarksEach})
              </Button>
            );
          })}
        </div>
        <div className="flex items-center gap-2">
          <Label className="text-sm">Language:</Label>
          <Select value={qMedium || "all"} onValueChange={(v) => {
            setQMedium(v === "all" || v === null ? "" : v);
            setQSubjectId("");
            setQChapterId("");
          }}>
            <SelectTrigger className="w-32 h-9">
              <SelectValue placeholder="All" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All</SelectItem>
              {MEDIUMS.map(m => (
                <SelectItem key={m} value={m}>{m === "ENGLISH" ? "English" : "Gujarati"}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>

      <Card>
        <CardContent className="p-4 space-y-4">
          {classesWithSubject.length === 0 ? (
            <p className="text-sm text-muted-foreground text-center py-4">No classes found for this subject and language.</p>
          ) : (
            <Accordion value={qChapterId ? [`${qSubjectId}:${qChapterId}`] : []} onValueChange={(v: any) => {
               const val = Array.isArray(v) ? v[0] : v;
               if (val && typeof val === "string") {
                 const [sid, cid] = val.split(":");
                 if (cid !== qChapterId) {
                   setQSubjectId(sid);
                   setQChapterId(cid);
                   setTimeout(() => searchQuestions(1, { subjectId: sid, chapterId: cid }), 0);
                 }
               } else {
                 setQChapterId("");
                 setQSubjectId("");
               }
            }}>
              {classesWithSubject.map(c => {
                const subjectNode = c.children.find(s => s.name === activeSubjectTab && (!qMedium || s.medium === qMedium));
                if (!subjectNode) return null;
                return (
                  <div key={c.id} className="mb-4">
                    <h3 className="font-semibold text-foreground bg-muted p-2 rounded-t-md">{c.name}</h3>
                    <div className="border border-t-0 rounded-b-md">
                      {subjectNode.children.map(ch => (
                        <AccordionItem key={ch.id} value={`${subjectNode.id}:${ch.id}`} className="border-b last:border-b-0 px-4">
                          <AccordionTrigger className="hover:no-underline py-3">
                            <div className="flex items-center gap-3 w-full pr-4">
                              <span>{ch.name}</span>
                              <Badge variant="secondary">{ch.questionCount} Qs</Badge>
                              {(() => {
                                const selectedCount = sections.flatMap(s => s.questionIds).filter(id => questionDetails[id]?.chapter?.id === ch.id).length;
                                return selectedCount > 0 ? (
                                  <Badge className="bg-green-600 hover:bg-green-700 text-white ml-auto">
                                    {selectedCount} Selected
                                  </Badge>
                                ) : null;
                              })()}
                            </div>
                          </AccordionTrigger>
                          <AccordionContent>
                            <Tabs defaultValue="topic" className="mt-2 relative">
                              <div className="absolute right-0 top-0 flex gap-4 text-sm z-10 pt-1.5 pr-2">
                                <label className="flex items-center gap-1 cursor-pointer select-none text-muted-foreground hover:text-foreground">
                                  <Checkbox checked={showOptions} onCheckedChange={(c) => setShowOptions(!!c)} />
                                  Options
                                </label>
                                <label className="flex items-center gap-1 cursor-pointer select-none text-muted-foreground hover:text-foreground">
                                  <Checkbox checked={showSolution} onCheckedChange={(c) => setShowSolution(!!c)} />
                                  Solution
                                </label>
                              </div>
                              <TabsList>
                                <TabsTrigger value="topic">Topic wise</TabsTrigger>
                                <TabsTrigger value="filter">Filter</TabsTrigger>
                              </TabsList>
                              
                              <TabsContent value="filter" className="space-y-4 p-4 border rounded-md mt-2">
                                <div className="grid grid-cols-3 gap-4">
                                  <div className="space-y-2">
                                    <Label>Difficulty</Label>
                                    <Select value={qDifficulty || "all"} onValueChange={(v) => {
                                      setQDifficulty(v === "all" || v === null ? "" : v);
                                      setTimeout(() => searchQuestions(1), 0);
                                    }}>
                                      <SelectTrigger>
                                        <SelectValue placeholder="All" />
                                      </SelectTrigger>
                                      <SelectContent>
                                        <SelectItem value="all">All</SelectItem>
                                        <SelectItem value="EASY">Easy</SelectItem>
                                        <SelectItem value="MEDIUM">Medium</SelectItem>
                                        <SelectItem value="HARD">Hard</SelectItem>
                                      </SelectContent>
                                    </Select>
                                  </div>
                                  <div className="space-y-2">
                                    <Label>Question Type</Label>
                                    <Select value={qType || "all"} onValueChange={(v) => {
                                      setQType(v === "all" || v === null ? "" : v);
                                      setTimeout(() => searchQuestions(1), 0);
                                    }}>
                                      <SelectTrigger>
                                        <SelectValue placeholder="All" />
                                      </SelectTrigger>
                                      <SelectContent>
                                        <SelectItem value="all">All</SelectItem>
                                        <SelectItem value="MCQ">MCQ</SelectItem>
                                        <SelectItem value="NUMERIC">Numeric</SelectItem>
                                        <SelectItem value="SHORT_ANSWER">Short Answer</SelectItem>
                                      </SelectContent>
                                    </Select>
                                  </div>
                                  <div className="space-y-2">
                                    <Label>Already Asked / PYQ</Label>
                                    <Select defaultValue="all">
                                      <SelectTrigger>
                                        <SelectValue placeholder="All" />
                                      </SelectTrigger>
                                      <SelectContent>
                                        <SelectItem value="all">All</SelectItem>
                                        <SelectItem value="yes">Yes</SelectItem>
                                        <SelectItem value="no">No</SelectItem>
                                      </SelectContent>
                                    </Select>
                                  </div>
                                </div>
                              </TabsContent>

                              <TabsContent value="topic" className="mt-2 space-y-4">
                                {isSearching ? (
                                  <div className="p-8 text-center text-muted-foreground">Loading...</div>
                                ) : questionResults.length === 0 ? (
                                  <div className="p-8 text-center text-muted-foreground">No questions found for the selected filters.</div>
                                ) : (
                                  <div className="space-y-4 max-h-96 overflow-y-auto pr-2">
                                    <Accordion className="w-full space-y-4">
                                    {Object.entries(
                                      questionResults.reduce((acc, q) => {
                                        const tName = q.topic?.name || "Uncategorized";
                                        if (!acc[tName]) acc[tName] = [];
                                        acc[tName].push(q);
                                        return acc;
                                      }, {} as Record<string, QuestionListDTO[]>)
                                    ).map(([topicName, qList]) => (
                                      <AccordionItem key={topicName} value={topicName} className="border-b-0 rounded-md border">
                                        <AccordionTrigger className="hover:no-underline py-2 px-3 bg-muted/30 data-[state=open]:bg-muted/50 rounded-t-md data-[state=closed]:rounded-b-md transition-colors">
                                          <div className="flex items-center justify-between w-full pr-4">
                                            <div className="flex items-center">
                                              <span className="text-sm font-semibold text-left">{topicName}</span>
                                              <span className="text-muted-foreground font-normal text-xs ml-2">({qList.length} Qs)</span>
                                            </div>
                                            {(() => {
                                              const topicSelectedCount = qList.filter(q => sections.some(s => s.questionIds.includes(q.id))).length;
                                              return topicSelectedCount > 0 ? (
                                                <Badge className="bg-green-600 hover:bg-green-700 text-white ml-auto">
                                                  {topicSelectedCount} Selected
                                                </Badge>
                                              ) : null;
                                            })()}
                                          </div>
                                        </AccordionTrigger>
                                        <AccordionContent className="pt-4 px-3 pb-3 border-t">
                                          <div className="space-y-2">
                                          {qList.map((q) => {
                                            const isSelected = sections.some(s => s.questionIds.includes(q.id));
                                            return (
                                              <div
                                                key={q.id}
                                                onClick={() => toggleQuestion(q)}
                                                className={`flex items-start gap-3 rounded-lg border p-3 transition cursor-pointer ${
                                                  isSelected
                                                    ? "border-primary/40 bg-primary/10"
                                                    : "bg-card hover:border-border/80"
                                                }`}
                                              >
                                                <Checkbox
                                                  checked={isSelected}
                                                  onCheckedChange={() => toggleQuestion(q)}
                                                  onClick={(e) => e.stopPropagation()}
                                                  className="mt-0.5"
                                                />
                                                <div className="flex-1 min-w-0">
                                                  <p className="text-sm text-foreground line-clamp-2">
                                                    <KaTeXRenderer text={q.questionText} />
                                                  </p>
                                                  <div className="mt-1 flex flex-wrap gap-1.5">
                                                    <Badge variant="secondary" className="text-[10px]">
                                                      {q.questionType}
                                                    </Badge>
                                                    <Badge variant="outline" className={`text-[10px] ${
                                                      q.difficulty === "EASY" ? "border-emerald-500/30 text-emerald-400" :
                                                      q.difficulty === "HARD" ? "border-red-500/30 text-red-400" :
                                                      "border-amber-500/30 text-amber-400"
                                                    }`}>
                                                      {q.difficulty}
                                                    </Badge>
                                                    <Badge variant="outline" className="text-[10px]">
                                                      {q.marks} marks
                                                    </Badge>
                                                  </div>
                                                  {showOptions && !!q.options && (
                                                    <div className="mt-3 grid gap-2 sm:grid-cols-2 bg-muted/20 p-2 rounded-md">
                                                      {(q.options as { choices?: { label: string; text: string }[] })?.choices?.map((opt, i) => (
                                                        <div key={i} className="flex gap-2 text-sm">
                                                          <span className="font-medium text-muted-foreground">{opt.label}.</span>
                                                          <KaTeXRenderer text={opt.text} />
                                                        </div>
                                                      ))}
                                                    </div>
                                                  )}
                                                  {showSolution && (q.answerKey || q.explanation) && (
                                                    <div className="mt-3 bg-muted/30 p-3 rounded-md text-sm border-l-2 border-primary/50">
                                                      {q.answerKey && (
                                                        <div className="mb-2">
                                                          <span className="font-semibold text-muted-foreground mr-2">Answer:</span>
                                                          {q.answerKey}
                                                        </div>
                                                      )}
                                                      {q.explanation && (
                                                        <div>
                                                          <span className="font-semibold text-muted-foreground mr-2">Explanation:</span>
                                                          <KaTeXRenderer text={q.explanation} />
                                                        </div>
                                                      )}
                                                    </div>
                                                  )}
                                                </div>
                                              </div>
                                            );
                                          })}
                                          </div>
                                        </AccordionContent>
                                      </AccordionItem>
                                    ))}
                                    </Accordion>
                                    <div className="flex justify-center gap-2 pt-2 pb-2">
                                      <Button
                                        variant="outline"
                                        size="sm"
                                        disabled={questionPage <= 1}
                                        onClick={() => searchQuestions(questionPage - 1)}
                                      >
                                        Prev
                                      </Button>
                                      <Button
                                        variant="outline"
                                        size="sm"
                                        disabled={questionResults.length < 15}
                                        onClick={() => searchQuestions(questionPage + 1)}
                                      >
                                        Next
                                      </Button>
                                    </div>
                                  </div>
                                )}
                              </TabsContent>

                            </Tabs>
                          </AccordionContent>
                        </AccordionItem>
                      ))}
                    </div>
                  </div>
                );
              })}
            </Accordion>
          )}
        </CardContent>
      </Card>

      {/* Sticky Progress & Action Bar for Save Paper and Next Step */}
      <div className="sticky bottom-4 z-20 flex flex-wrap items-center justify-between gap-4 rounded-xl border border-primary/20 bg-background/95 p-4 shadow-xl backdrop-blur supports-[backdrop-filter]:bg-background/85">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Progress:</span>
            {subjects.map((subj) => {
              const reqCount = preset.sections.filter(s => s.title.startsWith(subj)).reduce((n, s) => n + s.count, 0) || 25;
              const selCount = sections.filter(s => s.title.startsWith(subj)).reduce((n, s) => n + s.questionIds.length, 0);
              const isComplete = selCount >= reqCount;
              return (
                <Badge
                  key={subj}
                  variant={isComplete ? "default" : "outline"}
                  className={isComplete ? "bg-emerald-600 hover:bg-emerald-700 text-white font-medium" : "border-amber-500/40 text-amber-500 font-medium"}
                >
                  {subj}: {selCount}/{reqCount}
                </Badge>
              );
            })}
          </div>
          <p className="text-xs text-muted-foreground">
            Total Selected: <strong className="text-foreground">{sections.reduce((n, s) => n + s.questionIds.length, 0)}</strong> / {preset.sections.reduce((n, s) => n + s.count, 0)} Questions
          </p>
        </div>

        <div className="flex items-center gap-2">
          {onSavePaper && (
            <Button
              variant="outline"
              onClick={onSavePaper}
              disabled={isSaving || sections.reduce((n, s) => n + s.questionIds.length, 0) === 0}
              className="gap-1.5"
            >
              <Save className="h-4 w-4" />
              Save Paper
            </Button>
          )}
          {onNextStep && (
            <Button
              onClick={onNextStep}
              disabled={isSaving || sections.reduce((n, s) => n + s.questionIds.length, 0) === 0}
              className="gap-2 bg-primary font-semibold shadow-md hover:bg-primary/90"
            >
              {isSaving ? "Saving..." : "Next Step"}
              <ArrowRight className="h-4 w-4" />
            </Button>
          )}
        </div>
      </div>
    </div>
  );
}
