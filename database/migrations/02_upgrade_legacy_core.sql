    DO $upgrade_core_columns$
DECLARE
    r RECORD;
BEGIN
    FOR r IN
        SELECT * FROM (VALUES
            ('employee'),
            ('department'),
            ('job'),
            ('jobhistory'),
            ('customer'),
            ('sales'),
            ('salesdetail'),
            ('product'),
            ('payment'),
            ('pricehist')
        ) AS tables_to_upgrade(table_name)
    LOOP
        IF to_regclass(format('public.%I', r.table_name)) IS NULL THEN
            RAISE EXCEPTION 'Cannot upgrade legacy core: missing public.% table', r.table_name;
        END IF;

        EXECUTE format('ALTER TABLE public.%I DISABLE TRIGGER USER', r.table_name);
        EXECUTE format(
            'ALTER TABLE public.%I
             ADD COLUMN IF NOT EXISTS status VARCHAR(8) NOT NULL DEFAULT ''Active'',
             ADD COLUMN IF NOT EXISTS is_deleted BOOLEAN,
             ADD COLUMN IF NOT EXISTS stamp VARCHAR(60)',
            r.table_name
        );
        EXECUTE format(
            'UPDATE public.%I
             SET is_deleted = COALESCE(is_deleted, FALSE),
                 status = CASE WHEN COALESCE(is_deleted, FALSE) THEN ''Inactive'' ELSE ''Active'' END,
                 stamp = COALESCE(stamp, %L)',
            r.table_name,
            'ADD system ' || to_char(now() AT TIME ZONE 'Asia/Manila', 'YYYY-MM-DD HH12:MI AM')
        );
        EXECUTE format(
            'ALTER TABLE public.%I
             ALTER COLUMN is_deleted SET DEFAULT FALSE,
             ALTER COLUMN is_deleted SET NOT NULL,
             ALTER COLUMN status SET DEFAULT ''Active'',
             ALTER COLUMN status SET NOT NULL',
            r.table_name
        );
        IF NOT EXISTS (
            SELECT 1
            FROM pg_constraint
            WHERE conrelid = format('public.%I', r.table_name)::regclass
              AND conname = r.table_name || '_status_check'
        ) THEN
            EXECUTE format(
                'ALTER TABLE public.%I ADD CONSTRAINT %I CHECK (status IN (''Active'', ''Inactive''))',
                r.table_name,
                r.table_name || '_status_check'
            );
        END IF;
        EXECUTE format('ALTER TABLE public.%I ENABLE TRIGGER USER', r.table_name);
    END LOOP;
END;
$upgrade_core_columns$;

CREATE OR REPLACE FUNCTION public.audit_user() RETURNS TEXT
LANGUAGE sql STABLE AS $$
    SELECT COALESCE(NULLIF(current_setting('app.username', true), ''), session_user::text);
$$;

CREATE OR REPLACE FUNCTION public.audit_stamp(p_action TEXT) RETURNS TEXT
LANGUAGE sql STABLE AS $$
    SELECT p_action || ' ' || public.audit_user() || ' ' ||
           to_char(now() AT TIME ZONE 'Asia/Manila', 'YYYY-MM-DD HH12:MI AM');
$$;

CREATE OR REPLACE FUNCTION public.trg_set_stamp() RETURNS TRIGGER
LANGUAGE plpgsql AS $$
BEGIN
    IF TG_OP = 'UPDATE' THEN
        IF NOT OLD.is_deleted AND NEW.is_deleted THEN
            NEW.status := 'Inactive';
        ELSIF OLD.is_deleted AND NOT NEW.is_deleted THEN
            NEW.status := 'Active';
        END IF;
    END IF;

    IF TG_OP = 'INSERT' THEN
        NEW.stamp := public.audit_stamp('ADD');
    ELSIF (to_jsonb(OLD) - 'stamp') = (to_jsonb(NEW) - 'stamp') THEN
        NEW.stamp := OLD.stamp;
    ELSIF NOT OLD.is_deleted AND NEW.is_deleted THEN
        NEW.stamp := public.audit_stamp('DELETE');
    ELSIF OLD.is_deleted AND NOT NEW.is_deleted THEN
        NEW.stamp := public.audit_stamp('RESTORE');
    ELSE
        NEW.stamp := public.audit_stamp('EDIT');
    END IF;
    RETURN NEW;
