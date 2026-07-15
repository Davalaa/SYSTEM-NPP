# Rencana Perbaikan Akuntansi PPN — Sistem NPP
**Status: Development (belum ada transaksi PKP riil) — Prioritas: Blocker sebelum produksi**

---

## 0. Konteks & Alasan (baca dulu sebelum eksekusi)

Temuan sudah dikonfirmasi langsung dari kode (`AccountingService`, `accounting.constants.ts`, `Product` model), bukan dugaan:

| # | Temuan | Bukti | Dampak |
|---|--------|-------|--------|
| a | PPN tidak posting ke akun liabilitas/aset terpisah | `journalInvoiceCreated` & `journalVendorBillCreated` cuma 1 baris, `amount = grandTotal` | PPN Keluaran melebur ke Pendapatan, PPN Masukan melebur ke Persediaan |
| b | Akun PPN belum ada di COA | `accounting.constants.ts` hanya punya `5-6000 Beban Pajak` (akun BEBAN, bukan liabilitas/aset) | Tidak ada tempat posting PPN yang benar |
| c | Tidak ada default tax rate di master Product | `Product` model nol field pajak | Tax rate 100% manual per baris, rawan human error |

**Kenapa dikerjakan sekaligus, bukan satu-satu:** a dan b sama-sama menyentuh journal service yang sama; c adalah prasyarat data untuk menguji a dan b dengan benar. Memisahnya jadi 3 PR terpisah = kerja dobel tanpa manfaat (lihat diskusi sebelumnya).

**Window kesempatan:** karena masih dev, tidak perlu jurnal koreksi/restatement. Begitu ada transaksi PKP riil pertama, biaya perbaikan naik drastis (butuh re-post + restatement). Kerjakan sekarang.

**Prinsip harga (sudah dikonfirmasi dari data Excel real NPP):** harga item disimpan **exclusive** (DPP dulu, PPN dihitung di atasnya). Ini sudah pola yang benar dan konsisten dengan standar faktur pajak Indonesia — tidak perlu diubah, hanya dipastikan konsisten dari `InvoiceItem`/`VendorBillItem` sampai ke jurnal.

---

## 1. Perubahan Chart of Accounts

Tambahkan akun berikut ke `accounting.constants.ts` (jangan hardcode tarif di sini — tarif taruh di settings, lihat bagian 3):

| Kode | Nama Akun | Tipe | Keterangan |
|------|-----------|------|------------|
| `1-4000` | PPN Masukan | ASET | PPN yang dibayar ke vendor, bisa dikreditkan |
| `2-3000` | Hutang PPN Keluaran | LIABILITAS | PPN yang dipungut dari customer, titipan untuk disetor ke negara |

**Yang TIDAK berubah:** `5-6000 Beban Pajak (PPN)` tetap ada, tapi maknanya diperjelas: hanya untuk mencatat pajak yang benar-benar jadi beban (mis. PPh Badan, denda pajak, PPN yang tidak bisa dikreditkan karena kasus tertentu). PPN Keluaran/Masukan normal **tidak pernah** lewat akun ini.

**Cek koreksi urutan kode:** pastikan `1-4000` belum dipakai akun lain (cek existing constants). Kalau bentrok, boleh pakai `1-3900` atau skema numbering lain — yang penting konsisten dan tidak nabrak.

---

## 2. Perubahan Schema Prisma

### 2.1 Model `Product` — tambah default pajak
```prisma
model Product {
  // ...existing fields
  taxable       Boolean  @default(true)   // apakah produk kena PPN
  defaultTaxRate Decimal  @default(11.00) @db.Decimal(5,2)  // % — override per item tetap diizinkan
}
```
> Kalau ada produk yang dibebaskan/dikecualikan PPN (cek dengan tim/vendor: apakah ada alkes/obat tertentu yang exempt), set `taxable = false` di data produk tersebut. Invoice item boleh override, tapi default ambil dari sini.

