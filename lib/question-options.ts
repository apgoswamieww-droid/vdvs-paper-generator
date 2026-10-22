// ============================================================
//  Question option helpers
//
//  `options` is a JSON column whose shape depends on the question
//  type: MCQ stores { kind: "mcq", choices: [...] }, matching stores
//  { kind: "match", pairs: [...] }. Older rows may hold a bare array.
//
//  Also home to the "can this MCQ become a numeric question?" rule.
// ============================================================

export type McqChoice = { label: string; text: string; isCorrect?: boolean };
export type MatchPair = { left: string; right: string };

/** Reads MCQ choices from any of the shapes written over time. */
export function parseMcqOptions(raw: unknown): McqChoice[] {
  if (!raw) return [];
  if (typeof raw === "string") {
    try {
      raw = JSON.parse(raw);
    } catch {
      return [];
    }
  }
  if (Array.isArray(raw)) return raw as McqChoice[];
  if (typeof raw !== "object" || raw === null) return [];
  const obj = raw as { kind?: string; choices?: unknown; options?: unknown };
  if (Array.isArray(obj.choices)) return obj.choices as McqChoice[];
  if (Array.isArray(obj.options)) return obj.options as McqChoice[];
  return [];
}

/** Per-question option layout override. "auto" keeps the 30/80 heuristic. */
export type McqLayoutMode = "auto" | "one-row" | "grid2" | "stacked";

/** Display labels for the option-layout selector (Create/Edit + AI generator). */
export const OPTION_LAYOUT_LABELS: Record<McqLayoutMode, string> = {
  auto: "Auto (by option length)",
  "one-row": "One row",
  grid2: "Two rows (2 × 2)",
  stacked: "One column (stacked)",
};

export const OPTION_LAYOUT_ORDER: McqLayoutMode[] = ["auto", "one-row", "grid2", "stacked"];

/**
 * Reads the per-question layout override stored alongside MCQ choices
 * ({ kind: "mcq", choices, layout }). Legacy rows without a layout key
 * (or stored as a bare array) fall back to "auto".
 */
export function parseMcqLayout(raw: unknown): McqLayoutMode {
  if (!raw || typeof raw !== "object") return "auto";
  const obj = raw as { kind?: string; choices?: unknown; layout?: unknown };
  const mode = obj.layout;
  return mode === "one-row" || mode === "grid2" || mode === "stacked" ? mode : "auto";
}

/** Reads match-the-following pairs. */
export function parseMatchPairs(raw: unknown): MatchPair[] {
  if (!raw) return [];
  if (Array.isArray(raw)) return raw as MatchPair[];
  if (typeof raw !== "object") return [];
  const obj = raw as { kind?: string; pairs?: unknown };
  if (obj.kind === "match" && Array.isArray(obj.pairs)) return obj.pairs as MatchPair[];
  return [];
}

// ------------------------------------------------------------
//  Which options are correct?
// ------------------------------------------------------------

