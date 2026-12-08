const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const seed = fs.readFileSync(
  path.join(__dirname, '..', 'seeds', 'sprint_2_dba_demo.sql'),
  'utf8'
);

test('Task 5 seeds a demo customer, product, and effective-dated prices idempotently', () => {
  assert.match(seed, /INSERT INTO public\.customer[\s\S]*ON CONFLICT \(custno\) DO NOTHING/i);
  assert.match(seed, /INSERT INTO public\.product[\s\S]*ON CONFLICT \(prodcode\) DO NOTHING/i);
  assert.match(seed, /INSERT INTO public\.pricehist[\s\S]*ON CONFLICT \(effdate, prodcode\) DO NOTHING/i);
  assert.match(seed, /'2025-01-01'[\s\S]*'2025-06-01'/);
});
