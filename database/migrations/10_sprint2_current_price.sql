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
