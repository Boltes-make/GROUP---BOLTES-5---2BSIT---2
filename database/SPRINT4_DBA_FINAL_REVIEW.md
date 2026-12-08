# Sprint 4 DBA Final Review

Run the final review against a new, isolated staging database. The migration runner applies forward-only migrations; it does not drop or reset an existing database. Never use a production URL for a rebuild or restore rehearsal.

## Rebuild from migrations

1. Create an empty staging database or Supabase branch and configure `DATABASE_URL` and `SUPERADMIN_SEED_USERS` in the environment or an uncommitted `.env.local`.
2. From the repository root, install the locked dependencies and run the complete migration chain:

   ```powershell
   npm ci
   npm run db:migrate
   ```

3. Confirm `public.schema_migrations` contains every migration filename and that the command completed without errors. Do not insert migration history rows manually.

## Automated and database-backed checks

Run the local database test suite and migration-runner syntax check:

```powershell
npm test
npm run db:check
```

With PostgreSQL client tools installed and `DATABASE_URL` pointed at the isolated staging database, run the database-backed checks:

```powershell
psql "$env:DATABASE_URL" --set ON_ERROR_STOP=1 --file database/test/audit_user.test.sql
psql "$env:DATABASE_URL" --set ON_ERROR_STOP=1 --file database/test/dba_sprint4_task5_delete_checks.sql
```

## Backup and restore rehearsal

Set `DATABASE_URL` from the team's secret manager or local environment, then create and verify a custom-format backup:

```powershell
.\database\scripts\backup-db.ps1
```

The script writes timestamped backups under `database/backups/`, refuses to overwrite a file, and checks the archive with `pg_restore --list`.
The backup preserves object grants. The restore target must already have the database roles referenced by those grants, including Supabase roles such as `anon`, `authenticated`, and `service_role`.

For a restore rehearsal, set `RESTORE_DATABASE_URL` to a separate disposable database and explicitly confirm the restore:

```powershell
.\database\scripts\restore-db.ps1 -BackupPath .\database\backups\<backup-file>.dump -Confirm
```

The restore uses `pg_restore --clean --if-exists`; it replaces matching objects in the target database. Review the confirmation prompt and verify the target is disposable before proceeding. The scripts do not print the database URL.

Keep backup archives out of version control and retain them according to the team's backup policy.
