import { beforeEach, describe, expect, it, vi } from "vitest";

const { prismaMock, serviceMock } = vi.hoisted(() => ({
  prismaMock: {
    user: { findFirst: vi.fn() },
    paper: { findFirst: vi.fn() },
  },
  serviceMock: {
    listPapersForTeacher: vi.fn(),
    savePaperDraftForTeacher: vi.fn(),
    getPaperDetailForTeacher: vi.fn(),
    getPaperForEditForTeacher: vi.fn(),
    deletePaperForTeacher: vi.fn(),
    getPaperOptionsForTeacher: vi.fn(),
    getPaperTaxonomyForTeacher: vi.fn(),
    getPaperQuestionsForTeacher: vi.fn(),
    getSelectedQuestionDetailsForTeacher: vi.fn(),
    getReplacementQuestionsForTeacher: vi.fn(),
    convertQuestionTypeForTeacher: vi.fn(),
    sampleRandomQuestionsForTeacher: vi.fn(),
  },
}));

vi.mock("@/lib/prisma", () => ({ default: prismaMock }));
vi.mock("@/lib/paper-mobile-service", () => serviceMock);

import {
  DELETE as deletePaper,
  GET as getPaper,
  PATCH as patchPaper,
} from "@/app/api/app/teacher/papers/[id]/route";
import { GET as getPaperForEdit } from "@/app/api/app/teacher/papers/[id]/edit/route";
import { POST as exportPaper } from "@/app/api/app/teacher/papers/[id]/export/route";
import { GET as getOptions } from "@/app/api/app/teacher/papers/options/route";
import {
  GET as listPapers,
  OPTIONS as papersOptions,
  POST as createPaper,
} from "@/app/api/app/teacher/papers/route";
import { GET as getQuestions } from "@/app/api/app/teacher/papers/questions/route";
import { GET as getTaxonomy } from "@/app/api/app/teacher/papers/taxonomy/route";
import { signMobileToken } from "@/lib/jwt";
import { verifyMobileExportToken } from "@/lib/mobile-export-token";

const BASE_URL = "http://localhost:3000/api/app/teacher/papers";

const TEACHER_USER = {
  id: "teacher_1",
  name: "Asha Patel",
  email: "asha@dps.edu",
  schoolId: "school_1",
  school: { name: "Delhi Public School", slug: "dps", isActive: true },
};

const VALID_PAPER_BODY = {
  title: "NEET Mock 1",
  examId: "neet",
  languages: ["ENGLISH"],
  mode: "manual",
  setCount: 2,
  sections: [
    {
      title: "Physics",
      subjectCode: "PHYSICS",
      questionIds: ["question_1"],
    },
  ],
};

function tokenFor(role: "TEACHER" | "STUDENT" = "TEACHER") {
  return signMobileToken({
    sub: role === "TEACHER" ? "teacher_1" : "student_1",
    email: role === "TEACHER" ? "asha@dps.edu" : "student@dps.edu",
    name: role === "TEACHER" ? "Asha Patel" : "Student",
    role,
    schoolId: "school_1",
  });
}

function makeRequest(
  url = BASE_URL,
  token?: string,
  init?: Omit<RequestInit, "headers">
) {
  return new Request(url, {
    ...init,
    headers: {
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...(init?.body ? { "Content-Type": "application/json" } : {}),
    },
  });
}

beforeEach(() => {
  vi.resetAllMocks();
  process.env.MOBILE_EXPORT_SECRET = "test-export-secret";
  prismaMock.user.findFirst.mockResolvedValue(TEACHER_USER);
  serviceMock.listPapersForTeacher.mockResolvedValue({
    items: [],
    meta: { page: 1, pageSize: 20, total: 0, totalPages: 1 },
  });
  serviceMock.savePaperDraftForTeacher.mockResolvedValue({
    success: true,
    paperId: "paper_1",
  });
  serviceMock.deletePaperForTeacher.mockResolvedValue({ success: true });
});