### 2.2 Model `InvoiceItem` / `VendorBillItem` — pastikan struktur exclusive
Pastikan field berikut ada dan **eksplisit**, jangan diekstrak-balik dari total:
```prisma
model InvoiceItem {
  // ...existing fields
  unitPrice     Decimal  @db.Decimal(15,2)  // harga dasar, EXCLUSIVE PPN
  quantity      Decimal  @db.Decimal(15,2)
  subtotal      Decimal  @db.Decimal(15,2)  // unitPrice * quantity, exclusive
  taxRate       Decimal  @db.Decimal(5,2)   // diwarisi dari Product.defaultTaxRate, bisa override
  taxAmount     Decimal  @db.Decimal(15,2)  // subtotal * taxRate / 100
  lineTotal     Decimal  @db.Decimal(15,2)  // subtotal + taxAmount (untuk tampilan ke customer)
}
```
Sama polanya untuk `VendorBillItem` (dengan makna PPN Masukan, bukan Keluaran).

**PENTING — cek dulu sebelum ubah schema:** lihat field yang sudah ada sekarang. Kalau sudah ada `unitPrice`/`subtotal` yang exclusive dan `taxAmount` terpisah, schema sudah benar, tinggal pastikan field ini yang dipakai (bukan `grandTotal` yang inclusive) saat hitung jurnal di langkah 4. Kalau ternyata cuma ada satu field harga inclusive, itu perubahan schema yang lebih besar — konfirmasi dulu kondisi riilnya sebelum lanjut.

### 2.3 Model `Invoice` — tambah field Faktur Pajak
```prisma
model Invoice {
  // ...existing fields
  nsfp          String?  @unique  // Nomor Seri Faktur Pajak, mis. "04002600012038545"
  nsfpDate      DateTime?
}
```
> Dari file Excel yang sudah dicek, kolom NSFP ini sudah dipakai di operasional harian (rekonsiliasi manual/export laporan). Konfirmasi dulu: apakah kolom ini SUDAH ada di `Invoice` model sekarang (karena export-nya dari NPP)? Kalau sudah ada, skip langkah ini — tinggal pastikan terisi otomatis atau tervalidasi format. Kalau belum ada di schema dan hanya ada di layer laporan/manual, ini gap nyata yang harus ditambah.

### 2.4 (Verifikasi, bukan tambahan) `Payment` — pastikan one-to-many ke Invoice
Sudah dikonfirmasi dari data Excel bahwa partial payment (1 invoice, banyak Payment, beda tanggal & bank) itu terjadi rutin. Cek schema:
```prisma
model Payment {
  invoiceId   String
  invoice     Invoice  @relation(fields: [invoiceId], references: [id])
  bankCode    String   // atau relasi ke akun bank spesifik — lihat 2.5
  amount      Decimal  @db.Decimal(15,2)
  paidAt      DateTime
}
```
Status invoice (lunas/sebagian/belum) harus **dihitung** dari `SUM(Payment.amount) vs Invoice.grandTotal`, bukan field status yang di-set manual. Kalau sekarang sudah begitu, tidak ada perubahan — cukup dikonfirmasi.

### 2.5 (Verifikasi) COA Bank per rekening
Cek: apakah kode bank (`BM1-0125`, `BM1-0526`, dst di data Excel) itu **hanya metadata** di `Payment.bankCode`, atau sudah punya mapping ke akun GL terpisah (`ChartOfAccount` per rekening bank)? Ini beda penting:
- Kalau cuma metadata transaksi tanpa akun GL terpisah → rekonsiliasi bank per rekening di level laporan operasional oke, tapi Neraca/GL masih buta per-rekening.
- Kalau sudah ada akun GL per bank → tidak perlu perubahan.

Konfirmasi dulu kondisi riilnya sebelum diputuskan perlu kerjaan tambahan atau tidak — jangan asumsi salah satu.

---

## 3. Setting Tarif PPN (jangan hardcode)

Tambahkan ke `CompanySetting` (model yang sudah ada):
```prisma
model CompanySetting {
  // ...existing fields
  defaultVatRate  Decimal  @default(11.00) @db.Decimal(5,2)
  vatEffectiveDate DateTime?  // opsional, untuk histori kalau tarif berubah (mis. 11% -> 12%)
}
```
`Product.defaultTaxRate` mengambil nilai awal dari sini saat produk baru dibuat, tapi tersimpan sebagai kolom sendiri di `Product` (bukan selalu baca live dari setting) — supaya perubahan tarif nasional tidak otomatis mengubah tarif produk lama yang sudah ada transaksi historisnya.

---

## 4. Perubahan Journal Service — bagian inti

