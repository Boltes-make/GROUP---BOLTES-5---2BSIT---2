CREATE OR REPLACE VIEW public.employee_current_job_department AS
SELECT DISTINCT ON (employee.empno)
    employee.empno,
    employee.firstname,
    employee.lastname,
    history.jobcode,
    job.jobdesc,
    history.deptcode,
    department.deptname,
    history.effdate,
    history.salary
FROM public.employee AS employee
JOIN public.jobhistory AS history
    ON history.empno = employee.empno
   AND history.effdate <= CURRENT_DATE
   AND NOT history.is_deleted
JOIN public.job AS job
    ON job.jobcode = history.jobcode
   AND NOT job.is_deleted
JOIN public.department AS department
    ON department.deptcode = history.deptcode
   AND NOT department.is_deleted
WHERE NOT employee.is_deleted
  AND (employee.sepdate IS NULL OR employee.sepdate >= CURRENT_DATE)
ORDER BY employee.empno, history.effdate DESC;
