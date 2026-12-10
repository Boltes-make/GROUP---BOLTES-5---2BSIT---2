alter table public.customers
    add column if not exists stamp_action text,
    add column if not exists stamp_actor text,
    add column if not exists stamp_at timestamptz;

update public.customers
set stamp_action = coalesce(stamp_action, 'CREATED'),
    stamp_actor = coalesce(stamp_actor, 'system'),
    stamp_at = coalesce(stamp_at, created_at, now());

alter table public.customers
    alter column stamp_action set default 'CREATED',
    alter column stamp_action set not null,
    alter column stamp_actor set default 'system',
    alter column stamp_actor set not null,
    alter column stamp_at set default now(),
    alter column stamp_at set not null;

do $$
begin
    if not exists (
        select 1
        from pg_constraint
        where conrelid = 'public.customers'::regclass
            and conname = 'customers_stamp_action_check'
    ) then
        alter table public.customers
            add constraint customers_stamp_action_check
            check (stamp_action in ('CREATED', 'EDITED', 'DELETED', 'RESTORED'));
    end if;
end
$$;

drop function if exists public.search_customers(text, text, integer, integer);
drop function if exists public.search_deleted_customers(text, text, integer, integer);

create function public.search_customers(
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
    stamp_action text,
    stamp_actor text,
    stamp_at timestamptz,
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
        c.stamp_action,
        c.stamp_actor,
        c.stamp_at,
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

create function public.search_deleted_customers(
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
    stamp_action text,
    stamp_actor text,
    stamp_at timestamptz,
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
        c.stamp_action,
        c.stamp_actor,
        c.stamp_at,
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