describe("papers routes auth", () => {
  it("requires a Bearer token", async () => {
    const res = await listPapers(makeRequest());

    expect(res.status).toBe(401);
    expect(prismaMock.user.findFirst).not.toHaveBeenCalled();
  });

  it("rejects a student token", async () => {
    const res = await listPapers(makeRequest(BASE_URL, tokenFor("STUDENT")));

    expect(res.status).toBe(403);
    expect(prismaMock.user.findFirst).not.toHaveBeenCalled();
  });
});

describe("GET /api/app/teacher/papers", () => {
  it("returns the teacher's paper library with CORS", async () => {
    const res = await listPapers(
      makeRequest(`${BASE_URL}?search=neet&status=DRAFT&page=2`, tokenFor())
    );
    const body = await res.json();

    expect(res.status).toBe(200);
    expect(res.headers.get("access-control-allow-origin")).toBe("*");
    expect(res.headers.get("cache-control")).toBe("no-store");
    expect(body.ok).toBe(true);
    expect(body.items).toEqual([]);
    expect(serviceMock.listPapersForTeacher).toHaveBeenCalledWith(
      expect.objectContaining({ id: "teacher_1", schoolId: "school_1" }),
      expect.objectContaining({ search: "neet", status: "DRAFT", page: 2 })
    );
  });

  it("answers the CORS preflight with write methods", async () => {
    const res = await papersOptions();

    expect(res.status).toBe(204);
    expect(res.headers.get("access-control-allow-methods")).toContain("PATCH");
    expect(res.headers.get("access-control-allow-methods")).toContain("DELETE");
  });
});

describe("POST /api/app/teacher/papers", () => {
  it("rejects an empty title", async () => {
    const res = await createPaper(
      makeRequest(BASE_URL, tokenFor(), {
        method: "POST",
        body: JSON.stringify({ ...VALID_PAPER_BODY, title: "  " }),
      })
    );

    expect(res.status).toBe(400);
    expect(serviceMock.savePaperDraftForTeacher).not.toHaveBeenCalled();
  });

  it("creates a draft paper", async () => {
    const res = await createPaper(
      makeRequest(BASE_URL, tokenFor(), {
        method: "POST",
        body: JSON.stringify(VALID_PAPER_BODY),
      })
    );
    const body = await res.json();

    expect(res.status).toBe(201);
    expect(body).toEqual({ ok: true, paperId: "paper_1" });
    expect(serviceMock.savePaperDraftForTeacher).toHaveBeenCalledWith(
      expect.objectContaining({ id: "teacher_1" }),
      expect.objectContaining({ title: "NEET Mock 1", examId: "neet" })
    );
  });
});

describe("/api/app/teacher/papers/[id]", () => {
  it("returns a paper detail", async () => {
    serviceMock.getPaperDetailForTeacher.mockResolvedValue({
      id: "paper_1",
      title: "NEET Mock 1",
    });

    const res = await getPaper(makeRequest(`${BASE_URL}/paper_1`, tokenFor()), {
      params: Promise.resolve({ id: "paper_1" }),
    });
    const body = await res.json();

    expect(res.status).toBe(200);
    expect(body.paper.id).toBe("paper_1");
  });

  it("returns 404 for a missing paper", async () => {
    serviceMock.getPaperDetailForTeacher.mockResolvedValue(null);

    const res = await getPaper(makeRequest(`${BASE_URL}/missing`, tokenFor()), {
      params: Promise.resolve({ id: "missing" }),
    });

    expect(res.status).toBe(404);
  });

  it("updates a draft paper", async () => {
    const res = await patchPaper(
      makeRequest(`${BASE_URL}/paper_1`, tokenFor(), {
        method: "PATCH",
        body: JSON.stringify(VALID_PAPER_BODY),
      }),
      { params: Promise.resolve({ id: "paper_1" }) }
    );

    expect(res.status).toBe(200);
    expect(serviceMock.savePaperDraftForTeacher).toHaveBeenCalledWith(
      expect.anything(),
      expect.objectContaining({ paperId: "paper_1" })
    );
  });

  it("deletes a draft paper", async () => {
    const res = await deletePaper(
      makeRequest(`${BASE_URL}/paper_1`, tokenFor(), { method: "DELETE" }),
      { params: Promise.resolve({ id: "paper_1" }) }
    );

    expect(res.status).toBe(200);
    expect(serviceMock.deletePaperForTeacher).toHaveBeenCalledWith(
      expect.anything(),
      "paper_1"
    );
  });

  it("returns edit state", async () => {
    serviceMock.getPaperForEditForTeacher.mockResolvedValue({
      id: "paper_1",
      selectedMode: "manual",
    });

    const res = await getPaperForEdit(
      makeRequest(`${BASE_URL}/paper_1/edit`, tokenFor()),
      { params: Promise.resolve({ id: "paper_1" }) }
    );
    const body = await res.json();

    expect(res.status).toBe(200);
    expect(body.paper.selectedMode).toBe("manual");
  });
});

