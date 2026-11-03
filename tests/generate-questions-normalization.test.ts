import { describe, it, expect } from "vitest";
import {
  stripFencedJson,
  parseJsonArray,
  normalizeQuestion,
  buildUserPrompt,
} from "@/lib/ai/question-normalizer";

describe("stripFencedJson", () => {
  it("removes markdown fences", () => {
    const input = '```json\n[{"questionText": "What is force?"}]\n```';
    expect(stripFencedJson(input)).toBe('[{"questionText": "What is force?"}]');
  });

  it("removes <think>...</think> reasoning blocks", () => {
    const input = `<think>
I need to generate 1 question.
Let's see: {"thought": true}
</think>
[{"questionText": "What is force?"}]`;
    expect(stripFencedJson(input)).toBe('[{"questionText": "What is force?"}]');
  });

  it("extracts the JSON array or object substring when trailing commentary is present", () => {
    const input = 'Here are your questions:\n[{"questionText": "What is force?"}]\nHope this helps!';
    expect(stripFencedJson(input)).toBe('[{"questionText": "What is force?"}]');
  });
});

describe("parseJsonArray", () => {
  it("parses direct JSON arrays", () => {
    const json = '[{"questionText": "Q1"}, {"questionText": "Q2"}]';
    const items = parseJsonArray(json);
    expect(items).toHaveLength(2);
    expect((items[0] as { questionText: string }).questionText).toBe("Q1");
  });

  it("parses wrapped JSON objects like { questions: [...] }", () => {
    const json = '{"questions": [{"questionText": "Q1"}]}';
    const items = parseJsonArray(json);
    expect(items).toHaveLength(1);
    expect((items[0] as { questionText: string }).questionText).toBe("Q1");
  });

  it("parses single question objects like { questionText: 'Q1' }", () => {
    const json = '{"questionText": "Q1", "difficulty": "EASY"}';
    const items = parseJsonArray(json);
    expect(items).toHaveLength(1);
    expect((items[0] as { questionText: string }).questionText).toBe("Q1");
  });

  it("parses objects with numeric keys { '0': {...}, '1': {...} }", () => {
    const json = '{"questions": {"0": {"questionText": "Q1"}, "1": {"questionText": "Q2"}}}';
    const items = parseJsonArray(json);
    expect(items).toHaveLength(2);
  });
});

