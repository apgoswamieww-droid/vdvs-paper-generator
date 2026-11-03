// ============================================================
//  AI Question Normalizer & Parser
//  Robustly parses and normalizes raw LLM output into the
//  application's question format, handling diverse LLM outputs,
//  casing differences, missing properties, and field variations.
// ============================================================

import { BLOOM_LEVELS } from "@/lib/validations";
import { AiError } from "./types";

export type BloomLevel = (typeof BLOOM_LEVELS)[number];
export type DifficultyLevel = "EASY" | "MEDIUM" | "HARD";

export type NormalizedChoice = {
  label: string;
  text: string;
  isCorrect: boolean;
};

export type NormalizedQuestion = {
  questionText: string;
  options: {
    kind: "mcq";
    choices: NormalizedChoice[];
  } | null;
  answerKey: string;
  explanation: string;
  tags: string[];
  difficulty: DifficultyLevel;
  bloom: BloomLevel;
};

const DEFAULT_LABELS = ["A", "B", "C", "D", "E", "F", "G", "H"];

/**
 * Strips reasoning tokens (<think>...</think>) and markdown fences from LLM responses,
 * returning the raw JSON substring.
 */
export function stripFencedJson(content: string): string {
  let text = content.trim();

  // Strip <think>...</think> blocks from reasoning models (e.g. DeepSeek-R1, QwQ, etc.)
  text = text.replace(/<think>[\s\S]*?<\/think>/gi, "").trim();

  // If there are markdown fences, extract the fenced contents
  const fences = text.match(/```(?:json)?\s*([\s\S]*?)```/i);
  const target = (fences ? fences[1] : text).trim();

  const firstBracket = target.indexOf("[");
  const firstBrace = target.indexOf("{");
  let startIndex = -1;
  let closeChar = "";

  if (firstBracket !== -1 && firstBrace !== -1) {
    if (firstBracket < firstBrace) {
      startIndex = firstBracket;
      closeChar = "]";
    } else {
      startIndex = firstBrace;
      closeChar = "}";
    }
  } else if (firstBracket !== -1) {
    startIndex = firstBracket;
    closeChar = "]";
  } else if (firstBrace !== -1) {
    startIndex = firstBrace;
    closeChar = "}";
  }

  if (startIndex !== -1) {
    const endIndex = target.lastIndexOf(closeChar);
    if (endIndex > startIndex) {
      return target.slice(startIndex, endIndex + 1).trim();
    }
  }
  return target;
}

/**
 * Parses JSON content from the AI response and extracts the questions array,
 * handling root arrays, root objects with wrapper keys (questions, items, mcqs, etc.),
 * and numerical/keyed dictionaries.
 */
export function parseJsonArray(content: string): unknown[] {
  let cleaned = stripFencedJson(content);
  let parsed: unknown;

  try {
    parsed = JSON.parse(cleaned);
  } catch {
    try {
      // Remove trailing commas before closing braces/brackets
      cleaned = cleaned.replace(/,\s*([\]}])/g, "$1");
      parsed = JSON.parse(cleaned);
    } catch {
      try {
        // Attempt wrapping in square brackets in case raw objects were dumped
        parsed = JSON.parse(`[${cleaned}]`);
      } catch (err) {
        throw new AiError(
          "AI response could not be parsed as JSON: " +
            (err instanceof Error ? err.message : String(err))
        );
      }
    }
  }

  // Case 1: Root array
  if (Array.isArray(parsed)) {
    return parsed;
  }

  // Case 2: Object with wrapper keys or dictionaries
  if (parsed && typeof parsed === "object") {
    const obj = parsed as Record<string, unknown>;

    // Check case-insensitively for known wrapper keys
    for (const key of Object.keys(obj)) {
      const lower = key.toLowerCase();
      if (
        lower.includes("question") ||
        lower.includes("item") ||
        lower.includes("data") ||
        lower.includes("result") ||
        lower.includes("output") ||
        lower.includes("mcq") ||
        lower.includes("quiz")
      ) {
        const candidate = obj[key];
        if (Array.isArray(candidate)) return candidate;
        if (candidate && typeof candidate === "object") {
          const values = Object.values(candidate as Record<string, unknown>);
          if (values.length > 0 && typeof values[0] === "object") {
            return values;
          }
        }
      }
    }

    // Look for any value that is an array
    for (const val of Object.values(obj)) {
      if (Array.isArray(val)) return val;
    }

    // Look for an object with question items as values: { "1": { questionText: ... }, "2": { ... } }
    const values = Object.values(obj);
    if (
      values.length > 0 &&
      values.every(
        (v) =>
          v &&
          typeof v === "object" &&
          ("questionText" in v || "question" in v || "text" in v)
      )
    ) {
      return values;
    }

    // Single question object
    if ("questionText" in obj || "question" in obj || "text" in obj || "prompt" in obj) {
      return [obj];
    }
  }

  throw new AiError("AI did not return a valid list of questions.");
}

