import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

async function main() {
  const schoolId = "cmv7qkb2h0001j7qhydqx9z2l";
  const school = await prisma.school.findUnique({
    where: { id: schoolId },
    include: {
      classLevels: {
        include: {
          subjects: {
            include: {
              _count: {
                select: { chapters: true, questions: true }
              }
            }
          }
        }
      }
    }
  });

  if (!school) {
    console.log("School not found:", schoolId);
    return;
  }

  console.log("School:", school.name, "Slug:", school.slug);
  for (const cl of school.classLevels) {
    console.log(`Class: ${cl.name} (order: ${cl.order})`);
    for (const sub of cl.subjects) {
      console.log(`  Subject: ${sub.name} [${sub.medium}] - Chapters: ${sub._count.chapters}, Questions: ${sub._count.questions}`);
    }
  }

  const totalQuestions = await prisma.question.count({
    where: { schoolId }
  });
  console.log(`Total questions for school: ${totalQuestions}`);
}

main().finally(() => prisma.$disconnect());
