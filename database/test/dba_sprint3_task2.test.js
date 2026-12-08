const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const migration = fs.readFileSync(
  path.join(__dirname, '..', 'migrations', '14_sprint3_jobhistory_unique_effective_date.sql'),
  'utf8'
);
const schema = fs.readFileSync(path.join(__dirname, '..', 'HopeDB_audit.sql'), 'utf8');

test('Task 2 rejects duplicate active effective dates per employee', () => {
  assert.match(migration, /GROUP BY empno, effdate[\s\S]*HAVING COUNT\(\*\) > 1/i);
  assert.match(migration, /uq_jobhistory_active_empno_effdate[\s\S]*ON public\.jobhistory \(empno, effdate\)[\s\S]*WHERE NOT is_deleted/i);
});

test('Task 2 baseline HR data has no duplicate employee effective dates', () => {
  const rows = [...schema.matchAll(
    /INSERT INTO jobHistory VALUES\s*\(\s*'([^']+)'\s*,\s*'[^']+'\s*,\s*'([^']+)'/gi
  )];
  const effectiveDates = rows.map(([, empno, effdate]) => `${empno}:${effdate}`);

  assert.ok(effectiveDates.length > 0, 'expected job-history seed rows in the supplied schema');
  assert.equal(new Set(effectiveDates).size, effectiveDates.length);
});
