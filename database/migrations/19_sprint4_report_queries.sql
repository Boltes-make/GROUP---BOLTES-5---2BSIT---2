CREATE OR REPLACE VIEW public.report_product_master_list AS
SELECT
    product.prodcode,
    product.description,
    product.unit,
    current_price.effdate AS price_effdate,
    current_price.unitprice
FROM public.product AS product
LEFT JOIN LATERAL (
    SELECT history.effdate, history.unitprice
    FROM public.pricehist AS history
    WHERE history.prodcode = product.prodcode
      AND history.effdate <= CURRENT_DATE
      AND NOT history.is_deleted
    ORDER BY history.effdate DESC
    LIMIT 1
) AS current_price ON TRUE
WHERE NOT product.is_deleted;

CREATE OR REPLACE VIEW public.report_active_employees AS
SELECT employee.*
FROM public.employee AS employee
WHERE employee.status = 'Active'
  AND NOT employee.is_deleted
  AND (employee.sepdate IS NULL OR employee.sepdate >= CURRENT_DATE);

CREATE OR REPLACE VIEW public.report_all_employees AS
SELECT
    employee.*,
    (
        employee.status = 'Active'
        AND NOT employee.is_deleted
        AND (employee.sepdate IS NULL OR employee.sepdate >= CURRENT_DATE)
    ) AS is_currently_active
FROM public.employee AS employee;

CREATE OR REPLACE VIEW public.report_employee_job_history AS
SELECT
    employee.empno,
    employee.firstname,
    employee.lastname,
    history.effdate,
    history.jobcode,
    job.jobdesc,
    history.deptcode,
    department.deptname,
    history.salary
FROM public.employee AS employee
JOIN public.jobhistory AS history
    ON history.empno = employee.empno
   AND NOT history.is_deleted
LEFT JOIN public.job AS job
    ON job.jobcode = history.jobcode
   AND NOT job.is_deleted
LEFT JOIN public.department AS department
    ON department.deptcode = history.deptcode
   AND NOT department.is_deleted
WHERE NOT employee.is_deleted;

CREATE OR REPLACE VIEW public.report_sales_line_amounts AS
SELECT
    sale.transno,
    sale.salesdate,
    sale.custno,
    sale.empno,
    detail.prodcode,
    detail.quantity,
    price.unitprice,
    (detail.quantity * price.unitprice)::NUMERIC(12, 2) AS line_amount
FROM public.sales AS sale
JOIN public.salesdetail AS detail
    ON detail.transno = sale.transno
   AND NOT detail.is_deleted
JOIN public.product AS product
    ON product.prodcode = detail.prodcode
   AND NOT product.is_deleted
LEFT JOIN LATERAL (
    SELECT history.unitprice
    FROM public.pricehist AS history
    WHERE history.prodcode = detail.prodcode
      AND history.effdate <= sale.salesdate
      AND NOT history.is_deleted
    ORDER BY history.effdate DESC
    LIMIT 1
) AS price ON TRUE
WHERE NOT sale.is_deleted;

CREATE OR REPLACE VIEW public.report_sales_totals AS
SELECT
    sale.transno,
    sale.salesdate,
    sale.custno,
    sale.empno,
    COUNT(line.transno)::BIGINT AS line_count,
    COUNT(*) FILTER (
        WHERE line.transno IS NOT NULL
          AND line.line_amount IS NULL
    )::BIGINT AS unpriced_line_count,
    CASE
        WHEN COUNT(line.transno) = COUNT(line.line_amount)
            THEN COALESCE(SUM(line.line_amount), 0)::NUMERIC(12, 2)
        ELSE NULL
    END AS sales_total
FROM public.sales AS sale
LEFT JOIN public.report_sales_line_amounts AS line
    ON line.transno = sale.transno
WHERE NOT sale.is_deleted
GROUP BY sale.transno, sale.salesdate, sale.custno, sale.empno;

CREATE OR REPLACE FUNCTION public.assert_report_parameters(
    p_start_date DATE,
    p_end_date DATE,
    p_top_n INTEGER
)
RETURNS VOID
LANGUAGE plpgsql
IMMUTABLE
AS $$
BEGIN
    IF p_start_date IS NULL OR p_end_date IS NULL THEN
        RAISE EXCEPTION 'Report start and end dates are required.';
    END IF;
    IF p_start_date > p_end_date THEN
        RAISE EXCEPTION 'Report start date must not be after end date.';
    END IF;
    IF p_top_n IS NULL OR p_top_n < 1 THEN
        RAISE EXCEPTION 'Top N must be a positive integer.';
    END IF;
END;
$$;

