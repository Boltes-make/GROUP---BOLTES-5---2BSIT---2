const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const migration = fs.readFileSync(
  path.join(__dirname, '..', 'migrations', '19_sprint4_report_queries.sql'),
  'utf8'
);

test('Task 3 defines product master, active/all employee, and employee history reports', () => {
  for (const viewName of [
    'report_product_master_list',
    'report_active_employees',
    'report_all_employees',
    'report_employee_job_history'
  ]) {
    assert.match(migration, new RegExp(`CREATE OR REPLACE VIEW public\\.${viewName}`, 'i'));
  }
  assert.match(migration, /employee\.sepdate IS NULL OR employee\.sepdate >= CURRENT_DATE/i);
  assert.match(migration, /history\.effdate/i);
  assert.match(migration, /job\.jobdesc/i);
  assert.match(migration, /department\.deptname/i);
});

test('Task 3 exposes top customer, product, and sale reports with date and Top N inputs', () => {
  for (const functionName of ['report_top_customers', 'report_top_products', 'report_top_sales']) {
    assert.match(migration, new RegExp(`FUNCTION public\\.${functionName}\\([\\s\\S]*?p_start_date DATE,[\\s\\S]*?p_end_date DATE,[\\s\\S]*?p_top_n INTEGER`, 'i'));
  }
  assert.match(migration, /total\.salesdate >= p_start_date/i);
  assert.match(migration, /total\.salesdate <= p_end_date/i);
  assert.match(migration, /line\.salesdate >= p_start_date/i);
  assert.match(migration, /LIMIT p_top_n/i);
});

test('Task 3 rejects missing or reversed dates and non-positive Top N values', () => {
  assert.match(migration, /assert_report_parameters/i);
  assert.match(migration, /p_start_date IS NULL OR p_end_date IS NULL/i);
  assert.match(migration, /p_start_date > p_end_date/i);
  assert.match(migration, /p_top_n IS NULL OR p_top_n < 1/i);
  assert.match(migration, /unpriced_sales_count/i);
  assert.match(migration, /unpriced_line_count/i);
});

test('Task 3 limits sensitive report views and functions to service_role', () => {
  assert.match(migration, /REVOKE ALL ON TABLE[\s\S]*report_employee_job_history[\s\S]*FROM PUBLIC, anon, authenticated/i);
  assert.match(migration, /GRANT SELECT ON TABLE[\s\S]*report_employee_job_history[\s\S]*TO service_role/i);
  assert.match(migration, /REVOKE ALL ON FUNCTION[\s\S]*report_top_customers[\s\S]*FROM PUBLIC, anon, authenticated/i);
  assert.match(migration, /GRANT EXECUTE ON FUNCTION[\s\S]*report_top_customers[\s\S]*TO service_role/i);
});

test('Task 3 grants report functions only the source columns they read', () => {
  assert.match(migration, /GRANT SELECT \(custno, custname, is_deleted\)\s+ON TABLE public\.customer TO service_role/i);
  assert.match(migration, /GRANT SELECT \(prodcode, description, is_deleted\)\s+ON TABLE public\.product TO service_role/i);
  assert.match(migration, /GRANT SELECT \(empno, firstname, lastname\)\s+ON TABLE public\.employee TO service_role/i);
});
