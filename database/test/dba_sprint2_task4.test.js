const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const script = fs.readFileSync(
  path.join(__dirname, 'dba_sprint2_task4_child_delete_checks.sql'),
  'utf8'
);

test('Task 4 checks customer soft-delete protection with active sales', () => {
  assert.match(script, /sales_row\.custno = customer_row\.custno[\s\S]*NOT sales_row\.is_deleted/i);
  assert.match(script, /Cannot delete customer row:%/i);
});

test('Task 4 checks product soft-delete protection with active details or price history', () => {
  assert.match(script, /detail_row\.prodcode = product_row\.prodcode[\s\S]*NOT detail_row\.is_deleted/i);
  assert.match(script, /price_row\.prodcode = product_row\.prodcode[\s\S]*NOT price_row\.is_deleted/i);
  assert.match(script, /Cannot delete product row:%/i);
});
