CREATE TABLE IF NOT EXISTS public.role (
    role_id SERIAL PRIMARY KEY,
    role_name VARCHAR(50) NOT NULL UNIQUE,
    description TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.app_user (
    user_id SERIAL PRIMARY KEY,
    username VARCHAR(50) NOT NULL UNIQUE,
    email VARCHAR(100) NOT NULL UNIQUE,
    password_hash TEXT,
    role_id INTEGER REFERENCES public.role(role_id) ON DELETE SET NULL,
    is_blocked BOOLEAN NOT NULL DEFAULT FALSE,
    is_password_set BOOLEAN NOT NULL DEFAULT FALSE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.module (
    module_id SERIAL PRIMARY KEY,
    module_name VARCHAR(100) NOT NULL UNIQUE,
    description TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.rights_catalogue (
    right_id SERIAL PRIMARY KEY,
    module_id INTEGER NOT NULL REFERENCES public.module(module_id) ON DELETE CASCADE,
    module_name VARCHAR(100),
    right_code VARCHAR(50) NOT NULL UNIQUE,
    description TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.user_permission (
    permission_id SERIAL PRIMARY KEY,
    user_id INTEGER NOT NULL REFERENCES public.app_user(user_id) ON DELETE CASCADE,
    right_id INTEGER NOT NULL REFERENCES public.rights_catalogue(right_id) ON DELETE CASCADE,
    granted_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    deleted_at TIMESTAMPTZ
);

CREATE UNIQUE INDEX IF NOT EXISTS idx_user_permission_active_unique
    ON public.user_permission(user_id, right_id)
    WHERE deleted_at IS NULL;

INSERT INTO public.role (role_name, description)
VALUES
    ('Superadmin', 'Full system access'),
    ('Admin', 'Administrative user management'),
    ('User', 'Standard application access')
ON CONFLICT (role_name) DO UPDATE
SET description = EXCLUDED.description;
