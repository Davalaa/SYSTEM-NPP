import { PrismaClient } from '@prisma/client';
import * as bcrypt from 'bcrypt';

const prisma = new PrismaClient();

const ROLES = [
  { name: 'SUPERADMIN', description: 'Akses penuh ke seluruh sistem' },
  { name: 'ADMIN', description: 'Administrasi data master dan user' },
  { name: 'SALES', description: 'Quotation, sales order, customer' },
  { name: 'PURCHASING', description: 'Purchase request, PO, vendor' },
  { name: 'FINANCE', description: 'Invoice, pembayaran, accounting' },
  { name: 'WAREHOUSE', description: 'Gudang dan pergerakan stok' },
  { name: 'DIREKTUR', description: 'Dashboard, approval, laporan' },
];

async function main() {
  for (const role of ROLES) {
    await prisma.role.upsert({
      where: { name: role.name },
      update: { description: role.description },
      create: role,
    });
  }

  const superadminRole = await prisma.role.findUnique({
    where: { name: 'SUPERADMIN' },
  });

  const hashedPassword = await bcrypt.hash('Admin#1234', 10);

  await prisma.user.upsert({
    where: { email: 'superadmin@npp.co.id' },
    update: {},
    create: {
      name: 'Super Admin',
      email: 'superadmin@npp.co.id',
      password: hashedPassword,
      roleId: superadminRole!.id,
    },
  });

  console.log('Seed selesai. Login: superadmin@npp.co.id / Admin#1234');
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });