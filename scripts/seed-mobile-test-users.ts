import prisma from "@/lib/prisma";
import bcrypt from "bcryptjs";
import { UserRole } from "@prisma/client";

async function main() {
  const schoolId = "cmuuuos5d00002oiq6hjg80v8";
  const classLevel = await prisma.classLevel.findFirst({
    where: { schoolId },
  });

  const teacherPw = await bcrypt.hash("Teacher@123", 12);
  const studentPw = await bcrypt.hash("Student@123", 12);

  const teacher = await prisma.user.upsert({
    where: { email: "teacher@vdvs.edu" },
    update: {
      name: "Demo Teacher",
      passwordHash: teacherPw,
      role: UserRole.TEACHER,
      isActive: true,
      schoolId,
    },
    create: {
      name: "Demo Teacher",
      email: "teacher@vdvs.edu",
      passwordHash: teacherPw,
      role: UserRole.TEACHER,
      isActive: true,
      schoolId,
    },
  });

  const student = await prisma.user.upsert({
    where: { email: "student@vdvs.edu" },
    update: {
      name: "Demo Student",
      passwordHash: studentPw,
      role: UserRole.STUDENT,
      isActive: true,
      schoolId,
      classLevelId: classLevel?.id ?? null,
    },
    create: {
      name: "Demo Student",
      email: "student@vdvs.edu",
      passwordHash: studentPw,
      role: UserRole.STUDENT,
      isActive: true,
      schoolId,
      classLevelId: classLevel?.id ?? null,
    },
  });

  console.log("✅ Seeded test users:");
  console.log("- Teacher:", teacher.email, "(Password: Teacher@123)");
  console.log("- Student:", student.email, "(Password: Student@123)");
}

main()
  .catch(console.error)
  .finally(() => prisma.$disconnect());