END;
$$;

CREATE OR REPLACE FUNCTION public.trg_audit_log() RETURNS TRIGGER
LANGUAGE plpgsql AS $$
DECLARE
    v_action TEXT;
    v_key TEXT;
BEGIN
    SELECT string_agg(to_jsonb(NEW) ->> key_column, '|' ORDER BY ordinal)
    INTO v_key
    FROM unnest(TG_ARGV) WITH ORDINALITY AS key_columns(key_column, ordinal);

    IF TG_OP = 'INSERT' THEN
        INSERT INTO public.audit_log (table_name, action, record_key, old_values, new_values, action_by)
        VALUES (TG_TABLE_NAME, 'ADD', v_key, NULL, to_jsonb(NEW), public.audit_user());
    ELSE
        IF (to_jsonb(OLD) - 'stamp') = (to_jsonb(NEW) - 'stamp') THEN
            RETURN NULL;
        END IF;
        v_action := CASE
            WHEN NOT OLD.is_deleted AND NEW.is_deleted THEN 'DELETE'
            WHEN OLD.is_deleted AND NOT NEW.is_deleted THEN 'RESTORE'
            ELSE 'EDIT'
        END;
        INSERT INTO public.audit_log (table_name, action, record_key, old_values, new_values, action_by)
        VALUES (TG_TABLE_NAME, v_action, v_key, to_jsonb(OLD), to_jsonb(NEW), public.audit_user());
    END IF;
    RETURN NULL;
END;
$$;

CREATE OR REPLACE FUNCTION public.trg_block_hard_delete() RETURNS TRIGGER
LANGUAGE plpgsql AS $$
BEGIN
    RAISE EXCEPTION 'Hard delete/truncate not allowed on %. Use UPDATE ... SET is_deleted = true.', TG_TABLE_NAME;
END;
$$;

CREATE OR REPLACE FUNCTION public.trg_protect_audit_log() RETURNS TRIGGER
LANGUAGE plpgsql AS $$
BEGIN
    RAISE EXCEPTION 'audit_log is append-only.';
END;
$$;

CREATE OR REPLACE FUNCTION public.trg_check_children() RETURNS TRIGGER
LANGUAGE plpgsql AS $$
DECLARE
    v_n INT := 0;
BEGIN
    IF NOT (NEW.is_deleted AND NOT OLD.is_deleted) THEN
        RETURN NEW;
    END IF;

    CASE TG_TABLE_NAME
        WHEN 'employee' THEN
            SELECT count(*) INTO v_n FROM (
                SELECT 1 FROM public.jobhistory WHERE empno = OLD.empno AND NOT is_deleted
                UNION ALL
                SELECT 1 FROM public.sales WHERE empno = OLD.empno AND NOT is_deleted
            ) children;
        WHEN 'department' THEN
            SELECT count(*) INTO v_n FROM public.jobhistory
            WHERE deptcode = OLD.deptcode AND NOT is_deleted;
        WHEN 'job' THEN
            SELECT count(*) INTO v_n FROM public.jobhistory
            WHERE jobcode = OLD.jobcode AND NOT is_deleted;
        WHEN 'customer' THEN
            SELECT count(*) INTO v_n FROM public.sales
            WHERE custno = OLD.custno AND NOT is_deleted;
        WHEN 'sales' THEN
            SELECT count(*) INTO v_n FROM (
                SELECT 1 FROM public.salesdetail WHERE transno = OLD.transno AND NOT is_deleted
                UNION ALL
                SELECT 1 FROM public.payment WHERE transno = OLD.transno AND NOT is_deleted
            ) children;
        WHEN 'product' THEN
            SELECT count(*) INTO v_n FROM (
                SELECT 1 FROM public.salesdetail WHERE prodcode = OLD.prodcode AND NOT is_deleted
                UNION ALL
                SELECT 1 FROM public.pricehist WHERE prodcode = OLD.prodcode AND NOT is_deleted
            ) children;
        ELSE
            NULL;
    END CASE;

    IF v_n > 0 THEN
        RAISE EXCEPTION 'Cannot delete % row: % active related record(s) still exist.', TG_TABLE_NAME, v_n;
    END IF;
    RETURN NEW;
