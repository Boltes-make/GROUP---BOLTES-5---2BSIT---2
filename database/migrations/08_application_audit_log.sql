CREATE TABLE IF NOT EXISTS public.application_audit_log (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    actor_user_id TEXT,
    actor_email TEXT,
    target_user_id TEXT NOT NULL,
    target_email TEXT NOT NULL,
    event_type TEXT NOT NULL,
    before_state JSONB NOT NULL DEFAULT '{}'::JSONB,
    after_state JSONB NOT NULL DEFAULT '{}'::JSONB,
    status TEXT NOT NULL DEFAULT 'pending'
        CHECK (status IN ('pending', 'succeeded', 'failed')),
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Ensure existing live table columns support INTEGER/TEXT user IDs, nullable actors, and default JSONB states
ALTER TABLE public.application_audit_log
    ALTER COLUMN actor_user_id DROP NOT NULL,
    ALTER COLUMN actor_email DROP NOT NULL,
    ALTER COLUMN actor_user_id TYPE TEXT USING actor_user_id::TEXT,
    ALTER COLUMN target_user_id TYPE TEXT USING target_user_id::TEXT,
    ALTER COLUMN before_state SET DEFAULT '{}'::JSONB,
    ALTER COLUMN after_state SET DEFAULT '{}'::JSONB;

CREATE INDEX IF NOT EXISTS application_audit_log_created_at_idx
    ON public.application_audit_log(created_at DESC);

CREATE INDEX IF NOT EXISTS application_audit_log_target_user_id_idx
    ON public.application_audit_log(target_user_id, created_at DESC);

ALTER TABLE public.application_audit_log ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON TABLE public.application_audit_log FROM PUBLIC, anon, authenticated;
GRANT ALL ON TABLE public.application_audit_log TO service_role;