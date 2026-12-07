const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const migrationsDir = path.join(__dirname, '..', 'migrations');
const migration = fs.readFileSync(path.join(migrationsDir, '09_sprint2_dba.sql'), 'utf8');
const legacyUpgrade = fs.readFileSync(path.join(migrationsDir, '02_upgrade_legacy_core.sql'), 'utf8');

test('Sprint 2 provides active search views and matching indexes', () => {
  assert.match(migration, /CREATE OR REPLACE VIEW public\.customer_active[\s\S]*WHERE NOT is_deleted/i);
  assert.match(migration, /CREATE OR REPLACE VIEW public\.product_active[\s\S]*WHERE NOT is_deleted/i);
  assert.match(migration, /idx_customer_active_name[\s\S]*lower\(custname\) text_pattern_ops[\s\S]*WHERE NOT is_deleted/i);
  assert.match(migration, /idx_product_active_description[\s\S]*lower\(description\) text_pattern_ops[\s\S]*WHERE NOT is_deleted/i);
});

test('Sprint 2 current-price lookup honors effective dates and active history', () => {
  assert.match(migration, /FUNCTION public\.get_current_price_as_of/i);
  assert.match(migration, /history\.effdate <= p_as_of_date/i);
  assert.match(migration, /AND NOT history\.is_deleted/i);
  assert.match(migration, /ORDER BY history\.effdate DESC\s+LIMIT 1/i);
  assert.match(migration, /idx_pricehist_active_product_effdate[\s\S]*\(prodcode, effdate DESC\)[\s\S]*WHERE NOT is_deleted/i);
});

test('Sprint 2 enforces the supported customer terms and product units', () => {
  assert.match(migration, /CHECK \(payterm IN \('COD', '30D', '45D'\)\)/i);
  assert.match(migration, /CHECK \(unit IN \('pc', 'ea', 'mtr', 'pkg', 'ltr'\)\)/i);
});

test('customer and product soft-delete checks still reject active children', () => {
  assert.match(legacyUpgrade, /WHEN 'customer' THEN[\s\S]*FROM public\.sales\s+WHERE custno = OLD\.custno AND NOT is_deleted/i);
  assert.match(legacyUpgrade, /WHEN 'product' THEN[\s\S]*FROM public\.salesdetail WHERE prodcode = OLD\.prodcode AND NOT is_deleted[\s\S]*FROM public\.pricehist WHERE prodcode = OLD\.prodcode AND NOT is_deleted/i);
  assert.match(legacyUpgrade, /Cannot delete % row: % active related record\(s\) still exist/i);
});

test('Sprint 2 demo seed includes customer, product, and dated prices idempotently', () => {
  const seed = fs.readFileSync(path.join(__dirname, '..', 'seeds', 'sprint_2_dba_demo.sql'), 'utf8');
  assert.match(seed, /INSERT INTO public\.customer/i);
  assert.match(seed, /INSERT INTO public\.product/i);
  assert.match(seed, /INSERT INTO public\.pricehist/i);
  assert.match(seed, /ON CONFLICT \(effdate, prodcode\) DO NOTHING/i);
});
