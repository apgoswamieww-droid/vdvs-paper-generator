import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

async function main() {
  const schoolId = "cmv7qkb2h0001j7qhydqx9z2l";

  // Check some existing questions
  const sampleQuestions = await prisma.question.findMany({
    where: { schoolId },
    take: 3,
    include: {
      subject: true,
      chapter: true,
      topic: true,
    }
  });

  console.log("Sample Questions:", JSON.stringify(sampleQuestions, null, 2));

  // Check chapters & topics counts for the 4 science subjects in Std 11 & Std 12
  const subjects = await prisma.subject.findMany({
    where: {
      schoolId,
      name: { in: ["Physics", "Chemistry", "Mathematics", "Biology", "ભૌતિક વિજ્ઞાન", "રસાયણ વિજ્ઞાન", "ગણિત", "જીવવિજ્ઞાન"] }
    },
    include: {
      classLevel: true,
      chapters: {
        include: {
          _count: {
            select: { topics: true, questions: true }
          }
        }
      }
    }
  });

  for (const s of subjects) {
    const totalTopics = s.chapters.reduce((acc, c) => acc + c._count.topics, 0);
    const totalQuestions = s.chapters.reduce((acc, c) => acc + c._count.questions, 0);
    console.log(`[${s.classLevel.name}] ${s.name} (${s.medium}): ${s.chapters.length} chapters, ${totalTopics} topics, ${totalQuestions} questions`);
  }
}

main().finally(() => prisma.$disconnect());