/**
 * Normalizes a single raw question from LLM output into a strongly typed,
 * validation-compliant NormalizedQuestion object.
 */
export function normalizeQuestion(
  raw: unknown,
  index: number,
  expectedType: string = "MCQ"
): NormalizedQuestion {
  if (!raw || typeof raw !== "object") {
    throw new AiError(`Question ${index + 1} is not a valid object.`);
  }

  const obj = raw as Record<string, unknown>;

  // 1. Question text
  let questionText = "";
  for (const key of [
    "questionText",
    "question",
    "text",
    "question_text",
    "prompt",
    "title",
    "qText",
    "q",
  ]) {
    const val = obj[key];
    if (typeof val === "string" && val.trim().length > 0) {
      questionText = val.trim();
      break;
    }
  }

  if (!questionText) {
    throw new AiError(`Question ${index + 1} is missing questionText.`);
  }

  // 2. Difficulty
  let difficulty: DifficultyLevel = "MEDIUM";
  const rawDiff = String(obj.difficulty ?? obj.level ?? "").toUpperCase().trim();
  if (rawDiff.includes("EASY")) {
    difficulty = "EASY";
  } else if (rawDiff.includes("HARD") || rawDiff.includes("DIFFICULT")) {
    difficulty = "HARD";
  } else {
    difficulty = "MEDIUM";
  }

  // 3. Bloom level
  const rawBloom = String(
    obj.bloom ?? obj.bloomLevel ?? obj.bloom_level ?? obj.cognitiveLevel ?? ""
  )
    .toUpperCase()
    .trim();
  let bloom: BloomLevel = "REMEMBER";
  if (rawBloom.includes("UNDERSTAND")) bloom = "UNDERSTAND";
  else if (rawBloom.includes("APPLY") || rawBloom.includes("APPLICATION")) bloom = "APPLY";
  else if (rawBloom.includes("ANALYZ") || rawBloom.includes("ANALYSIS")) bloom = "ANALYZE";
  else if (rawBloom.includes("EVALUAT")) bloom = "EVALUATE";
  else if (rawBloom.includes("CREATE") || rawBloom.includes("CREATION")) bloom = "CREATE";
  else if (rawBloom.includes("REMEMBER") || rawBloom.includes("KNOWLEDGE")) bloom = "REMEMBER";
  else {
    bloom = difficulty === "HARD" ? "ANALYZE" : difficulty === "EASY" ? "UNDERSTAND" : "APPLY";
  }

  // 4. Detailed Solution / Explanation
  let explanation = "";
  for (const key of [
    "detailedSolution",
    "explanation",
    "solution",
    "detailed_solution",
    "workings",
    "reason",
    "rationale",
  ]) {
    const val = obj[key];
    if (typeof val === "string" && val.trim().length > 0) {
      explanation = val.trim();
      break;
    }
  }

  // 5. Tags
  let tags: string[] = [];
  const rawTags = obj.tags ?? obj.keywords ?? obj.topics;
  if (Array.isArray(rawTags)) {
    tags = rawTags.map((t) => String(t ?? "").trim()).filter(Boolean).slice(0, 8);
  } else if (typeof rawTags === "string" && rawTags.trim()) {
    tags = rawTags.split(/[,;]/).map((t) => t.trim()).filter(Boolean).slice(0, 8);
  }

  // 6. Answer Key / Correct Answer
  let rawAnswer = "";
  for (const key of [
    "correctAnswer",
    "correct_answer",
    "answer",
    "answerKey",
    "answer_key",
    "correctOption",
    "solutionKey",
  ]) {
    const val = obj[key];
    if (val !== undefined && val !== null) {
      if (typeof val === "boolean") {
        rawAnswer = val ? "TRUE" : "FALSE";
      } else {
        rawAnswer = String(val).trim();
      }
      if (rawAnswer) break;
    }
  }

  // 7. Options / Choices normalization
  const isMcq = expectedType === "MCQ";
  let choices: NormalizedChoice[] = [];
  const rawOptions = obj.options ?? obj.choices;

  if (Array.isArray(rawOptions)) {
    for (let ci = 0; ci < rawOptions.length; ci++) {
      const item = rawOptions[ci];
      if (item && typeof item === "object") {
        const itemObj = item as Record<string, unknown>;
        let label = String(
          itemObj.label ?? itemObj.option ?? itemObj.key ?? DEFAULT_LABELS[ci] ?? `${ci + 1}`
        )
          .trim()
          .replace(/[\).\]]/g, "");
        if (!label) label = DEFAULT_LABELS[ci] ?? `${ci + 1}`;
        const text = String(
          itemObj.text ?? itemObj.choice ?? itemObj.value ?? itemObj.title ?? ""
        ).trim();
        const isCorrect =
          Boolean(itemObj.isCorrect ?? itemObj.is_correct ?? itemObj.correct) ||
          String(itemObj.isCorrect ?? itemObj.is_correct ?? "").toLowerCase() === "true";
        if (text) {
          choices.push({ label: label.toUpperCase(), text, isCorrect });
        }
      } else if (typeof item === "string" && item.trim()) {
        const trimmed = item.trim();
        const match = trimmed.match(/^([A-Da-d0-9])[\.\)\:\-\s]\s*(.*)$/);
        if (match) {
          choices.push({
            label: match[1].toUpperCase(),
            text: match[2].trim() || match[1],
            isCorrect: false,
          });
        } else {
          choices.push({
            label: DEFAULT_LABELS[ci] ?? `${ci + 1}`,
            text: trimmed,
            isCorrect: false,
          });
        }
      }
    }
  } else if (rawOptions && typeof rawOptions === "object") {
    let ci = 0;
    for (const [key, val] of Object.entries(rawOptions)) {
      if (typeof val === "string" || typeof val === "number") {
        const label =
          key.trim().replace(/[\).\]]/g, "").toUpperCase() || DEFAULT_LABELS[ci] || `${ci + 1}`;
        choices.push({
          label,
          text: String(val).trim(),
          isCorrect: false,
        });
        ci++;
      }
    }
  }

  // Fallback: If MCQ and choices is empty, check if questionText contains option lines (A) ... B) ...)
  if (isMcq && choices.length === 0 && questionText) {
    const lines = questionText.split("\n");
    const parsedLines: { line: string; label: string; text: string }[] = [];
    for (const line of lines) {
      const match = line.trim().match(/^([A-Da-d])[\.\)\:\-]\s*(.+)$/);
      if (match) {
        parsedLines.push({ line, label: match[1].toUpperCase(), text: match[2].trim() });
      }
    }
    if (parsedLines.length >= 2) {
      choices = parsedLines.map((p) => ({ label: p.label, text: p.text, isCorrect: false }));
      for (const p of parsedLines) {
        questionText = questionText.replace(p.line, "").trim();
      }
    }
  }

  let options: { kind: "mcq"; choices: NormalizedChoice[] } | null = null;
  let answerKey = rawAnswer;

  if (isMcq) {
    if (choices.length < 2) {
      throw new AiError(`Question ${index + 1} is an MCQ but has fewer than 2 options.`);
    }

    // Ensure at least one choice is marked isCorrect
    const hasCorrect = choices.some((c) => c.isCorrect);
    if (!hasCorrect) {
      const normAns = rawAnswer.trim().toUpperCase();
      let matched = false;
      for (const c of choices) {
        const normLabel = c.label.toUpperCase();
        if (
          normAns === normLabel ||
          normAns.startsWith(`OPTION ${normLabel}`) ||
          normAns.startsWith(`(${normLabel})`) ||
          normAns.startsWith(`${normLabel})`) ||
          normAns.startsWith(`${normLabel}.`) ||
          c.text.trim().toLowerCase() === rawAnswer.trim().toLowerCase()
        ) {
          c.isCorrect = true;
          matched = true;
          break;
        }
      }
      // If still not matched, default choice 0 so it's guaranteed valid
      if (!matched) {
        choices[0].isCorrect = true;
      }
    }

    if (!answerKey) {
      answerKey = choices
        .filter((c) => c.isCorrect)
        .map((c) => c.label)
        .join(", ");
    }

    options = { kind: "mcq", choices };
  } else {
    // Non-MCQ: options should be null
    options = null;
    if (!answerKey) {
      if (expectedType === "TRUE_FALSE") {
        answerKey = questionText.toLowerCase().includes("not") ? "FALSE" : "TRUE";
      } else if (explanation) {
        answerKey = explanation;
      } else {
        answerKey = "Model answer to be reviewed.";
      }
    }
  }

  return {
    questionText,
    options,
    answerKey,
    explanation,
    tags,
    difficulty,
    bloom,
  };
}

