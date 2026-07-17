import { ReportsService } from './reports.service';
import {
  testPrisma,
  testAccountingService,
  testOpeningBalanceService,
  testOpeningBalanceItemsService,
  ensureChartOfAccountsSeeded,
} from '../../../test/integration/db';

// Test end-to-end: transaksi riil (posting jurnal manual ke akun dengan
// cashFlowCategory berbeda) -> getCashFlowStatement() harus merekonsiliasi
// dengan tepat (livenessCheck.valid === true, selisih 0), sesuai spesifikasi
// "System Liveness Check & Audit Guard" pada rancangan_sistem_auto_journal_npp.md.
//
// Setiap test menghapus JournalEntry yang dibuatnya sendiri di akhir (lewat
// afterAll) supaya tidak bocor & terakumulasi ke run test berikutnya —
// pakai pendekatan DELTA (sebelum vs sesudah) konsisten dengan
// opening-balance.int-spec.ts, bukan assert nilai absolut.
describe('Laporan Arus Kas — liveness check (integration)', () => {
  const reportsService = new ReportsService(
    testPrisma as any,
    testOpeningBalanceService,
    testOpeningBalanceItemsService,
    testAccountingService,
  );

  const createdJournalEntryIds: string[] = [];

  beforeAll(async () => {
    await ensureChartOfAccountsSeeded();
  });

  afterAll(async () => {
    if (createdJournalEntryIds.length === 0) return;
    await testPrisma.journalEntry.deleteMany({
      where: { id: { in: createdJournalEntryIds } },
    });
  });

  it('transaksi Operasi (Dr Kas / Cr Pendapatan) tetap merekonsiliasi selisih 0', async () => {
    const from = new Date('2030-01-01');
    const to = new Date('2030-01-31');

    const before = await reportsService.getCashFlowStatement({ from, to });

    const entry = await testAccountingService.createJournal({
      date: new Date('2030-01-15'),
      description: 'Test: penerimaan tunai dari jasa',
      refType: 'MANUAL',
      lines: [
        {
          debitCode: '12101000', // Kas - IDR
          creditCode: '70900000', // Pendapatan Lainnya
          amount: 2500000,
        },
      ],
    });
    createdJournalEntryIds.push(entry.id);

    const after = await reportsService.getCashFlowStatement({ from, to });

    expect(after.livenessCheck.valid).toBe(true);
    expect(Math.abs(after.livenessCheck.selisih)).toBeLessThanOrEqual(0.01);
    expect(after.kasAkhir - before.kasAkhir).toBe(2500000);
  });

  it('transaksi Investasi (Dr Aset Tetap / Cr Kas) tetap merekonsiliasi selisih 0', async () => {
    const from = new Date('2030-02-01');
    const to = new Date('2030-02-28');

    const before = await reportsService.getCashFlowStatement({ from, to });

    const entry = await testAccountingService.createJournal({
      date: new Date('2030-02-10'),
      description: 'Test: beli peralatan kantor tunai',
      refType: 'MANUAL',
      lines: [
        {
          debitCode: '18104000', // Peralatan Kantor
          creditCode: '12101000', // Kas - IDR
          amount: 1200000,
        },
      ],
    });
    createdJournalEntryIds.push(entry.id);

    const after = await reportsService.getCashFlowStatement({ from, to });

    expect(after.livenessCheck.valid).toBe(true);
    expect(
      after.aktivitasInvestasi.pembelianAsetTetap -
        before.aktivitasInvestasi.pembelianAsetTetap,
    ).toBe(-1200000);
  });

  it('transaksi Pendanaan (Dr Kas / Cr Pinjaman Pemegang Saham) tetap merekonsiliasi & pinjaman tercatat positif', async () => {
    const from = new Date('2030-03-01');
    const to = new Date('2030-03-31');

    const before = await reportsService.getCashFlowStatement({ from, to });

    const entry = await testAccountingService.createJournal({
      date: new Date('2030-03-05'),
      description: 'Test: pinjaman dari pemegang saham',
      refType: 'MANUAL',
      lines: [
        {
          debitCode: '12101000', // Kas - IDR
          creditCode: '25020000', // Utang Lain - Pemegang Saham
          amount: 3000000,
        },
      ],
    });
    createdJournalEntryIds.push(entry.id);

    const after = await reportsService.getCashFlowStatement({ from, to });

    expect(after.livenessCheck.valid).toBe(true);
    expect(
      after.aktivitasPendanaan.pinjaman - before.aktivitasPendanaan.pinjaman,
    ).toBe(3000000);
  });

  it('livenessCheck.valid tetap konsisten dengan formula |selisih| <= 0.01 setelah gabungan transaksi 3 kategori', async () => {
    // Rentang yang mencakup ketiga transaksi Operasi/Investasi/Pendanaan di
    // atas sekaligus — memastikan kombinasi lintas kategori tidak saling
    // mengacaukan rekonsiliasi (mis. salah tanda di satu kategori yang
    // kebetulan saling menutupi di kategori lain).
    const from = new Date('2030-01-01');
    const to = new Date('2030-03-31');
    const result = await reportsService.getCashFlowStatement({ from, to });

    expect(result.livenessCheck.valid).toBe(true);
    expect(result.livenessCheck.valid).toBe(
      Math.abs(result.livenessCheck.selisih) <= 0.01,
    );
  });
});
