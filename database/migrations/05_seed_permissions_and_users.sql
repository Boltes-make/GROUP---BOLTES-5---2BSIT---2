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
        ('Customer', 'CUST_ADD', 'Add Customer'),
        ('Customer', 'CUST_EDIT', 'Edit Customer'),
        ('Customer', 'CUST_DELETE', 'Delete Customer'),

        ('Product', 'PROD_ADD', 'Add Product'),
        ('Product', 'PROD_EDIT', 'Edit Product'),
        ('Product', 'PROD_DELETE', 'Delete Product'),
        ('Product', 'PRICE_ADD', 'Add Price'),
        ('Product', 'PRICE_EDIT', 'Edit Price'),
        ('Product', 'PRICE_DELETE', 'Delete Price'),

        ('Human Resources', 'HR_JOB_ADD', 'Add Job'),
        ('Human Resources', 'HR_JOB_EDIT', 'Edit Job'),
        ('Human Resources', 'HR_JOB_DELETE', 'Delete Job'),
        ('Human Resources', 'HR_DEPARTMENT_ADD', 'Add Department'),
        ('Human Resources', 'HR_DEPARTMENT_EDIT', 'Edit Department'),
        ('Human Resources', 'HR_DEPARTMENT_DELETE', 'Delete Department'),
        ('Human Resources', 'HR_EMPLOYEE_ADD', 'Add Employee'),
        ('Human Resources', 'HR_EMPLOYEE_EDIT', 'Edit Employee'),
        ('Human Resources', 'HR_EMPLOYEE_DELETE', 'Delete Employee'),
        ('Human Resources', 'HR_JOBHISTORY_VIEW', 'View Job History'),
        ('Human Resources', 'HR_JOBHISTORY_ADD', 'Add Job History'),
        ('Human Resources', 'HR_JOBHISTORY_EDIT', 'Edit Job History'),
        ('Human Resources', 'HR_JOBHISTORY_DELETE', 'Delete Job History'),

        ('Sales', 'SALE_ADD', 'Add Sale'),
        ('Sales', 'SALE_EDIT', 'Edit Sale'),
        ('Sales', 'SALE_DELETE', 'Delete Sale'),
        ('Sales', 'SALE_DETAIL_VIEW', 'View Sale Detail'),
        ('Sales', 'SALE_DETAIL_ADD', 'Add Sale Detail'),
        ('Sales', 'SALE_DETAIL_EDIT', 'Edit Sale Detail'),
        ('Sales', 'SALE_DETAIL_DELETE', 'Delete Sale Detail'),

        ('Reports', 'REP_TOP_CUSTOMERS', 'Top Customers'),
        ('Reports', 'REP_PRODUCT_MASTER_LIST', 'Product Master List'),
        ('Reports', 'REP_TOP_PRODUCTS', 'Top Products'),
        ('Reports', 'REP_ACTIVE_EMPLOYEES', 'Active Employees'),
        ('Reports', 'REP_ALL_EMPLOYEES', 'All Employees'),
        ('Reports', 'REP_EMPLOYEE_JOB_HISTORY', 'Employee Job History'),
        ('Reports', 'REP_TOP_SALES', 'Top Sales')
) AS v(module_name, right_code, description)
JOIN public.module m ON m.module_name = v.module_name
ON CONFLICT (right_code) DO UPDATE
SET
    module_id = EXCLUDED.module_id,
    module_name = EXCLUDED.module_name,
    description = EXCLUDED.description;
