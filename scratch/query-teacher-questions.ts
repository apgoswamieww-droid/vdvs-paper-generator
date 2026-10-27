import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

async function main() {
  const user = await prisma.user.findUnique({
    where: { email: "amrut@yopmail.com" },
    select: { id: true, schoolId: true, role: true },
  });
  console.log("user", user);
  if (!user) return;

  const subjects = await prisma.teacherSubject.findMany({
    where: { teacherId: user.id },
    select: {
      subject: {
        select: {
          id: true,
          name: true,
          medium: true,
          classLevel: { select: { name: true } },
        },
      },
    },
  });
  console.log("subjects", JSON.stringify(subjects, null, 2));

  const subjectIds = subjects.map((s) => s.subject.id);
  const [total, byMedium, byStatus, byType] = await Promise.all([
    prisma.question.count({ where: { schoolId: user.schoolId, subjectId: { in: subjectIds } } }),
    prisma.question.groupBy({
      by: ["medium"],
      where: { schoolId: user.schoolId, subjectId: { in: subjectIds } },
      _count: { _all: true },
    }),
    prisma.question.groupBy({
      by: ["status"],
      where: { schoolId: user.schoolId, subjectId: { in: subjectIds } },
      _count: { _all: true },
    }),
    prisma.question.groupBy({
      by: ["questionType"],
      where: { schoolId: user.schoolId, subjectId: { in: subjectIds } },
      _count: { _all: true },
    }),
  ]);
  console.log("counts", JSON.stringify({ total, byMedium, byStatus, byType }, null, 2));

  const samples = await prisma.question.findMany({
    where: { schoolId: user.schoolId, subjectId: { in: subjectIds } },
    orderBy: { createdAt: "desc" },
    take: 5,
    select: {
      id: true,
      code: true,
      questionText: true,
      medium: true,
      questionType: true,
      status: true,
      subject: { select: { name: true } },
      chapter: { select: { name: true } },
      topic: { select: { name: true } },
    },
  });
  console.log("samples", JSON.stringify(samples, null, 2));
}

main()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
