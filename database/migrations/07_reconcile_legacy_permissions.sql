DO $reconcile_legacy_catalogue$
DECLARE
    v_expected_rights INTEGER := 36;
    v_actual_rights INTEGER;
BEGIN
    IF EXISTS (
        SELECT 1
        FROM public.user_permission up
        JOIN public.rights_catalogue rc ON rc.right_id = up.right_id
        WHERE rc.right_code NOT IN (
            'CUST_ADD', 'CUST_EDIT', 'CUST_DELETE',
            'PROD_ADD', 'PROD_EDIT', 'PROD_DELETE',
            'PRICE_ADD', 'PRICE_EDIT', 'PRICE_DELETE',
            'HR_JOB_ADD', 'HR_JOB_EDIT', 'HR_JOB_DELETE',
            'HR_DEPARTMENT_ADD', 'HR_DEPARTMENT_EDIT', 'HR_DEPARTMENT_DELETE',
            'HR_EMPLOYEE_ADD', 'HR_EMPLOYEE_EDIT', 'HR_EMPLOYEE_DELETE',
            'HR_JOBHISTORY_VIEW', 'HR_JOBHISTORY_ADD', 'HR_JOBHISTORY_EDIT', 'HR_JOBHISTORY_DELETE',
            'SALE_ADD', 'SALE_EDIT', 'SALE_DELETE',
            'SALE_DETAIL_VIEW', 'SALE_DETAIL_ADD', 'SALE_DETAIL_EDIT', 'SALE_DETAIL_DELETE',
            'REP_TOP_CUSTOMERS', 'REP_PRODUCT_MASTER_LIST', 'REP_TOP_PRODUCTS',
            'REP_ACTIVE_EMPLOYEES', 'REP_ALL_EMPLOYEES', 'REP_EMPLOYEE_JOB_HISTORY', 'REP_TOP_SALES'
        )
    ) THEN
        RAISE EXCEPTION 'Cannot remove legacy rights while user_permission rows still reference them';
    END IF;

    DELETE FROM public.rights_catalogue
    WHERE right_code NOT IN (
        'CUST_ADD', 'CUST_EDIT', 'CUST_DELETE',
        'PROD_ADD', 'PROD_EDIT', 'PROD_DELETE',
        'PRICE_ADD', 'PRICE_EDIT', 'PRICE_DELETE',
        'HR_JOB_ADD', 'HR_JOB_EDIT', 'HR_JOB_DELETE',
        'HR_DEPARTMENT_ADD', 'HR_DEPARTMENT_EDIT', 'HR_DEPARTMENT_DELETE',
        'HR_EMPLOYEE_ADD', 'HR_EMPLOYEE_EDIT', 'HR_EMPLOYEE_DELETE',
        'HR_JOBHISTORY_VIEW', 'HR_JOBHISTORY_ADD', 'HR_JOBHISTORY_EDIT', 'HR_JOBHISTORY_DELETE',
        'SALE_ADD', 'SALE_EDIT', 'SALE_DELETE',
        'SALE_DETAIL_VIEW', 'SALE_DETAIL_ADD', 'SALE_DETAIL_EDIT', 'SALE_DETAIL_DELETE',
        'REP_TOP_CUSTOMERS', 'REP_PRODUCT_MASTER_LIST', 'REP_TOP_PRODUCTS',
        'REP_ACTIVE_EMPLOYEES', 'REP_ALL_EMPLOYEES', 'REP_EMPLOYEE_JOB_HISTORY', 'REP_TOP_SALES'
    );

    UPDATE public.rights_catalogue rc
    SET module_name = m.module_name
    FROM public.module m
    WHERE m.module_id = rc.module_id
      AND rc.module_name IS DISTINCT FROM m.module_name;

    IF EXISTS (
        SELECT 1
        FROM public.rights_catalogue
        WHERE module_id IS NULL OR module_name IS NULL
    ) THEN
        RAISE EXCEPTION 'Cannot reconcile rights_catalogue: canonical rights require a module';
    END IF;

    ALTER TABLE public.rights_catalogue
        ALTER COLUMN module_id SET NOT NULL,
        ALTER COLUMN module_name SET NOT NULL;

    IF EXISTS (
        SELECT 1
        FROM public.app_user u
        JOIN public.role r ON r.role_id = u.role_id
        WHERE r.role_name NOT IN ('Superadmin', 'Admin', 'User')
    ) THEN
        RAISE EXCEPTION 'Cannot remove legacy roles while app_user rows still reference them';
    END IF;

    DELETE FROM public.role
    WHERE role_name NOT IN ('Superadmin', 'Admin', 'User');

    DELETE FROM public.module
    WHERE module_name NOT IN ('Customer', 'Product', 'Human Resources', 'Sales', 'Reports');

    SELECT count(*) INTO v_actual_rights FROM public.rights_catalogue;
    IF v_actual_rights <> v_expected_rights THEN
        RAISE EXCEPTION 'Expected % rights after reconciliation, found %', v_expected_rights, v_actual_rights;
    END IF;

    IF (SELECT count(*) FROM public.role) <> 3 THEN
        RAISE EXCEPTION 'Expected exactly 3 canonical roles after reconciliation';
    END IF;

    IF (SELECT count(*) FROM public.module) <> 5 THEN
        RAISE EXCEPTION 'Expected exactly 5 canonical modules after reconciliation';
    END IF;
END;
$reconcile_legacy_catalogue$;
