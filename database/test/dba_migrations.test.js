const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const {
  getSuperadminSeedUsers,
  assertCoreMigrationCanRun,
  CORE_MIGRATION_FILE
} = require('../migrate');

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

test('legacy core upgrade restores soft-delete and audit triggers safely', () => {
  const sql = read('02_upgrade_legacy_core.sql');
  assert.match(sql, /ADD COLUMN IF NOT EXISTS status VARCHAR\(8\)/i);
  assert.match(sql, /DISABLE TRIGGER USER/i);
  assert.match(sql, /ALTER COLUMN is_deleted SET NOT NULL/i);
  assert.match(sql, /_bt_block/i);
  assert.match(sql, /audit_log_protect_truncate/i);
  assert.doesNotMatch(sql, /DROP\s+TABLE/i);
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

  const rightsSection = sql.match(/VALUES([\s\S]*?)\)\s*AS v\(module_name/i)?.[1] || '';
  const actualRights = Array.from(
    rightsSection.matchAll(/\('([^']+)', '([^']+)', '([^']+)'\)/g),
    match => match.slice(1)
  );
  const expectedRights = [
    ['Customer', 'CUST_ADD', 'Add Customer'],
    ['Customer', 'CUST_EDIT', 'Edit Customer'],
    ['Customer', 'CUST_DELETE', 'Delete Customer'],
    ['Product', 'PROD_ADD', 'Add Product'],
    ['Product', 'PROD_EDIT', 'Edit Product'],
    ['Product', 'PROD_DELETE', 'Delete Product'],
    ['Product', 'PRICE_ADD', 'Add Price'],
    ['Product', 'PRICE_EDIT', 'Edit Price'],
    ['Product', 'PRICE_DELETE', 'Delete Price'],
    ['Human Resources', 'HR_JOB_ADD', 'Add Job'],
    ['Human Resources', 'HR_JOB_EDIT', 'Edit Job'],
    ['Human Resources', 'HR_JOB_DELETE', 'Delete Job'],
    ['Human Resources', 'HR_DEPARTMENT_ADD', 'Add Department'],
    ['Human Resources', 'HR_DEPARTMENT_EDIT', 'Edit Department'],
    ['Human Resources', 'HR_DEPARTMENT_DELETE', 'Delete Department'],
    ['Human Resources', 'HR_EMPLOYEE_ADD', 'Add Employee'],
    ['Human Resources', 'HR_EMPLOYEE_EDIT', 'Edit Employee'],
    ['Human Resources', 'HR_EMPLOYEE_DELETE', 'Delete Employee'],
    ['Human Resources', 'HR_JOBHISTORY_VIEW', 'View Job History'],
    ['Human Resources', 'HR_JOBHISTORY_ADD', 'Add Job History'],
    ['Human Resources', 'HR_JOBHISTORY_EDIT', 'Edit Job History'],
    ['Human Resources', 'HR_JOBHISTORY_DELETE', 'Delete Job History'],
    ['Sales', 'SALE_ADD', 'Add Sale'],
    ['Sales', 'SALE_EDIT', 'Edit Sale'],
    ['Sales', 'SALE_DELETE', 'Delete Sale'],
    ['Sales', 'SALE_DETAIL_VIEW', 'View Sale Detail'],
    ['Sales', 'SALE_DETAIL_ADD', 'Add Sale Detail'],
    ['Sales', 'SALE_DETAIL_EDIT', 'Edit Sale Detail'],
    ['Sales', 'SALE_DETAIL_DELETE', 'Delete Sale Detail'],
    ['Reports', 'REP_TOP_CUSTOMERS', 'Top Customers'],
    ['Reports', 'REP_PRODUCT_MASTER_LIST', 'Product Master List'],
    ['Reports', 'REP_TOP_PRODUCTS', 'Top Products'],
    ['Reports', 'REP_ACTIVE_EMPLOYEES', 'Active Employees'],
    ['Reports', 'REP_ALL_EMPLOYEES', 'All Employees'],
    ['Reports', 'REP_EMPLOYEE_JOB_HISTORY', 'Employee Job History'],
    ['Reports', 'REP_TOP_SALES', 'Top Sales']
  ];

  assert.deepEqual(actualRights, expectedRights);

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

test('migration runner refuses an existing untracked core schema', async () => {
  let queried = false;
  const existingSchemaClient = {
    async query(sql) {
      queried = true;
      assert.match(sql, /information_schema\.tables/);
      return {
        rows: [{ table_name: 'audit_log' }, { table_name: 'employee' }],
        rowCount: 2
      };
    }
  };

  await assert.rejects(
    assertCoreMigrationCanRun(existingSchemaClient, new Set()),
    /Existing HOPE tables found without 01_hope_core_schema_and_audit\.sql/
  );
  assert.equal(queried, true);

  await assert.doesNotReject(
    assertCoreMigrationCanRun({ query: () => assert.fail('should not query') }, new Set([CORE_MIGRATION_FILE]))
  );
});

test('migration runner adopts an existing schema only after core validation', async () => {
  const coreColumns = {
    employee: ['empno', 'lastname', 'firstname', 'gender', 'birthdate', 'hiredate', 'sepdate'],
    department: ['deptcode', 'deptname'],
    job: ['jobcode', 'jobdesc'],
    jobhistory: ['empno', 'jobcode', 'effdate', 'salary', 'deptcode'],
    customer: ['custno', 'custname', 'address', 'payterm'],
    sales: ['transno', 'salesdate', 'custno', 'empno'],
    salesdetail: ['transno', 'prodcode', 'quantity'],
    product: ['prodcode', 'description', 'unit'],
    payment: ['orno', 'paydate', 'amount', 'transno'],
    pricehist: ['effdate', 'prodcode', 'unitprice'],
    audit_log: [
      'audit_id', 'table_name', 'action', 'record_key',
      'old_values', 'new_values', 'action_by', 'action_at'
    ]
  };
  const tableNames = Object.keys(coreColumns);
  const triggers = tableNames
    .filter(table => table !== 'audit_log')
    .flatMap(table => [
      `${table}_biu_stamp`,
      `${table}_aiu_audit`,
      `${table}_bd_block`,
      `${table}_bt_block`,
      `${table}_bu_check`
    ])
    .concat(['audit_log_protect_row', 'audit_log_protect_truncate']);
  const primaryKeys = [
    ['employee', ['empno']],
    ['department', ['deptcode']],
    ['job', ['jobcode']],
    ['jobhistory', ['empno', 'jobcode', 'effdate']],
    ['customer', ['custno']],
    ['sales', ['transno']],
    ['salesdetail', ['transno', 'prodcode']],
    ['product', ['prodcode']],
    ['payment', ['orno']],
    ['pricehist', ['effdate', 'prodcode']],
    ['audit_log', ['audit_id']]
  ];
  const foreignKeys = [
    ['jobhistory', ['empno'], 'employee', ['empno']],
    ['jobhistory', ['jobcode'], 'job', ['jobcode']],
    ['jobhistory', ['deptcode'], 'department', ['deptcode']],
    ['sales', ['custno'], 'customer', ['custno']],
    ['sales', ['empno'], 'employee', ['empno']],
    ['salesdetail', ['transno'], 'sales', ['transno']],
    ['salesdetail', ['prodcode'], 'product', ['prodcode']],
    ['payment', ['transno'], 'sales', ['transno']],
    ['pricehist', ['prodcode'], 'product', ['prodcode']]
  ];
  const constraintRows = [
    ...primaryKeys.map(([table_name, columns]) => ({
      table_name,
      constraint_type: 'p',
      columns,
      referenced_table: null,
      referenced_columns: null
    })),
    ...foreignKeys.map(([table_name, columns, referenced_table, referenced_columns]) => ({
      table_name,
      constraint_type: 'f',
      columns,
      referenced_table,
      referenced_columns
    }))
  ];
  const adoptionClient = {
    async query(sql) {
      if (/information_schema\.tables/.test(sql)) {
        return { rows: tableNames.map(table_name => ({ table_name })), rowCount: tableNames.length };
      }
      if (/information_schema\.columns/.test(sql)) {
        return {
          rows: Object.entries(coreColumns).flatMap(([table_name, columns]) =>
            columns.map(column_name => ({ table_name, column_name }))
          )
        };
      }
      if (/FROM pg_constraint/.test(sql)) {
        return { rows: constraintRows };
      }
      if (/information_schema\.triggers/.test(sql)) {
        return { rows: triggers.map(trigger_name => ({ trigger_name })) };
      }
      assert.fail(`Unexpected adoption validation query: ${sql}`);
    }
  };

  assert.equal(
    await assertCoreMigrationCanRun(adoptionClient, new Set(), { adoptExistingCore: true }),
    true
  );
  await assert.rejects(
    assertCoreMigrationCanRun({
      query: async sql => {
        if (/information_schema\.tables/.test(sql)) {
          return { rows: [{ table_name: 'audit_log' }], rowCount: 1 };
        }
        assert.fail(`Incomplete schemas must be rejected before query: ${sql}`);
      }
    }, new Set(), { adoptExistingCore: true }),
    /missing baseline tables/
  );
});

test('S1-DBA-06 reads app.username and writes action_by', () => {
  const core = read('01_hope_core_schema_and_audit.sql');
  const audit = read('06_audit_user.sql');
  assert.match(core, /current_setting\('app\.username', true\)/i);
  assert.match(core, /action_by\)\s*VALUES[\s\S]*audit_user\(\)/i);
  assert.match(audit, /public\.audit_user\(\)/i);
});

test('application audit records use a separate table', () => {
  const migration = fs.readFileSync(
    path.join(__dirname, '..', '..', 'Backend', 'supabase', 'migrations', '202611060001_create_audit_log.sql'),
    'utf8'
  );
  assert.match(migration, /application_audit_log/i);
  assert.doesNotMatch(migration, /create table if not exists public\.audit_log/i);
});

