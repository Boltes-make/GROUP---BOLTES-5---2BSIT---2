CREATE INDEX IF NOT EXISTS idx_jobhistory_active_deptcode
    ON public.jobhistory (deptcode)
    WHERE NOT is_deleted;

CREATE INDEX IF NOT EXISTS idx_jobhistory_active_jobcode
    ON public.jobhistory (jobcode)
    WHERE NOT is_deleted;

CREATE INDEX IF NOT EXISTS idx_sales_active_empno
    ON public.sales (empno)
    WHERE NOT is_deleted;
