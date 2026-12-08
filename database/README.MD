# Hope, Inc. ERP - Database Setup Guide

This is the official guide for setting up, configuring, and running the PostgreSQL database using **Supabase** for the Hope, Inc. ERP project[cite: 1].

---

## 🛠️ Prerequisites
1. Access to the team's Supabase project[cite: 1].
2. **Node.js** installed on your computer to run the migration runner script.

---

## Setup (no Docker)

1. Copy the root `.env.example` to `.env` (or `.env.local`).
2. Set `DATABASE_URL` to the Supabase PostgreSQL connection URI from **Project Settings → Database**. Keep the password private and do not commit the env file.
3. Configure `SUPERADMIN_SEED_USERS` as a JSON array containing one `username` and `email` per real team member. Each account receives the `Superadmin` role. Example only:

   ```text
   SUPERADMIN_SEED_USERS=[{"username":"student1","email":"student1@example.edu"},{"username":"student2","email":"student2@example.edu"}]
   ```

   The seed creates accounts without passwords. Set each first password using the one-time password setup flow; never add passwords to this file.
4. Install dependencies from the repository root with `npm install`.
5. Run the migrations with `npm run db:migrate`. Applied migration filenames are recorded in `public.schema_migrations`; each migration and its tracking entry commit atomically.
6. Run the local DBA checks with `npm test`.

The migration runner loads `.env.local` and `.env`, uses TLS by default, and serializes concurrent runs. The first migration is a baseline for an empty database. If HOPE application tables already exist without the baseline recorded in `public.schema_migrations`, the runner refuses to proceed. Do not mark an existing schema as migrated without reviewing its tables, constraints, sample data, and audit triggers; prepare a separate baseline/adoption migration and validate it against a backup or non-production project first.

Optional database-backed audit test after migrations (requires `psql` on `PATH`):

```text
psql "$env:DATABASE_URL" --set ON_ERROR_STOP=1 --file database/test/audit_user.test.sql
```