CREATE OR REPLACE FUNCTION public.report_top_customers(
    p_start_date DATE,
    p_end_date DATE,
    p_top_n INTEGER
)
RETURNS TABLE (
    custno VARCHAR(5),
    custname TEXT,
    sales_count BIGINT,
    unpriced_sales_count BIGINT,
    total_sales NUMERIC(12, 2)
)
LANGUAGE plpgsql
STABLE
AS $$
BEGIN
    PERFORM public.assert_report_parameters(p_start_date, p_end_date, p_top_n);
    RETURN QUERY
    SELECT
        customer.custno,
        customer.custname::TEXT,
        COUNT(total.transno)::BIGINT,
        COUNT(*) FILTER (WHERE total.sales_total IS NULL)::BIGINT,
        CASE
            WHEN COUNT(total.transno) = COUNT(total.sales_total)
                THEN COALESCE(SUM(total.sales_total), 0)::NUMERIC(12, 2)
            ELSE NULL
        END
    FROM public.report_sales_totals AS total
    JOIN public.customer AS customer
        ON customer.custno = total.custno
    WHERE total.salesdate >= p_start_date
      AND total.salesdate <= p_end_date
      AND NOT customer.is_deleted
    GROUP BY customer.custno, customer.custname
    ORDER BY
        CASE
            WHEN COUNT(total.transno) = COUNT(total.sales_total)
                THEN COALESCE(SUM(total.sales_total), 0)
            ELSE NULL
        END DESC NULLS LAST,
        customer.custno
    LIMIT p_top_n;
END;
$$;

CREATE OR REPLACE FUNCTION public.report_top_products(
    p_start_date DATE,
    p_end_date DATE,
    p_top_n INTEGER
)
RETURNS TABLE (
    prodcode VARCHAR(6),
    description TEXT,
    sales_count BIGINT,
    unpriced_line_count BIGINT,
    total_sales NUMERIC(12, 2)
)
LANGUAGE plpgsql
STABLE
AS $$
BEGIN
    PERFORM public.assert_report_parameters(p_start_date, p_end_date, p_top_n);
    RETURN QUERY
    SELECT
        product.prodcode,
        product.description::TEXT,
        COUNT(DISTINCT line.transno)::BIGINT,
        COUNT(*) FILTER (WHERE line.line_amount IS NULL)::BIGINT,
        CASE
            WHEN COUNT(*) = COUNT(line.line_amount)
                THEN COALESCE(SUM(line.line_amount), 0)::NUMERIC(12, 2)
            ELSE NULL
        END
    FROM public.report_sales_line_amounts AS line
    JOIN public.product AS product
        ON product.prodcode = line.prodcode
       AND NOT product.is_deleted
    WHERE line.salesdate >= p_start_date
      AND line.salesdate <= p_end_date
    GROUP BY product.prodcode, product.description
    ORDER BY
        CASE
            WHEN COUNT(*) = COUNT(line.line_amount)
                THEN COALESCE(SUM(line.line_amount), 0)
            ELSE NULL
        END DESC NULLS LAST,
        product.prodcode
    LIMIT p_top_n;
END;
$$;

CREATE OR REPLACE FUNCTION public.report_top_sales(
    p_start_date DATE,
    p_end_date DATE,
    p_top_n INTEGER
)
RETURNS TABLE (
    transno VARCHAR(8),
    salesdate DATE,
    custno VARCHAR(5),
    custname TEXT,
    empno VARCHAR(5),
    employee_name TEXT,
    sales_total NUMERIC(12, 2),
    unpriced_line_count BIGINT
)
LANGUAGE plpgsql
STABLE
AS $$
BEGIN
    PERFORM public.assert_report_parameters(p_start_date, p_end_date, p_top_n);
    RETURN QUERY
    SELECT
        total.transno,
        total.salesdate,
        total.custno,
        customer.custname::TEXT,
        total.empno,
        concat_ws(' ', employee.firstname, employee.lastname)::TEXT,
        total.sales_total,
        total.unpriced_line_count
    FROM public.report_sales_totals AS total
    LEFT JOIN public.customer AS customer
        ON customer.custno = total.custno
    LEFT JOIN public.employee AS employee
        ON employee.empno = total.empno
    WHERE total.salesdate >= p_start_date
      AND total.salesdate <= p_end_date
    ORDER BY total.sales_total DESC NULLS LAST, total.transno
    LIMIT p_top_n;
END;
$$;

REVOKE ALL ON TABLE
    public.report_product_master_list,
    public.report_active_employees,
    public.report_all_employees,
    public.report_employee_job_history,
    public.report_sales_line_amounts,
    public.report_sales_totals
FROM PUBLIC, anon, authenticated;

GRANT SELECT ON TABLE
    public.report_product_master_list,
    public.report_active_employees,
    public.report_all_employees,
    public.report_employee_job_history,
    public.report_sales_line_amounts,
    public.report_sales_totals
TO service_role;

REVOKE ALL ON FUNCTION
    public.assert_report_parameters(DATE, DATE, INTEGER),
    public.report_top_customers(DATE, DATE, INTEGER),
    public.report_top_products(DATE, DATE, INTEGER),
    public.report_top_sales(DATE, DATE, INTEGER)
FROM PUBLIC, anon, authenticated;

GRANT EXECUTE ON FUNCTION
    public.assert_report_parameters(DATE, DATE, INTEGER),
    public.report_top_customers(DATE, DATE, INTEGER),
    public.report_top_products(DATE, DATE, INTEGER),
    public.report_top_sales(DATE, DATE, INTEGER)
TO service_role;

GRANT SELECT (custno, custname, is_deleted)
    ON TABLE public.customer TO service_role;
GRANT SELECT (prodcode, description, is_deleted)
    ON TABLE public.product TO service_role;
GRANT SELECT (empno, firstname, lastname)
    ON TABLE public.employee TO service_role;
