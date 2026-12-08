DO $$
BEGIN
    IF EXISTS (
        SELECT 1
        FROM public.jobhistory
        WHERE NOT is_deleted
        GROUP BY empno, effdate
        HAVING COUNT(*) > 1
    ) THEN
        RAISE EXCEPTION
            'Cannot enforce job-history effective dates: resolve duplicate active dates for each employee first.';
    END IF;
END;
$$;

CREATE UNIQUE INDEX IF NOT EXISTS uq_jobhistory_active_empno_effdate
    ON public.jobhistory (empno, effdate)
    WHERE NOT is_deleted;
