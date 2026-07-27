-- Backfills migration history: `taxable` and `defaultTaxRate` were added to
-- `products` outside of migration tracking (via db push) and later removed by
-- 20260713083400_remove_product_tax_columns. That removal migration assumes
-- these columns exist, which breaks replaying the migration history on a
-- fresh database. This migration restores the missing step so the history is
-- consistent; on the existing dev database it is marked as already applied
-- (the columns were already removed) without being executed.
ALTER TABLE `products`
  ADD COLUMN `taxable` BOOLEAN NOT NULL DEFAULT true,
  ADD COLUMN `defaultTaxRate` DECIMAL(5, 2) NULL;
