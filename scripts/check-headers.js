const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

async function main() {
  const templates = await prisma.headerTemplate.findMany();
  console.log(`Found ${templates.length} HeaderTemplates:`);
  for (const t of templates) {
    console.log(`- ID: ${t.id}, Name: "${t.name}", Kind: ${t.kind}, SchoolId: ${t.schoolId}`);
    console.log('  Config:', JSON.stringify(t.config).slice(0, 150));
  }

  const schools = await prisma.school.findMany({
    select: { id: true, name: true, headerConfig: true }
  });
  console.log('\nSchools:');
  for (const s of schools) {
    console.log(`- ID: ${s.id}, Name: "${s.name}"`);
    console.log('  HeaderConfig:', JSON.stringify(s.headerConfig)?.slice(0, 150));
  }

  const papers = await prisma.paper.findMany({
    take: 5,
    orderBy: { createdAt: 'desc' },
    select: { id: true, title: true, headerTemplateId: true, schoolId: true }
  });
  console.log('\nRecent Papers:');
  for (const p of papers) {
    console.log(`- ID: ${p.id}, Title: "${p.title}", HeaderTemplateId: ${p.headerTemplateId}`);
  }
}

main().finally(() => prisma.$disconnect());
