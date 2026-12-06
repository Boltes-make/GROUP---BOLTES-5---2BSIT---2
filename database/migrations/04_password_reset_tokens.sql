CREATE TABLE IF NOT EXISTS public.password_reset_token (
    token_id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    user_id INTEGER NOT NULL REFERENCES public.app_user(user_id) ON DELETE CASCADE,
    token_hash TEXT NOT NULL UNIQUE,
    expires_at TIMESTAMPTZ NOT NULL,
    is_used BOOLEAN NOT NULL DEFAULT FALSE,
    used_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    CONSTRAINT password_reset_token_expiry_check CHECK (expires_at > created_at),
    CONSTRAINT password_reset_token_used_at_check
        CHECK ((is_used AND used_at IS NOT NULL) OR (NOT is_used AND used_at IS NULL))
);

CREATE INDEX IF NOT EXISTS idx_password_reset_token_user
    ON public.password_reset_token(user_id);

CREATE INDEX IF NOT EXISTS idx_password_reset_token_active
    ON public.password_reset_token(user_id, expires_at)
    WHERE is_used = FALSE;
