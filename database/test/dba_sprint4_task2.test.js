const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const migration = fs.readFileSync(
  path.join(__dirname, '..', 'migrations', '18_sprint4_payment_balance.sql'),
  'utf8'
);

test('Task 2 balances sales against active payments and retains unpaid sales', () => {
  assert.match(migration, /CREATE OR REPLACE VIEW public\.payment_balance/i);
  assert.match(migration, /FROM public\.payment AS payment\s+WHERE NOT payment\.is_deleted/i);
  assert.match(migration, /LEFT JOIN payment_totals AS payment/i);
  assert.match(migration, /COALESCE\(payment\.amount_paid, 0\)/i);
  assert.match(migration, /AS balance_due/i);
  assert.match(migration, /REVOKE ALL ON TABLE public\.payment_balance[\s\S]*FROM PUBLIC, anon, authenticated/i);
  assert.match(migration, /GRANT SELECT ON TABLE public\.payment_balance[\s\S]*TO service_role/i);
});

test('Task 2 avoids presenting incomplete sale or payment amounts as valid balances', () => {
  assert.match(migration, /unpriced_line_count/i);
  assert.match(migration, /missing_payment_amount_count/i);
  assert.match(migration, /sale\.sales_total IS NULL[\s\S]*payment\.amount_count[\s\S]*THEN NULL/i);
  assert.match(migration, /'unpriced_sale'/i);
  assert.match(migration, /'incomplete_payments'/i);
  assert.match(migration, /'partial'/i);
  assert.match(migration, /'paid'/i);
  assert.match(migration, /'overpaid'/i);
});
