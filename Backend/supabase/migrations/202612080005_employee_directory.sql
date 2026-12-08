create table if not exists public.employee (
    empno varchar(5) not null primary key,
    lastname varchar(15),
    firstname varchar(15),
    gender char(1) constraint employee_gender_ck check (gender in ('M', 'F')),
    birthdate date,
    hiredate date,
    sepdate date
);

alter table public.employee
    add column if not exists is_deleted boolean not null default false;

create index if not exists employee_active_directory_idx
    on public.employee (lastname, firstname, empno)
    where not is_deleted;

alter table public.employee enable row level security;
revoke all on table public.employee from public, anon, authenticated;
grant all on table public.employee to service_role;
