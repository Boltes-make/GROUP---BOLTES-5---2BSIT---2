DO $$
BEGIN
    IF to_regclass('public.sales') IS NULL OR
        to_regclass('public.salesdetail') IS NULL OR
        to_regclass('public.payment') IS NULL THEN
        RAISE EXCEPTION 'Apply the sales header, sale detail, and legacy payment schemas before enabling payments.';
    END IF;
END
$$;

ALTER TABLE public.payment
    ADD COLUMN IF NOT EXISTS is_deleted boolean NOT NULL DEFAULT false;

DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1
        FROM pg_constraint
        WHERE conname = 'payment_amount_positive_check'
            AND conrelid = 'public.payment'::regclass
    ) THEN
        ALTER TABLE public.payment
            ADD CONSTRAINT payment_amount_positive_check
            CHECK (amount IS NOT NULL AND amount > 0) NOT VALID;
    END IF;
    IF NOT EXISTS (
        SELECT 1
        FROM pg_constraint
        WHERE conname = 'payment_date_required_check'
            AND conrelid = 'public.payment'::regclass
    ) THEN
        ALTER TABLE public.payment
            ADD CONSTRAINT payment_date_required_check
            CHECK (paydate IS NOT NULL) NOT VALID;
    END IF;
END
$$;

CREATE INDEX IF NOT EXISTS payment_active_transaction_date_idx
    ON public.payment (transno, paydate DESC, orno DESC)
    WHERE NOT is_deleted;

CREATE SEQUENCE IF NOT EXISTS public.payment_receipt_number_seq
    AS bigint
    MINVALUE 1
    MAXVALUE 999999
    START WITH 1
    INCREMENT BY 1
    NO CYCLE;

DO $$
DECLARE
    v_max_receipt bigint;
    v_last_value bigint;
    v_is_called boolean;
BEGIN
    SELECT COALESCE(MAX(substring(orno FROM 3)::bigint), 0)
    INTO v_max_receipt
    FROM public.payment
    WHERE orno ~ '^OR[0-9]{6}$';

    SELECT last_value, is_called
    INTO v_last_value, v_is_called
    FROM public.payment_receipt_number_seq;

    IF v_max_receipt > v_last_value OR (v_max_receipt > 0 AND NOT v_is_called) THEN
        PERFORM setval('public.payment_receipt_number_seq', v_max_receipt, true);
    END IF;
END
$$;

CREATE OR REPLACE FUNCTION public.get_sale_payment_summary(p_transno varchar)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $$
DECLARE
    v_sale_date date;
    v_sale_total numeric;
    v_total_paid numeric;
    v_payments jsonb;
BEGIN
    IF p_transno IS NULL OR p_transno !~ '^TR[0-9]{6}$' THEN
        RAISE EXCEPTION 'Provide a valid transaction number.' USING ERRCODE = '22023';
    END IF;

    SELECT salesdate
    INTO v_sale_date
    FROM public.sales
    WHERE transno = p_transno
        AND NOT is_deleted;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'Sale not found.' USING ERRCODE = 'P0002';
    END IF;

    IF EXISTS (
        SELECT 1
        FROM public.salesdetail
        WHERE transno = p_transno
            AND NOT is_deleted
            AND (quantity <= 0 OR unitprice IS NULL OR unitprice <= 0)
    ) THEN
        RAISE EXCEPTION 'Sale items contain missing prices.' USING ERRCODE = 'P0001';
    END IF;

    IF EXISTS (
        SELECT 1
        FROM public.payment
        WHERE transno = p_transno
            AND NOT is_deleted
            AND (amount IS NULL OR amount <= 0 OR paydate IS NULL)
    ) THEN
        RAISE EXCEPTION 'Payment records contain invalid amounts or dates.' USING ERRCODE = 'P0001';
    END IF;

    SELECT ROUND(COALESCE(SUM(quantity * unitprice), 0), 2)
    INTO v_sale_total
    FROM public.salesdetail
    WHERE transno = p_transno
        AND NOT is_deleted;

    SELECT COALESCE(SUM(amount), 0)
    INTO v_total_paid
    FROM public.payment
    WHERE transno = p_transno
        AND NOT is_deleted;

    SELECT COALESCE(
        jsonb_agg(
            jsonb_build_object(
                'receiptNo', orno,
                'paymentDate', paydate,
                'amount', amount
            )
            ORDER BY paydate DESC, orno DESC
        ),
        '[]'::jsonb
    )
    INTO v_payments
    FROM public.payment
    WHERE transno = p_transno
        AND NOT is_deleted;

    RETURN jsonb_build_object(
        'transactionNo', p_transno,
        'saleDate', v_sale_date,
        'saleTotal', v_sale_total,
        'totalPaid', v_total_paid,
        'balance', GREATEST(v_sale_total - v_total_paid, 0),
        'overpaid', GREATEST(v_total_paid - v_sale_total, 0),
        'payments', v_payments
    );
