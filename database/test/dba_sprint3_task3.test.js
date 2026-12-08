const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const migration = fs.readFileSync(
  path.join(__dirname, '..', 'migrations', '15_sprint3_app_user_employee_link.sql'),
  'utf8'
);
const userSchema = fs.readFileSync(
  path.join(__dirname, '..', 'migrations', '05_seed_permissions_and_users.sql'),
  'utf8'
);

test('Task 3 links app_user to employee through an optional foreign key', () => {
  assert.match(userSchema, /CREATE TABLE app_user/i);
  assert.match(migration, /ADD COLUMN IF NOT EXISTS empno VARCHAR\(5\)/i);
  assert.match(migration, /FOREIGN KEY \(empno\)\s+REFERENCES public\.employee \(empno\)/i);
});

test('Task 3 allows unlinked accounts but only one account per employee', () => {
  assert.match(migration, /WHERE empno IS NOT NULL/i);
  assert.match(migration, /CREATE UNIQUE INDEX IF NOT EXISTS uq_app_user_empno/i);
});
