# Sprint 2 DBA performance check

Apply the Sprint 2 migrations and load representative data before measuring.
Run the query-plan checks with:

```powershell
psql "$env:DATABASE_URL" --set ON_ERROR_STOP=1 --file database/test/sprint2_search_performance.sql
```

The customer and product prefix searches should be eligible to use the partial
`lower(... ) text_pattern_ops` indexes from Task 1. The effective-price query
can use the partial `(prodcode, effdate DESC)` index added by Task 6.

Review the `EXPLAIN (ANALYZE, BUFFERS)` output with representative table sizes.
PostgreSQL may correctly choose sequential scans on small demo tables; do not
force index scans based on the demo dataset alone.
