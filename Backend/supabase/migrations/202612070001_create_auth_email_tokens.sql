create table if not exists public.auth_email_tokens (
    id uuid primary key default gen_random_uuid(),
    user_id uuid not null references auth.users (id) on delete cascade,
    token_hash text not null unique,
    purpose text not null check (purpose in ('email_confirmation', 'password_reset')),
    expires_at timestamptz not null,
    created_at timestamptz not null default now()
);

create index if not exists auth_email_tokens_user_purpose_idx
    on public.auth_email_tokens (user_id, purpose);

alter table public.auth_email_tokens enable row level security;
revoke all on table public.auth_email_tokens from public, anon, authenticated;
grant all on table public.auth_email_tokens to service_role;
