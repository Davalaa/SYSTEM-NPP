-- Tambah nilai enum OPENING_BALANCE ke JournalRefType — dipakai untuk jurnal
-- saldo awal kas/bank per akun (lihat AccountingService.journalOpeningBalanceCash),
-- menggantikan OpeningBalance.cashAndBank yang sebelumnya cuma angka
-- tempelan di Neraca dan tidak pernah dijurnal ke GL.
ALTER TABLE `journal_entries` MODIFY `refType` ENUM('INVOICE', 'PAYMENT', 'VENDOR_BILL', 'VENDOR_PAYMENT', 'PAYROLL', 'MANUAL_EXPENSE', 'MANUAL_INCOME', 'MANUAL', 'OPENING_BALANCE') NOT NULL;