/** Loose text comparison form: drops math delimiters, brackets and case. */
function normalizeAnswerText(value: unknown): string {
  return String(value ?? "")
    .replace(/\$/g, "")
    .replace(/\\[()\[\]]/g, "")
    .replace(/[()\[\]]/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .toLowerCase();
}

/**
 * Labels of the MCQ choices that are the correct answer(s).
 *
 * `isCorrect` (set by the question editor) is the primary signal. Rows imported
 * from a document often have no flag, so we also match the answer key against a
 * choice's label ("B"), its text, or the label + text form ("(B) 12") — the key
 * is written as any of those in practice.
 *
 * Used to highlight the correct option in the exported solution document.
 * Returns an empty array when nothing matches, so callers can simply check.
 */
export function correctMcqLabels(
  choices: McqChoice[],
  answerKey: string | null | undefined
): string[] {
  const flagged = choices.filter((c) => c.isCorrect);
  if (flagged.length > 0) return flagged.map((c) => c.label);

  const key = normalizeAnswerText(answerKey);
  if (!key) return [];

  return choices
    .filter((choice) => {
      const label = normalizeAnswerText(choice.label);
      const text = normalizeAnswerText(choice.text);
      if (!label) return false;
      if (key === label) return true;
      if (text && key === text) return true;
      // "(B) 12" — the key restates the option, letter first.
      return key === normalizeAnswerText(`${choice.label} ${choice.text}`);
    })
    .map((c) => c.label);
}

// ------------------------------------------------------------
//  Numeric answers
// ------------------------------------------------------------

const LATEX_WRAPPERS = [
  /\\text\{([^{}]*)\}/g,
  /\\mathrm\{([^{}]*)\}/g,
  /\\mathbf\{([^{}]*)\}/g,
  /\\operatorname\{([^{}]*)\}/g,
];

/**
 * Best-effort conversion of a human-written answer into a number.
 * Handles `$…$` KaTeX delimiters, thousands separators, a trailing `%`,
 * `\text{}`-style wrappers and simple `\frac{a}{b}` fractions.
 * Returns null when the text isn't a plain numeric value.
 */
export function parseNumericAnswer(raw: string | null | undefined): number | null {
  if (!raw) return null;

  let s = String(raw).trim();
  if (!s) return null;

  // Simple fractions — the common case for math answer keys.
  const frac = /\\[dt]?frac\{([^{}]+)\}\{([^{}]+)\}/.exec(s);
  if (frac) {
    const num = Number(frac[1].trim());
    const den = Number(frac[2].trim());
    if (Number.isFinite(num) && Number.isFinite(den) && den !== 0) return num / den;
    return null;
  }

  for (const re of LATEX_WRAPPERS) s = s.replace(re, "$1");

  s = s
    .replace(/\$/g, "")
    .replace(/\\,|\\;|\\!/g, "")
    .replace(/%/g, "")
    .replace(/,/g, "")
    .trim();

  // Reject anything still containing letters (e.g. "5 cm", "x = 5", "25 km").
  if (!/^[+-]?(\d+(\.\d+)?|\.\d+)$/.test(s)) return null;

  const n = Number(s);
  return Number.isFinite(n) ? n : null;
}

export type NumericConversion = {
  /** The numeric value extracted from the correct option. */
  value: number;
  /** The original correct-option text, preserved as the answer key. */
  text: string;
  /** Label of the option that was correct (e.g. "B"). */
  label: string;
  /** The choices that would be dropped by the conversion. */
  droppedChoices: McqChoice[];
};

/**
 * Decides whether an MCQ can be turned into a numeric-answer question:
 * it must have exactly one correct choice, and that choice must be a
 * plain numeric value (so the student can type it instead of picking).
 */
export function detectNumericConversion(raw: unknown): NumericConversion | null {
  const choices = parseMcqOptions(raw);
  if (choices.length === 0) return null;

  const correct = choices.filter((c) => c.isCorrect);
  if (correct.length !== 1) return null;

  const value = parseNumericAnswer(correct[0].text);
  if (value === null) return null;

  return {
    value,
    text: correct[0].text,
    label: correct[0].label,
    droppedChoices: choices.filter((c) => !c.isCorrect),
  };
}

export function isNumericConvertible(raw: unknown): boolean {
  return detectNumericConversion(raw) !== null;
}

// ------------------------------------------------------------
//  Display labels
// ------------------------------------------------------------

export const QUESTION_TYPE_LABELS: Record<string, string> = {
  MCQ: "MCQ",
  SHORT_ANSWER: "Short Answer",
  LONG_ANSWER: "Long Answer",
  TRUE_FALSE: "True/False",
  FILL_IN_THE_BLANK: "Fill in the Blanks",
  MATCH_THE_FOLLOWING: "Match the Following",
  CASE_STUDY: "Case Study",
  NUMERIC: "Numeric",
};

export function questionTypeLabel(type: string): string {
  return QUESTION_TYPE_LABELS[type] ?? type;
}

/** Types that are answered by picking from printed options. */
export function hasPrintedOptions(type: string): boolean {
  return type === "MCQ";
}

// ------------------------------------------------------------
//  Adaptive option layout
// ------------------------------------------------------------

export type McqOptionsLayout = 1 | 2 | 4;

const MODE_TO_COLUMNS: Record<Exclude<McqLayoutMode, "auto">, McqOptionsLayout> = {
  "one-row": 4,
  grid2: 2,
  stacked: 1,
};

/**
 * Decides how many grid columns an MCQ's options should use.
 *
 * When `mode` is an explicit override it wins; entries map to:
 * one-row -> 4 columns, grid2 -> 2 columns, stacked -> 1 column.
 *
 * With "auto" it falls back to the length heuristic on the longest option:
 *
 *   - longest option <= 30 chars  -> one row (up to 4 columns)
 *   - longest option <= 80 chars  -> 2x2 grid
 *   - otherwise                   -> single stacked column
 *
 * The result is clamped to the number of options so questions with
 * fewer than 4 choices never leave empty cells. Thresholds are shared
 * by the PDF export and the on-screen previews so both agree.
 */
export function mcqOptionsLayout(
  optionTexts: string[],
  mode: McqLayoutMode = "auto"
): McqOptionsLayout {
  const freeText = optionTexts.map((t) => String(t ?? "").trim());
  if (freeText.length === 0) return 1;

  let cols: McqOptionsLayout;
  if (mode !== "auto") {
    cols = MODE_TO_COLUMNS[mode];
  } else {
    const maxLen = Math.max(...freeText.map((t) => t.length));
    if (maxLen <= 30) cols = 4;
    else if (maxLen <= 80) cols = 2;
    else cols = 1;
  }
  return Math.min(cols, freeText.length) as McqOptionsLayout;
}

// ------------------------------------------------------------
//  Answer key resolution
// ------------------------------------------------------------

/**
 * Normalizes text for loose comparison: strips math delimiters, LaTeX tags,
 * punctuation, and extra whitespace.
 */
export function cleanForFuzzyMatch(text: string): string {
  return String(text ?? "")
    .normalize("NFKD")
    .replace(/\$/g, "")
    .replace(/\\(?:text|mathrm|mathbf|operatorname|frac|times|pm|cdot|left|right|Omega|omega)/gi, "")
    .replace(/[\u00D7\u00B1\u03A9\u03C9]/g, "") // ×, ±, Ω, ω
    .replace(/[^a-zA-Z0-9\u0A80-\u0AFF]/g, "")
    .toLowerCase();
}

export type AnswerKeyGridItem = {
  cellText: string;
  fullAnswer: string;
  isDescriptive: boolean;
};

/**
 * Checks whether an answer is a descriptive sentence or complex formula
 * that would wrap vertically and break a compact 10-column table cell.
 */
export function isDescriptiveAnswerKey(text: string): boolean {
  if (!text) return false;
  const s = String(text).trim();

  // Single choice letter: A, B, C, D, (A), Option B, etc.
  if (/^(?:option|choice|ans(?:wer)?)?[:\s]*[\(\[]?\s*([A-Da-d])\s*[\)\]\.\:\-]?$/i.test(s)) {
    return false;
  }
  // Multiple choice letters like "A, B" or "A, C"
  if (/^[A-Da-d](?:\s*,\s*[A-Da-d])+$/.test(s)) {
    return false;
  }
  // True / False
  if (/^(?:true|false|t|f)$/i.test(s)) {
    return false;
  }
  // Short pure number (e.g. 42, -5, 3.14)
  if (/^[+-]?\d+(?:\.\d+)?$/.test(s) && s.length <= 6) {
    return false;
  }
  // If it contains LaTeX math or equations (e.g. \frac, \times, \Omega, subscripts, fractions)
  if (/\\(?:frac|times|pm|cdot|Omega|omega|sqrt|text|mathrm|left|right)|\$|\^|_/.test(s)) {
    return true;
  }
  // If length > 8 or contains Gujarati / non-Latin characters or multi-word sentences
  if (s.length > 8 || /\s{2,}/.test(s) || /[\u0A80-\u0AFF]/.test(s)) {
    return true;
  }
  return false;
}

/**
 * Resolves an answer key for the 10-column horizontal grid.
 *
 * If the question resolves to an MCQ option letter (e.g. "B") or short number,
 * it returns `cellText = "B"` and `isDescriptive = false`.
 *
 * If the question has a descriptive / short-answer / theory answer (like full sentences
 * or complex LaTeX formulas), it returns `cellText = "*"` and preserves the full text in
 * `fullAnswer` with `isDescriptive = true` so the grid cell stays compact (1 character)
 * while the full answer is legibly listed below the table.
 */
export function resolveAnswerKeyForGrid(
  questionType: string,
  optionsRaw: unknown,
  answerKeyRaw: string | null | undefined
): AnswerKeyGridItem {
  if (!answerKeyRaw) return { cellText: "-", fullAnswer: "-", isDescriptive: false };
  const raw = String(answerKeyRaw).trim();
  if (!raw) return { cellText: "-", fullAnswer: "-", isDescriptive: false };

  // 1. If already a clean single choice letter like "A", "B", "C", "D", "(A)", "B.", "Option C"
  const simpleLetterMatch = raw.match(
    /^(?:option|choice|ans(?:wer)?)?[:\s]*[\(\[]?\s*([A-Da-d])\s*[\)\]\.\:\-]?$/i
  );
  if (simpleLetterMatch) {
    const letter = simpleLetterMatch[1].toUpperCase();
    return { cellText: letter, fullAnswer: letter, isDescriptive: false };
  }

  // 2. For MCQs, resolve against the choices list
  if (questionType === "MCQ") {
    const choices = parseMcqOptions(optionsRaw);
    if (choices.length > 0) {
      // 1. Try standard correctMcqLabels (matches isCorrect, label, exact text, "(B) text")
      const matched = correctMcqLabels(choices, raw);
      if (matched.length > 0) {
        const letters = matched.join(", ");
        return { cellText: letters, fullAnswer: letters, isDescriptive: false };
      }

      // 2. Fuzzy match against choice text (handles unicode vs latex differences like \times vs ×, Ω vs \Omega)
      const cleanRaw = cleanForFuzzyMatch(raw);
      if (cleanRaw.length > 2) {
        for (const choice of choices) {
          const cleanChoice = cleanForFuzzyMatch(choice.text);
          if (
            cleanChoice.length > 2 &&
            (cleanRaw === cleanChoice ||
              cleanRaw.includes(cleanChoice) ||
              cleanChoice.includes(cleanRaw))
          ) {
            const letter = choice.label.toUpperCase();
            return { cellText: letter, fullAnswer: letter, isDescriptive: false };
          }
        }
      }

      // 3. Check if raw text starts with an option letter: e.g. "(B) સંતુલન..." or "B. સંતુલન..."
      const leadingLetter = raw.match(/^[\(\[]?\s*([A-Da-d])\s*[\)\]\.\:\-\s]/);
      if (
        leadingLetter &&
        choices.some((c) => c.label.toUpperCase() === leadingLetter[1].toUpperCase())
      ) {
        const letter = leadingLetter[1].toUpperCase();
        return { cellText: letter, fullAnswer: letter, isDescriptive: false };
      }
    } else {
      // No choices array stored, but question is MCQ: check if raw starts with an option letter
      const leadingLetter = raw.match(/^[\(\[]?\s*([A-Da-d])\s*[\)\]\.\:\-\s]/);
      if (leadingLetter) {
        const letter = leadingLetter[1].toUpperCase();
        return { cellText: letter, fullAnswer: letter, isDescriptive: false };
      }
    }
  }

  // 3. For numeric questions: convert or clean up
  if (questionType === "NUMERIC") {
    const num = parseNumericAnswer(raw);
    if (num !== null) {
      const str = String(num);
      return { cellText: str, fullAnswer: str, isDescriptive: false };
    }
  }

  // 4. If descriptive/long text (sentences, formulas, complex LaTeX), display "*" in grid cell
  if (isDescriptiveAnswerKey(raw)) {
    return { cellText: "*", fullAnswer: raw, isDescriptive: true };
  }

  // 5. Short fallback (length <= 8 and no math/newlines)
  const shortText = raw.replace(/^\$+|\$+$/g, "").trim();
  return { cellText: shortText || "-", fullAnswer: raw, isDescriptive: false };
}

/**
 * Resolves an answer key string down to its concise display format (e.g. "A", "B", "C", "D"
 * for MCQs, "*" for descriptive questions, or short number).
 */
export function resolveAnswerKeyDisplay(
  questionType: string,
  optionsRaw: unknown,
  answerKeyRaw: string | null | undefined
): string {
  return resolveAnswerKeyForGrid(questionType, optionsRaw, answerKeyRaw).cellText;
}
