CREATE OR REPLACE VIEW public.sales_line_amounts AS
SELECT
    sale.transno,
    sale.salesdate,
    sale.custno,
    sale.empno,
    detail.prodcode,
    product.description,
    detail.quantity,
    price.effdate AS price_effdate,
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
    SELECT history.effdate, history.unitprice
    FROM public.pricehist AS history
    WHERE history.prodcode = detail.prodcode
      AND history.effdate <= sale.salesdate
      AND NOT history.is_deleted
    ORDER BY history.effdate DESC
    LIMIT 1
) AS price ON TRUE
WHERE NOT sale.is_deleted;

CREATE OR REPLACE VIEW public.sales_totals AS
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
LEFT JOIN public.sales_line_amounts AS line
    ON line.transno = sale.transno
WHERE NOT sale.is_deleted
GROUP BY sale.transno, sale.salesdate, sale.custno, sale.empno;

REVOKE ALL ON TABLE public.sales_line_amounts, public.sales_totals
    FROM PUBLIC, anon, authenticated;

GRANT SELECT ON TABLE public.sales_line_amounts, public.sales_totals
    TO service_role;