END;
$$;

CREATE OR REPLACE FUNCTION public.record_sale_payment(
    p_transno varchar,
    p_pay_date date,
    p_amount numeric
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $$
DECLARE
    v_receipt_number bigint;
    v_receipt_no varchar(8);
    v_summary jsonb;
    v_balance numeric;
BEGIN
    IF p_transno IS NULL OR p_transno !~ '^TR[0-9]{6}$' THEN
        RAISE EXCEPTION 'Provide a valid transaction number.' USING ERRCODE = '22023';
    END IF;
    IF p_pay_date IS NULL THEN
        RAISE EXCEPTION 'Provide a valid payment date.' USING ERRCODE = '22023';
    END IF;
    IF p_amount IS NULL OR p_amount <= 0 OR p_amount > 99999999.99 THEN
        RAISE EXCEPTION 'Payment amount must be greater than zero and within the supported range.'
            USING ERRCODE = '22023';
    END IF;

    PERFORM 1
    FROM public.sales
    WHERE transno = p_transno
        AND NOT is_deleted
    FOR UPDATE;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'Sale not found.' USING ERRCODE = 'P0002';
    END IF;

    v_summary := public.get_sale_payment_summary(p_transno);
    IF (v_summary ->> 'saleTotal')::numeric <= 0 THEN
        RAISE EXCEPTION 'Add priced sale items before recording a payment.' USING ERRCODE = 'P0001';
    END IF;

    v_balance := (v_summary ->> 'balance')::numeric;
    IF p_amount > v_balance THEN
        RAISE EXCEPTION 'Payment exceeds the outstanding balance.' USING ERRCODE = 'P0001';
    END IF;

    v_receipt_number := nextval('public.payment_receipt_number_seq');
    IF v_receipt_number > 999999 THEN
        RAISE EXCEPTION 'Receipt number limit reached.' USING ERRCODE = '22003';
    END IF;
    v_receipt_no := 'OR' || lpad(v_receipt_number::text, 6, '0');

    INSERT INTO public.payment (orno, paydate, amount, transno, is_deleted)
    VALUES (v_receipt_no, p_pay_date, p_amount, p_transno, false);

    RETURN jsonb_build_object(
        'receiptNo', v_receipt_no,
        'paymentDate', p_pay_date,
        'amount', p_amount,
        'summary', public.get_sale_payment_summary(p_transno)
    );
END;
$$;

CREATE OR REPLACE FUNCTION public.prevent_salesdetail_changes_after_payment()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $$
DECLARE
    v_transno varchar(8);
BEGIN
    IF TG_OP = 'UPDATE' AND NEW.transno IS DISTINCT FROM OLD.transno THEN
        RAISE EXCEPTION 'Sale transaction numbers cannot be changed.' USING ERRCODE = 'P0001';
    END IF;

    v_transno := CASE WHEN TG_OP = 'DELETE' THEN OLD.transno ELSE NEW.transno END;

    PERFORM 1
    FROM public.sales
    WHERE transno = v_transno
    FOR UPDATE;

    IF EXISTS (
        SELECT 1
        FROM public.payment
        WHERE transno = v_transno
            AND NOT is_deleted
    ) THEN
        RAISE EXCEPTION 'Sale items cannot be changed after a payment has been recorded.'
            USING ERRCODE = 'P0001';
    END IF;

    IF TG_OP = 'DELETE' THEN
        RETURN OLD;
    END IF;
    RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS salesdetail_prevent_change_after_payment ON public.salesdetail;
CREATE TRIGGER salesdetail_prevent_change_after_payment
    BEFORE INSERT OR UPDATE OR DELETE ON public.salesdetail
    FOR EACH ROW EXECUTE FUNCTION public.prevent_salesdetail_changes_after_payment();

ALTER TABLE public.payment ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.payment FROM PUBLIC, anon, authenticated;
GRANT ALL ON TABLE public.payment TO service_role;

REVOKE ALL ON SEQUENCE public.payment_receipt_number_seq FROM PUBLIC, anon, authenticated;
GRANT USAGE, SELECT ON SEQUENCE public.payment_receipt_number_seq TO service_role;

REVOKE ALL ON FUNCTION public.get_sale_payment_summary(varchar) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.get_sale_payment_summary(varchar) TO service_role;
REVOKE ALL ON FUNCTION public.record_sale_payment(varchar, date, numeric) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.record_sale_payment(varchar, date, numeric) TO service_role;
REVOKE ALL ON FUNCTION public.prevent_salesdetail_changes_after_payment() FROM PUBLIC, anon, authenticated;