describe("normalizeQuestion", () => {
  it("normalizes a standard MCQ question", () => {
    const raw = {
      questionText: "What is the capital of India?",
      options: [
        { label: "A", text: "New Delhi", isCorrect: true },
        { label: "B", text: "Mumbai", isCorrect: false },
        { label: "C", text: "Kolkata", isCorrect: false },
        { label: "D", text: "Chennai", isCorrect: false },
      ],
      correctAnswer: "A",
      detailedSolution: "New Delhi is the official capital.",
      difficulty: "EASY",
      bloom: "REMEMBER",
      tags: ["geography", "india"],
    };

    const q = normalizeQuestion(raw, 0, "MCQ");
    expect(q.questionText).toBe("What is the capital of India?");
    expect(q.options?.kind).toBe("mcq");
    expect(q.options?.choices).toHaveLength(4);
    expect(q.options?.choices[0].isCorrect).toBe(true);
    expect(q.answerKey).toBe("A");
    expect(q.difficulty).toBe("EASY");
    expect(q.bloom).toBe("REMEMBER");
    expect(q.tags).toEqual(["geography", "india"]);
  });

  it("handles alternative property names: question, explanation, level, correct_answer", () => {
    const raw = {
      question: "What is 2 + 2?",
      options: [
        { option: "A", choice: "3" },
        { option: "B", choice: "4" },
      ],
      correct_answer: "B",
      explanation: "2 + 2 equals 4.",
      level: "medium",
      bloom_level: "understand",
      tags: "math, arithmetic",
    };

    const q = normalizeQuestion(raw, 0, "MCQ");
    expect(q.questionText).toBe("What is 2 + 2?");
    expect(q.options?.choices).toHaveLength(2);
    expect(q.options?.choices[1].isCorrect).toBe(true);
    expect(q.answerKey).toBe("B");
    expect(q.explanation).toBe("2 + 2 equals 4.");
    expect(q.difficulty).toBe("MEDIUM");
    expect(q.bloom).toBe("UNDERSTAND");
    expect(q.tags).toEqual(["math", "arithmetic"]);
  });

  it("handles string array options like ['A) Newton', 'B) Joule']", () => {
    const raw = {
      questionText: "Which is the unit of work?",
      options: ["A) Newton", "B) Joule", "C) Watt", "D) Pascal"],
      correctAnswer: "B",
    };

    const q = normalizeQuestion(raw, 0, "MCQ");
    expect(q.options?.choices).toHaveLength(4);
    expect(q.options?.choices[1].label).toBe("B");
    expect(q.options?.choices[1].text).toBe("Joule");
    expect(q.options?.choices[1].isCorrect).toBe(true);
    expect(q.answerKey).toBe("B");
  });

  it("handles dictionary / key-value options like { 'A': 'Newton', 'B': 'Joule' }", () => {
    const raw = {
      questionText: "Which is the unit of power?",
      options: {
        A: "Newton",
        B: "Joule",
        C: "Watt",
        D: "Pascal",
      },
      correctAnswer: "C",
    };

    const q = normalizeQuestion(raw, 0, "MCQ");
    expect(q.options?.choices).toHaveLength(4);
    expect(q.options?.choices[2].label).toBe("C");
    expect(q.options?.choices[2].text).toBe("Watt");
    expect(q.options?.choices[2].isCorrect).toBe(true);
  });

  it("deduces isCorrect when not explicitly set, matching choice text or label", () => {
    const raw = {
      questionText: "Which gas is vital for respiration?",
      options: [
        { label: "A", text: "Nitrogen", isCorrect: false },
        { label: "B", text: "Oxygen", isCorrect: false },
      ],
      correctAnswer: "Oxygen",
    };

    const q = normalizeQuestion(raw, 0, "MCQ");
    expect(q.options?.choices[1].isCorrect).toBe(true);
  });

  it("normalizes non-MCQ questions (SHORT_ANSWER) and guarantees non-empty answerKey", () => {
    const raw = {
      questionText: "Define photosynthesis.",
      options: null,
      correctAnswer: "The process by which green plants make food.",
      detailedSolution: "It uses sunlight, water, and CO2.",
      difficulty: "Hard",
    };

    const q = normalizeQuestion(raw, 0, "SHORT_ANSWER");
    expect(q.questionText).toBe("Define photosynthesis.");
    expect(q.options).toBeNull();
    expect(q.answerKey).toBe("The process by which green plants make food.");
    expect(q.difficulty).toBe("HARD");
  });

  it("normalizes TRUE_FALSE questions with boolean correctAnswer", () => {
    const raw = {
      questionText: "The Earth revolves around the Sun.",
      correctAnswer: true,
      options: null,
    };

    const q = normalizeQuestion(raw, 0, "TRUE_FALSE");
    expect(q.options).toBeNull();
    expect(q.answerKey).toBe("TRUE");
  });

  it("extracts options embedded in question text if options field was omitted for MCQ", () => {
    const raw = {
      questionText: "What is H2O?\nA) Water\nB) Hydrogen peroxide\nC) Acid\nD) Base",
      correctAnswer: "A",
    };

    const q = normalizeQuestion(raw, 0, "MCQ");
    expect(q.questionText).toBe("What is H2O?");
    expect(q.options?.choices).toHaveLength(4);
    expect(q.options?.choices[0].label).toBe("A");
    expect(q.options?.choices[0].text).toBe("Water");
    expect(q.options?.choices[0].isCorrect).toBe(true);
  });
});

describe("buildUserPrompt", () => {
  it("includes JSON format instruction", () => {
    const prompt = buildUserPrompt(
      {
        medium: "ENGLISH",
        questionType: "MCQ",
        quantity: 3,
      },
      {
        board: "CBSE",
        className: "10",
        subjectName: "Science",
        chapterName: "Light",
        topicName: "Reflection",
      }
    );

    expect(prompt).toContain('JSON object: {"questions": [...]}');
    expect(prompt).toContain("Class 10");
    expect(prompt).toContain("Science");
  });
});

