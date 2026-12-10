CREATE OR REPLACE FUNCTION public.audit_user()
RETURNS text
LANGUAGE sql
STABLE
AS $$
    SELECT LEFT(
        COALESCE(
            NULLIF(current_setting('app.username', true), ''),
            NULLIF(current_setting('request.headers', true)::jsonb ->> 'x-activity-actor', ''),
            session_user::text
        ),
        50
    );
$$;

DROP FUNCTION IF EXISTS public.search_sales(text, integer, integer, boolean);

CREATE FUNCTION public.search_sales(
    p_search text,
    p_limit integer,
    p_offset integer,
    p_is_deleted boolean
)
RETURNS TABLE (
    transaction_no varchar,
    sale_date date,
    customer_no varchar,
    customer_name varchar,
    salesperson_no varchar,
    salesperson_name text,
    deleted_at timestamptz,
    stamp text,
    total_count bigint
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
    SELECT
        sale.transno,
        sale.salesdate,
        sale.custno,
        COALESCE(customer.custname, sale.custno),
        sale.empno,
        COALESCE(NULLIF(BTRIM(CONCAT_WS(' ', employee.firstname, employee.lastname)), ''), sale.empno),
        sale.deleted_at,
        sale.stamp,
        COUNT(*) OVER ()
    FROM public.sales AS sale
    LEFT JOIN public.customer AS customer ON customer.custno = sale.custno
    LEFT JOIN public.employee AS employee ON employee.empno = sale.empno
    WHERE sale.is_deleted = COALESCE(p_is_deleted, false)
        AND (
            NULLIF(BTRIM(p_search), '') IS NULL
            OR POSITION(LOWER(BTRIM(p_search)) IN LOWER(COALESCE(sale.transno, ''))) > 0
            OR POSITION(LOWER(BTRIM(p_search)) IN LOWER(COALESCE(sale.salesdate::text, ''))) > 0
            OR POSITION(LOWER(BTRIM(p_search)) IN LOWER(COALESCE(sale.custno, ''))) > 0
            OR POSITION(LOWER(BTRIM(p_search)) IN LOWER(COALESCE(customer.custname, ''))) > 0
            OR POSITION(LOWER(BTRIM(p_search)) IN LOWER(COALESCE(sale.empno, ''))) > 0
            OR POSITION(LOWER(BTRIM(p_search)) IN LOWER(COALESCE(employee.firstname, '') || ' ' || COALESCE(employee.lastname, ''))) > 0
        )
    ORDER BY sale.salesdate DESC NULLS LAST, sale.transno DESC
    LIMIT GREATEST(COALESCE(p_limit, 25), 1)
    OFFSET GREATEST(COALESCE(p_offset, 0), 0);
$$;

REVOKE ALL ON FUNCTION public.search_sales(text, integer, integer, boolean) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.search_sales(text, integer, integer, boolean) TO service_role;
