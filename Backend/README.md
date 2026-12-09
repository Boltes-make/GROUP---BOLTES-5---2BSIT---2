# Backend

## Run locally

1. Configure `SUPABASE_URL`, `SUPABASE_ANON_KEY`, and `SUPABASE_SERVICE_ROLE_KEY` in the project-root `.env.local` or `.env` file. `SUPABASE_URL` must be the project root (for example `https://your-project.supabase.co`), not a URL ending in `/rest/v1`.
2. Set `SUPERADMIN_EMAILS` to the email address(es) that should have Superadmin access. Set `ADMIN_EMAILS` for Admin accounts. Separate multiple addresses with commas. These must be real Supabase Auth users; role access is not available through a demo or password-free login.
3. Create each initial administrator account in the Supabase Dashboard under Authentication > Users, using the configured email address and a secure password. Do not register these addresses through the public registration form. Sign in with that account to manage users. If `SUPERADMIN_EMAILS` is not set, the first address in `ADMIN_EMAILS` is used as the bootstrap Superadmin.
4. From this directory, install dependencies and start the backend:

   ```sh
   npm install
   npm start
   ```

5. Open `http://localhost:3000`. The backend serves the frontend and API from the same origin. Check that the backend is responding at `http://localhost:3000/api/health`.

Users register into Supabase Auth with the `pending` status and wait for a Superadmin to approve the account before signing in. Approval confirms the account, activates it, and sends an email notification. Approved registrations receive the regular User role and its default permissions. Blocked-account checks and server-side role permissions still apply.

### Deploying on Vercel

