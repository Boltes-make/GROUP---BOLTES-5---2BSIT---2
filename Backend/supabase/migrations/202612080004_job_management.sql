create table if not exists public.job (
    jobcode varchar(4) primary key,
    jobdesc varchar(20)
);

alter table public.job
    add column if not exists is_deleted boolean not null default false;

create index if not exists job_active_code_idx
    on public.job (jobcode)
    where not is_deleted;

alter table public.job enable row level security;
revoke all on table public.job from public, anon, authenticated;
grant all on table public.job to service_role;

create or replace function public.prevent_job_archive_with_active_history()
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
                where jobcode = $1 and not is_deleted
            )'
            into has_active_history
            using old.jobcode;
        else
            execute 'select exists (
                select 1 from public.jobhistory where jobcode = $1
            )'
            into has_active_history
            using old.jobcode;
        end if;

        if has_active_history then
            raise exception 'Cannot archive job while active job history records still reference it.'
                using errcode = 'P0001';
        end if;
    end if;
    return new;
end;
$$;

revoke all on function public.prevent_job_archive_with_active_history() from public, anon, authenticated;

drop trigger if exists job_prevent_archive_with_active_history on public.job;
create trigger job_prevent_archive_with_active_history
    before update of is_deleted on public.job
    for each row
    execute function public.prevent_job_archive_with_active_history();
