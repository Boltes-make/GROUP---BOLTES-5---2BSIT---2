const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const migration = fs.readFileSync(
  path.join(__dirname, '..', 'migrations', '10_sprint2_current_price.sql'),
  'utf8'
);

test('Task 2 returns the latest active price effective on or before the requested date', () => {
  assert.match(migration, /FUNCTION public\.get_current_price_as_of/i);
  assert.match(migration, /history\.prodcode = p_prodcode/i);
  assert.match(migration, /history\.effdate <= p_as_of_date/i);
  assert.match(migration, /AND NOT history\.is_deleted/i);
  assert.match(migration, /ORDER BY history\.effdate DESC\s+LIMIT 1/i);
});
