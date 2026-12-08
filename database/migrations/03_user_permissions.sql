CREATE TABLE IF NOT EXISTS public.role (
    role_id SERIAL PRIMARY KEY,
    role_name VARCHAR(50) NOT NULL UNIQUE,
    description TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE public.role ADD COLUMN IF NOT EXISTS role_id SERIAL;
ALTER TABLE public.role ALTER COLUMN role_id SET NOT NULL;
CREATE UNIQUE INDEX IF NOT EXISTS idx_role_role_id_unique
    ON public.role(role_id);

DO $upgrade_role_primary_key$
DECLARE
    v_primary_key TEXT;
BEGIN
    SELECT tc.constraint_name
    INTO v_primary_key
    FROM information_schema.table_constraints tc
    JOIN information_schema.key_column_usage kcu
      ON kcu.constraint_name = tc.constraint_name
     AND kcu.constraint_schema = tc.constraint_schema
    WHERE tc.table_schema = 'public'
      AND tc.table_name = 'role'
      AND tc.constraint_type = 'PRIMARY KEY'
    GROUP BY tc.constraint_name
    HAVING array_agg(kcu.column_name::TEXT ORDER BY kcu.ordinal_position) = ARRAY['role_id']::TEXT[];

    IF v_primary_key IS NULL THEN
        SELECT constraint_name
        INTO v_primary_key
        FROM information_schema.table_constraints
        WHERE table_schema = 'public'
          AND table_name = 'role'
          AND constraint_type = 'PRIMARY KEY';

        IF v_primary_key IS NOT NULL THEN
            EXECUTE format('ALTER TABLE public.role DROP CONSTRAINT %I', v_primary_key);
        END IF;

        ALTER TABLE public.role
            ADD CONSTRAINT role_pkey PRIMARY KEY (role_id);
    END IF;
END;
$upgrade_role_primary_key$;

CREATE UNIQUE INDEX IF NOT EXISTS idx_role_role_name_unique
    ON public.role(role_name);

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

DO $upgrade_app_user_role_reference$
DECLARE
    v_role_column SMALLINT;
    v_fk RECORD;
    v_role_name TEXT;
BEGIN
    SELECT attnum INTO STRICT v_role_column
    FROM pg_attribute
    WHERE attrelid = 'public.app_user'::regclass
      AND attname = 'role_id'
      AND NOT attisdropped;

    SELECT conname, confrelid
    INTO v_fk
    FROM pg_constraint
    WHERE conrelid = 'public.app_user'::regclass
      AND contype = 'f'
      AND conkey = ARRAY[v_role_column]
    LIMIT 1;

    IF v_fk.conname IS NOT NULL AND v_fk.confrelid <> 'public.role'::regclass THEN
        IF v_fk.confrelid IS DISTINCT FROM to_regclass('public.roles') THEN
            RAISE EXCEPTION 'Cannot safely migrate app_user.role_id foreign key from %', v_fk.confrelid::regclass;
        END IF;

        IF EXISTS (
            SELECT 1
            FROM public.app_user u
            LEFT JOIN public.roles legacy_role ON legacy_role.role_id = u.role_id
            WHERE u.role_id IS NOT NULL
              AND legacy_role.role_id IS NULL
        ) THEN
            RAISE EXCEPTION 'Cannot migrate app_user.role_id: one or more users reference a missing legacy role';
        END IF;

        FOR v_role_name IN
            SELECT DISTINCT CASE lower(legacy_role.role_name)
                WHEN 'super admin' THEN 'Superadmin'
                WHEN 'superadmin' THEN 'Superadmin'
                WHEN 'admin' THEN 'Admin'
                WHEN 'db admin' THEN 'Admin'
                ELSE 'User'
            END
            FROM public.app_user u
            JOIN public.roles legacy_role ON legacy_role.role_id = u.role_id
            WHERE u.role_id IS NOT NULL
        LOOP
            IF NOT EXISTS (SELECT 1 FROM public.role WHERE role_name = v_role_name) THEN
                RAISE EXCEPTION 'Missing canonical role % while migrating app_user.role_id', v_role_name;
            END IF;
        END LOOP;

        EXECUTE format('ALTER TABLE public.app_user DROP CONSTRAINT %I', v_fk.conname);

        UPDATE public.app_user u
        SET role_id = canonical_role.role_id
        FROM public.roles legacy_role
        JOIN public.role canonical_role
          ON canonical_role.role_name = CASE lower(legacy_role.role_name)
                WHEN 'super admin' THEN 'Superadmin'
                WHEN 'superadmin' THEN 'Superadmin'
                WHEN 'admin' THEN 'Admin'
                WHEN 'db admin' THEN 'Admin'
                ELSE 'User'
            END
        WHERE legacy_role.role_id = u.role_id;
    END IF;

    IF NOT EXISTS (
        SELECT 1
        FROM pg_constraint
        WHERE conrelid = 'public.app_user'::regclass
          AND contype = 'f'
          AND conkey = ARRAY[v_role_column]
          AND confrelid = 'public.role'::regclass
    ) THEN
        ALTER TABLE public.app_user
            ADD CONSTRAINT app_user_role_id_fkey
            FOREIGN KEY (role_id) REFERENCES public.role(role_id) ON DELETE SET NULL;
    END IF;
END;
$upgrade_app_user_role_reference$;
