const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const databaseDir = path.join(__dirname, '..');
const indexes = fs.readFileSync(
  path.join(databaseDir, 'migrations', '16_sprint3_hr_indexes.sql'),
  'utf8'
);
const backup = fs.readFileSync(
  path.join(databaseDir, 'scripts', 'backup-db.ps1'),
  'utf8'
);
const restore = fs.readFileSync(
  path.join(databaseDir, 'scripts', 'restore-db.ps1'),
  'utf8'
);

test('Task 6 indexes active job-history and sales child lookups', () => {
  assert.match(indexes, /idx_jobhistory_active_deptcode[\s\S]*\(deptcode\)[\s\S]*WHERE NOT is_deleted/i);
  assert.match(indexes, /idx_jobhistory_active_jobcode[\s\S]*\(jobcode\)[\s\S]*WHERE NOT is_deleted/i);
  assert.match(indexes, /idx_sales_active_empno[\s\S]*\(empno\)[\s\S]*WHERE NOT is_deleted/i);
});

test('Task 6 backup requires DATABASE_URL and does not overwrite existing dumps', () => {
  assert.match(backup, /DATABASE_URL/);
  assert.match(backup, /pg_dump --format=custom/);
  assert.match(backup, /Backup file already exists/);
});

test('Task 6 restore validates the archive and requires confirmation for destructive restore', () => {
  assert.match(restore, /SupportsShouldProcess = \$true/);
  assert.match(restore, /pg_restore --list/);
  assert.match(restore, /--clean --if-exists/);
  assert.match(restore, /ShouldProcess/);
});
