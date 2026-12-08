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
        SELECT 1
        FROM public.customer AS customer
        WHERE customer.custno = p_customer_no
            AND NOT customer.is_deleted
    ) THEN
        RAISE EXCEPTION 'Select an active customer.' USING ERRCODE = 'P0001';
    END IF;
    IF NOT EXISTS (
        SELECT 1
        FROM public.employee AS employee
        WHERE employee.empno = p_salesperson_no
            AND NOT employee.is_deleted
            AND employee.sepdate IS NULL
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

REVOKE ALL ON FUNCTION public.create_sale_header(date, varchar, varchar) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.create_sale_header(date, varchar, varchar) TO service_role;
