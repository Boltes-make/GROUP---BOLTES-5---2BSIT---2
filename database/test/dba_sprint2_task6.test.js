const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const migration = fs.readFileSync(
  path.join(__dirname, '..', 'migrations', '12_sprint2_price_lookup_index.sql'),
  'utf8'
);
const performanceCheck = fs.readFileSync(
  path.join(__dirname, 'sprint2_search_performance.sql'),
  'utf8'
);

test('Task 6 tunes the active price-history lookup index', () => {
  assert.match(migration, /idx_pricehist_active_product_effdate/i);
  assert.match(migration, /\(prodcode, effdate DESC\)[\s\S]*WHERE NOT is_deleted/i);
});

test('Task 6 provides query-plan checks for customer, product, and price searches', () => {
  assert.equal((performanceCheck.match(/EXPLAIN \(ANALYZE, BUFFERS\)/g) || []).length, 3);
  assert.match(performanceCheck, /FROM public\.customer_active/i);
  assert.match(performanceCheck, /FROM public\.product_active/i);
  assert.match(performanceCheck, /FROM public\.pricehist/i);
});
