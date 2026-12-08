DO $$
DECLARE
    v_employee public.employee.empno%TYPE;
    v_department public.department.deptcode%TYPE;
    v_job public.job.jobcode%TYPE;
BEGIN
    SELECT employee_row.empno
    INTO v_employee
    FROM public.employee AS employee_row
    WHERE NOT employee_row.is_deleted
      AND (
          EXISTS (
              SELECT 1
              FROM public.jobhistory AS history_row
              WHERE history_row.empno = employee_row.empno
                AND NOT history_row.is_deleted
          )
          OR EXISTS (
              SELECT 1
              FROM public.sales AS sales_row
              WHERE sales_row.empno = employee_row.empno
                AND NOT sales_row.is_deleted
          )
      )
    LIMIT 1;

    IF v_employee IS NULL THEN
        RAISE EXCEPTION 'Task 4 requires an active employee with an active job-history or sales record.';
    END IF;

    BEGIN
        UPDATE public.employee
        SET is_deleted = TRUE
        WHERE empno = v_employee;
        RAISE EXCEPTION 'Task 4 failed: employee with an active child record was soft-deleted.';
    EXCEPTION
        WHEN OTHERS THEN
            IF SQLERRM NOT LIKE 'Cannot delete employee row:%' THEN
                RAISE;
            END IF;
    END;

    SELECT department_row.deptcode
    INTO v_department
    FROM public.department AS department_row
    WHERE NOT department_row.is_deleted
      AND EXISTS (
          SELECT 1
          FROM public.jobhistory AS history_row
          WHERE history_row.deptcode = department_row.deptcode
            AND NOT history_row.is_deleted
      )
    LIMIT 1;

    IF v_department IS NULL THEN
        RAISE EXCEPTION 'Task 4 requires an active department with active job history.';
    END IF;

    BEGIN
        UPDATE public.department
        SET is_deleted = TRUE
        WHERE deptcode = v_department;
        RAISE EXCEPTION 'Task 4 failed: department with active job history was soft-deleted.';
    EXCEPTION
        WHEN OTHERS THEN
            IF SQLERRM NOT LIKE 'Cannot delete department row:%' THEN
                RAISE;
            END IF;
    END;

    SELECT job_row.jobcode
    INTO v_job
    FROM public.job AS job_row
    WHERE NOT job_row.is_deleted
      AND EXISTS (
          SELECT 1
          FROM public.jobhistory AS history_row
          WHERE history_row.jobcode = job_row.jobcode
            AND NOT history_row.is_deleted
      )
    LIMIT 1;

    IF v_job IS NULL THEN
        RAISE EXCEPTION 'Task 4 requires an active job with active job history.';
    END IF;

    BEGIN
        UPDATE public.job
        SET is_deleted = TRUE
        WHERE jobcode = v_job;
        RAISE EXCEPTION 'Task 4 failed: job with active job history was soft-deleted.';
    EXCEPTION
        WHEN OTHERS THEN
            IF SQLERRM NOT LIKE 'Cannot delete job row:%' THEN
                RAISE;
            END IF;
    END;
END;
$$;
