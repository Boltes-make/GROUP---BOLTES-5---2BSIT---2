-- Reconcile legacy database/HopeDB_audit.sql audit_log with the auth audit schema.
-- This keeps the ERP audit columns while adding the fields used by the backend.

-- Remove the legacy protection triggers while reconciling existing rows.
drop trigger if exists audit_log_protect_row on public.audit_log;
drop trigger if exists audit_log_protect_truncate on public.audit_log;

alter table public.audit_log
    add column if not exists id uuid,
    add column if not exists actor_user_id uuid,
    add column if not exists actor_email text,
    add column if not exists target_user_id uuid,
    add column if not exists target_email text,
    add column if not exists event_type text,
    add column if not exists before_state jsonb,
    add column if not exists after_state jsonb,
    add column if not exists status text default 'pending';

-- Legacy ERP columns are required for ERP events but are not populated by
-- authentication audit writes.
do $$
declare
    legacy_column text;
begin
    foreach legacy_column in array array['table_name', 'action', 'action_by']
    loop
        if exists (
            select 1
            from information_schema.columns
            where table_schema = 'public'
              and table_name = 'audit_log'
              and column_name = legacy_column
              and is_nullable = 'NO'
        ) then
            execute format(
                'alter table public.audit_log alter column %I drop not null',
                legacy_column
            );
        end if;
    end loop;
end;
$$;

update public.audit_log
set id = gen_random_uuid()
where id is null;

update public.audit_log
set status = 'pending'
where status is null;

alter table public.audit_log
    alter column id set default gen_random_uuid(),
    alter column id set not null;
alter table public.audit_log
    alter column status set default 'pending';

do $$
begin
    if not exists (
        select 1
        from pg_constraint
        where conrelid = 'public.audit_log'::regclass
          and contype = 'u'
          and conname = 'audit_log_id_key'
    ) then
        alter table public.audit_log
            add constraint audit_log_id_key unique (id);
    end if;
end;
$$;

-- Keep audit rows protected, but allow the backend to finalize a pending entry.
create or replace function public.trg_protect_audit_log() returns trigger
language plpgsql as $$
begin
    if tg_op = 'UPDATE'
       and to_jsonb(new) - 'status' = to_jsonb(old) - 'status'
       and old.status = 'pending'
       and new.status in ('succeeded', 'failed') then
        return new;
    end if;
    raise exception 'audit_log is append-only.';
end;
$$;

create trigger audit_log_protect_row
    before update or delete on public.audit_log
    for each row execute function public.trg_protect_audit_log();
create trigger audit_log_protect_truncate
    before truncate on public.audit_log
    for each statement execute function public.trg_protect_audit_log();

alter table public.audit_log enable row level security;
revoke all on table public.audit_log from public, anon, authenticated;
grant all on table public.audit_log to service_role;
