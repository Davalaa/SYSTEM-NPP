const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();
(async () => {
  const invoices = await prisma.invoice.findMany({
    where: { status: { in: ['UNPAID', 'PARTIAL'] } },
    include: { customer: true, payments: true },
    orderBy: { createdAt: 'desc' },
  });

  for (const inv of invoices) {
    const paid = inv.payments.reduce((s, p) => s + Number(p.amount), 0);
    const outstanding = Number(inv.grandTotal) - paid;

    const journal = await prisma.journalEntry.findFirst({
      where: { refType: 'INVOICE', refId: inv.id, description: { contains: 'Penjualan' } },
      include: { lines: { include: { debitAccount: true } } },
    });
    const piutangAccountUsed = journal?.lines.find(l => l.debitAccount.name.includes('Piutang'))?.debitAccount;

    console.log({
      invoiceNo: inv.invoiceNo,
      customer: inv.customer.name,
      status: inv.status,
      grandTotal: Number(inv.grandTotal),
      outstanding,
      invoiceDate: inv.invoiceDate,
      piutangAccount: piutangAccountUsed ? `${piutangAccountUsed.code} ${piutangAccountUsed.name} (active: ${piutangAccountUsed.isActive})` : 'TIDAK ADA JURNAL',
    });
  }

  await prisma.$disconnect();
})();
