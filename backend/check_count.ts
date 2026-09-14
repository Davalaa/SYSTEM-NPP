import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

async function main() {
  const categoryAlkes = await prisma.productCategory.findFirst({
    where: { name: { contains: 'ALKES' } },
  });

  const count = await prisma.product.count({
    where: { categoryId: categoryAlkes?.id },
  });

  console.log(`Total ALKES products in database: ${count}`);
}

main()
  .catch(console.error)
  .finally(() => prisma.$disconnect());
