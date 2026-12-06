INSERT INTO public.role (role_name, description)
VALUES
    ('Superadmin', 'Full system access'),
    ('Admin', 'Administrative user management'),
    ('User', 'Standard application access')
ON CONFLICT (role_name) DO UPDATE
SET description = EXCLUDED.description;

INSERT INTO public.module (module_name, description)
VALUES
    ('Customer', 'Customer relationship and data management'),
    ('Product', 'Product inventory and catalogue management'),
    ('Human Resources', 'Employee records and personnel management'),
    ('Sales', 'Transactions and sales management'),
    ('Reports', 'System-wide analytics and reports')
ON CONFLICT (module_name) DO UPDATE
SET description = EXCLUDED.description;

DO $seed_superadmins$
DECLARE
    v_users JSONB := COALESCE(
        NULLIF(current_setting('app.superadmin_seed_users', true), '')::JSONB,
        '[]'::JSONB
    );
    v_role_id INTEGER;
BEGIN
    IF jsonb_typeof(v_users) <> 'array' OR jsonb_array_length(v_users) = 0 THEN
        RAISE EXCEPTION 'SUPERADMIN_SEED_USERS must include every team member before running migrations';
    END IF;

    SELECT role_id INTO STRICT v_role_id
    FROM public.role
    WHERE role_name = 'Superadmin';

    INSERT INTO public.app_user
        (username, email, password_hash, role_id, is_blocked, is_password_set)
    SELECT entry.username, entry.email, NULL, v_role_id, FALSE, FALSE
    FROM jsonb_to_recordset(v_users) AS entry(username TEXT, email TEXT)
    ON CONFLICT (username) DO UPDATE
    SET
        email = EXCLUDED.email,
        role_id = EXCLUDED.role_id,
        updated_at = now();
END;
$seed_superadmins$;

INSERT INTO public.rights_catalogue (module_id, module_name, right_code, description)
SELECT m.module_id, m.module_name, v.right_code, v.description
FROM (
    VALUES
        ('Customer', 'CUST_VIEW', 'View customer records'),
        ('Customer', 'CUST_CREATE', 'Create customer records'),
        ('Customer', 'CUST_EDIT', 'Edit customer records'),

        ('Product', 'PROD_VIEW', 'View products'),
        ('Product', 'PROD_CREATE', 'Create products'),
        ('Product', 'PROD_EDIT', 'Edit products'),
        ('Product', 'PROD_DELETE', 'Delete products'),
        ('Product', 'PROD_PRICE_UPDATE', 'Update product prices'),
        ('Product', 'PROD_STOCK_ADJUST', 'Adjust product stock'),

        ('Human Resources', 'HR_EMPLOYEE_VIEW', 'View employees'),
        ('Human Resources', 'HR_EMPLOYEE_CREATE', 'Create employees'),
        ('Human Resources', 'HR_EMPLOYEE_EDIT', 'Edit employees'),
        ('Human Resources', 'HR_EMPLOYEE_DELETE', 'Delete employees'),
        ('Human Resources', 'HR_JOB_VIEW', 'View jobs'),
        ('Human Resources', 'HR_JOB_CREATE', 'Create jobs'),
        ('Human Resources', 'HR_JOB_EDIT', 'Edit jobs'),
        ('Human Resources', 'HR_DEPARTMENT_VIEW', 'View departments'),
        ('Human Resources', 'HR_DEPARTMENT_CREATE', 'Create departments'),
        ('Human Resources', 'HR_DEPARTMENT_EDIT', 'Edit departments'),
        ('Human Resources', 'HR_JOBHISTORY_VIEW', 'View job history'),
        ('Human Resources', 'HR_JOBHISTORY_EDIT', 'Edit job history'),
        ('Human Resources', 'HR_EXPORT', 'Export HR records'),

        ('Sales', 'SALE_VIEW', 'View sales'),
        ('Sales', 'SALE_CREATE', 'Create sales'),
        ('Sales', 'SALE_EDIT', 'Edit sales'),
        ('Sales', 'SALE_VOID', 'Void sales'),
        ('Sales', 'SALE_REFUND', 'Process refunds'),
        ('Sales', 'SALE_APPROVE', 'Approve sales'),
        ('Sales', 'SALE_EXPORT', 'Export sales'),

        ('Reports', 'REP_VIEW_SUMMARY', 'View summary reports'),
        ('Reports', 'REP_VIEW_FINANCIAL', 'View financial reports'),
        ('Reports', 'REP_VIEW_AUDIT', 'View audit reports'),
        ('Reports', 'REP_GENERATE', 'Generate reports'),
        ('Reports', 'REP_EXPORT_PDF', 'Export reports as PDF'),
        ('Reports', 'REP_EXPORT_EXCEL', 'Export reports as Excel'),
        ('Reports', 'REP_SCHEDULE', 'Schedule reports')
) AS v(module_name, right_code, description)
JOIN public.module m ON m.module_name = v.module_name
ON CONFLICT (right_code) DO UPDATE
SET
    module_id = EXCLUDED.module_id,
    module_name = EXCLUDED.module_name,
    description = EXCLUDED.description;
