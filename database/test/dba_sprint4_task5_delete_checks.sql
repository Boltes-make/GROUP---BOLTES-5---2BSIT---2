BEGIN;

DO $$
DECLARE
    v_customer public.customer.custno%TYPE;
    v_employee public.employee.empno%TYPE;
    v_product public.product.prodcode%TYPE;
    v_detail_sale public.sales.transno%TYPE;
    v_payment_sale public.sales.transno%TYPE;
    v_payment public.payment.orno%TYPE;
BEGIN
    SELECT customer.custno
    INTO v_customer
    FROM public.customer AS customer
    WHERE NOT customer.is_deleted
    ORDER BY customer.custno
    LIMIT 1;

    SELECT employee.empno
    INTO v_employee
    FROM public.employee AS employee
    WHERE NOT employee.is_deleted
    ORDER BY employee.empno
    LIMIT 1;

    SELECT product.prodcode
    INTO v_product
    FROM public.product AS product
    WHERE NOT product.is_deleted
    ORDER BY product.prodcode
    LIMIT 1;

    IF v_customer IS NULL OR v_employee IS NULL OR v_product IS NULL THEN
        RAISE EXCEPTION 'Task 5 requires an active customer, employee, and product.';
    END IF;

    LOOP
        v_detail_sale := 'S4D' || SUBSTRING(MD5(CLOCK_TIMESTAMP()::TEXT || RANDOM()::TEXT), 1, 5);
        EXIT WHEN NOT EXISTS (
            SELECT 1 FROM public.sales AS sale WHERE sale.transno = v_detail_sale
        );
    END LOOP;

    LOOP
        v_payment_sale := 'S4P' || SUBSTRING(MD5(CLOCK_TIMESTAMP()::TEXT || RANDOM()::TEXT), 1, 5);
        EXIT WHEN NOT EXISTS (
            SELECT 1 FROM public.sales AS sale WHERE sale.transno = v_payment_sale
        );
    END LOOP;

    LOOP
        v_payment := 'S4O' || SUBSTRING(MD5(CLOCK_TIMESTAMP()::TEXT || RANDOM()::TEXT), 1, 5);
        EXIT WHEN NOT EXISTS (
            SELECT 1 FROM public.payment AS payment WHERE payment.orno = v_payment
        );
    END LOOP;

    INSERT INTO public.sales (transno, salesdate, custno, empno)
    VALUES (v_detail_sale, CURRENT_DATE, v_customer, v_employee);
    INSERT INTO public.salesdetail (transno, prodcode, quantity)
    VALUES (v_detail_sale, v_product, 1);

    BEGIN
        UPDATE public.sales
        SET is_deleted = TRUE
        WHERE transno = v_detail_sale;
        RAISE EXCEPTION 'Task 5 failed: sale with an active detail was deleted.';
    EXCEPTION
        WHEN raise_exception THEN
            IF SQLERRM NOT LIKE 'Cannot delete sales row:%' THEN
                RAISE;
            END IF;
    END;

    UPDATE public.salesdetail
    SET is_deleted = TRUE
    WHERE transno = v_detail_sale;
    UPDATE public.sales
    SET is_deleted = TRUE
    WHERE transno = v_detail_sale;

    IF NOT EXISTS (
        SELECT 1
        FROM public.sales AS sale
        WHERE sale.transno = v_detail_sale
          AND sale.is_deleted
    ) THEN
        RAISE EXCEPTION 'Task 5 failed: sale was not deletable after its detail was soft-deleted.';
    END IF;

    INSERT INTO public.sales (transno, salesdate, custno, empno)
    VALUES (v_payment_sale, CURRENT_DATE, v_customer, v_employee);
    INSERT INTO public.payment (orno, paydate, amount, transno)
    VALUES (v_payment, CURRENT_DATE, 1, v_payment_sale);

    BEGIN
        UPDATE public.sales
        SET is_deleted = TRUE
        WHERE transno = v_payment_sale;
        RAISE EXCEPTION 'Task 5 failed: sale with an active payment was deleted.';
    EXCEPTION
        WHEN raise_exception THEN
            IF SQLERRM NOT LIKE 'Cannot delete sales row:%' THEN
                RAISE;
            END IF;
    END;

    UPDATE public.payment
    SET is_deleted = TRUE
    WHERE orno = v_payment;
    UPDATE public.sales
    SET is_deleted = TRUE
    WHERE transno = v_payment_sale;

    IF NOT EXISTS (
        SELECT 1
        FROM public.sales AS sale
        WHERE sale.transno = v_payment_sale
          AND sale.is_deleted
    ) THEN
        RAISE EXCEPTION 'Task 5 failed: sale was not deletable after its payment was soft-deleted.';
    END IF;
END;
$$;

ROLLBACK;
