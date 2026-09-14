-- Cegah race condition duplicate-conversion: Quotation -> Sales Order dan
-- Sales Order -> Invoice bisa kebuat dobel kalau tombol konversinya
-- diklik dobel/nyaris bersamaan (pengecekan "sudah pernah dikonversi?"
-- sebelumnya cuma di level aplikasi, bukan database, jadi race-able).
-- Constraint UNIQUE di database menutup celah ini sepenuhnya, terlepas
-- dari kondisi race apa pun.
ALTER TABLE `sales_orders` ADD UNIQUE INDEX `sales_orders_quotationId_key`(`quotationId`);
ALTER TABLE `invoices` ADD UNIQUE INDEX `invoices_salesOrderId_key`(`salesOrderId`);