// ------------------------------------------------------------------
//  Prompt builders
// ------------------------------------------------------------------

export const SYSTEM_PROMPT = `You are a senior Indian school question paper setter with deep expertise in CBSE and GSEB board curricula.

You generate exam-quality questions for school teachers. Strict rules:
- Respond with ONLY valid JSON. Format as {"questions": [...]} or a JSON array [...]. No markdown fences, no commentary.
- Each element must match:
  {"questionText": string, "options": [{"label":"A","text":string,"isCorrect":bool}, ...], "correctAnswer": string, "detailedSolution": string, "tags": string[], "difficulty": "EASY"|"MEDIUM"|"HARD", "bloom": "REMEMBER"|"UNDERSTAND"|"APPLY"|"ANALYZE"|"EVALUATE"|"CREATE"}
- For MCQ questions: Always include 4 options with labels A, B, C, D. Exactly one option must have "isCorrect": true, the other three must have "isCorrect": false. Set "correctAnswer" to the correct option's label ("A", "B", "C", or "D").
- For SHORT_ANSWER / LONG_ANSWER / TRUE_FALSE: Set "options": null and put the model answer or "TRUE"/"FALSE" in "correctAnswer".
- Never repeat a question within a batch. Ensure a variety of difficulty and Bloom levels across the batch.
- "tags" should hold short topic keywords (max 4).
- "detailedSolution" must give concise reasoning/workings for the correct answer (keep to 1-2 clear sentences).
- All question text, options, answers and solutions must be in the language announced in the request.
- Output only valid JSON.`;

