import { beforeEach, describe, expect, it, vi } from "vitest";

const {
  prismaMock,
  getNotificationsMock,
  markNotificationsReadMock,
  sweepRemindersMock,
} = vi.hoisted(() => ({
  prismaMock: {
    user: { findFirst: vi.fn() },
    pushSubscription: {
      upsert: vi.fn(),
      deleteMany: vi.fn(),
    },
  },
  getNotificationsMock: vi.fn(),
  markNotificationsReadMock: vi.fn(),
  sweepRemindersMock: vi.fn(async () => ({ notified: 0, scanned: 0 })),
}));

vi.mock("@/lib/prisma", () => ({ default: prismaMock }));
vi.mock("@/lib/notifications", () => ({
  getNotifications: getNotificationsMock,
  markNotificationsRead: markNotificationsReadMock,
  sweepReminders: sweepRemindersMock,
}));

import {
  GET as listNotifications,
  OPTIONS,
} from "@/app/api/app/teacher/notifications/route";
import { POST as markRead } from "@/app/api/app/teacher/notifications/read/route";
import {
  POST as subscribePush,
  DELETE as unsubscribePush,
} from "@/app/api/app/teacher/notifications/subscribe/route";
import { signMobileToken } from "@/lib/jwt";

const BASE_URL = "http://localhost:3000/api/app/teacher/notifications";

const TEACHER_USER = {
  id: "teacher_1",
  name: "Asha Patel",
  email: "asha@dps.edu",
  schoolId: "school_1",
  school: {
    name: "Delhi Public School",
    slug: "dps",
    isActive: true,
  },
};

const NOTIFICATION_ITEMS = [
  {
    id: "notification_1",
    type: "QUESTION_ASSIGNED",
    title: "A question was assigned to you for review",
    body: "Open your review queue.",
    url: "/dashboard/teacher/questions/review",
    mobilePath: "/review",
    questionIds: ["question_1"],
    data: {
      url: "/dashboard/teacher/questions/review",
      mobilePath: "/review",
      questionIds: ["question_1"],
    },
    readAt: null,
    createdAt: new Date("2026-10-20T10:00:00.000Z"),
  },
];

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
  options: { token?: string; method?: string; body?: unknown } = {}
) {
  const headers: Record<string, string> = {};
  if (options.token) headers.Authorization = `Bearer ${options.token}`;
  if (options.body !== undefined) headers["Content-Type"] = "application/json";

  return new Request(url, {
    method: options.method ?? "GET",
    headers,
    body: options.body === undefined ? undefined : JSON.stringify(options.body),
  });
}

beforeEach(() => {
  vi.resetAllMocks();
  prismaMock.user.findFirst.mockResolvedValue(TEACHER_USER);
  getNotificationsMock.mockResolvedValue({
    items: NOTIFICATION_ITEMS,
    unreadCount: 1,
    total: 1,
  });
  markNotificationsReadMock.mockResolvedValue({ updated: 1 });
  sweepRemindersMock.mockResolvedValue({ notified: 0, scanned: 0 });
});

describe("GET /api/app/teacher/notifications", () => {
  it("requires a Bearer token", async () => {
    const res = await listNotifications(makeRequest());

    expect(res.status).toBe(401);
    expect(prismaMock.user.findFirst).not.toHaveBeenCalled();
  });

  it("returns the teacher feed with mobile routing metadata", async () => {
    const res = await listNotifications(
      makeRequest(`${BASE_URL}?limit=10&offset=0&unread=1`, {
        token: tokenFor(),
      })
    );
    const body = await res.json();

    expect(res.status).toBe(200);
    expect(res.headers.get("cache-control")).toBe("no-store");
    expect(sweepRemindersMock).toHaveBeenCalledWith("school_1");
    expect(getNotificationsMock).toHaveBeenCalledWith("teacher_1", {
      limit: 10,
      offset: 0,
      unreadOnly: true,
    });
    expect(body.ok).toBe(true);
    expect(body.unreadCount).toBe(1);
    expect(body.items[0]).toEqual(
      expect.objectContaining({
        mobilePath: "/review",
        questionIds: ["question_1"],
      })
    );
  });

  it("answers the CORS preflight with POST enabled", async () => {
    const res = await OPTIONS();

    expect(res.status).toBe(204);
    expect(res.headers.get("access-control-allow-methods")).toContain("POST");
  });
});

describe("POST /api/app/teacher/notifications/read", () => {
  it("marks one notification read", async () => {
    const res = await markRead(
      makeRequest(`${BASE_URL}/read`, {
        token: tokenFor(),
        method: "POST",
        body: { id: "notification_1" },
      })
    );

    expect(res.status).toBe(200);
    expect(markNotificationsReadMock).toHaveBeenCalledWith(
      "teacher_1",
      "notification_1"
    );
    expect(await res.json()).toEqual({ updated: 1 });
  });

  it("marks all notifications read", async () => {
    const res = await markRead(
      makeRequest(`${BASE_URL}/read`, {
        token: tokenFor(),
        method: "POST",
        body: { all: true },
      })
    );

    expect(res.status).toBe(200);
    expect(markNotificationsReadMock).toHaveBeenCalledWith(
      "teacher_1",
      undefined
    );
  });

  it("rejects an empty read request", async () => {
    const res = await markRead(
      makeRequest(`${BASE_URL}/read`, {
        token: tokenFor(),
        method: "POST",
        body: {},
      })
    );

    expect(res.status).toBe(400);
    expect(markNotificationsReadMock).not.toHaveBeenCalled();
  });
});

describe("POST & DELETE /api/app/teacher/notifications/subscribe", () => {
  it("registers an Expo push token for the teacher", async () => {
    prismaMock.pushSubscription.upsert.mockResolvedValue({ id: "sub_1" });

    const res = await subscribePush(
      makeRequest("http://localhost:3000/api/app/teacher/notifications/subscribe", {
        token: tokenFor(),
        method: "POST",
        body: { token: "ExponentPushToken[mock-teacher-token]", platform: "EXPO_RN" },
      })
    );

    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body).toEqual({ ok: true, id: "sub_1" });
    expect(prismaMock.pushSubscription.upsert).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { endpoint: "ExponentPushToken[mock-teacher-token]" },
      })
    );
  });

  it("removes an Expo push token on logout", async () => {
    prismaMock.pushSubscription.deleteMany.mockResolvedValue({ count: 1 });

    const res = await unsubscribePush(
      makeRequest("http://localhost:3000/api/app/teacher/notifications/subscribe", {
        token: tokenFor(),
        method: "DELETE",
        body: { token: "ExponentPushToken[mock-teacher-token]" },
      })
    );

    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body).toEqual({ ok: true, removed: 1 });
    expect(prismaMock.pushSubscription.deleteMany).toHaveBeenCalledWith({
      where: {
        userId: "teacher_1",
        endpoint: "ExponentPushToken[mock-teacher-token]",
      },
    });
  });
});
