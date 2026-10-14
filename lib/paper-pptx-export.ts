"use client";

// ============================================================
//  Paper PPTX Export — PowerPoint Presentation Generator
//  Generates slide decks from selected exam questions using pptxgenjs
// ============================================================

export type PptxQuestionItem = {
  id?: string;
  code?: string;
  questionText: string;
  questionType: string;
  marks?: number;
  negativeMarks?: number;
  options?: {
    kind?: string;
    choices?: { label: string; text: string; isCorrect: boolean }[];
  } | null;
  answerKey?: string | null;
  explanation?: string | null;
};

export type PptxSectionItem = {
  title: string;
  questions: PptxQuestionItem[];
};

export type PptxExportOptions = {
  title: string;
  examName?: string;
  totalMarks?: number;
  duration?: number;
  sections: PptxSectionItem[];
  includeSolutionSlides?: boolean;
};

export function cleanLatexForPpt(text: string): string {
  if (!text) return "";
  return text
    .replace(/<[^>]*>/g, "")
    .replace(/\\times/g, " × ")
    .replace(/\\div/g, " ÷ ")
    .replace(/\\pm/g, " ± ")
    .replace(/\\le/g, " ≤ ")
    .replace(/\\ge/g, " ≥ ")
    .replace(/\\neq/g, " ≠ ")
    .replace(/\\approx/g, " ≈ ")
    .replace(/\\alpha/g, "α")
    .replace(/\\beta/g, "β")
    .replace(/\\gamma/g, "γ")
    .replace(/\\theta/g, "θ")
    .replace(/\\pi/g, "π")
    .replace(/\\infty/g, "∞")
    .replace(/\\Delta/g, "Δ")
    .replace(/\\sigma/g, "σ")
    .replace(/\\lambda/g, "λ")
    .replace(/\\mu/g, "μ")
    .replace(/\\omega/g, "ω")
    .replace(/\\rightarrow/g, " → ")
    .replace(/\\leftarrow/g, " ← ")
    .replace(/\\sqrt\{([^}]+)\}/g, "√($1)")
    .replace(/\\frac\{([^}]+)\}\{([^}]+)\}/g, "($1 / $2)")
    .replace(/\^2/g, "²")
    .replace(/\^3/g, "³")
    .replace(/\\text\{([^}]+)\}/g, "$1")
    .replace(/\\mathbf\{([^}]+)\}/g, "$1")
    .replace(/\\mathrm\{([^}]+)\}/g, "$1")
    .replace(/\\textit\{([^}]+)\}/g, "$1")
    .replace(/\$+/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

function fileSafe(title: string): string {
  return title.replace(/[^a-zA-Z0-9_\-\s]/g, "").replace(/\s+/g, "_") || "Paper";
}

/**
 * Dynamically loads pptxgenjs and writes a .pptx file directly to user download.
 */
export async function downloadPaperPptx(options: PptxExportOptions): Promise<void> {
  const pptxModule = await import("pptxgenjs");
  const PptxGenJS = pptxModule.default ?? pptxModule;
  const pptx = new PptxGenJS();

  pptx.layout = "LAYOUT_16x9"; // 13.33 x 7.5 inches
  pptx.author = "VDVS Paper Generator";
  pptx.title = options.title;

  const totalQuestions = options.sections.reduce((acc, s) => acc + s.questions.length, 0);

  // ─────────────────────────────────────────────────────────
  // Slide 1: Modern Title Slide
  // ─────────────────────────────────────────────────────────
  const titleSlide = pptx.addSlide();
  titleSlide.background = { color: "0F172A" }; // Slate 900

  // Exam badge
  titleSlide.addShape(pptx.ShapeType.roundRect, {
    x: 0.8,
    y: 1.2,
    w: 2.8,
    h: 0.45,
    rectRadius: 0.2,
    fill: { color: "2563EB" },
  });
  titleSlide.addText(options.examName || "EXAMINATION PAPER", {
    x: 0.8,
    y: 1.2,
    w: 2.8,
    h: 0.45,
    fontSize: 12,
    bold: true,
    color: "FFFFFF",
    align: "center",
  });

  // Paper Title
  titleSlide.addText(cleanLatexForPpt(options.title), {
    x: 0.8,
    y: 2.0,
    w: 11.7,
    h: 2.0,
    fontSize: 34,
    bold: true,
    color: "FFFFFF",
    valign: "middle",
  });

  // Divider line
  titleSlide.addShape(pptx.ShapeType.line, {
    x: 0.8,
    y: 4.3,
    w: 11.7,
    h: 0,
    line: { color: "334155", width: 1.5 },
  });

  // Meta statistics pills
  const metaText = [
    `${totalQuestions} Total Questions`,
    options.totalMarks ? `${options.totalMarks} Marks` : "",
    options.duration ? `${options.duration} Minutes` : "",
    `${options.sections.length} Subject Section${options.sections.length > 1 ? "s" : ""}`,
  ]
    .filter(Boolean)
    .join("   •   ");

  titleSlide.addText(metaText, {
    x: 0.8,
    y: 4.6,
    w: 11.7,
    h: 0.6,
    fontSize: 15,
    color: "38BDF8", // Sky 400
  });

  titleSlide.addText("Generated via VDVS Paper Generator • Interactive Classroom Slide Deck", {
    x: 0.8,
    y: 6.4,
    w: 11.7,
    h: 0.5,
    fontSize: 11,
    color: "64748B",
  });

  // ─────────────────────────────────────────────────────────
  // Questions Slides by Section
  // ─────────────────────────────────────────────────────────
  let globalQNum = 0;

  for (const section of options.sections) {
    // Optional Section Divider Slide
    const secDivider = pptx.addSlide();
    secDivider.background = { color: "1E293B" }; // Slate 800

    secDivider.addShape(pptx.ShapeType.roundRect, {
      x: 1.0,
      y: 2.0,
      w: 11.3,
      h: 3.2,
      rectRadius: 0.15,
      fill: { color: "0F172A" },
      line: { color: "3B82F6", width: 1.5 },
    });

    secDivider.addText(section.title.toUpperCase(), {
      x: 1.2,
      y: 2.4,
      w: 10.9,
      h: 1.0,
      fontSize: 32,
      bold: true,
      color: "60A5FA",
      align: "center",
    });

    secDivider.addText(`${section.questions.length} Questions Selected`, {
      x: 1.2,
      y: 3.5,
      w: 10.9,
      h: 0.8,
      fontSize: 18,
      color: "E2E8F0",
      align: "center",
    });

    for (let sIdx = 0; sIdx < section.questions.length; sIdx++) {
      globalQNum++;
      const q = section.questions[sIdx];
      const qNum = sIdx + 1;

      // ─── Question Slide ───
      const qSlide = pptx.addSlide();
      qSlide.background = { color: "F8FAFC" }; // Crisp white/slate background

      // Header Bar: Subject & Question Number
      qSlide.addShape(pptx.ShapeType.roundRect, {
        x: 0.6,
        y: 0.4,
        w: 3.2,
        h: 0.42,
        rectRadius: 0.08,
        fill: { color: "1E293B" },
      });
      qSlide.addText(`${section.title} — Q${qNum} (${globalQNum}/${totalQuestions})`, {
        x: 0.6,
        y: 0.4,
        w: 3.2,
        h: 0.42,
        fontSize: 11,
        bold: true,
        color: "FFFFFF",
        align: "center",
      });

      // Marks pill
      if (q.marks) {
        qSlide.addShape(pptx.ShapeType.roundRect, {
          x: 11.2,
          y: 0.4,
          w: 1.5,
          h: 0.42,
          rectRadius: 0.08,
          fill: { color: "DBEAFE" },
        });
        qSlide.addText(`${q.marks} Marks`, {
          x: 11.2,
          y: 0.4,
          w: 1.5,
          h: 0.42,
          fontSize: 11,
          bold: true,
          color: "1E40AF",
          align: "center",
        });
      }

      // Question Text Card
      const cleanQText = cleanLatexForPpt(q.questionText);
      const isShortQuestion = cleanQText.length < 180;
      const qCardHeight = isShortQuestion ? 1.6 : 2.2;

      qSlide.addShape(pptx.ShapeType.roundRect, {
        x: 0.6,
        y: 1.0,
        w: 12.1,
        h: qCardHeight,
        rectRadius: 0.1,
        fill: { color: "FFFFFF" },
        line: { color: "CBD5E1", width: 1 },
      });

      qSlide.addText(cleanQText, {
        x: 0.8,
        y: 1.1,
        w: 11.7,
        h: qCardHeight - 0.2,
        fontSize: isShortQuestion ? 16 : 14,
        bold: true,
        color: "0F172A",
        valign: "top",
      });

      // MCQ Options Layout (2x2 grid if 4 choices, or stacked)
      const choices = q.options?.choices ?? [];
      if (choices.length > 0) {
        const startY = 1.0 + qCardHeight + 0.25;
        const boxHeight = 1.25;
        const boxWidth = 5.85;

        choices.slice(0, 4).forEach((ch, idx) => {
          const isLeft = idx % 2 === 0;
          const isTop = idx < 2;

          const optX = isLeft ? 0.6 : 6.85;
          const optY = isTop ? startY : startY + boxHeight + 0.2;

          // Option Card background
          qSlide.addShape(pptx.ShapeType.roundRect, {
            x: optX,
            y: optY,
            w: boxWidth,
            h: boxHeight,
            rectRadius: 0.08,
            fill: { color: "FFFFFF" },
            line: { color: "CBD5E1", width: 1 },
          });

          // Option letter badge (A / B / C / D)
          qSlide.addShape(pptx.ShapeType.roundRect, {
            x: optX + 0.15,
            y: optY + 0.15,
            w: 0.45,
            h: 0.45,
            rectRadius: 0.06,
            fill: { color: "3B82F6" },
          });
          qSlide.addText(ch.label || String.fromCharCode(65 + idx), {
            x: optX + 0.15,
            y: optY + 0.15,
            w: 0.45,
            h: 0.45,
            fontSize: 12,
            bold: true,
            color: "FFFFFF",
            align: "center",
          });

          // Option text
          qSlide.addText(cleanLatexForPpt(ch.text), {
            x: optX + 0.75,
            y: optY + 0.1,
            w: boxWidth - 0.9,
            h: boxHeight - 0.2,
            fontSize: 13,
            color: "1E293B",
            valign: "middle",
          });
        });
      }

      // Speaker Notes on Question slide
      const notesLines = [
        `Question: ${cleanQText}`,
        q.answerKey ? `Correct Answer: ${q.answerKey}` : "",
        q.explanation ? `Explanation: ${cleanLatexForPpt(q.explanation)}` : "",
      ].filter(Boolean);
      qSlide.addNotes(notesLines.join("\n\n"));

      // ─── Answer & Solution Slide ───
      if (options.includeSolutionSlides !== false) {
        const ansSlide = pptx.addSlide();
        ansSlide.background = { color: "0F172A" }; // Deep slate dark mode for reveal

        // Banner
        ansSlide.addShape(pptx.ShapeType.roundRect, {
          x: 0.6,
          y: 0.5,
          w: 4.0,
          h: 0.42,
          rectRadius: 0.08,
          fill: { color: "059669" }, // Emerald 600
        });
        ansSlide.addText(`Solution & Answer • ${section.title} Q${qNum}`, {
          x: 0.6,
          y: 0.5,
          w: 4.0,
          h: 0.42,
          fontSize: 11,
          bold: true,
          color: "FFFFFF",
          align: "center",
        });

        // Question snippet reminder
        ansSlide.addText(cleanQText, {
          x: 0.6,
          y: 1.1,
          w: 12.1,
          h: 1.2,
          fontSize: 13,
          color: "94A3B8",
          valign: "top",
        });

        // Correct Answer Box
        if (q.answerKey) {
          ansSlide.addShape(pptx.ShapeType.roundRect, {
            x: 0.6,
            y: 2.5,
            w: 12.1,
            h: 0.9,
            rectRadius: 0.1,
            fill: { color: "064E3B" }, // Emerald 900
            line: { color: "10B981", width: 1.5 },
          });
          ansSlide.addText(`CORRECT ANSWER:  ${cleanLatexForPpt(q.answerKey)}`, {
            x: 0.9,
            y: 2.5,
            w: 11.5,
            h: 0.9,
            fontSize: 18,
            bold: true,
            color: "34D399",
            valign: "middle",
          });
        }

        // Explanation Card
        if (q.explanation) {
          const expY = q.answerKey ? 3.6 : 2.5;
          const expH = q.answerKey ? 3.3 : 4.4;

          ansSlide.addShape(pptx.ShapeType.roundRect, {
            x: 0.6,
            y: expY,
            w: 12.1,
            h: expH,
            rectRadius: 0.1,
            fill: { color: "1E293B" },
            line: { color: "334155", width: 1 },
          });

          ansSlide.addText("Step-by-Step Explanation:", {
            x: 0.9,
            y: expY + 0.15,
            w: 11.5,
            h: 0.4,
            fontSize: 13,
            bold: true,
            color: "60A5FA",
          });

          ansSlide.addText(cleanLatexForPpt(q.explanation), {
            x: 0.9,
            y: expY + 0.6,
            w: 11.5,
            h: expH - 0.8,
            fontSize: 13,
            color: "E2E8F0",
            valign: "top",
          });
        }
      }
    }
  }

  // Save the PPTX file to user's downloads
  await pptx.writeFile({ fileName: `${fileSafe(options.title)}_Questions.pptx` });
}
