import { PrismaClient } from '@prisma/client';
import * as fs from 'fs';
import * as path from 'path';

const prisma = new PrismaClient();

async function main() {
  const dataPath = path.join(__dirname, 'seed_customers.json');
  const data = JSON.parse(fs.readFileSync(dataPath, 'utf-8'));

  let count = 0;
  for (const item of data) {
    await prisma.customer.upsert({
      where: { code: item.kode },
      update: {
        name: item.nama,
        address: item.alamat || null,
        city: item.kota || null,
        province: item.provinsi || null,
        phone: item.telepon || null,
      },
      create: {
        code: item.kode,
        name: item.nama,
        address: item.alamat || null,
        city: item.kota || null,
        province: item.provinsi || null,
        phone: item.telepon || null,
      },
    });
    count++;
  }

  console.log(`Successfully upserted ${count} customers.`);
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
