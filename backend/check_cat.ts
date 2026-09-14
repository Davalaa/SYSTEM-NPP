import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

async function main() {
  const p1 = await prisma.product.findUnique({ where: { code: '4004- 1021' }, include: { category: true } });
  const p2 = await prisma.product.findUnique({ where: { code: '4610- 1924' }, include: { category: true } });

  console.log('p1 category:', p1?.category?.name);
  console.log('p2 category:', p2?.category?.name);
}

main().finally(() => prisma.$disconnect());
