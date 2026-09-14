-- PPh 22/23 yang dipotong customer langsung dari pembayaran invoice (mis.
-- proyek pemerintah) — dicatat terpisah dari `amount` supaya invoice bisa
-- lunas penuh walau kas yang masuk lebih sedikit dari total tagihan.
ALTER TABLE `payments`
  ADD COLUMN `pphWithheldType` VARCHAR(191) NULL,
  ADD COLUMN `pphWithheldAmount` DECIMAL(18, 2) NULL;