END;
$$;

DO $rebuild_core_triggers$
DECLARE
    r RECORD;
    key_columns TEXT;
    trigger_arguments TEXT;
BEGIN
    FOR r IN
        SELECT * FROM (VALUES
            ('employee', 'empno'),
            ('department', 'deptcode'),
            ('job', 'jobcode'),
            ('jobhistory', 'empno,jobcode,effdate'),
            ('customer', 'custno'),
            ('sales', 'transno'),
            ('salesdetail', 'transno,prodcode'),
            ('product', 'prodcode'),
            ('payment', 'orno'),
            ('pricehist', 'effdate,prodcode')
        ) AS core_tables(table_name, key_columns)
    LOOP
        key_columns := r.key_columns;
        SELECT string_agg(quote_literal(column_name), ',' ORDER BY ordinal)
        INTO trigger_arguments
        FROM unnest(string_to_array(key_columns, ',')) WITH ORDINALITY AS column_names(column_name, ordinal);

        EXECUTE format('DROP TRIGGER IF EXISTS %I ON public.%I', r.table_name || '_bu_check', r.table_name);
        EXECUTE format('DROP TRIGGER IF EXISTS %I ON public.%I', r.table_name || '_biu_stamp', r.table_name);
        EXECUTE format('DROP TRIGGER IF EXISTS %I ON public.%I', r.table_name || '_bd_block', r.table_name);
        EXECUTE format('DROP TRIGGER IF EXISTS %I ON public.%I', r.table_name || '_bt_block', r.table_name);
        EXECUTE format('DROP TRIGGER IF EXISTS %I ON public.%I', r.table_name || '_aiu_audit', r.table_name);

        EXECUTE format(
            'CREATE TRIGGER %I BEFORE UPDATE ON public.%I FOR EACH ROW EXECUTE FUNCTION public.trg_check_children()',
            r.table_name || '_bu_check', r.table_name
        );
        EXECUTE format(
            'CREATE TRIGGER %I BEFORE INSERT OR UPDATE ON public.%I FOR EACH ROW EXECUTE FUNCTION public.trg_set_stamp()',
            r.table_name || '_biu_stamp', r.table_name
        );
        EXECUTE format(
            'CREATE TRIGGER %I BEFORE DELETE ON public.%I FOR EACH ROW EXECUTE FUNCTION public.trg_block_hard_delete()',
            r.table_name || '_bd_block', r.table_name
        );
        EXECUTE format(
            'CREATE TRIGGER %I BEFORE TRUNCATE ON public.%I FOR EACH STATEMENT EXECUTE FUNCTION public.trg_block_hard_delete()',
            r.table_name || '_bt_block', r.table_name
        );
        EXECUTE format(
            'CREATE TRIGGER %I AFTER INSERT OR UPDATE ON public.%I FOR EACH ROW EXECUTE FUNCTION public.trg_audit_log(%s)',
            r.table_name || '_aiu_audit', r.table_name, trigger_arguments
        );
        EXECUTE format(
            'CREATE OR REPLACE VIEW public.%I AS SELECT * FROM public.%I WHERE status = ''Active'' AND NOT is_deleted',
            r.table_name || '_active', r.table_name
        );
    END LOOP;
END;
$rebuild_core_triggers$;

DROP TRIGGER IF EXISTS audit_log_protect_row ON public.audit_log;
DROP TRIGGER IF EXISTS audit_log_protect_truncate ON public.audit_log;
CREATE TRIGGER audit_log_protect_row
    BEFORE UPDATE OR DELETE ON public.audit_log
    FOR EACH ROW EXECUTE FUNCTION public.trg_protect_audit_log();
CREATE TRIGGER audit_log_protect_truncate
    BEFORE TRUNCATE ON public.audit_log
    FOR EACH STATEMENT EXECUTE FUNCTION public.trg_protect_audit_log();
