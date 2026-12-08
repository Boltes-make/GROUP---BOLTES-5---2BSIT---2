const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const migration = fs.readFileSync(
  path.join(__dirname, '..', 'migrations', '02_upgrade_legacy_core.sql'),
  'utf8'
);
const integrationTest = fs.readFileSync(
  path.join(__dirname, 'dba_sprint4_task5_delete_checks.sql'),
  'utf8'
);

test('Task 5 blocks sales soft-delete while active details or payments exist', () => {
  const salesChildCheck = migration.match(/WHEN 'sales' THEN([\s\S]*?)WHEN 'product' THEN/i)?.[1] || '';
  assert.match(salesChildCheck, /FROM public\.salesdetail WHERE transno = OLD\.transno AND NOT is_deleted/i);
  assert.match(salesChildCheck, /FROM public\.payment WHERE transno = OLD\.transno AND NOT is_deleted/i);
  assert.match(salesChildCheck, /UNION ALL/i);
  assert.match(migration, /IF v_n > 0 THEN/i);
});

test('Task 5 integration check verifies blockers and deletion after child soft-delete', () => {
  assert.match(integrationTest, /sale with an active detail was deleted/i);
  assert.match(integrationTest, /sale with an active payment was deleted/i);
  assert.match(integrationTest, /UPDATE public\.salesdetail\s+SET is_deleted = TRUE/i);
  assert.match(integrationTest, /UPDATE public\.payment\s+SET is_deleted = TRUE/i);
  assert.match(integrationTest, /ROLLBACK;/i);
});
