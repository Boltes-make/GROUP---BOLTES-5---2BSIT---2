create table if not exists public.password_reset_tokens (
    id uuid primary key default gen_random_uuid(),
    user_id uuid not null references auth.users (id) on delete cascade,
    token_hash text not null,
    expires_at timestamptz not null,
    used boolean not null default false,
    attempts integer not null default 0 check (attempts between 0 and 5),
    created_at timestamptz not null default now()
);

create index if not exists password_reset_tokens_user_created_idx
    on public.password_reset_tokens (user_id, created_at desc);
create unique index if not exists password_reset_tokens_one_unused_idx
    on public.password_reset_tokens (user_id)
    where used = false;

alter table public.password_reset_tokens enable row level security;
revoke all on table public.password_reset_tokens from public, anon, authenticated;
grant all on table public.password_reset_tokens to service_role;

create or replace function public.request_password_reset_otp(
    p_user_id uuid,
    p_token_hash text,
    p_expires_at timestamptz,
    p_now timestamptz
)
returns table (issued boolean, retry_after_seconds integer)
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
    last_created_at timestamptz;
    retry_seconds integer;
begin
    perform pg_advisory_xact_lock(hashtextextended(p_user_id::text, 0));

    select created_at
    into last_created_at
    from public.password_reset_tokens
    where user_id = p_user_id
    order by created_at desc
    limit 1;

    if last_created_at is not null and last_created_at > p_now - interval '60 seconds' then
        retry_seconds := greatest(1, ceil(extract(epoch from (last_created_at + interval '60 seconds' - p_now)))::integer);
        return query select false, retry_seconds;
        return;
    end if;

    update public.password_reset_tokens
    set used = true
    where user_id = p_user_id and used = false;

    insert into public.password_reset_tokens (user_id, token_hash, expires_at, used)
    values (p_user_id, p_token_hash, p_expires_at, false);

    return query select true, 60;
end;
$$;

create or replace function public.claim_password_reset_token(
    p_user_id uuid,
    p_token_hash text,
    p_now timestamptz
)
returns boolean
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
    token_id uuid;
    stored_hash text;
    attempt_count integer;
begin
    select id
         , token_hash
         , attempts
    into token_id
       , stored_hash
       , attempt_count
    from public.password_reset_tokens
    where user_id = p_user_id
      and used = false
      and expires_at > p_now
    order by created_at desc
    limit 1
    for update;

    if token_id is null then
        return false;
    end if;

    if stored_hash <> p_token_hash then
        update public.password_reset_tokens
        set attempts = attempts + 1,
            used = attempts + 1 >= 5
        where id = token_id;
        return false;
    end if;

    update public.password_reset_tokens
    set used = true
    where id = token_id
      and used = false;

    return found;
end;
$$;

revoke all on function public.request_password_reset_otp(uuid, text, timestamptz, timestamptz) from public, anon, authenticated;
revoke all on function public.claim_password_reset_token(uuid, text, timestamptz) from public, anon, authenticated;
grant execute on function public.request_password_reset_otp(uuid, text, timestamptz, timestamptz) to service_role;
grant execute on function public.claim_password_reset_token(uuid, text, timestamptz) to service_role;