### 4.1 `journalInvoiceCreated` — dari 1 baris jadi 3 baris

**Sekarang (salah):**
```ts
lines: [{ debitCode: ACC.PIUTANG_USAHA, creditCode: ACC.PENDAPATAN_PENJUALAN, amount: invoice.grandTotal }]
```

**Harus jadi:**
```ts
const dpp = invoice.items.reduce((sum, item) => sum + Number(item.subtotal), 0);      // exclusive
const totalTax = invoice.items.reduce((sum, item) => sum + Number(item.taxAmount), 0);
const grandTotal = dpp + totalTax; // harus sama dengan invoice.grandTotal — jadikan assertion

lines: [
  { debitCode: ACC.PIUTANG_USAHA, amount: grandTotal, side: 'DEBIT' },
  { creditCode: ACC.PENDAPATAN_PENJUALAN, amount: dpp, side: 'CREDIT' },
  { creditCode: ACC.HUTANG_PPN_KELUARAN, amount: totalTax, side: 'CREDIT' },
]
```

**Kasus item bebas PPN (taxable = false):** `taxAmount` item tersebut = 0, otomatis tidak menyumbang ke baris PPN. Tidak perlu logika khusus tambahan di sini — cukup pastikan kalkulasi `taxAmount` per item sudah benar dari Product.

### 4.2 `journalVendorBillCreated` — dari 1 baris jadi 3 baris

**Sekarang (salah):**
```ts
lines: [{ debitCode: ACC.PERSEDIAAN, creditCode: ACC.HUTANG_USAHA, amount: vendorBill.grandTotal }]
```

**Harus jadi:**
```ts
const dpp = vendorBill.items.reduce((sum, item) => sum + Number(item.subtotal), 0);
const inputTax = vendorBill.items.reduce((sum, item) => sum + Number(item.taxAmount), 0);
const grandTotal = dpp + inputTax;

lines: [
  { debitCode: ACC.PERSEDIAAN, amount: dpp, side: 'DEBIT' },        // exclusive — PENTING
  { debitCode: ACC.PPN_MASUKAN, amount: inputTax, side: 'DEBIT' },
  { creditCode: ACC.HUTANG_USAHA, amount: grandTotal, side: 'CREDIT' },
]
```

> **Catatan apportionment (boleh ditunda, tapi harus dicatat sadar di kode):** kalau vendor bill terkait produk yang dijual bebas PPN, secara teori PPN Masukan-nya tidak bisa dikreditkan penuh dan seharusnya masuk ke cost, bukan ke akun aset PPN Masukan. Untuk sekarang, kalau mayoritas transaksi kena PPN normal, boleh diasumsikan semua PPN Masukan bisa dikreditkan — **tulis komentar eksplisit di kode** menyatakan asumsi ini, supaya tidak lupa/dianggap sudah benar permanen.

### 4.3 Fix cost basis `StockBatch`

Cek di mana `StockBatch.cost` (atau field sejenis) diisi saat vendor bill diterima. **Harus** memakai `dpp per unit` (exclusive), bukan `grandTotal per unit` (inclusive). Ini bagian yang sering terlewat — kalau langkah 4.2 dibenerin tapi ini tidak, GL benar tapi HPP tetap salah saat barang terjual.

### 4.4 Guard invariant Dr = Cr

Tambahkan validasi di level service (bukan cuma UI), sebelum `JournalEntry` di-save:
```ts
const totalDebit = lines.filter(l => l.side === 'DEBIT').reduce((s, l) => s + l.amount, 0);
const totalCredit = lines.filter(l => l.side === 'CREDIT').reduce((s, l) => s + l.amount, 0);
if (Math.abs(totalDebit - totalCredit) > 0.01) {
  throw new Error(`Journal tidak balance: debit ${totalDebit} != credit ${totalCredit}`);
}
```
Pasang ini sekali di titik masuk pembuatan `JournalEntry` (bukan di tiap service pemanggil), supaya semua jalur — termasuk `ManualExpense`, `ManualIncome`, `Payroll`, `OpeningBalance` — otomatis terlindungi juga.

---

## 5. Urutan Eksekusi (dependency order, bukan urutan rilis — kerjakan sebagai satu rombakan)

