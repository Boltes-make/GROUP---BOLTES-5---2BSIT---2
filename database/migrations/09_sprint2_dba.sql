CREATE OR REPLACE VIEW public.customer_active AS
SELECT *
FROM public.customer
WHERE NOT is_deleted;

CREATE OR REPLACE VIEW public.product_active AS
SELECT *
FROM public.product
WHERE NOT is_deleted;

ALTER TABLE public.customer
    DROP CONSTRAINT IF EXISTS pay_ck,
    DROP CONSTRAINT IF EXISTS customer_payterm_check,
    ADD CONSTRAINT customer_payterm_check
        CHECK (payterm IN ('COD', '30D', '45D'));

ALTER TABLE public.product
    DROP CONSTRAINT IF EXISTS unit_ck,
    DROP CONSTRAINT IF EXISTS product_unit_check,
    ADD CONSTRAINT product_unit_check
        CHECK (unit IN ('pc', 'ea', 'mtr', 'pkg', 'ltr'));

CREATE INDEX IF NOT EXISTS idx_customer_active_name
    ON public.customer (lower(custname) text_pattern_ops)
    WHERE NOT is_deleted;

CREATE INDEX IF NOT EXISTS idx_product_active_description
    ON public.product (lower(description) text_pattern_ops)
    WHERE NOT is_deleted;

CREATE INDEX IF NOT EXISTS idx_pricehist_active_product_effdate
    ON public.pricehist (prodcode, effdate DESC)
    WHERE NOT is_deleted;

CREATE OR REPLACE FUNCTION public.get_current_price_as_of(
    p_prodcode VARCHAR(6),
    p_as_of_date DATE
)
RETURNS TABLE (prodcode VARCHAR(6), effdate DATE, unitprice NUMERIC(10, 2))
LANGUAGE sql
STABLE
AS $$
    SELECT history.prodcode, history.effdate, history.unitprice
    FROM public.pricehist AS history
    WHERE history.prodcode = p_prodcode
      AND history.effdate <= p_as_of_date
      AND NOT history.is_deleted
    ORDER BY history.effdate DESC
    LIMIT 1;
$$;
