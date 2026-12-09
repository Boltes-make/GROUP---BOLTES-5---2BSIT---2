DO $$
BEGIN
    IF to_regclass('public.customer') IS NULL OR to_regclass('public.employee') IS NULL THEN
        RAISE EXCEPTION 'The legacy customer and employee tables must exist before enabling sales.';
    END IF;
END
$$;

CREATE TABLE IF NOT EXISTS public.sales (
    transno varchar(8) PRIMARY KEY,
    salesdate date NOT NULL DEFAULT current_date,
    custno varchar(5) NOT NULL REFERENCES public.customer(custno),
    empno varchar(5) NOT NULL REFERENCES public.employee(empno),
    is_deleted boolean NOT NULL DEFAULT false
);

ALTER TABLE public.customer
    ADD COLUMN IF NOT EXISTS is_deleted boolean NOT NULL DEFAULT false;

ALTER TABLE public.employee
    ADD COLUMN IF NOT EXISTS is_deleted boolean NOT NULL DEFAULT false;

ALTER TABLE public.sales
    ADD COLUMN IF NOT EXISTS is_deleted boolean NOT NULL DEFAULT false;

ALTER TABLE public.sales ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.sales FROM PUBLIC, anon, authenticated;
GRANT ALL ON TABLE public.sales TO service_role;

CREATE INDEX IF NOT EXISTS sales_active_date_transno_idx
    ON public.sales (salesdate DESC, transno DESC)
    WHERE NOT is_deleted;

CREATE SEQUENCE IF NOT EXISTS public.sales_transaction_number_seq
    AS bigint
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

DO $$
DECLARE
    v_max_number bigint;
    v_last_number bigint;
    v_is_called boolean;
BEGIN
    SELECT COALESCE(MAX(substring(transno FROM 3)::bigint), 0)
    INTO v_max_number
    FROM public.sales
    WHERE transno ~ '^TR[0-9]{6}$';

    SELECT last_value, is_called
    INTO v_last_number, v_is_called
    FROM public.sales_transaction_number_seq;

    IF v_max_number > v_last_number OR (v_max_number > 0 AND NOT v_is_called) THEN
        PERFORM setval('public.sales_transaction_number_seq', v_max_number, true);
    END IF;
END
$$;

CREATE OR REPLACE FUNCTION public.search_sales(
    p_search text,
    p_limit integer,
    p_offset integer
)
RETURNS TABLE (
    transaction_no varchar,
    sale_date date,
    customer_no varchar,
    customer_name varchar,
    salesperson_no varchar,
    salesperson_name text,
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
        COUNT(*) OVER ()
    FROM public.sales AS sale
    LEFT JOIN public.customer AS customer ON customer.custno = sale.custno
    LEFT JOIN public.employee AS employee ON employee.empno = sale.empno
    WHERE NOT sale.is_deleted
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

CREATE OR REPLACE FUNCTION public.get_sales_header_options()
RETURNS jsonb
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
    SELECT jsonb_build_object(
        'customers',
        COALESCE((
            SELECT jsonb_agg(
                jsonb_build_object('customerNo', customer.custno, 'name', COALESCE(customer.custname, customer.custno))
                ORDER BY customer.custname, customer.custno
            )
            FROM public.customer AS customer
            WHERE NOT customer.is_deleted
        ), '[]'::jsonb),
        'salespeople',
        COALESCE((
            SELECT jsonb_agg(
                jsonb_build_object(
                    'employeeNo', employee.empno,
                    'name', COALESCE(NULLIF(BTRIM(CONCAT_WS(' ', employee.firstname, employee.lastname)), ''), employee.empno)
                )
                ORDER BY employee.lastname, employee.firstname, employee.empno
            )
            FROM public.employee AS employee
            WHERE NOT employee.is_deleted
                AND employee.sepdate IS NULL
        ), '[]'::jsonb)
    );
$$;

CREATE OR REPLACE FUNCTION public.create_sale_header(
    p_sales_date date,
    p_customer_no varchar(5),
    p_salesperson_no varchar(5)
)
RETURNS TABLE (
    transno varchar,
    salesdate date,
    custno varchar,
    empno varchar
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
    v_number bigint;
BEGIN
    IF p_sales_date IS NULL THEN
        RAISE EXCEPTION 'Choose a valid sale date.' USING ERRCODE = 'P0001';
    END IF;
    IF NOT EXISTS (
        SELECT 1 FROM public.customer
        WHERE custno = p_customer_no AND NOT is_deleted
    ) THEN
        RAISE EXCEPTION 'Select an active customer.' USING ERRCODE = 'P0001';
    END IF;
    IF NOT EXISTS (
        SELECT 1 FROM public.employee
        WHERE empno = p_salesperson_no AND NOT is_deleted AND sepdate IS NULL
    ) THEN
        RAISE EXCEPTION 'Select an active salesperson.' USING ERRCODE = 'P0001';
    END IF;

    v_number := nextval('public.sales_transaction_number_seq');
    IF v_number > 999999 THEN
        RAISE EXCEPTION 'No sales transaction numbers remain.' USING ERRCODE = '22003';
    END IF;

    RETURN QUERY
    INSERT INTO public.sales AS sale (transno, salesdate, custno, empno)
    VALUES ('TR' || LPAD(v_number::text, 6, '0'), p_sales_date, p_customer_no, p_salesperson_no)
    RETURNING sale.transno, sale.salesdate, sale.custno, sale.empno;
END;
$$;

REVOKE ALL ON FUNCTION public.search_sales(text, integer, integer) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.get_sales_header_options() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.create_sale_header(date, varchar, varchar) FROM PUBLIC, anon, authenticated;

GRANT EXECUTE ON FUNCTION public.search_sales(text, integer, integer) TO service_role;
GRANT EXECUTE ON FUNCTION public.get_sales_header_options() TO service_role;
GRANT EXECUTE ON FUNCTION public.create_sale_header(date, varchar, varchar) TO service_role;
