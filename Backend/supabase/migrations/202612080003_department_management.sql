create table if not exists public.department (
    deptcode varchar(3) primary key,
    deptname varchar(20) not null
);

alter table public.department
    add column if not exists is_deleted boolean not null default false;

create index if not exists department_active_code_idx
    on public.department (deptcode)
    where not is_deleted;

alter table public.department enable row level security;
revoke all on table public.department from public, anon, authenticated;
grant all on table public.department to service_role;

create or replace function public.prevent_department_archive_with_active_history()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
    has_active_history boolean := false;
begin
    if new.is_deleted and not old.is_deleted
        and to_regclass('public.jobhistory') is not null then
        if exists (
            select 1
            from information_schema.columns
            where table_schema = 'public'
                and table_name = 'jobhistory'
                and column_name = 'is_deleted'
        ) then
            execute 'select exists (
                select 1 from public.jobhistory
                where deptcode = $1 and not is_deleted
            )'
            into has_active_history
            using old.deptcode;
        else
            execute 'select exists (
                select 1 from public.jobhistory where deptcode = $1
            )'
            into has_active_history
            using old.deptcode;
        end if;

        if has_active_history then
            raise exception 'Cannot archive department while active job history records still reference it.'
                using errcode = 'P0001';
        end if;
    end if;
    return new;
end;
$$;

revoke all on function public.prevent_department_archive_with_active_history() from public, anon, authenticated;

drop trigger if exists department_prevent_archive_with_active_history on public.department;
create trigger department_prevent_archive_with_active_history
    before update of is_deleted on public.department
    for each row
    execute function public.prevent_department_archive_with_active_history();
