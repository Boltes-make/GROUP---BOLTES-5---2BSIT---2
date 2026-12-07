const fs = require('fs');
const path = require('path');
const projectRoot = path.resolve(__dirname, '..');
const { Client } = require(path.join(projectRoot, 'Backend', 'node_modules', 'pg'));

require('dotenv').config({ path: path.join(projectRoot, '.env.local') });
require('dotenv').config({ path: path.join(projectRoot, '.env') });

if (!process.env.SUPABASE_DB_URL) {
    console.error('Missing SUPABASE_DB_URL in .env.local or .env.');
    process.exit(1);
}

const client = new Client({
    connectionString: process.env.SUPABASE_DB_URL,
    ssl: { rejectUnauthorized: false }
});

async function runMigrations() {
    try {
        await client.connect();
        console.log("Connected to Supabase database successfully!");

        // Only run versioned Supabase migrations. HopeDB_audit.sql is a legacy,
        // destructive base script and must not be run against an existing project.
        const migrationsDir = path.join(projectRoot, 'Backend', 'supabase', 'migrations');
        if (fs.existsSync(migrationsDir)) {
            const files = fs.readdirSync(migrationsDir).sort();
            for (const file of files) {
                if (file.endsWith('.sql')) {
                    console.log(`Running migration: ${file}...`);
                    const migrationSql = fs.readFileSync(path.join(migrationsDir, file), 'utf8');
                    await client.query(migrationSql);
                    console.log(`Migration ${file} executed successfully.`);
                }
            }
        }

        console.log("All database migrations completed!");
    } catch (err) {
        console.error("Migration error:", err);
    } finally {
        await client.end();
    }
}

runMigrations();