describe("paper option and taxonomy routes", () => {
  it("passes selected languages to options", async () => {
    serviceMock.getPaperOptionsForTeacher.mockResolvedValue({
      classes: [],
      headerTemplates: [],
      examPresets: [],
      languageCounts: { englishCount: 0, gujaratiCount: 0, totalForSelected: 0 },
    });

    const res = await getOptions(
      makeRequest(`${BASE_URL}/options?languages=ENGLISH,GUJARATI`, tokenFor())
    );

    expect(res.status).toBe(200);
    expect(serviceMock.getPaperOptionsForTeacher).toHaveBeenCalledWith(
      expect.anything(),
      ["ENGLISH", "GUJARATI"],
      undefined
    );
  });

  it("passes the exam and languages to taxonomy", async () => {
    serviceMock.getPaperTaxonomyForTeacher.mockResolvedValue([]);

    const res = await getTaxonomy(
      makeRequest(`${BASE_URL}/taxonomy?examId=neet&languages=GUJARATI`, tokenFor())
    );

    expect(res.status).toBe(200);
    expect(serviceMock.getPaperTaxonomyForTeacher).toHaveBeenCalledWith(
      expect.anything(),
      expect.objectContaining({ examId: "neet", languages: ["GUJARATI"] })
    );
  });

  it("rejects a question request without a chapter", async () => {
    const res = await getQuestions(makeRequest(`${BASE_URL}/questions`, tokenFor()));

    expect(res.status).toBe(400);
    expect(serviceMock.getPaperQuestionsForTeacher).not.toHaveBeenCalled();
  });
});

describe("POST /api/app/teacher/papers/[id]/export", () => {
  it("returns a signed, short-lived PDF URL", async () => {
    prismaMock.paper.findFirst.mockResolvedValue({ id: "paper_1", setCount: 4 });

    const res = await exportPaper(
      makeRequest(`${BASE_URL}/paper_1/export`, tokenFor(), {
        method: "POST",
        body: JSON.stringify({
          documentType: "answer-key",
          format: "pdf",
          setCount: 2,
          setIndex: 1,
        }),
      }),
      { params: Promise.resolve({ id: "paper_1" }) }
    );
    const body = await res.json();
    const token = new URL(body.url).searchParams.get("token");
    const payload = verifyMobileExportToken(token);

    expect(res.status).toBe(200);
    expect(body.url).toContain("/api/export-pdf?token=");
    expect(payload).toEqual(
      expect.objectContaining({
        paperId: "paper_1",
        schoolId: "school_1",
        teacherId: "teacher_1",
        documentType: "answer-key",
        format: "pdf",
        setCount: 2,
        setIndex: 1,
        includeAnswerKey: false,
      })
    );
  });

  it("rejects an OMR Word export", async () => {
    const res = await exportPaper(
      makeRequest(`${BASE_URL}/paper_1/export`, tokenFor(), {
        method: "POST",
        body: JSON.stringify({ documentType: "omr", format: "docx" }),
      }),
      { params: Promise.resolve({ id: "paper_1" }) }
    );

    expect(res.status).toBe(400);
    expect(prismaMock.paper.findFirst).not.toHaveBeenCalled();
  });
});