1. [ ] Tambah akun `PPN Masukan` & `Hutang PPN Keluaran` di `accounting.constants.ts`
2. [ ] Tambah field pajak di `Product` + migrasi Prisma
3. [ ] Tambah `defaultVatRate` di `CompanySetting`
4. [ ] Konfirmasi/tambah field exclusive (`subtotal`, `taxAmount`, `taxRate`) di `InvoiceItem` & `VendorBillItem`
5. [ ] Rombak `journalInvoiceCreated` → dekomposisi 3 baris
6. [ ] Rombak `journalVendorBillCreated` → dekomposisi 3 baris
7. [ ] Fix `StockBatch.cost` supaya exclusive
8. [ ] Tambah guard invariant Dr=Cr di titik pembuatan `JournalEntry`
9. [ ] Konfirmasi/tambah kolom `nsfp` di `Invoice` (cek dulu apakah sudah ada — lihat 2.3)
10. [ ] Verifikasi manual (lihat bagian 6)

---

## 6. Checklist Verifikasi (jangan skip — jangan percaya kode sampai dicek manual)

- [ ] Buat 1 invoice test dengan 2 item: satu `taxable=true`, satu `taxable=false`
- [ ] Post invoice, lalu buka `JournalEntry` yang terbentuk di database langsung (bukan lewat UI laporan)
- [ ] Pastikan ada **3 baris**: Piutang (debit, grandTotal), Pendapatan (kredit, DPP saja), Hutang PPN Keluaran (kredit, hanya dari item taxable)
- [ ] Pastikan total debit = total kredit persis (toleransi pembulatan max Rp1)
- [ ] Lakukan hal sama untuk Vendor Bill — cek `PPN Masukan` muncul sebagai baris debit terpisah, dan `StockBatch.cost` yang terbentuk = DPP per unit, bukan grandTotal per unit
- [ ] Cek Neraca hasil dari test ini — pastikan `Hutang PPN Keluaran` muncul sebagai liabilitas, `PPN Masukan` muncul sebagai aset, bukan hilang ke Pendapatan/Persediaan
- [ ] Coba paksa buat journal entry yang sengaja tidak balance (mis. lewat test unit) — pastikan guard di langkah 4.4 menolak dan melempar error

---

## 7. Ditunda dengan Sadar (dicatat, bukan dilupakan)

| Item | Kenapa ditunda | Kapan harus dikerjakan |
|------|----------------|------------------------|
| Apportionment PPN Masukan untuk barang bebas PPN | Kompleksitas tambahan, hanya relevan kalau proporsi penjualan bebas-PPN signifikan | Sebelum ada volume signifikan penjualan barang exempt |
| Validasi format & urutan `nsfp` | Perlu dulu dipastikan field-nya ada di schema | Sebelum invoice pertama diterbitkan sebagai faktur pajak resmi ke customer PKP |
| Aturan pembulatan PPN per baris vs per total | DJP punya aturan spesifik soal ini, perlu dicek regulasinya | Sebelum go-live dengan data riil |
| Akun aset tetap & penyusutan | Di luar scope PPN, tapi sudah teridentifikasi hilang dari COA lama | Sebelum tutup buku tahunan pertama |
| Penguncian periode akuntansi (`AccountingPeriod`) | Di luar scope PPN | Sebelum data riil bertambah banyak / sebelum audit pertama |

---

## 8. Pertanyaan yang Harus Dijawab Sebelum/Selama Coding

1. Apakah field harga di `InvoiceItem`/`VendorBillItem` **sekarang** sudah exclusive dengan `taxAmount` terpisah, atau masih satu field inclusive? (Menentukan besar-kecilnya perubahan di langkah 2.2)
2. Apakah kolom `nsfp` sudah ada di `Invoice` model saat ini? (Data Excel menunjukkan NSFP sudah dipakai — kemungkinan sudah ada, tinggal dikonfirmasi)
3. Apakah kode bank (`BM1-xxxx`) di data hanya metadata `Payment.bankCode`, atau sudah punya akun GL terpisah per rekening?
4. Ada produk yang exempt/dibebaskan PPN, atau semua alkes yang dijual kena 11%? (Menentukan seberapa penting `Product.taxable` diisi bervariasi vs default true semua)

---

## 9. Perubahan Frontend

