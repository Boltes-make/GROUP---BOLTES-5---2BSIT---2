CREATE INDEX IF NOT EXISTS idx_audit_log_table_action_at
    ON public.audit_log (table_name, action_at DESC, audit_id DESC);

CREATE INDEX IF NOT EXISTS idx_audit_log_action_at
    ON public.audit_log (action, action_at DESC, audit_id DESC);

CREATE INDEX IF NOT EXISTS idx_audit_log_actor_action_at
    ON public.audit_log (action_by, action_at DESC, audit_id DESC);

CREATE OR REPLACE FUNCTION public.query_audit_log(
    p_table_name TEXT DEFAULT NULL,
    p_action TEXT DEFAULT NULL,
    p_action_by TEXT DEFAULT NULL,
    p_record_key TEXT DEFAULT NULL,
    p_start_at TIMESTAMPTZ DEFAULT NULL,
    p_end_at TIMESTAMPTZ DEFAULT NULL,
    p_limit INTEGER DEFAULT 100,
    p_offset INTEGER DEFAULT 0
)
RETURNS TABLE (
    audit_id BIGINT,
    table_name VARCHAR(30),
    action VARCHAR(7),
    record_key VARCHAR(60),
    old_values JSONB,
    new_values JSONB,
    action_by VARCHAR(50),
    action_at TIMESTAMPTZ
)
LANGUAGE plpgsql
STABLE
SECURITY INVOKER
AS $$
BEGIN
    IF p_action IS NOT NULL
       AND UPPER(BTRIM(p_action)) NOT IN ('ADD', 'EDIT', 'DELETE', 'RESTORE') THEN
        RAISE EXCEPTION 'Unsupported audit action filter: %.', p_action;
    END IF;
    IF p_start_at IS NOT NULL
       AND p_end_at IS NOT NULL
       AND p_start_at > p_end_at THEN
        RAISE EXCEPTION 'Audit start timestamp must not be after end timestamp.';
    END IF;
    IF p_limit IS NULL OR p_limit < 1 OR p_limit > 1000 THEN
        RAISE EXCEPTION 'Audit result limit must be between 1 and 1000.';
    END IF;
    IF p_offset IS NULL OR p_offset < 0 THEN
        RAISE EXCEPTION 'Audit result offset must be zero or greater.';
    END IF;

    RETURN QUERY
    SELECT
        log.audit_id,
        log.table_name,
        log.action,
        log.record_key,
        log.old_values,
        log.new_values,
        log.action_by,
        log.action_at
    FROM public.audit_log AS log
    WHERE (
            NULLIF(BTRIM(p_table_name), '') IS NULL
            OR LOWER(log.table_name) = LOWER(BTRIM(p_table_name))
        )
      AND (
            p_action IS NULL
            OR log.action = UPPER(BTRIM(p_action))
        )
      AND (
            NULLIF(BTRIM(p_action_by), '') IS NULL
            OR STRPOS(LOWER(log.action_by), LOWER(BTRIM(p_action_by))) > 0
        )
      AND (
            NULLIF(BTRIM(p_record_key), '') IS NULL
            OR STRPOS(LOWER(COALESCE(log.record_key, '')), LOWER(BTRIM(p_record_key))) > 0
        )
      AND (p_start_at IS NULL OR log.action_at >= p_start_at)
      AND (p_end_at IS NULL OR log.action_at <= p_end_at)
    ORDER BY log.action_at DESC, log.audit_id DESC
    LIMIT p_limit
    OFFSET p_offset;
END;
$$;

REVOKE ALL ON FUNCTION public.query_audit_log(
    TEXT, TEXT, TEXT, TEXT, TIMESTAMPTZ, TIMESTAMPTZ, INTEGER, INTEGER
) FROM PUBLIC, anon, authenticated;

GRANT EXECUTE ON FUNCTION public.query_audit_log(
    TEXT, TEXT, TEXT, TEXT, TIMESTAMPTZ, TIMESTAMPTZ, INTEGER, INTEGER
) TO service_role;

GRANT SELECT ON TABLE public.audit_log TO service_role;
