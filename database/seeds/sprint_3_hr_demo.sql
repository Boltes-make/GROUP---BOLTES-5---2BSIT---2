INSERT INTO public.job (jobcode, jobdesc)
VALUES
    ('S3HR', 'HR Analyst'),
    ('S3DA', 'Data Analyst')
ON CONFLICT (jobcode) DO NOTHING;

INSERT INTO public.employee
    (empno, lastname, firstname, gender, birthdate, hiredate, sepdate)
VALUES
    ('S3001', 'Santos', 'Alex', 'F', '1995-03-12', '2024-01-15', NULL),
    ('S3002', 'Reyes', 'Sam', 'M', '1993-08-21', '2024-06-03', NULL)
ON CONFLICT (empno) DO NOTHING;

INSERT INTO public.jobhistory (empno, jobcode, effdate, salary, deptcode)
VALUES
    ('S3001', 'S3HR', '2024-01-15', 65000.00, 'HRD'),
    ('S3001', 'S3DA', '2025-07-01', 72000.00, 'IT'),
    ('S3002', 'S3HR', '2024-06-03', 63000.00, 'HRD')
ON CONFLICT (empno, jobcode, effdate) DO NOTHING;
