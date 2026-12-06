const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { getSuperadminSeedUsers } = require('../migrate');

const migrationsDir = path.join(__dirname, '..', 'migrations');

function read(name) {
  return fs.readFileSync(path.join(migrationsDir, name), 'utf8');
}

test('S1-DBA-01 keeps the core migration non-destructive', () => {
  const sql = read('01_hope_core_schema_and_audit.sql');
  assert.doesNotMatch(sql, /DROP\s+TABLE\s+IF\s+EXISTS/i);
  assert.match(sql, /CREATE TABLE audit_log/i);
  assert.match(sql, /CREATE OR REPLACE FUNCTION audit_user/i);
  assert.match(sql, /status IN \(%L, %L\)/i);
  assert.match(sql, /status = %L AND NOT is_deleted/i);
  assert.match(sql, /r\.tbl, 'Active', 'Active', 'Inactive'/i);
});

test('S1-DBA-03 uses one canonical role and app_user schema', () => {
  const sql = read('03_user_permissions.sql');
  assert.match(sql, /CREATE TABLE IF NOT EXISTS public\.role/i);
  assert.match(sql, /CREATE TABLE IF NOT EXISTS public\.app_user/i);
  assert.match(sql, /is_blocked BOOLEAN/i);
  assert.match(sql, /REFERENCES public\.role/i);
  assert.doesNotMatch(sql, /CREATE TABLE IF NOT EXISTS public\.roles/i);
  assert.match(sql, /idx_user_permission_active_unique/i);
});

test('S1-DBA-04 defines a hashed reset-token table', () => {
  const sql = read('04_password_reset_tokens.sql');
  assert.match(sql, /password_reset_token/i);
  assert.match(sql, /token_hash TEXT/i);
  assert.match(sql, /expires_at TIMESTAMPTZ/i);
  assert.match(sql, /is_used BOOLEAN/i);
});

test('S1-DBA-05 seeds the five modules and exact rights counts', () => {
  const sql = read('05_seed_permissions_and_users.sql');
  for (const moduleName of ['Customer', 'Product', 'Human Resources', 'Sales', 'Reports']) {
    assert.match(sql, new RegExp(`\\('${moduleName}'`, 'i'));
  }

  const countFor = (moduleName) => {
    const rightsSection = sql.slice(sql.indexOf('SELECT m.module_id'), sql.indexOf(') AS v(module_name'));
    const escapedModule = moduleName.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const matches = rightsSection.match(
      new RegExp(`\\('${escapedModule}',\\s*'[^']+'`, 'g')
    );
    return matches ? matches.length : 0;
  };

  assert.equal(countFor('Customer'), 3);
  assert.equal(countFor('Product'), 6);
  assert.equal(countFor('Human Resources'), 13);
  assert.equal(countFor('Sales'), 7);
  assert.equal(countFor('Reports'), 7);

  assert.match(sql, /password_hash, role_id, is_blocked, is_password_set/i);
  assert.match(sql, /app\.superadmin_seed_users/i);
  assert.match(sql, /SUPERADMIN_SEED_USERS must include every team member/i);
  assert.doesNotMatch(sql, /@hope\.system/i);
});

test('superadmin seed input validates real usernames and emails', () => {
  assert.deepEqual(
    getSuperadminSeedUsers('[{"username":"jane","email":"jane@example.edu"}]'),
    [{ username: 'jane', email: 'jane@example.edu' }]
  );
  assert.throws(() => getSuperadminSeedUsers('{invalid'), /valid JSON array/);
  assert.throws(() => getSuperadminSeedUsers('[]'), /include every team member/);
  assert.throws(
    () => getSuperadminSeedUsers('[{"username":"jane","email":"not-an-email"}]'),
    /valid email/
  );
  assert.throws(
    () => getSuperadminSeedUsers('[{"username":"jane","email":"jane@example.edu"},{"username":"jane","email":"jane2@example.edu"}]'),
    /must be unique/
  );
});

test('migrations and their history records are committed together', () => {
  const runner = fs.readFileSync(path.join(__dirname, '..', 'migrate.js'), 'utf8');
  assert.match(runner, /await client\.query\('BEGIN'\)/);
  assert.match(runner, /INSERT INTO public\.schema_migrations/);
  assert.match(runner, /await client\.query\('COMMIT'\)/);
  assert.match(runner, /pg_advisory_lock/);
});

test('S1-DBA-06 reads app.username and writes action_by', () => {
  const core = read('01_hope_core_schema_and_audit.sql');
  const audit = read('06_audit_user.sql');
  assert.match(core, /current_setting\('app\.username', true\)/i);
  assert.match(core, /action_by\)\s*VALUES[\s\S]*audit_user\(\)/i);
  assert.match(audit, /public\.audit_user\(\)/i);
});

