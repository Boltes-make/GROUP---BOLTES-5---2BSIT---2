BEGIN;

SET LOCAL app.username = 'S1-DBA-06-test';

DO $test$
DECLARE
    v_empno VARCHAR(5);
    v_old_name VARCHAR(15);
    v_new_name VARCHAR(15);
BEGIN
    IF public.audit_user() <> 'S1-DBA-06-test' THEN
        RAISE EXCEPTION 'audit_user did not return the logged-in application username';
    END IF;

    SELECT empno, lastname
    INTO v_empno, v_old_name
    FROM public.employee
    WHERE NOT is_deleted
    LIMIT 1;

    IF v_empno IS NULL THEN
        RAISE EXCEPTION 'No active employee available for the audit test';
    END IF;

    v_new_name := CASE
        WHEN v_old_name = 'AUDIT_TEST' THEN 'AUDIT_TEST2'
        ELSE 'AUDIT_TEST'
    END;

    UPDATE public.employee
    SET lastname = v_new_name
    WHERE empno = v_empno;

    IF NOT EXISTS (
        SELECT 1
        FROM public.audit_log
        WHERE table_name = 'employee'
          AND action = 'EDIT'
          AND action_by = 'S1-DBA-06-test'
          AND record_key = v_empno
    ) THEN
        RAISE EXCEPTION 'audit_log did not record the application username';
    END IF;

    UPDATE public.employee
    SET lastname = v_old_name
    WHERE empno = v_empno;
END;
$test$;

ROLLBACK;
