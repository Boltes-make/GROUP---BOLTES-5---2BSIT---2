CREATE OR REPLACE VIEW public.customer_active AS
SELECT *
FROM public.customer
WHERE NOT is_deleted;

CREATE OR REPLACE VIEW public.product_active AS
SELECT *
FROM public.product
WHERE NOT is_deleted;

CREATE INDEX IF NOT EXISTS idx_customer_active_name
    ON public.customer (lower(custname) text_pattern_ops)
    WHERE NOT is_deleted;

CREATE INDEX IF NOT EXISTS idx_product_active_description
    ON public.product (lower(description) text_pattern_ops)
    WHERE NOT is_deleted;