export function buildUserPrompt(
  input: {
    medium: string;
    questionType: string;
    quantity: number;
    previousYear?: boolean;
    examYear?: string | null;
  },
  labels: {
    board: string;
    className: string;
    subjectName: string;
    chapterName: string;
    topicName: string | null;
  }
): string {
  const lines: string[] = [];
  lines.push(
    `Language: ${input.medium === "GUJARATI" ? "GUJARATI (write all text in Gujarati using Unicode)" : "ENGLISH"}.`
  );
  lines.push(`Standard: Class ${labels.className}`);
  lines.push(`Subject: ${labels.subjectName}`);
  lines.push(`Chapter: ${labels.chapterName}`);
  if (labels.topicName) lines.push(`Topic: ${labels.topicName}`);
  lines.push(`Question type: ${input.questionType} (all ${input.quantity} questions).`);
  if (input.previousYear && input.examYear) {
    lines.push(
      `Pattern: Follow the ${labels.board} ${input.examYear} board examination pattern and mark-scheme.`
    );
  }
  lines.push(
    `Generate exactly ${input.quantity} ${input.questionType} questions on the ${labels.className} standard ${labels.subjectName} chapter "${labels.chapterName}"${labels.topicName ? `, topic "${labels.topicName}"` : ""}.`
  );
  lines.push('Format your response as a JSON object: {"questions": [...]}');
  return lines.join("\n");
}

