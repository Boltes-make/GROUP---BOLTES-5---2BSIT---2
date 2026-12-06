CREATE OR REPLACE FUNCTION public.audit_user() RETURNS TEXT
LANGUAGE sql
STABLE
AS $function$
    SELECT COALESCE(
        NULLIF(current_setting('app.username', true), ''),
        session_user::text
    )
$function$;

CREATE OR REPLACE FUNCTION public.audit_stamp(p_action TEXT) RETURNS TEXT
LANGUAGE sql
STABLE
AS $function$
    SELECT p_action || ' ' || public.audit_user() || ' ' ||
           to_char(now() AT TIME ZONE 'Asia/Manila', 'YYYY-MM-DD HH12:MI AM')
$function$;

CREATE INDEX IF NOT EXISTS idx_audit_log_table_name
    ON public.audit_log(table_name);

CREATE INDEX IF NOT EXISTS idx_audit_log_action
    ON public.audit_log(action);

