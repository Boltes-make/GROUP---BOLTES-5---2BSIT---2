const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const migration = fs.readFileSync(
  path.join(__dirname, '..', 'migrations', '11_sprint2_validation_constraints.sql'),
  'utf8'
);

test('Task 3 constrains customer payment terms and product units', () => {
  assert.match(migration, /CHECK \(payterm IN \('COD', '30D', '45D'\)\)/i);
  assert.match(migration, /CHECK \(unit IN \('pc', 'ea', 'mtr', 'pkg', 'ltr'\)\)/i);
  assert.match(migration, /DROP CONSTRAINT IF EXISTS pay_ck/i);
  assert.match(migration, /DROP CONSTRAINT IF EXISTS unit_ck/i);
});
