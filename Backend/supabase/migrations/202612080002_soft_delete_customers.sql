create table if not exists public.customers (
    id uuid primary key default gen_random_uuid(),
    full_name text not null check (length(btrim(full_name)) between 1 and 150),
    email text,
    phone text,
    status text not null default 'active'
        check (status in ('active', 'inactive')),
    created_at timestamptz not null default now()
);

create index if not exists customers_status_created_at_idx
    on public.customers (status, created_at desc);
create index if not exists customers_created_at_idx
    on public.customers (created_at desc);

alter table public.customers enable row level security;
revoke all on table public.customers from public, anon, authenticated;
grant all on table public.customers to service_role;

alter table public.customers add column if not exists deleted_at timestamptz;
alter table public.customers add column if not exists latest_action text not null default 'CREATED'
    check (latest_action in ('CREATED', 'EDITED', 'ARCHIVED', 'RESTORED'));
alter table public.customers add column if not exists latest_actor text not null default 'system';
alter table public.customers add column if not exists latest_at timestamptz not null default now();

update public.customers
set latest_at = created_at
where latest_action = 'CREATED'
    and latest_actor = 'system';

create index if not exists customers_deleted_created_at_idx
    on public.customers (created_at desc)
    where deleted_at is not null;

drop function if exists public.search_customers(text, text, integer, integer);
drop function if exists public.search_deleted_customers(text, text, integer, integer);

create or replace function public.search_customers(
    p_search text default '',
    p_status text default null,
    p_limit integer default 25,
    p_offset integer default 0
)
returns table (
    id uuid,
    full_name text,
    email text,
    phone text,
    status text,
    created_at timestamptz,
    latest_action text,
    latest_actor text,
    latest_at timestamptz,
    total_count bigint
)
language sql
stable
security invoker
set search_path = ''
as $$
    select
        c.id,
        c.full_name,
        c.email,
        c.phone,
        c.status,
        c.created_at,
        c.latest_action,
        c.latest_actor,
        c.latest_at,
        count(*) over() as total_count
    from public.customers as c
    where c.deleted_at is null
        and (
            coalesce(p_search, '') = ''
            or position(lower(p_search) in lower(c.full_name)) > 0
            or position(lower(p_search) in lower(coalesce(c.email, ''))) > 0
            or position(lower(p_search) in lower(coalesce(c.phone, ''))) > 0
        )
        and (p_status is null or c.status = p_status)
    order by c.created_at desc, c.id
    limit greatest(1, least(coalesce(p_limit, 25), 100))
    offset greatest(coalesce(p_offset, 0), 0);
$$;

create or replace function public.search_deleted_customers(
    p_search text default '',
    p_status text default null,
    p_limit integer default 25,
    p_offset integer default 0
)
returns table (
    id uuid,
    full_name text,
    email text,
    phone text,
    status text,
    created_at timestamptz,
    latest_action text,
    latest_actor text,
    latest_at timestamptz,
    total_count bigint
)
language sql
stable
security invoker
set search_path = ''
as $$
    select
        c.id,
        c.full_name,
        c.email,
        c.phone,
        c.status,
        c.created_at,
        c.latest_action,
        c.latest_actor,
        c.latest_at,
        count(*) over() as total_count
    from public.customers as c
    where c.deleted_at is not null
        and (
            coalesce(p_search, '') = ''
            or position(lower(p_search) in lower(c.full_name)) > 0
            or position(lower(p_search) in lower(coalesce(c.email, ''))) > 0
            or position(lower(p_search) in lower(coalesce(c.phone, ''))) > 0
        )
        and (p_status is null or c.status = p_status)
    order by c.created_at desc, c.id
    limit greatest(1, least(coalesce(p_limit, 25), 100))
    offset greatest(coalesce(p_offset, 0), 0);
$$;

revoke all on function public.search_customers(text, text, integer, integer) from public, anon, authenticated;
grant execute on function public.search_customers(text, text, integer, integer) to service_role;
revoke all on function public.search_deleted_customers(text, text, integer, integer) from public, anon, authenticated;
grant execute on function public.search_deleted_customers(text, text, integer, integer) to service_role;
