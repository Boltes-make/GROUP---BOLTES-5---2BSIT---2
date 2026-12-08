create table if not exists public.jobhistory (
    empno varchar(5) not null references public.employee (empno),
    jobcode varchar(4) not null references public.job (jobcode),
    effdate date not null,
    salary numeric(10, 2) constraint jobhistory_salary_ck check (salary >= 0),
    deptcode varchar(4) references public.department (deptcode),
    is_deleted boolean not null default false,
    primary key (empno, jobcode, effdate)
);

alter table public.jobhistory
    add column if not exists is_deleted boolean not null default false;

create index if not exists jobhistory_active_employee_effective_idx
    on public.jobhistory (empno, effdate desc)
    where not is_deleted;

alter table public.jobhistory enable row level security;
revoke all on table public.jobhistory from public, anon, authenticated;
grant all on table public.jobhistory to service_role;
