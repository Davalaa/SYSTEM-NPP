import { PrismaClient } from '@prisma/client';
import * as fs from 'fs';
import * as path from 'path';

const prisma = new PrismaClient();

async function main() {
  const dataPath = path.join(__dirname, 'seed_alkes.json');
  const rawData = fs.readFileSync(dataPath, 'utf-8');
  const items = JSON.parse(rawData);

  const codes = items.map((i: any) => i.kode);
  
  const found = await prisma.product.count({
    where: { code: { in: codes } }
  });

  const categoryAlkes = await prisma.productCategory.findFirst({
    where: { name: { contains: 'ALKES' } },
  });

  const countAlkes = await prisma.product.count({
    where: { categoryId: categoryAlkes?.id },
  });

  console.log(`Total unique codes in json: ${new Set(codes).size}`);
  console.log(`Total items found in DB from json codes: ${found}`);
  console.log(`Total items with ALKES category: ${countAlkes}`);
  
  // Find which ones are missing
  const inDb = await prisma.product.findMany({
    where: { code: { in: codes } },
    select: { code: true }
  });
  const inDbCodes = new Set(inDb.map(p => p.code));
  const missing = codes.filter((c: string) => !inDbCodes.has(c));
  
  console.log(`Missing codes:`, missing);
}

main().finally(() => prisma.$disconnect());
