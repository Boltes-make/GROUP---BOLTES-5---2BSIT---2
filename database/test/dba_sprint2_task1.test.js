const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const migration = fs.readFileSync(
  path.join(__dirname, '..', 'migrations', '09_sprint2_customer_product_search.sql'),
  'utf8'
);

test('Task 1 defines active customer and product views', () => {
  assert.match(migration, /CREATE OR REPLACE VIEW public\.customer_active[\s\S]*WHERE NOT is_deleted/i);
  assert.match(migration, /CREATE OR REPLACE VIEW public\.product_active[\s\S]*WHERE NOT is_deleted/i);
});

test('Task 1 adds partial indexes for case-insensitive prefix searches', () => {
  assert.match(migration, /idx_customer_active_name[\s\S]*lower\(custname\) text_pattern_ops[\s\S]*WHERE NOT is_deleted/i);
  assert.match(migration, /idx_product_active_description[\s\S]*lower\(description\) text_pattern_ops[\s\S]*WHERE NOT is_deleted/i);
});
