const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

async function main() {
  const t1 = await prisma.headerTemplate.findUnique({ where: { id: 'cmv0iodl80001trx12fvqqrou' } });
  console.log('=== t1 (NEET Header Template) ===');
  console.log(JSON.stringify(t1, null, 2));

  const t2 = await prisma.headerTemplate.findUnique({ where: { id: 'cmvi6atog0046j4naorrelyvb' } });
  console.log('=== t2 (JEE) ===');
  console.log(JSON.stringify(t2, null, 2));
}

main().finally(() => prisma.$disconnect());
