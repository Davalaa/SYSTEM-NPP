-- Migration: remove taxable and defaultTaxRate columns from products table.
-- These fields were intended to store per-product VAT settings, but the
-- design was simplified so taxRate is handled at the document-item level
-- (QuotationItem, SalesOrderItem, etc.) rather than the product master.

-- AlterTable
ALTER TABLE `products`
  DROP COLUMN `taxable`,
  DROP COLUMN `defaultTaxRate`;
