-- Backfills migration history: `manual_income` was created with a `category`
-- enum by 20260708231500_add_manual_income. The next migration,
-- 20260716000001_replace_manual_category_with_account_code, CREATEs
-- `manual_income` again with the final accountCode/accountName shape instead
-- of altering it, which breaks replaying history on a fresh database. This
-- migration drops the table first so that CREATE TABLE succeeds on replay.
-- On the existing dev database this is marked as already applied without
-- being executed (the table already holds real data in its final shape).
DROP TABLE IF EXISTS `manual_income`;
