const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const migration = fs.readFileSync(
  path.join(__dirname, '..', 'migrations', '13_sprint3_current_job_department.sql'),
  'utf8'
);

test('Task 1 selects each active employee current job and department', () => {
  assert.match(migration, /employee_current_job_department/i);
  assert.match(migration, /DISTINCT ON \(employee\.empno\)/i);
  assert.match(migration, /history\.effdate <= CURRENT_DATE/i);
  assert.match(migration, /ORDER BY employee\.empno, history\.effdate DESC/i);
  assert.match(migration, /JOIN public\.job AS job/i);
  assert.match(migration, /JOIN public\.department AS department/i);
});

test('Task 1 excludes deleted rows and employees separated before today', () => {
  assert.match(migration, /NOT history\.is_deleted/i);
  assert.match(migration, /NOT employee\.is_deleted/i);
  assert.match(migration, /NOT job\.is_deleted/i);
  assert.match(migration, /NOT department\.is_deleted/i);
  assert.match(migration, /employee\.sepdate IS NULL OR employee\.sepdate >= CURRENT_DATE/i);
});
