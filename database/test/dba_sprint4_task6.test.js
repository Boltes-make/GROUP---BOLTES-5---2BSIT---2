const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const root = path.join(__dirname, '..', '..');
const packageJson = JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8'));
const backupScript = fs.readFileSync(path.join(__dirname, '..', 'scripts', 'backup-db.ps1'), 'utf8');
const restoreScript = fs.readFileSync(path.join(__dirname, '..', 'scripts', 'restore-db.ps1'), 'utf8');
const finalReview = fs.readFileSync(path.join(__dirname, '..', 'SPRINT4_DBA_FINAL_REVIEW.md'), 'utf8');

test('Task 6 exposes the full database test suite and migration syntax check', () => {
  assert.equal(packageJson.scripts.test, 'node --test database/test/*.test.js');
  assert.equal(packageJson.scripts['db:check'], 'node --check database/migrate.js');
});

test('Task 6 documents rebuild, test, backup, and disposable restore rehearsal', () => {
  assert.match(finalReview, /new, isolated staging database/i);
  assert.match(finalReview, /npm run db:migrate/i);
  assert.match(finalReview, /npm test/i);
  assert.match(finalReview, /backup-db\.ps1/i);
  assert.match(finalReview, /pg_restore --list/i);
  assert.match(finalReview, /restore-db\.ps1[\s\S]*-Confirm/i);
  assert.match(finalReview, /Never use a production URL/i);
});

test('Task 6 backup refuses overwrite and restore requires confirmation', () => {
  assert.match(backupScript, /DATABASE_URL/i);
  assert.match(backupScript, /Backup already exists and will not be overwritten/i);
  assert.match(backupScript, /--format=custom/i);
  assert.match(backupScript, /pgRestore\.Source --list/i);
  assert.match(restoreScript, /SupportsShouldProcess = \$true/i);
  assert.match(restoreScript, /ConfirmImpact = 'High'/i);
  assert.match(restoreScript, /--clean --if-exists --exit-on-error/i);
  assert.match(restoreScript, /RESTORE_DATABASE_URL/i);
});

test('Task 6 backup and restore preserve database grants', () => {
  assert.doesNotMatch(backupScript, /--no-acl/i);
  assert.doesNotMatch(restoreScript, /--no-acl/i);
  assert.match(finalReview, /preserves object grants/i);
});
