DO $$
DECLARE
    v_customer public.customer.custno%TYPE;
    v_product public.product.prodcode%TYPE;
BEGIN
    SELECT customer_row.custno
    INTO v_customer
    FROM public.customer AS customer_row
    WHERE NOT customer_row.is_deleted
      AND EXISTS (
          SELECT 1
          FROM public.sales AS sales_row
          WHERE sales_row.custno = customer_row.custno
            AND NOT sales_row.is_deleted
      )
    LIMIT 1;

    IF v_customer IS NULL THEN
        RAISE EXCEPTION 'Task 4 requires an active customer with an active sales record.';
    END IF;

    BEGIN
        UPDATE public.customer
        SET is_deleted = TRUE
        WHERE custno = v_customer;
        RAISE EXCEPTION 'Task 4 failed: customer with an active sales record was soft-deleted.';
    EXCEPTION
        WHEN OTHERS THEN
            IF SQLERRM NOT LIKE 'Cannot delete customer row:%' THEN
                RAISE;
            END IF;
    END;

    SELECT product_row.prodcode
    INTO v_product
    FROM public.product AS product_row
    WHERE NOT product_row.is_deleted
      AND (
          EXISTS (
              SELECT 1
              FROM public.salesdetail AS detail_row
              WHERE detail_row.prodcode = product_row.prodcode
                AND NOT detail_row.is_deleted
          )
          OR EXISTS (
              SELECT 1
              FROM public.pricehist AS price_row
              WHERE price_row.prodcode = product_row.prodcode
                AND NOT price_row.is_deleted
          )
      )
    LIMIT 1;

    IF v_product IS NULL THEN
        RAISE EXCEPTION 'Task 4 requires an active product with an active sales detail or price-history record.';
    END IF;

    BEGIN
        UPDATE public.product
        SET is_deleted = TRUE
        WHERE prodcode = v_product;
        RAISE EXCEPTION 'Task 4 failed: product with an active child record was soft-deleted.';
    EXCEPTION
        WHEN OTHERS THEN
            IF SQLERRM NOT LIKE 'Cannot delete product row:%' THEN
                RAISE;
            END IF;
    END;
END;
$$;
