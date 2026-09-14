import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

async function main() {
  const p1 = await prisma.product.findUnique({ where: { code: '4004- 1021' } });
  const p2 = await prisma.product.findUnique({ where: { code: '4610- 1924' } });

  console.log('p1:', p1?.name);
  console.log('p2:', p2?.name);
}

main().finally(() => prisma.$disconnect());
