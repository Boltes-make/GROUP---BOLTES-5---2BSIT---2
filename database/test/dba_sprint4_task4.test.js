const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const migration = fs.readFileSync(
  path.join(__dirname, '..', 'migrations', '20_sprint4_audit_log_query.sql'),
  'utf8'
);

test('Task 4 filters audit history by table, action, actor, record key, and timestamps', () => {
  assert.match(migration, /CREATE OR REPLACE FUNCTION public\.query_audit_log/i);
  for (const filter of [
    'p_table_name',
    'p_action',
    'p_action_by',
    'p_record_key',
    'p_start_at',
    'p_end_at'
  ]) {
    assert.match(migration, new RegExp(filter));
  }
  assert.match(migration, /ORDER BY log\.action_at DESC, log\.audit_id DESC/i);
  assert.match(migration, /LIMIT p_limit\s+OFFSET p_offset/i);
});

test('Task 4 validates filters and restricts log query execution to service_role', () => {
  assert.match(migration, /Unsupported audit action filter/i);
  assert.match(migration, /p_start_at > p_end_at/i);
  assert.match(migration, /p_limit < 1 OR p_limit > 1000/i);
  assert.match(migration, /p_offset IS NULL OR p_offset < 0/i);
  assert.match(migration, /SECURITY INVOKER/i);
  assert.match(migration, /FROM PUBLIC, anon, authenticated/i);
  assert.match(migration, /TO service_role/i);
  assert.match(migration, /GRANT SELECT ON TABLE public\.audit_log TO service_role/i);
  assert.match(migration, /idx_audit_log_table_action_at/i);
});
