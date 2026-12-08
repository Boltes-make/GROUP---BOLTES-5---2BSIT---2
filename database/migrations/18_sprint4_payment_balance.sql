CREATE OR REPLACE VIEW public.payment_balance AS
WITH active_sale_lines AS (
    SELECT
        sale.transno,
        detail.quantity * price.unitprice AS line_amount
    FROM public.sales AS sale
    JOIN public.salesdetail AS detail
        ON detail.transno = sale.transno
       AND NOT detail.is_deleted
    LEFT JOIN LATERAL (
        SELECT history.unitprice
        FROM public.pricehist AS history
        WHERE history.prodcode = detail.prodcode
          AND history.effdate <= sale.salesdate
          AND NOT history.is_deleted
        ORDER BY history.effdate DESC
        LIMIT 1
    ) AS price ON TRUE
    WHERE NOT sale.is_deleted
),
sale_totals AS (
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
    LEFT JOIN active_sale_lines AS line
        ON line.transno = sale.transno
    WHERE NOT sale.is_deleted
    GROUP BY sale.transno, sale.salesdate, sale.custno, sale.empno
),
payment_totals AS (
    SELECT
        payment.transno,
        COUNT(*)::BIGINT AS payment_count,
        COUNT(payment.amount)::BIGINT AS amount_count,
        CASE
            WHEN COUNT(*) = COUNT(payment.amount)
                THEN COALESCE(SUM(payment.amount), 0)::NUMERIC(12, 2)
            ELSE NULL
        END AS amount_paid
    FROM public.payment AS payment
    WHERE NOT payment.is_deleted
    GROUP BY payment.transno
)
SELECT
    sale.transno,
    sale.salesdate,
    sale.custno,
    sale.empno,
    sale.line_count,
    sale.unpriced_line_count,
    sale.sales_total,
    COALESCE(payment.payment_count, 0)::BIGINT AS payment_count,
    COALESCE(payment.payment_count, 0) - COALESCE(payment.amount_count, 0)
        AS missing_payment_amount_count,
    COALESCE(payment.amount_paid, 0)::NUMERIC(12, 2) AS amount_paid,
    CASE
        WHEN sale.sales_total IS NULL
          OR COALESCE(payment.amount_count, 0) < COALESCE(payment.payment_count, 0)
            THEN NULL
        ELSE sale.sales_total - COALESCE(payment.amount_paid, 0)
    END::NUMERIC(12, 2) AS balance_due,
    CASE
        WHEN sale.sales_total IS NULL THEN 'unpriced_sale'
        WHEN COALESCE(payment.amount_count, 0) < COALESCE(payment.payment_count, 0)
            THEN 'incomplete_payments'
        WHEN COALESCE(payment.amount_paid, 0) = 0
         AND sale.sales_total > 0 THEN 'unpaid'
        WHEN COALESCE(payment.amount_paid, 0) < sale.sales_total THEN 'partial'
        WHEN COALESCE(payment.amount_paid, 0) = sale.sales_total THEN 'paid'
        ELSE 'overpaid'
    END AS payment_status
FROM sale_totals AS sale
LEFT JOIN payment_totals AS payment
    ON payment.transno = sale.transno;

REVOKE ALL ON TABLE public.payment_balance
    FROM PUBLIC, anon, authenticated;

GRANT SELECT ON TABLE public.payment_balance
    TO service_role;
