const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const script = fs.readFileSync(
  path.join(__dirname, 'dba_sprint3_task4_child_delete_checks.sql'),
  'utf8'
);

test('Task 4 verifies employee deletion is blocked by active history or sales', () => {
  assert.match(script, /history_row\.empno = employee_row\.empno[\s\S]*NOT history_row\.is_deleted/i);
  assert.match(script, /sales_row\.empno = employee_row\.empno[\s\S]*NOT sales_row\.is_deleted/i);
  assert.match(script, /Cannot delete employee row:%/i);
});

test('Task 4 verifies department and job deletion are blocked by active job history', () => {
  assert.match(script, /history_row\.deptcode = department_row\.deptcode[\s\S]*NOT history_row\.is_deleted/i);
  assert.match(script, /Cannot delete department row:%/i);
  assert.match(script, /history_row\.jobcode = job_row\.jobcode[\s\S]*NOT history_row\.is_deleted/i);
  assert.match(script, /Cannot delete job row:%/i);
});
