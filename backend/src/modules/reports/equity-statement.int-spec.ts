import { ReportsService } from './reports.service';
import {
  testPrisma,
  testAccountingService,
  testOpeningBalanceService,
  testOpeningBalanceItemsService,
  ensureChartOfAccountsSeeded,
} from '../../../test/integration/db';

// Test end-to-end: setoran modal per pemegang saham (akun 31101000/31102000/
// 31103000) -> getEquityStatement() harus memecah per orang di
// `perShareholder`, dan totalnya harus sama dengan `tabel.setoranModal.modal`
// (agregat) — sesuai rancangan_sistem_auto_journal_npp.md bagian 6.5.
describe('Laporan Perubahan Ekuitas — rincian per pemegang saham (integration)', () => {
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

  it('perShareholder mengembalikan setoran per orang, dan totalnya cocok dengan agregat setoranModal', async () => {
    const from = new Date('2031-01-01');
    const to = new Date('2031-01-31');

    const before = await reportsService.getEquityStatement({ from, to });

    const amounts: Record<string, number> = {
      '31101000': 10000000, // Bapak Edy JR
      '31102000': 5000000, // Ibu Zulmi Natria Helfi
      '31103000': 2500000, // Ibu Winarti
    };

    for (const [code, amount] of Object.entries(amounts)) {
      const entry = await testAccountingService.createJournal({
        date: new Date('2031-01-10'),
        description: `Test: setoran modal ${code}`,
        refType: 'MANUAL',
        lines: [
          {
            debitCode: '12101000', // Kas - IDR
            creditCode: code,
            amount,
          },
        ],
      });
      createdJournalEntryIds.push(entry.id);
    }

    const after = await reportsService.getEquityStatement({ from, to });

    const findSetoran = (code: string) =>
      after.perShareholder.find((s) => s.code === code)!.setoran -
      before.perShareholder.find((s) => s.code === code)!.setoran;

    expect(findSetoran('31101000')).toBe(10000000);
    expect(findSetoran('31102000')).toBe(5000000);
    expect(findSetoran('31103000')).toBe(2500000);

    const totalSetoranDelta =
      after.tabel.setoranModal.modal - before.tabel.setoranModal.modal;
    expect(totalSetoranDelta).toBe(17500000);

    const perShareholderSumDelta = after.perShareholder.reduce(
      (sum, s, i) => sum + (s.setoran - before.perShareholder[i].setoran),
      0,
    );
    expect(perShareholderSumDelta).toBe(totalSetoranDelta);
  });
});
