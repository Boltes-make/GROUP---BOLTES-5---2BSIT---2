DO $$
BEGIN
    IF to_regclass('public.sales') IS NULL OR
        to_regclass('public.product') IS NULL OR
        to_regclass('public.pricehist') IS NULL THEN
        RAISE EXCEPTION 'Apply the sales header, product, and price history schema before enabling sale details.';
    END IF;
END
$$;

CREATE TABLE IF NOT EXISTS public.salesdetail (
    transno varchar(8) NOT NULL REFERENCES public.sales(transno),
    prodcode varchar(6) NOT NULL REFERENCES public.product(prodcode),
    quantity numeric(10, 2) NOT NULL CHECK (quantity > 0),
    unitprice numeric(10, 2),
    is_deleted boolean NOT NULL DEFAULT false,
    PRIMARY KEY (transno, prodcode)
);

ALTER TABLE public.product
    ADD COLUMN IF NOT EXISTS is_deleted boolean NOT NULL DEFAULT false;

ALTER TABLE public.pricehist
    ADD COLUMN IF NOT EXISTS is_deleted boolean NOT NULL DEFAULT false;

ALTER TABLE public.salesdetail
    ADD COLUMN IF NOT EXISTS unitprice numeric(10, 2);

ALTER TABLE public.salesdetail
    ADD COLUMN IF NOT EXISTS is_deleted boolean NOT NULL DEFAULT false;

DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1
        FROM pg_constraint
        WHERE conname = 'salesdetail_unitprice_positive_check'
            AND conrelid = 'public.salesdetail'::regclass
    ) THEN
        ALTER TABLE public.salesdetail
            ADD CONSTRAINT salesdetail_unitprice_positive_check
            CHECK (unitprice IS NULL OR unitprice > 0) NOT VALID;
    END IF;
END
$$;

UPDATE public.salesdetail AS detail
SET unitprice = (
    SELECT history.unitprice
    FROM public.pricehist AS history
    JOIN public.sales AS sale ON sale.transno = detail.transno
    WHERE history.prodcode = detail.prodcode
        AND history.effdate <= sale.salesdate
        AND NOT history.is_deleted
    ORDER BY history.effdate DESC
    LIMIT 1
)
WHERE detail.unitprice IS NULL;

CREATE INDEX IF NOT EXISTS salesdetail_active_transaction_idx
    ON public.salesdetail (transno, prodcode)
    WHERE NOT is_deleted;

CREATE INDEX IF NOT EXISTS pricehist_active_product_date_idx
    ON public.pricehist (prodcode, effdate DESC)
    WHERE NOT is_deleted;

ALTER TABLE public.salesdetail ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.salesdetail FROM PUBLIC, anon, authenticated;
GRANT ALL ON TABLE public.salesdetail TO service_role;
