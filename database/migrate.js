const fs = require('fs');
const path = require('path');
const { Client } = require('pg');
const dotenv = require('dotenv');

dotenv.config({ path: path.join(__dirname, '..', '.env.local') });
dotenv.config({ path: path.join(__dirname, '..', '.env') });

const CORE_MIGRATION_FILE = '01_hope_core_schema_and_audit.sql';
const CORE_TABLES = {
  employee: ['empno', 'lastname', 'firstname', 'gender', 'birthdate', 'hiredate', 'sepdate'],
  department: ['deptcode', 'deptname'],
  job: ['jobcode', 'jobdesc'],
  jobhistory: ['empno', 'jobcode', 'effdate', 'salary', 'deptcode'],
  customer: ['custno', 'custname', 'address', 'payterm'],
  sales: ['transno', 'salesdate', 'custno', 'empno'],
  salesdetail: ['transno', 'prodcode', 'quantity'],
  product: ['prodcode', 'description', 'unit'],
  payment: ['orno', 'paydate', 'amount', 'transno'],
  pricehist: ['effdate', 'prodcode', 'unitprice']
};
const CORE_PRIMARY_KEYS = {
  employee: ['empno'],
  department: ['deptcode'],
  job: ['jobcode'],
  jobhistory: ['empno', 'jobcode', 'effdate'],
  customer: ['custno'],
  sales: ['transno'],
  salesdetail: ['transno', 'prodcode'],
  product: ['prodcode'],
  payment: ['orno'],
  pricehist: ['effdate', 'prodcode'],
  audit_log: ['audit_id']
};
const CORE_FOREIGN_KEYS = [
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
const CORE_AUDIT_COLUMNS = [
  'audit_id', 'table_name', 'action', 'record_key',
  'old_values', 'new_values', 'action_by', 'action_at'
];
const HOPE_TABLES = [
  'employee',
  'department',
  'job',
  'jobhistory',
  'customer',
  'sales',
  'salesdetail',
  'product',
  'payment',
  'pricehist',
  'audit_log',
  'role',
  'app_user',
  'module',
  'rights_catalogue',
  'user_permission',
  'password_reset_token',
  'application_audit_log'
  'password_reset_token'
];

function getSuperadminSeedUsers(rawUsers = process.env.SUPERADMIN_SEED_USERS || '[]') {
  let users;
  try {
    users = JSON.parse(rawUsers);
  } catch (error) {
    throw new Error('SUPERADMIN_SEED_USERS must contain a valid JSON array.');
  }

  if (!Array.isArray(users)) {
    throw new Error('SUPERADMIN_SEED_USERS must be a JSON array.');
  }
  if (users.length === 0) {
    throw new Error('SUPERADMIN_SEED_USERS must include every team member.');
  }

  const normalizedUsers = users.map(user => ({
    username: typeof user?.username === 'string' ? user.username.trim() : '',
    email: typeof user?.email === 'string' ? user.email.trim() : ''
  }));
  const usernames = new Set();
  const emails = new Set();
  for (const user of normalizedUsers) {
    if (
      !user ||
      !user.username.trim() ||
      user.username.length > 50 ||
      user.email.length > 100 ||
      !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(user.email)
    ) {
      throw new Error('Each superadmin seed entry needs a username and valid email.');
    }

    if (usernames.has(user.username.toLowerCase()) || emails.has(user.email.toLowerCase())) {
      throw new Error('Superadmin seed usernames and emails must be unique.');
    }
    usernames.add(user.username.toLowerCase());
    emails.add(user.email.toLowerCase());
  }

  return normalizedUsers;
}

async function assertExistingCoreSchemaCanBeAdopted(client) {
  const expectedTables = [...Object.keys(CORE_TABLES), 'audit_log'];
  const tableResult = await client.query(`
    SELECT table_name
    FROM information_schema.tables
    WHERE table_schema = 'public'
      AND table_type = 'BASE TABLE'
      AND table_name = ANY($1::text[])
  `, [expectedTables]);
  const actualTables = new Set(tableResult.rows.map(row => row.table_name));
  const missingTables = expectedTables.filter(table => !actualTables.has(table));
  if (missingTables.length > 0) {
    throw new Error(`Existing schema is missing baseline tables: ${missingTables.join(', ')}.`);
  }

  const columnResult = await client.query(`
    SELECT table_name, column_name
    FROM information_schema.columns
    WHERE table_schema = 'public'
      AND table_name = ANY($1::text[])
  `, [expectedTables]);
  const columnsByTable = new Map();
  for (const row of columnResult.rows) {
    if (!columnsByTable.has(row.table_name)) columnsByTable.set(row.table_name, new Set());
    columnsByTable.get(row.table_name).add(row.column_name);
  }
  const missingColumns = [];
  for (const [table, columns] of Object.entries(CORE_TABLES)) {
    for (const column of columns) {
      if (!columnsByTable.get(table)?.has(column)) missingColumns.push(`${table}.${column}`);
    }
  }
  for (const column of CORE_AUDIT_COLUMNS) {
    if (!columnsByTable.get('audit_log')?.has(column)) missingColumns.push(`audit_log.${column}`);
  }
  if (missingColumns.length > 0) {
    throw new Error(`Existing schema is missing baseline columns: ${missingColumns.join(', ')}.`);
  }

  const constraintResult = await client.query(`
    SELECT
      relation.relname AS table_name,
      constraint_row.contype AS constraint_type,
      ARRAY(
        SELECT attribute.attname::TEXT
        FROM unnest(constraint_row.conkey) WITH ORDINALITY AS key_column(attnum, ordinal)
        JOIN pg_attribute attribute
          ON attribute.attrelid = constraint_row.conrelid
         AND attribute.attnum = key_column.attnum
        ORDER BY key_column.ordinal
      ) AS columns,
      CASE WHEN constraint_row.contype = 'f' THEN referenced_relation.relname END AS referenced_table,
      CASE WHEN constraint_row.contype = 'f' THEN ARRAY(
        SELECT attribute.attname::TEXT
        FROM unnest(constraint_row.confkey) WITH ORDINALITY AS key_column(attnum, ordinal)
        JOIN pg_attribute attribute
          ON attribute.attrelid = constraint_row.confrelid
         AND attribute.attnum = key_column.attnum
        ORDER BY key_column.ordinal
      ) END AS referenced_columns
    FROM pg_constraint constraint_row
    JOIN pg_class relation ON relation.oid = constraint_row.conrelid
    JOIN pg_namespace relation_namespace ON relation_namespace.oid = relation.relnamespace
    LEFT JOIN pg_class referenced_relation ON referenced_relation.oid = constraint_row.confrelid
    WHERE relation_namespace.nspname = 'public'
      AND constraint_row.contype IN ('p', 'f')
  `);
  const actualPrimaryKeys = new Set(
    constraintResult.rows
      .filter(row => row.constraint_type === 'p')
      .map(row => `${row.table_name}:${row.columns.join(',')}`)
  );
  const missingPrimaryKeys = Object.entries(CORE_PRIMARY_KEYS)
    .filter(([table, columns]) => !actualPrimaryKeys.has(`${table}:${columns.join(',')}`))
    .map(([table, columns]) => `${table}(${columns.join(', ')})`);
  const actualForeignKeys = new Set(
    constraintResult.rows
      .filter(row => row.constraint_type === 'f')
      .map(row =>
        `${row.table_name}:${row.columns.join(',')}->${row.referenced_table}:${row.referenced_columns.join(',')}`
      )
  );
  const missingForeignKeys = CORE_FOREIGN_KEYS
    .filter(([table, columns, referencedTable, referencedColumns]) =>
      !actualForeignKeys.has(
        `${table}:${columns.join(',')}->${referencedTable}:${referencedColumns.join(',')}`
      )
    )
    .map(([table, columns, referencedTable, referencedColumns]) =>
      `${table}(${columns.join(', ')}) -> ${referencedTable}(${referencedColumns.join(', ')})`
    );
  if (missingPrimaryKeys.length > 0 || missingForeignKeys.length > 0) {
    const missing = [
      ...missingPrimaryKeys.map(key => `primary key ${key}`),
      ...missingForeignKeys.map(key => `foreign key ${key}`)
    ];
    throw new Error(`Existing schema is missing baseline constraints: ${missing.join('; ')}.`);
  }
}

async function assertCoreMigrationCanRun(client, appliedMigrations, options = {}) {
  if (appliedMigrations.has(CORE_MIGRATION_FILE)) {
    return false;
async function assertCoreMigrationCanRun(client, appliedMigrations) {
  if (appliedMigrations.has(CORE_MIGRATION_FILE)) {
    return;
  }

  const existingTables = await client.query(`
    SELECT table_name
    FROM information_schema.tables
    WHERE table_schema = 'public'
      AND table_type = 'BASE TABLE'
      AND table_name = ANY($1::text[])
    ORDER BY table_name
  `, [HOPE_TABLES]);

  if (existingTables.rowCount > 0) {
    const names = existingTables.rows.map(row => row.table_name).join(', ');
    if (options.adoptExistingCore !== true) {
      throw new Error(
        `Existing HOPE tables found without ${CORE_MIGRATION_FILE} recorded in public.schema_migrations (${names}). ` +
        'Use --adopt-existing-core only after reviewing the schema and backing up the staging database.'
      );
    }

    await assertExistingCoreSchemaCanBeAdopted(client);
    return true;
  }

  return false;
    throw new Error(
      `Existing HOPE tables found without ${CORE_MIGRATION_FILE} recorded in public.schema_migrations (${names}). ` +
      'Refusing to run against an untracked database; use an empty database or prepare a reviewed baseline first.'
    );
  }
}

async function runMigrations() {
  const databaseUrl = process.env.DATABASE_URL || process.env.SUPABASE_DATABASE_URL;
  if (!databaseUrl) {
    throw new Error('Missing DATABASE_URL in .env or .env.local.');
  }

  const superadminSeedUsers = getSuperadminSeedUsers();
  const client = new Client({
    connectionString: databaseUrl,
    ssl: process.env.DB_SSL === 'false'
      ? false
      : { rejectUnauthorized: false }
  });

  let lockAcquired = false;
  let clientConnected = false;
  try {
    await client.connect();
    clientConnected = true;
    await client.query('SELECT pg_advisory_lock($1)', [721064001]);
    lockAcquired = true;

    const migrationsDir = path.join(__dirname, 'migrations');
    const files = fs.readdirSync(migrationsDir)
      .filter(file => file.endsWith('.sql'))
      .sort();
    if (files.length === 0) {
      console.log('No .sql migration files found.');
      return;
    }

    const historyTable = await client.query(
      "SELECT to_regclass('public.schema_migrations') IS NOT NULL AS exists"
    );
    const appliedMigrations = new Set();
    if (historyTable.rows[0].exists) {
      const appliedRows = await client.query(
        'SELECT filename FROM public.schema_migrations'
      );
      for (const row of appliedRows.rows) {
        appliedMigrations.add(row.filename);
      }
    }

    const adoptExistingCore = await assertCoreMigrationCanRun(
      client,
      appliedMigrations,
      { adoptExistingCore: process.argv.includes('--adopt-existing-core') }
    );
    await assertCoreMigrationCanRun(client, appliedMigrations);
    await client.query(`
      CREATE TABLE IF NOT EXISTS public.schema_migrations (
        filename TEXT PRIMARY KEY,
        applied_at TIMESTAMPTZ NOT NULL DEFAULT now()
      )
    `);

    if (adoptExistingCore) {
      await client.query('BEGIN');
      try {
        await client.query(
          'INSERT INTO public.schema_migrations (filename) VALUES ($1)',
          [CORE_MIGRATION_FILE]
        );
        await client.query('COMMIT');
        appliedMigrations.add(CORE_MIGRATION_FILE);
        console.log(`Adopted verified existing core schema as ${CORE_MIGRATION_FILE}`);
      } catch (error) {
        await client.query('ROLLBACK');
        throw error;
      }
    }

    for (const file of files) {
      if (appliedMigrations.has(file)) {
        console.log(`Skipping ${file}: already applied`);
        continue;
      }

      console.log(`Running ${file}...`);
      const sql = fs.readFileSync(path.join(migrationsDir, file), 'utf8');

      try {
        await client.query('BEGIN');
        if (file === '05_seed_permissions_and_users.sql') {
          await client.query(
            "SELECT set_config('app.superadmin_seed_users', $1, true)",
            [JSON.stringify(superadminSeedUsers)]
          );
        }
        await client.query(sql);
        await client.query(
          'INSERT INTO public.schema_migrations (filename) VALUES ($1)',
          [file]
        );
        await client.query('COMMIT');
        appliedMigrations.add(file);
        console.log(`Completed ${file}`);
      } catch (error) {
        await client.query('ROLLBACK');
        throw error;
      }
    }

    console.log('🎉 All migrations completed successfully!');
  } catch (err) {
    throw new Error(`Migration failed: ${err.message}`, { cause: err });
  } finally {
    try {
      if (lockAcquired) {
        await client.query('SELECT pg_advisory_unlock($1)', [721064001]);
      }
    } finally {
      if (clientConnected) {
        await client.end();
      }
    }
  }
}

if (require.main === module) {
  runMigrations().catch(error => {
    console.error(error.message);
    process.exitCode = 1;
  });
}

module.exports = {
  getSuperadminSeedUsers,
  assertCoreMigrationCanRun,
  assertExistingCoreSchemaCanBeAdopted,
  CORE_MIGRATION_FILE
};