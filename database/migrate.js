const fs = require('fs');
const path = require('path');
const { Client } = require('pg');
const dotenv = require('dotenv');

dotenv.config({ path: path.join(__dirname, '..', '.env.local') });
dotenv.config({ path: path.join(__dirname, '..', '.env') });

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
    await client.query(`
      CREATE TABLE IF NOT EXISTS public.schema_migrations (
        filename TEXT PRIMARY KEY,
        applied_at TIMESTAMPTZ NOT NULL DEFAULT now()
      )
    `);

    const migrationsDir = path.join(__dirname, 'migrations');
    const files = fs.readdirSync(migrationsDir)
      .filter(file => file.endsWith('.sql'))
      .sort();

    if (files.length === 0) {
      console.log('No .sql migration files found.');
      return;
    }

    for (const file of files) {
      const migration = await client.query(
        'SELECT 1 FROM public.schema_migrations WHERE filename = $1',
        [file]
      );
      if (migration.rowCount > 0) {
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

module.exports = { getSuperadminSeedUsers };