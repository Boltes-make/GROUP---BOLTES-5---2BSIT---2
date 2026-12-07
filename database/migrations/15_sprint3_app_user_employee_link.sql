ALTER TABLE public.app_user
    ADD COLUMN IF NOT EXISTS empno VARCHAR(5);

DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1
        FROM pg_constraint
        WHERE conrelid = 'public.app_user'::regclass
          AND conname = 'app_user_empno_fkey'
    ) THEN
        ALTER TABLE public.app_user
            ADD CONSTRAINT app_user_empno_fkey
            FOREIGN KEY (empno)
            REFERENCES public.employee (empno)
            ON DELETE RESTRICT;
    END IF;
END;
$$;

CREATE UNIQUE INDEX IF NOT EXISTS uq_app_user_empno
    ON public.app_user (empno)
    WHERE empno IS NOT NULL;