> **Urutan wajib: backend dulu, sampai lolos checklist verifikasi di bagian 6, baru sentuh frontend.** Kalau UI dibangun duluan di atas struktur data yang belum final, form harus dibongkar ulang begitu field backend berubah.

### 9.1 Form Produk (Master) — prasyarat semua yang lain
- Tambah toggle **"Kena PPN"** (default: aktif/ya).
- Tambah field **"Tarif Pajak"** (default ambil dari `CompanySetting.defaultVatRate`), muncul hanya kalau toggle aktif.
- Ini harus dikerjakan **lebih dulu** dari form invoice — supaya ada sumber default yang benar sebelum invoice item mewarisinya. Kalau form invoice dikerjakan duluan tanpa ini, operator balik ke isi manual per baris = masalah yang sama seperti temuan awal.

### 9.2 Form Invoice / Vendor Bill — item & footer
Per baris item:
- **Harga dasar (DPP)** — bisa diedit.
- **Tarif pajak** — otomatis terisi dari `Product`, tapi bisa **di-override manual**; beri indikator visual (mis. badge/warna berbeda) saat di-override, untuk memudahkan audit.
- **Jumlah pajak** — dihitung otomatis (`DPP × tarif`), **read-only**. Jangan biarkan diketik manual — kalau bisa diketik bebas, angka bisa tidak konsisten dengan tarif × DPP.
- **Total per baris** (DPP + pajak) — read-only, tampilan saja.

Footer invoice — tampilkan tiga baris terpisah, jangan digabung jadi satu angka:
- Subtotal (DPP)
- Total PPN
- Total Tagihan

> Breakdown ini bukan kosmetik — customer (rumah sakit/apotek) butuh angka DPP & PPN terpisah untuk kredit pajak mereka sendiri.

### 9.3 Field Nomor Seri Faktur Pajak (NSFP) di form Invoice
- Tambah field ini kalau belum ada (cek dulu — lihat pertanyaan terbuka #2 di atas).
- Idealnya field ini terisi/muncul **setelah** invoice di-generate/post (karena NSFP resmi berasal dari e-Faktur DJP, bukan diketik bebas dari awal transaksi).
- Tambah validasi format dasar (panjang digit sesuai standar NSFP).

### 9.4 Halaman Chart of Account / Buku Besar
- Pastikan dua akun baru (`PPN Masukan`, `Hutang PPN Keluaran`) muncul dengan tipe yang benar (Aset / Liabilitas).
- Pastikan bisa di-drill-down untuk melihat mutasi jurnal per akun — ini alat verifikasi harian tim finance, bukan sekadar tampilan.

### 9.5 Laporan Neraca & Laba Rugi
- Karena laporan dihitung real-time dari jurnal, secara teknis akan otomatis ter-update begitu backend benar.
- **Tapi wajib dicek manual, jangan diasumsikan otomatis benar:** pastikan `PPN Masukan` masuk grup Aset Lancar di Neraca, dan `Hutang PPN Keluaran` masuk grup Liabilitas Jangka Pendek — bukan nyasar ke grup lain karena kode akun baru belum dikenali logika grouping laporan.

### 9.6 Halaman Settings Perusahaan
- Tambah input **"Tarif PPN Default"**, terhubung ke `CompanySetting.defaultVatRate` — supaya perubahan tarif nasional (mis. 11% → 12%) bisa diubah admin dari UI, tanpa deploy ulang kode.

### 9.7 Laporan AR Aging / Lap. Pemasukan (kalau relevan)
- Cek konsistensi sumber angka: nilai **piutang** yang ditampilkan harus grandTotal (termasuk PPN, karena itu yang ditagih ke customer), sedangkan breakdown **pendapatan** di laporan yang sama harus DPP. Pastikan dua angka ini tidak tertukar sumbernya.

### 9.8 Urutan Eksekusi Frontend
1. [ ] Form Produk — toggle & tarif pajak (prasyarat)
2. [ ] Settings Perusahaan — tarif PPN default
3. [ ] Form Invoice/Vendor Bill item — kalkulasi otomatis + override + indikator visual
4. [ ] Footer invoice — breakdown 3 baris
5. [ ] Field NSFP di form Invoice
6. [ ] Halaman COA — tampilkan 2 akun baru + drill-down
7. [ ] Verifikasi manual laporan Neraca/Laba Rugi/AR Aging setelah semua di atas selesai