Import the GitHub repository into Vercel and set the project Root Directory to `Backend`. Vercel detects the Express app in `src/server.js`; static frontend files are served from `public/`. Configure `SUPABASE_URL`, `SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, and `SUPERADMIN_EMAILS` in the Vercel project settings. Use only the separate staging project's values, never production credentials. Add `GMAIL_USER` and `GMAIL_APP_PASSWORD` if approval and password-reset emails should be sent.

Before deploying, apply the migrations in `supabase/migrations/` to the empty staging database in filename order. The `202610010001_legacy_schema_baseline.sql` file creates the legacy table structure without sample rows and is only for a new, empty database. Do not run `database/HopeDB_audit.sql`; it contains destructive `DROP TABLE` statements. Create the initial Superadmin account in Supabase Auth using the email configured in `SUPERADMIN_EMAILS`.

### Approval notifications and password reset

The backend sends account-approval notifications and password-reset OTPs through Gmail SMTP using Nodemailer. Registration itself does not send an email; new accounts stay pending until a Superadmin approves them. Password reset uses a six-digit code that expires after 10 minutes, can be resent every 60 seconds, and is invalidated after five incorrect attempts. Add these values to the project-root `.env.local` or `.env` file:

```env
GMAIL_USER=your-sending-address@gmail.com
GMAIL_APP_PASSWORD=your-16-character-google-app-password
```

In the sending Google account, enable 2-Step Verification and create an **App Password**. Use the App Password, not your Gmail password, and never commit or share it.

Apply `supabase/migrations/202612070002_create_password_reset_otp.sql` to the Supabase project before starting the updated backend. It creates private, service-role-only storage for hashed OTPs and atomic cooldown/one-time verification functions. Passwords remain managed and hashed by Supabase Auth; the application does not write passwords into a separate table. Gmail sending limits apply, so use a transactional provider for production-scale mail.

If an existing database was created from `database/HopeDB_audit.sql`, also apply the latest `supabase/migrations/202612070003_reconcile_auth_audit_log.sql`. It adds the auth/audit fields, makes legacy-only required fields optional for auth events, and preserves append-only protection while permitting `pending` audit entries to transition to `succeeded` or `failed`. Re-run the latest file in Supabase SQL Editor if it was applied before these fixes.

### Customer list

Apply `supabase/migrations/202612080002_soft_delete_customers.sql` in the Supabase SQL Editor before using the Customers page. This idempotent migration creates the customer table if needed, adds soft deletion, and installs active/archived search functions. The page supports listing, creating, editing, archiving, and restoring customers; archived records remain in the database and can be restored from the Archived customers view. Only the backend service role can access the table. The API checks each signed-in user's `customer.view`, `customer.create`, `customer.edit`, or `customer.delete` permission for the corresponding operation. The delete permission also controls archive viewing and restore. Admins and Superadmins bypass module permissions.

### Department list

Apply `supabase/migrations/202612080003_department_management.sql` in the Supabase SQL Editor before using Department management. The Human Resources page lists and searches active departments and supports adding, editing, archiving, viewing archived records, and restoring them. Department codes are 1-3 letters or numbers and remain unchanged when editing; names are limited to 20 characters. Departments are soft-deleted for audit retention, and active job-history references prevent archiving. The API checks `hr.view`, `hr.create`, `hr.edit`, or `hr.delete` for each corresponding operation; the delete right also allows viewing archived departments and restoring them. Admins and Superadmins bypass module permissions.

### Job list

Apply `supabase/migrations/202612080004_job_management.sql` in the Supabase SQL Editor before using Job management. The Human Resources page lists and searches active jobs and supports adding, editing, archiving, viewing archived records, and restoring them. Job codes are 1-4 letters or numbers and remain unchanged when editing; descriptions are limited to 20 characters. Jobs are soft-deleted for audit retention, and active job-history references prevent archiving. The API uses the existing `hr.view`, `hr.create`, `hr.edit`, and `hr.delete` permissions; the delete right also allows viewing archived jobs and restoring them. Admins and Superadmins bypass module permissions.

### Audit log viewer

The Audit Log page is available only to Superadmins. It lists recent audit entries with actor, target, event, status, and timestamp, and expands each entry to show its before/after state. Results are ordered newest first and paginated; the API uses the existing service-role-only `audit_log` table and does not expose audit records to regular Admins or Users. It supports both the current `created_at` timestamp and legacy `action_at` timestamp used by databases based on `HopeDB_audit.sql`.

### Employee list

Apply `supabase/migrations/202612080005_employee_directory.sql` in the Supabase SQL Editor before using the Employee List. The migration preserves an existing legacy `employee` table or creates it when absent, adds the soft-delete flag, and restricts direct table access to the backend service role. The Human Resources page supports searching employee number or name, filtering Active and Separated employees, paging through results, and recording a separation date through the employee form. Users with `hr.create` can add employees; `hr.edit` allows updating their names, gender, and dates while employee numbers remain unchanged. The form validates five-digit employee numbers, field lengths, gender values, and dates. Users with `hr.delete` can archive and restore employees; archived rows stay in the database and appear in a separate view. The list does not expose birth dates, gender, or salary, and the details endpoint requires `hr.edit`. Admins and Superadmins bypass module permissions.

### Job history

Apply `supabase/migrations/202612080006_job_history.sql` in the Supabase SQL Editor before managing employee job history. The migration preserves an existing legacy `jobhistory` table or creates it when absent, adds the soft-delete flag, and restricts direct table access to the backend service role. The Employee List's History action lists effective-dated job and department assignments with salary. In User Management, grant the separate **View Job History** right to users who may see job history or salary; `hr.view` alone continues to allow the employee list and basic profile only. Creating, editing, and deleting records also requires the corresponding `hr.create`, `hr.edit`, or `hr.delete` right. Effective dates must fall within the employee's hire/separation dates, salary must be non-negative with up to two decimal places, and selected jobs and departments must be active. Deleted records remain for audit, and their employee/job/effective-date key stays reserved. Admins and Superadmins bypass module permissions. No additional database migration is needed for the new right.

### Product list

The Products page reads non-deleted rows from the existing `product` table. It supports searching product code and description, filtering by unit and status, and paginating results. Each product shows its current price from the latest non-deleted price-history record effective on or before today; products without a current price show `Not set`. The backend checks the signed-in user's `product.view` permission and uses the service role for database access; Admins and Superadmins bypass module permissions. No additional database migration is needed when the existing `product` table is present.

Users with `product.create` can add products; users with `product.edit` can update a product's description, unit, and status; and users with `product.delete` can archive and restore products. Archived products remain in the database with `is_deleted` set, and can be restored from the Archived products view. Products with active sales or price history records cannot be archived until those records are resolved. Product codes are unique and remain unchanged when editing because they are referenced by sales records. Product codes are limited to six alphanumeric characters, descriptions to 30 characters, units to `pc`, `ea`, `mtr`, `pkg`, or `ltr`, and statuses to Active or Inactive. Admins and Superadmins bypass module permissions.

### Sales list and new sale header

Apply `supabase/migrations/202612090001_sales_list_header.sql`, `202612090002_sales_create_header_fix.sql`, `202612090003_sales_detail_management.sql`, `202612090004_sales_payment_recording.sql`, `202612090005_sales_soft_delete_restore.sql`, and `202612090006_sales_archive_preserve_details.sql` in order in the Supabase SQL Editor before using Sales, after the legacy `customer`, `employee`, `product`, `pricehist`, and `payment` tables are present. The migrations create or upgrade the `sales` table, install service-role-only header, payment, search, archive, and restore functions, and add sale-detail price snapshots and service-role-only table access. The final migration removes the legacy trigger that blocked archiving sales with active details; the archive function itself still blocks any sale with a recorded payment. The Sales page supports searching transaction number, date, customer, and salesperson, with 25 results per page. Users with `sales.view` can browse active sales, view sale items, and view payment history; users with `sales.create` can open New Sale, add items, and record payments. Users with `sales.edit` can update item products or quantities, and `sales.delete` can remove items, archive and restore sales, and view archived sales. Transaction and receipt numbers are assigned atomically in `TR` or `OR` plus six-digit sequence format. Each item stores the latest non-deleted product price effective on or before its sale date; the client cannot set the unit price. If no such price exists, the item cannot be added or changed to that product. Removing an item soft-deletes it with an audit timestamp, and adding that product again restores its row with the current sale-date price. Archiving a sale stamps only the sale header; its details and item statuses are retained unchanged. A sale with any recorded payment cannot be archived, and the database serializes this check against concurrent payment recording. Payments can be partial, but the database rejects amounts above the outstanding balance; sale items become immutable after the first payment so the balance cannot be changed underneath recorded payments. Admins and Superadmins bypass module permissions.

The Price History action on each current product lists its effective-dated unit prices. `product.view` allows viewing; `product.create`, `product.edit`, and `product.delete` control adding, editing (including the effective date), and deleting entries. Prices must be greater than zero with up to two decimal places, and each product can have only one record per effective date. Deleting a price soft-deletes it (`is_deleted = true`) so it remains in the audit history; its product/date key remains reserved. This uses the existing `pricehist` table and its soft-delete columns from `../database/HopeDB_audit.sql`.

### Reports

The Reports module provides Product Master List, Active Employees, All Employees, Employee Job History, Top Customers, Top Products, Top Sales, Balance per Transaction, and Balance per Customer reports. In User Management, assign the corresponding per-report right under Reports; Employee Job History also requires the existing **View Job History** HR right because it contains salary information. Top Customers and Top Products are ranked by sales revenue; Top Sales lists individual transactions ranked by total sale amount. Choose an inclusive start and end date and a Top N from 1 to 100 (default 10) for each of these reports. Balance reports cover all active sales with at least one active, priced detail, including fully paid transactions, and show sale total, paid amount, outstanding balance, and overpayment. The customer report calculates all-time outstanding balance as the customer's combined sales minus combined payments (floored at zero), and reports any remaining overpayment separately. Soft-deleted sales, details, and payments are excluded; historical customer names remain available even if a customer has since been archived. Each generated report can be sent to the browser's print dialog with **Print / Save as PDF**. These reports use existing tables; no additional migration is required.

### Employee profile and job timeline

The Employee List's Profile action opens a read-only summary of an active or separated employee for users with `hr.view`. Its chronological job-history timeline, including effective date, job, department, and salary, is visible only to users with the **View Job History** right. No additional migration is required beyond the employee directory and job-history migrations.
