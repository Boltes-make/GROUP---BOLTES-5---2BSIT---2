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
