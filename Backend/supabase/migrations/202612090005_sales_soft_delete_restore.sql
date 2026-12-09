ALTER TABLE public.sales
    ADD COLUMN IF NOT EXISTS deleted_at timestamptz;

ALTER TABLE public.salesdetail
    ADD COLUMN IF NOT EXISTS deleted_at timestamptz;

CREATE INDEX IF NOT EXISTS sales_archived_date_transno_idx
    ON public.sales (salesdate DESC, transno DESC)
    WHERE is_deleted;

DROP FUNCTION IF EXISTS public.search_sales(text, integer, integer);

CREATE OR REPLACE FUNCTION public.search_sales(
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

CREATE OR REPLACE FUNCTION public.set_sale_deleted(
    p_transno varchar,
    p_is_deleted boolean
)
RETURNS TABLE (
    transaction_no varchar,
    deleted_at timestamptz
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $$
DECLARE
    v_is_deleted boolean;
    v_deleted_at timestamptz;
BEGIN
    IF p_transno IS NULL OR p_transno !~ '^TR[0-9]{6}$' OR p_is_deleted IS NULL THEN
        RAISE EXCEPTION 'Provide a valid transaction number and archive status.' USING ERRCODE = '22023';
    END IF;

    SELECT sale.is_deleted
    INTO v_is_deleted
    FROM public.sales AS sale
    WHERE sale.transno = p_transno
    FOR UPDATE;

    IF NOT FOUND OR v_is_deleted = p_is_deleted THEN
        RAISE EXCEPTION 'Sale not found.' USING ERRCODE = 'P0002';
    END IF;

    IF p_is_deleted AND EXISTS (
        SELECT 1
        FROM public.payment AS payment
        WHERE payment.transno = p_transno
    ) THEN
        RAISE EXCEPTION 'Sales with recorded payments cannot be archived.' USING ERRCODE = 'P0001';
    END IF;

    UPDATE public.sales AS sale
    SET is_deleted = p_is_deleted,
        deleted_at = CASE WHEN p_is_deleted THEN clock_timestamp() ELSE NULL END
    WHERE sale.transno = p_transno
    RETURNING sale.deleted_at INTO v_deleted_at;

    RETURN QUERY SELECT p_transno, v_deleted_at;
END;
$$;

REVOKE ALL ON FUNCTION public.search_sales(text, integer, integer, boolean) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.set_sale_deleted(varchar, boolean) FROM PUBLIC, anon, authenticated;

GRANT EXECUTE ON FUNCTION public.search_sales(text, integer, integer, boolean) TO service_role;
GRANT EXECUTE ON FUNCTION public.set_sale_deleted(varchar, boolean) TO service_role;
