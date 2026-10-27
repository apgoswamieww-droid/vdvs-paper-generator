import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

async function main() {
  const user = await prisma.user.findUnique({
    where: { email: "amrut@yopmail.com" },
    select: { id: true, schoolId: true },
  });
  if (!user) return;
  const subjects = await prisma.teacherSubject.findMany({
    where: { teacherId: user.id },
    select: { subjectId: true },
  });
  const ids = subjects.map((s) => s.subjectId);
  const rows = await prisma.subject.findMany({
    where: { id: { in: ids } },
    select: {
      id: true,
      name: true,
      medium: true,
      code: true,
      classLevel: { select: { id: true, name: true } },
      chapters: {
        orderBy: { order: "asc" },
        select: {
          id: true,
          name: true,
          order: true,
          topics: { orderBy: { order: "asc" }, select: { id: true, name: true, order: true } },
        },
      },
    },
  });
  console.log(JSON.stringify(rows, null, 2));
}

main().finally(() => prisma.$disconnect());
