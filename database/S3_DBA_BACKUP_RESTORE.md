# Sprint 3 database indexes and backup/restore

The HR indexes support current active job-history lookups and the employee,
department, and job child-record checks. Task 2's unique active
`(empno, effdate)` index also supports the current-assignment view.

Install PostgreSQL client tools and set `DATABASE_URL` in the current
PowerShell session. Keep the connection string private.

Create a custom-format backup in a directory that already exists:

```powershell
.\database\scripts\backup-db.ps1 -OutputFile .\database\backups\hope-erp.dump
```

The backup script refuses to overwrite an existing file. Backup files are
ignored by Git and must not be committed.

Preview a restore before executing it:

```powershell
.\database\scripts\restore-db.ps1 -InputFile .\database\backups\hope-erp.dump -WhatIf
```

Restore uses `pg_restore --clean --if-exists` and can replace objects in the
target database. Confirm the `DATABASE_URL` target carefully before running:

```powershell
.\database\scripts\restore-db.ps1 -InputFile .\database\backups\hope-erp.dump -Confirm
```
