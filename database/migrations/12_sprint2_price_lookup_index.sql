CREATE INDEX IF NOT EXISTS idx_pricehist_active_product_effdate
    ON public.pricehist (prodcode, effdate DESC)
    WHERE NOT is_deleted;
