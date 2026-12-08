EXPLAIN (ANALYZE, BUFFERS)
SELECT custno, custname
FROM public.customer_active
WHERE lower(custname) LIKE lower('gl') || '%';

EXPLAIN (ANALYZE, BUFFERS)
SELECT prodcode, description
FROM public.product_active
WHERE lower(description) LIKE lower('micro') || '%';

EXPLAIN (ANALYZE, BUFFERS)
SELECT prodcode, effdate, unitprice
FROM public.pricehist
WHERE prodcode = 'S2P001'
  AND effdate <= DATE '2025-03-01'
  AND NOT is_deleted
ORDER BY effdate DESC
LIMIT 1;
