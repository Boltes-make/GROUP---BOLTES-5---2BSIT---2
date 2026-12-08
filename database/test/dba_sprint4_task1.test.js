const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const migration = fs.readFileSync(
  path.join(__dirname, '..', 'migrations', '17_sprint4_sales_totals.sql'),
  'utf8'
);

test('Task 1 calculates each sale line using the effective price on the sale date', () => {
  assert.match(migration, /CREATE OR REPLACE VIEW public\.sales_line_amounts/i);
  assert.match(migration, /history\.effdate <= sale\.salesdate/i);
  assert.match(migration, /ORDER BY history\.effdate DESC\s+LIMIT 1/i);
  assert.match(migration, /detail\.quantity \* price\.unitprice/i);
  assert.match(migration, /NOT history\.is_deleted/i);
});

test('Task 1 keeps sales totals explicit when any line has no effective price', () => {
  assert.match(migration, /CREATE OR REPLACE VIEW public\.sales_totals/i);
  assert.match(migration, /unpriced_line_count/i);
  assert.match(migration, /WHEN COUNT\(line\.transno\) = COUNT\(line\.line_amount\)[\s\S]*ELSE NULL/i);
  assert.match(migration, /COALESCE\(SUM\(line\.line_amount\), 0\)/i);
  assert.match(migration, /NOT sale\.is_deleted/i);
  assert.match(migration, /NOT detail\.is_deleted/i);
  assert.match(migration, /REVOKE ALL ON TABLE public\.sales_line_amounts, public\.sales_totals[\s\S]*FROM PUBLIC, anon, authenticated/i);
  assert.match(migration, /GRANT SELECT ON TABLE public\.sales_line_amounts, public\.sales_totals[\s\S]*TO service_role/i);
});
