const express = require('express');
const cors = require('cors');
const path = require('path');
const { createHmac, randomInt } = require('crypto');
const { createSupabaseClient } = require('./config/supabase');
const createSupabaseAdminClient = require('./config/supabaseAdmin');
const { sendAuthEmail } = require('./services/email');

const app = express();
const PORT = Number(process.env.PORT || process.env.APP_PORT) || 3000;
const frontendPath = path.resolve(__dirname, '../Frontend');
const permissionModules = ['customer', 'product', 'hr', 'sales', 'reports'];
const permissionActions = ['view', 'create', 'edit', 'delete'];
const hrPermissionActions = [...permissionActions, 'view_job_history'];
const reportPermissionActions = [
    'view_product_master_list',
    'view_active_employees',
    'view_all_employees',
    'view_employee_job_history',
    'view_top_customers',
    'view_top_products',
    'view_top_sales',
    'view_balance_per_transaction',
    'view_balance_per_customer'
];
const reportDefinitions = {
    product_master_list: {
        permission: 'view_product_master_list',
        title: 'Product Master List'
    },
    active_employees: {
        permission: 'view_active_employees',
        title: 'Active Employees'
    },
    all_employees: {
        permission: 'view_all_employees',
        title: 'All Employees'
    },
    employee_job_history: {
        permission: 'view_employee_job_history',
        title: 'Employee Job History'
    },
    top_customers: {
        permission: 'view_top_customers',
        title: 'Top Customers',
        requiresFilters: true
    },
    top_products: {
        permission: 'view_top_products',
        title: 'Top Products',
        requiresFilters: true
    },
    top_sales: {
        permission: 'view_top_sales',
        title: 'Top Sales',
        requiresFilters: true
    },
    balance_per_transaction: {
        permission: 'view_balance_per_transaction',
        title: 'Balance per Transaction'
    },
    balance_per_customer: {
        permission: 'view_balance_per_customer',
        title: 'Balance per Customer'
    }
};
const productPageSize = 25;
const productFetchPageSize = 500;
const priceHistoryFetchPageSize = 500;
const jobHistoryFetchPageSize = 500;
const salesPageSize = 25;
const reportFetchPageSize = 500;

function emptyPermissions() {
    return Object.fromEntries(permissionModules.map((module) => [
        module,
        Object.fromEntries(permissionActionsFor(module).map((action) => [action, false]))
    ]));
}

function permissionActionsFor(module) {
    if (module === 'hr') return hrPermissionActions;
    if (module === 'reports') return [...permissionActions, ...reportPermissionActions];
    return permissionActions;
}

function normalizePermissions(value) {
    const permissions = emptyPermissions();
    if (!value || typeof value !== 'object' || Array.isArray(value)) {
        return permissions;
    }

    for (const module of permissionModules) {
        const modulePermissions = value[module];
        if (!modulePermissions || typeof modulePermissions !== 'object' || Array.isArray(modulePermissions)) {
            continue;
        }
        for (const action of permissionActionsFor(module)) {
            permissions[module][action] = modulePermissions[action] === true;
        }
    }
    return permissions;
}

function validPermissions(value) {
    return value && typeof value === 'object' && !Array.isArray(value) &&
        permissionModules.every((module) =>
            value[module] && typeof value[module] === 'object' && !Array.isArray(value[module]) &&
            permissionActionsFor(module).every((action) => typeof value[module][action] === 'boolean')
        );
}

function canViewModule(permissions, module) {
    return permissions[module]?.view === true ||
        (module === 'reports' && reportPermissionActions.some((action) =>
            permissions.reports[action] === true &&
            (action !== 'view_employee_job_history' || permissions.hr.view_job_history === true)
        ));
}

app.use(cors());
app.use(express.json({ limit: '16kb' }));
app.use(express.static(frontendPath, { index: false }));

app.get('/api/health', (req, res) => {
    res.json({ success: true, service: 'HOPE ERP Backend' });
});

app.get('/', (req, res) => {
    res.redirect('/index.html');
});

function getBearerToken(req) {
    const match = (req.get('authorization') || '').match(/^Bearer\s+(.+)$/i);
    return match ? match[1] : '';
}

function configuredEmails(name) {
    return (process.env[name] || '')
        .split(',')
        .map((value) => value.trim().toLowerCase())
        .filter(Boolean);
}

function hashPasswordResetOtp(userId, otp) {
    const secret = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim();
    if (!secret) throw new Error('SUPABASE_SERVICE_ROLE_KEY is required to hash password reset OTPs.');
    return createHmac('sha256', secret).update(`${userId}:${otp}`).digest('hex');
}

async function findUserByEmail(adminClient, email) {
    let page = 1;
    const perPage = 1000;
    while (true) {
        const { data, error } = await adminClient.auth.admin.listUsers({ page, perPage });
        if (error) throw error;
        const user = data.users.find((candidate) => (candidate.email || '').toLowerCase() === email);
        if (user) return user;
        if (data.users.length < perPage) return null;
        page += 1;
    }
}

function isSuperAdmin(user) {
    const configured = configuredEmails('SUPERADMIN_EMAILS');
    const bootstrapSuperAdmin = configured.length ? configured : configuredEmails('ADMIN_EMAILS').slice(0, 1);
    return bootstrapSuperAdmin.includes((user.email || '').toLowerCase());
}

function activityActor(user) {
    const fullName = typeof user?.user_metadata?.full_name === 'string'
        ? user.user_metadata.full_name.trim()
        : '';
    const email = typeof user?.email === 'string' ? user.email.trim() : '';
    const candidate = fullName || email || user?.id || 'system';
    return String(candidate).replace(/\s+/g, ' ').trim().slice(0, 50) || 'system';
}

function activityStamp(action, user) {
    return {
        action,
        actor: activityActor(user),
        at: new Date().toISOString()
    };
}

function publicActivityStamp(user) {
    const stamp = user.app_metadata?.activity_stamp;
    if (stamp && typeof stamp.action === 'string' &&
        typeof stamp.actor === 'string' && typeof stamp.at === 'string') {
        return stamp;
    }
    return {
        action: 'CREATED',
        actor: 'system',
        at: typeof user.created_at === 'string' ? user.created_at : null
    };
}

function publicUser(user) {
    const email = (user.email || '').toLowerCase();
    const role = isSuperAdmin(user)
        ? 'Superadmin'
        : configuredEmails('ADMIN_EMAILS').includes(email)
            ? 'Admin'
            : user.app_metadata?.role || 'User';

    return {
        id: user.id,
        email: user.email,
        fullName: user.user_metadata?.full_name || '',
        role,
        permissions: role === 'User'
            ? normalizePermissions(user.app_metadata?.permissions)
            : Object.fromEntries(permissionModules.map((module) => [
                module,
                Object.fromEntries(permissionActionsFor(module).map((action) => [action, true]))
            ])),
        status: user.app_metadata?.blocked === true
            ? 'blocked'
            : isPending(user) ? 'pending' : 'active',
        stamp: publicActivityStamp(user)
    };
}

function isAdmin(user) {
    return ['Admin', 'Superadmin'].includes(publicUser(user).role);
}

function isBlocked(user) {
    return user.app_metadata?.blocked === true;
}

function isPending(user) {
    return user.app_metadata?.status === 'pending' ||
        user.user_metadata?.registration_request_status === 'pending';
}

function requireRole(requiredRole) {
    return (req, res, next) => {
        const accessToken = getBearerToken(req);
        if (!accessToken) {
            return res.status(401).json({ success: false, message: 'Please sign in to continue.' });
        }

        (async () => {
            const client = createSupabaseClient();
            const { data, error } = await client.auth.getUser(accessToken);

            if (error || !data.user) {
                return res.status(401).json({ success: false, message: 'Your session has expired. Please sign in again.' });
            }

            if (isBlocked(data.user)) {
                return res.status(403).json({
                    success: false,
                    message: 'Your account has been blocked. Contact an administrator.'
                });
            }

            if (requiredRole === 'Superadmin' && !isSuperAdmin(data.user)) {
                return res.status(403).json({ success: false, message: 'Superadmin access is required.' });
            }
            if (requiredRole === 'Admin' && !isAdmin(data.user)) {
                return res.status(403).json({ success: false, message: 'Administrator access is required.' });
            }

            req.adminUser = data.user;
            return next();
        })().catch((error) => {
            console.error('ADMIN AUTHORIZATION ERROR:', error.message);
            return res.status(503).json({
                success: false,
                message: 'Could not verify administrator access. Please try again.'
            });
        });
    };
}

const requireAdmin = requireRole('Admin');
const requireSuperAdmin = requireRole('Superadmin');

async function writeAuditEntry(adminClient, actor, target, eventType, beforeState, afterState) {
    const { data, error } = await adminClient
        .from('audit_log')
        .insert({
            actor_user_id: actor.id,
            actor_email: actor.email || '',
            target_user_id: target.id,
            target_email: target.email || '',
            event_type: eventType,
            before_state: beforeState,
            after_state: afterState,
            status: 'pending'
        })
        .select('id')
        .single();

    if (error || !data?.id) {
        console.error('AUDIT LOG WRITE ERROR:', error?.message || 'Audit entry was not returned.');
        return { error: error || new Error('Audit entry was not returned.') };
    }
    return { id: data.id };
}

async function updateAuditStatus(adminClient, auditId, status) {
    const { error } = await adminClient
        .from('application_audit_log')
        .update({ status })
        .eq('id', auditId);
    if (error) {
        console.error('AUDIT LOG STATUS ERROR:', error.message);
        return error;
    }
    return null;
}

function sessionResponse(session) {
    return {
        accessToken: session.access_token,
        refreshToken: session.refresh_token,
        expiresAt: session.expires_at
    };
}

app.post('/api/register', async (req, res) => {
    const fullName = typeof req.body?.fullName === 'string' ? req.body.fullName.trim() : '';
    const email = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : '';
    const password = typeof req.body?.password === 'string' ? req.body.password : '';

    if (!fullName || fullName.length > 100) {
        return res.status(400).json({
            success: false,
            message: 'Please enter a name that is no longer than 100 characters.'
        });
    }

    if (email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
        return res.status(400).json({
            success: false,
            message: 'Please enter a valid email address.'
        });
    }
    if ([...configuredEmails('ADMIN_EMAILS'), ...configuredEmails('SUPERADMIN_EMAILS')].includes(email)) {
        return res.status(409).json({
            success: false,
            message: 'This administrator email is reserved. Contact the Superadmin to set up its account.'
        });
    }

    if (password.length < 8 || password.length > 128) {
        return res.status(400).json({
            success: false,
            message: 'Your password must be between 8 and 128 characters.'
        });
    }

    let createdUser;
    let adminClient;
    try {
        adminClient = createSupabaseAdminClient();
        const { data, error } = await adminClient.auth.admin.createUser({
            email,
            password,
            email_confirm: false,
            app_metadata: {
                activity_stamp: activityStamp('CREATED', { email, user_metadata: { full_name: fullName } })
            },
            user_metadata: {
                full_name: fullName,
                registration_request_status: 'pending'
            }
        });

        if (error) {
            console.error('REGISTRATION ERROR:', {
                message: error.message,
                status: error.status,
                code: error.code
            });
            const upstreamStatus = error.status && error.status >= 400 && error.status < 500
                ? error.status
                : 503;
            return res.status(upstreamStatus).json({
                success: false,
                message: upstreamStatus === 503
                    ? 'Could not connect to Supabase Auth. Check the server internet connection and Supabase configuration, then try again.'
                    : error.message || 'Could not create your account. Please try again.'
            });
        }

        if (!data.user) {
            console.error('REGISTRATION ERROR: Supabase did not return a user after signup.');
            return res.status(503).json({
                success: false,
                message: 'Could not confirm account creation. Please try again later.'
            });
        }

        createdUser = data.user;
        return res.status(201).json({
            success: true,
            status: 'pending',
            message: 'Registration successful. Your account is waiting for Superadmin approval. We will email you after it is approved.'
        });
    } catch (error) {
        console.error('REGISTRATION SERVER ERROR:', error.message);
        if (createdUser && adminClient) {
            try {
                const { error: deleteError } = await adminClient.auth.admin.deleteUser(createdUser.id);
                if (deleteError) console.error('REGISTRATION CLEANUP ERROR:', deleteError.message);
            } catch (cleanupError) {
                console.error('REGISTRATION CLEANUP ERROR:', cleanupError.message);
            }
        }
        return res.status(503).json({
            success: false,
            message: 'Registration is unavailable. Check the Supabase connection and try again.'
        });
    }
});

app.get('/api/admin/users', requireAdmin, async (req, res) => {
    try {
        const adminClient = createSupabaseAdminClient();
        const users = [];
        let page = 1;
        const perPage = 1000;

        while (true) {
            const { data, error } = await adminClient.auth.admin.listUsers({ page, perPage });
            if (error) {
                console.error('USER LIST ERROR:', error.message);
                return res.status(503).json({
                    success: false,
                    message: 'Could not load users. Please try again.'
                });
            }

            users.push(...data.users);
            if (data.users.length < perPage) {
                break;
            }
            page += 1;
        }

        return res.json({ success: true, users: users.map(publicUser) });
    } catch (error) {
        console.error('USER LIST SERVER ERROR:', error.message);
        return res.status(503).json({
            success: false,
            message: 'User management is temporarily unavailable.'
        });
    }
});

const auditLogPageSize = 25;

app.get('/api/admin/audit-log', requireSuperAdmin, async (req, res) => {
    const pageValue = req.query.page === undefined ? '1' : req.query.page;
    if (typeof pageValue !== 'string' || !/^[1-9]\d*$/.test(pageValue)) {
        return res.status(400).json({ success: false, message: 'Choose a valid audit log page.' });
    }

    const page = Number(pageValue);
    if (!Number.isSafeInteger(page) || page > 100000) {
        return res.status(400).json({ success: false, message: 'Choose a valid audit log page.' });
    }

    try {
        const adminClient = createSupabaseAdminClient();
        const fetchPage = (timestampColumn) => adminClient
            .from('application_audit_log')
            .select(
                `id, actor_email, target_email, event_type, before_state, after_state, status, ${timestampColumn}`,
                { count: 'exact' }
            )
            .order(timestampColumn, { ascending: false })
            .order('id', { ascending: false })
            .range((page - 1) * auditLogPageSize, page * auditLogPageSize - 1);

        let timestampColumn = 'created_at';
        let result = await fetchPage(timestampColumn);
        if (result.error &&
            /column\s+(?:public\.)?audit_log\.created_at does not exist/i.test(result.error.message || '')) {
            timestampColumn = 'action_at';
            result = await fetchPage(timestampColumn);
        }

        const { data, count, error } = result;

        if (error) {
            console.error('AUDIT LOG READ ERROR:', error.message);
            return res.status(503).json({
                success: false,
                message: 'Could not load the audit log. Please try again.'
            });
        }

        return res.json({
            success: true,
            entries: timestampColumn === 'action_at'
                ? data.map(({ action_at: createdAt, ...entry }) => ({ ...entry, created_at: createdAt }))
                : data,
            total: count,
            page,
            pageSize: auditLogPageSize
        });
    } catch (error) {
        console.error('AUDIT LOG READ SERVER ERROR:', error.message);
        return res.status(503).json({
            success: false,
            message: 'Could not load the audit log. Please try again.'
        });
    }
});

app.get('/api/modules/:module', async (req, res) => {
    const accessToken = getBearerToken(req);
    if (!accessToken) {
        return res.status(401).json({ success: false, message: 'Please sign in to continue.' });
    }
    const module = req.params.module;
    if (!['dashboard', 'users', 'audit-log', 'settings', ...permissionModules].includes(module)) {
        return res.status(404).json({ success: false, message: 'Module not found.' });
    }

    try {
        const client = createSupabaseClient();
        const { data, error } = await client.auth.getUser(accessToken);
        if (error || !data.user) {
            return res.status(401).json({ success: false, message: 'Your session has expired. Please sign in again.' });
        }
        if (isBlocked(data.user)) {
            return res.status(403).json({
                success: false,
                message: 'Your account has been blocked. Contact an administrator.'
            });
        }
        if (module === 'users' && !isAdmin(data.user)) {
            return res.status(403).json({ success: false, message: 'Administrator access is required.' });
        }
        if (module === 'audit-log' && !isSuperAdmin(data.user)) {
            return res.status(403).json({ success: false, message: 'Superadmin access is required.' });
        }
        const permissions = normalizePermissions(data.user.app_metadata?.permissions);
        if (permissionModules.includes(module) &&
            !canViewModule(permissions, module) &&
            !isAdmin(data.user)) {
            return res.status(403).json({ success: false, message: 'You do not have permission to view this module.' });
        }
        return res.json({ success: true, module });
    } catch (error) {
        console.error('MODULE ACCESS ERROR:', error.message);
        return res.status(503).json({ success: false, message: 'Could not verify module access. Please try again.' });
    }
});

function requireHRPermission(action, resource = 'departments') {
    return async (req, res, next) => {
        const accessToken = getBearerToken(req);
        if (!accessToken) {
            return res.status(401).json({ success: false, message: 'Please sign in to continue.' });
        }

        try {
            const client = createSupabaseClient();
            const { data, error } = await client.auth.getUser(accessToken);
            if (error || !data.user) {
                return res.status(401).json({ success: false, message: 'Your session has expired. Please sign in again.' });
            }
            if (isBlocked(data.user) || isPending(data.user)) {
                return res.status(403).json({
                    success: false,
                    message: isBlocked(data.user)
                        ? 'Your account has been blocked. Contact an administrator.'
                        : 'Your account is pending approval.'
                });
            }
            if (!normalizePermissions(data.user.app_metadata?.permissions).hr[action] &&
                !isAdmin(data.user)) {
                return res.status(403).json({
                    success: false,
                    message: action === 'view_job_history'
                        ? 'You do not have permission to view job history.'
                        : `You do not have permission to ${action} ${resource}.`
                });
            }
            req.hrUser = data.user;
            return next();
        } catch (error) {
            console.error('HR AUTHORIZATION ERROR:', error.message);
            return res.status(503).json({
                success: false,
                message: 'Could not verify Human Resources permissions. Please try again.'
            });
        }
    };
}

function parseDepartmentInput(value) {
    if (!value || typeof value !== 'object' || Array.isArray(value)) {
        return null;
    }

    const code = typeof value.code === 'string' ? value.code.trim().toUpperCase() : '';
    const name = typeof value.name === 'string' ? value.name.trim() : '';
    if (!/^[A-Z0-9]{1,3}$/.test(code) || !name || name.length > 20) {
        return null;
    }
    return { deptcode: code, deptname: name };
}

function parseDepartmentName(value) {
    if (!value || typeof value !== 'object' || Array.isArray(value)) {
        return null;
    }
    const name = typeof value.name === 'string' ? value.name.trim() : '';
    return name && name.length <= 20 ? name : null;
}

function departmentResponse(department) {
    return {
        code: department.deptcode,
        name: department.deptname,
        isDeleted: department.is_deleted === true,
        stamp: department.stamp
    };
}

function parseJobInput(value) {
    if (!value || typeof value !== 'object' || Array.isArray(value)) {
        return null;
    }

    const code = typeof value.code === 'string' ? value.code.trim().toUpperCase() : '';
    const description = typeof value.description === 'string' ? value.description.trim() : '';
    if (!/^[A-Z0-9]{1,4}$/.test(code) || !description || description.length > 20) {
        return null;
    }
    return { jobcode: code, jobdesc: description };
}

function parseJobDescription(value) {
    if (!value || typeof value !== 'object' || Array.isArray(value)) {
        return null;
    }
    const description = typeof value.description === 'string' ? value.description.trim() : '';
    return description && description.length <= 20 ? description : null;
}

function jobResponse(job) {
    return { code: job.jobcode, description: job.jobdesc || '', stamp: job.stamp };
}

function employeeResponse(employee) {
    const fullName = [employee.firstname, employee.lastname]
        .filter((name) => typeof name === 'string' && name.trim())
        .map((name) => name.trim())
        .join(' ');
    return {
        employeeNo: employee.empno,
        fullName,
        hireDate: employee.hiredate,
        separationDate: employee.sepdate,
        status: employee.sepdate === null ? 'Active' : 'Separated',
        stamp: employee.stamp
    };
}

function validEmployeeDate(value) {
    if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) {
        return false;
    }

    const [year, month, day] = value.split('-').map(Number);
    const date = new Date(0);
    date.setUTCHours(0, 0, 0, 0);
    date.setUTCFullYear(year, month - 1, day);
    return year > 0 && date.getUTCFullYear() === year &&
        date.getUTCMonth() === month - 1 && date.getUTCDate() === day;
}

function parseSaleHeaderInput(value) {
    if (!value || typeof value !== 'object' || Array.isArray(value)) {
        return null;
    }

    const saleDate = typeof value.saleDate === 'string' ? value.saleDate.trim() : '';
    const customerNo = typeof value.customerNo === 'string' ? value.customerNo.trim() : '';
    const salespersonNo = typeof value.salespersonNo === 'string' ? value.salespersonNo.trim() : '';
    if (!validEmployeeDate(saleDate) || !/^[A-Za-z0-9]{1,5}$/.test(customerNo) ||
        !/^\d{5}$/.test(salespersonNo)) {
        return null;
    }

    return { saleDate, customerNo, salespersonNo };
}

function parseSaleDetailInput(value) {
    if (!value || typeof value !== 'object' || Array.isArray(value)) {
        return null;
    }

    const productCode = typeof value.productCode === 'string'
        ? value.productCode.trim().toUpperCase()
        : '';
    const quantityText = typeof value.quantity === 'number'
        ? String(value.quantity)
        : typeof value.quantity === 'string' ? value.quantity.trim() : '';
    if (!/^[A-Z0-9]{1,6}$/.test(productCode) ||
        !/^\d{1,8}(?:\.\d{1,2})?$/.test(quantityText)) {
        return null;
    }

    const quantity = Number(quantityText);
    if (!Number.isFinite(quantity) || quantity <= 0) {
        return null;
    }
    return { productCode, quantity };
}

function parseSalePaymentInput(value) {
    if (!value || typeof value !== 'object' || Array.isArray(value)) {
        return null;
    }

    const paymentDate = typeof value.paymentDate === 'string' ? value.paymentDate.trim() : '';
    const amountText = typeof value.amount === 'number'
        ? String(value.amount)
        : typeof value.amount === 'string' ? value.amount.trim() : '';
    if (!validEmployeeDate(paymentDate) || !/^\d{1,8}(?:\.\d{1,2})?$/.test(amountText)) {
        return null;
    }

    const amount = Number(amountText);
    if (!Number.isFinite(amount) || amount <= 0 || amount > 99999999.99) {
        return null;
    }
    return { paymentDate, amount };
}

function parseEmployeeFields(value) {
    if (!value || typeof value !== 'object' || Array.isArray(value)) {
        return null;
    }
    if (['gender', 'birthDate', 'separationDate'].some((field) =>
        value[field] !== undefined && value[field] !== null && typeof value[field] !== 'string')) {
        return null;
    }

    const firstName = typeof value.firstName === 'string' ? value.firstName.trim() : '';
    const lastName = typeof value.lastName === 'string' ? value.lastName.trim() : '';
    const gender = typeof value.gender === 'string' ? value.gender.trim().toUpperCase() : '';
    const birthDate = typeof value.birthDate === 'string' ? value.birthDate.trim() : '';
    const hireDate = typeof value.hireDate === 'string' ? value.hireDate.trim() : '';
    const separationDate = typeof value.separationDate === 'string' ? value.separationDate.trim() : '';

    if (!firstName || firstName.length > 15 || !lastName || lastName.length > 15 ||
        (gender && !['M', 'F'].includes(gender)) ||
        (birthDate && !validEmployeeDate(birthDate)) ||
        !validEmployeeDate(hireDate) ||
        (separationDate && !validEmployeeDate(separationDate)) ||
        (separationDate && separationDate < hireDate)) {
        return null;
    }

    return {
        firstname: firstName,
        lastname: lastName,
        gender: gender || null,
        birthdate: birthDate || null,
        hiredate: hireDate,
        sepdate: separationDate || null
    };
}

function parseEmployeeInput(value) {
    const employeeNo = typeof value?.employeeNo === 'string' ? value.employeeNo.trim() : '';
    const fields = parseEmployeeFields(value);
    if (!/^\d{5}$/.test(employeeNo) || !fields) {
        return null;
    }
    return { empno: employeeNo, ...fields };
}

function employeeEditResponse(employee) {
    return {
        employeeNo: employee.empno,
        firstName: employee.firstname,
        lastName: employee.lastname,
        gender: employee.gender,
        birthDate: employee.birthdate,
        hireDate: employee.hiredate,
        separationDate: employee.sepdate
    };
}

function parseJobHistoryInput(value) {
    if (!value || typeof value !== 'object' || Array.isArray(value)) {
        return null;
    }

    const jobCode = typeof value.jobCode === 'string' ? value.jobCode.trim().toUpperCase() : '';
    const effectiveDate = typeof value.effectiveDate === 'string' ? value.effectiveDate.trim() : '';
    const salaryValue = typeof value.salary === 'number' && Number.isFinite(value.salary)
        ? String(value.salary)
        : typeof value.salary === 'string' ? value.salary.trim() : '';
    const departmentCode = value.departmentCode === undefined || value.departmentCode === null
        ? ''
        : typeof value.departmentCode === 'string' ? value.departmentCode.trim().toUpperCase() : null;

    if (!/^[A-Z0-9]{1,4}$/.test(jobCode) || !validEmployeeDate(effectiveDate) ||
        !/^\d{1,8}(?:\.\d{1,2})?$/.test(salaryValue) ||
        Number(salaryValue) > 99999999.99 ||
        departmentCode === null || (departmentCode && !/^[A-Z0-9]{1,4}$/.test(departmentCode))) {
        return null;
    }

    return {
        jobcode: jobCode,
        effdate: effectiveDate,
        salary: Number(salaryValue),
        deptcode: departmentCode || null
    };
}

function jobHistoryResponse(record) {
    return {
        jobCode: record.jobcode,
        effectiveDate: record.effdate,
        salary: record.salary === null ? null : Number(record.salary),
        departmentCode: record.deptcode,
        stamp: record.stamp
    };
}

async function fetchActiveJobHistoryOptions(adminClient, table, columns, orderField) {
    const options = [];
    for (let offset = 0; ; offset += jobHistoryFetchPageSize) {
        const { data, error } = await adminClient
            .from(table)
            .select(columns)
            .eq('is_deleted', false)
            .order(orderField, { ascending: true })
            .range(offset, offset + jobHistoryFetchPageSize - 1);
        if (error || !Array.isArray(data)) {
            return { data: null, error: error || new Error('Reference query returned an invalid response.') };
        }
        options.push(...data);
        if (data.length < jobHistoryFetchPageSize) {
            break;
        }
    }
    return { data: options, error: null };
}

app.get('/api/departments', requireHRPermission('view'), async (req, res) => {
    const searchParam = req.query.search;
    const pageParam = req.query.page;
    const deletedParam = req.query.deleted;
    if ((searchParam !== undefined && typeof searchParam !== 'string') ||
        (pageParam !== undefined && typeof pageParam !== 'string') ||
        (deletedParam !== undefined && typeof deletedParam !== 'string')) {
        return res.status(400).json({ success: false, message: 'Provide a valid department search, page, and archive filter.' });
    }

    const search = (searchParam || '').trim().toLowerCase();
    const page = pageParam === undefined ? 1 : Number(pageParam);
    const deletedOnly = deletedParam === 'true';
    const pageSize = 25;
    if (search.length > 100 || !Number.isSafeInteger(page) || page < 1 || page > 1000000 ||
        (deletedParam !== undefined && !['true', 'false'].includes(deletedParam))) {
        return res.status(400).json({ success: false, message: 'Provide a valid department search, page, and archive filter.' });
    }

    if (deletedOnly && !isAdmin(req.hrUser) &&
        !normalizePermissions(req.hrUser?.app_metadata?.permissions).hr.delete) {
        return res.status(403).json({ success: false, message: 'You do not have permission to view archived departments.' });
    }

    try {
        const adminClient = createSupabaseAdminClient();
        const allDepartments = [];
        for (let offset = 0; ; offset += productFetchPageSize) {
            const { data, error } = await adminClient
                .from('department')
                .select('deptcode,deptname,is_deleted,stamp')
                .eq('is_deleted', false)
                .order('deptcode', { ascending: true })
                .range(offset, offset + productFetchPageSize - 1);
            if (error) {
                console.error('DEPARTMENT LIST ERROR:', error.message);
                return res.status(503).json({ success: false, message: 'Could not load departments. Please try again.' });
            }
            if (!Array.isArray(data) || data.some((department) =>
                typeof department.deptcode !== 'string' || typeof department.deptname !== 'string')) {
                console.error('DEPARTMENT LIST ERROR: Department query returned an invalid response.');
                return res.status(503).json({ success: false, message: 'Could not load departments. Please try again.' });
            }

            allDepartments.push(...data);
            if (data.length < productFetchPageSize) {
                break;
            }
        }

        const matches = allDepartments.filter((department) =>
            !search || `${department.deptcode} ${department.deptname}`.toLowerCase().includes(search)
        );
        const offset = (page - 1) * pageSize;
        return res.json({
            success: true,
            departments: matches.slice(offset, offset + pageSize).map(departmentResponse),
            total: matches.length,
            page,
            pageSize
        });
    } catch (error) {
        console.error('DEPARTMENT LIST ERROR:', error.message);
        return res.status(503).json({ success: false, message: 'Could not load departments. Please try again.' });
    }
});

app.post('/api/departments', requireHRPermission('create'), async (req, res) => {
    const department = parseDepartmentInput(req.body);
    if (!department) {
        return res.status(400).json({
            success: false,
            message: 'Enter a department code of up to 3 letters or numbers and a name of up to 20 characters.'
        });
    }

    try {
        const adminClient = createSupabaseAdminClient(activityActor(req.hrUser));
        const { data, error } = await adminClient
            .from('department')
            .insert(department)
            .select('deptcode,deptname,stamp')
            .single();
        if (error) {
            if (error.code === '23505') {
                return res.status(409).json({ success: false, message: 'A department with this code already exists.' });
            }
            console.error('DEPARTMENT CREATE ERROR:', error.message);
            return res.status(503).json({ success: false, message: 'Could not create the department. Please try again.' });
        }
        if (!data?.deptcode || !data?.deptname) {
            console.error('DEPARTMENT CREATE ERROR: Insert returned an invalid response.');
            return res.status(503).json({ success: false, message: 'Could not confirm the department was created. Please try again.' });
        }
        return res.status(201).json({ success: true, department: departmentResponse(data) });
    } catch (error) {
        console.error('DEPARTMENT CREATE ERROR:', error.message);
        return res.status(503).json({ success: false, message: 'Could not create the department. Please try again.' });
    }
});

app.patch('/api/departments/:code', requireHRPermission('edit'), async (req, res) => {
    const code = typeof req.params.code === 'string' ? req.params.code.trim().toUpperCase() : '';
    const name = parseDepartmentName(req.body);
    if (!/^[A-Z0-9]{1,3}$/.test(code) || !name) {
        return res.status(400).json({ success: false, message: 'Provide a valid department code and name.' });
    }

    try {
        const adminClient = createSupabaseAdminClient(activityActor(req.hrUser));
        const { data, error } = await adminClient
            .from('department')
            .update({ deptname: name })
            .eq('deptcode', code)
            .select('deptcode,deptname,stamp')
            .maybeSingle();
        if (error) {
            console.error('DEPARTMENT UPDATE ERROR:', error.message);
            return res.status(503).json({ success: false, message: 'Could not update the department. Please try again.' });
        }
        if (!data) {
            return res.status(404).json({ success: false, message: 'Department not found.' });
        }
        return res.json({ success: true, department: departmentResponse(data) });
    } catch (error) {
        console.error('DEPARTMENT UPDATE ERROR:', error.message);
        return res.status(503).json({ success: false, message: 'Could not update the department. Please try again.' });
    }
});

app.delete('/api/departments/:code', requireHRPermission('delete'), async (req, res) => {
    const code = typeof req.params.code === 'string' ? req.params.code.trim().toUpperCase() : '';
    if (!/^[A-Z0-9]{1,3}$/.test(code)) {
        return res.status(400).json({ success: false, message: 'Provide a valid department code.' });
    }

    try {
        const adminClient = createSupabaseAdminClient(activityActor(req.hrUser));
        const { data, error } = await adminClient
            .from('department')
            .update({ is_deleted: true })
            .eq('deptcode', code)
            .eq('is_deleted', false)
            .select('deptcode')
            .maybeSingle();
        if (error) {
            if (error.code === 'P0001' || error.code === '23503') {
                return res.status(409).json({
                    success: false,
                    message: 'Cannot delete a department while active job history records still reference it.'
                });
            }
            console.error('DEPARTMENT ARCHIVE ERROR:', error.message);
            return res.status(503).json({ success: false, message: 'Could not delete the department. Please try again.' });
        }
        if (!data?.deptcode) {
            return res.status(404).json({ success: false, message: 'Department not found.' });
        }
        return res.json({ success: true });
    } catch (error) {
        console.error('DEPARTMENT ARCHIVE ERROR:', error.message);
        return res.status(503).json({ success: false, message: 'Could not delete the department. Please try again.' });
    }
});

app.post('/api/departments/:code/restore', requireHRPermission('delete'), async (req, res) => {
    const code = typeof req.params.code === 'string' ? req.params.code.trim().toUpperCase() : '';
    if (!/^[A-Z0-9]{1,3}$/.test(code)) {
        return res.status(400).json({ success: false, message: 'Provide a valid department code.' });
    }

    try {
        const adminClient = createSupabaseAdminClient(activityActor(req.hrUser));
        const { data, error } = await adminClient
            .from('department')
            .update({ is_deleted: false })
            .eq('deptcode', code)
            .eq('is_deleted', true)
            .select('deptcode')
            .maybeSingle();
        if (error) {
            console.error('DEPARTMENT RESTORE ERROR:', error.message);
            return res.status(503).json({ success: false, message: 'Could not restore the department. Please try again.' });
        }
        if (!data?.deptcode) {
            return res.status(404).json({ success: false, message: 'Archived department not found.' });
        }
        return res.json({ success: true });
    } catch (error) {
        console.error('DEPARTMENT RESTORE ERROR:', error.message);
        return res.status(503).json({ success: false, message: 'Could not restore the department. Please try again.' });
    }
});

app.get('/api/jobs', requireHRPermission('view', 'jobs'), async (req, res) => {
    const searchParam = req.query.search;
    const pageParam = req.query.page;
    const deletedParam = req.query.deleted;
    if ((searchParam !== undefined && typeof searchParam !== 'string') ||
        (pageParam !== undefined && typeof pageParam !== 'string') ||
        (deletedParam !== undefined && typeof deletedParam !== 'string')) {
        return res.status(400).json({ success: false, message: 'Provide a valid job search, page, and archive filter.' });
    }

    const search = (searchParam || '').trim().toLowerCase();
    const page = pageParam === undefined ? 1 : Number(pageParam);
    const deletedOnly = deletedParam === 'true';
    const pageSize = 25;
    if (search.length > 100 || !Number.isSafeInteger(page) || page < 1 || page > 1000000 ||
        (deletedParam !== undefined && !['true', 'false'].includes(deletedParam))) {
        return res.status(400).json({ success: false, message: 'Provide a valid job search, page, and archive filter.' });
    }

    if (deletedOnly && !isAdmin(req.hrUser) &&
        !normalizePermissions(req.hrUser?.app_metadata?.permissions).hr.delete) {
        return res.status(403).json({ success: false, message: 'You do not have permission to view archived jobs.' });
    }

    try {
        const adminClient = createSupabaseAdminClient();
        const allJobs = [];
        for (let offset = 0; ; offset += productFetchPageSize) {
            const { data, error } = await adminClient
                .from('job')
                .select('jobcode,jobdesc,is_deleted,stamp')
                .eq('is_deleted', deletedOnly)
                .order('jobcode', { ascending: true })
                .range(offset, offset + productFetchPageSize - 1);
            if (error) {
                console.error('JOB LIST ERROR:', error.message);
                return res.status(503).json({ success: false, message: 'Could not load jobs. Please try again.' });
            }
            if (!Array.isArray(data) || data.some((job) =>
                typeof job.jobcode !== 'string' || (job.jobdesc !== null && typeof job.jobdesc !== 'string'))) {
                console.error('JOB LIST ERROR: Job query returned an invalid response.');
                return res.status(503).json({ success: false, message: 'Could not load jobs. Please try again.' });
            }

            allJobs.push(...data);
            if (data.length < productFetchPageSize) {
                break;
            }
        }

        const matches = allJobs.filter((job) =>
            !search || `${job.jobcode} ${job.jobdesc || ''}`.toLowerCase().includes(search)
        );
        const offset = (page - 1) * pageSize;
        return res.json({
            success: true,
            jobs: matches.slice(offset, offset + pageSize).map(jobResponse),
            total: matches.length,
            page,
            pageSize
        });
    } catch (error) {
        console.error('JOB LIST ERROR:', error.message);
        return res.status(503).json({ success: false, message: 'Could not load jobs. Please try again.' });
    }
});

app.post('/api/jobs', requireHRPermission('create', 'jobs'), async (req, res) => {
    const job = parseJobInput(req.body);
    if (!job) {
        return res.status(400).json({
            success: false,
            message: 'Enter a job code of up to 4 letters or numbers and a description of up to 20 characters.'
        });
    }

    try {
        const adminClient = createSupabaseAdminClient(activityActor(req.hrUser));
        const { data, error } = await adminClient
            .from('job')
            .insert(job)
            .select('jobcode,jobdesc,stamp')
            .single();
        if (error) {
            if (error.code === '23505') {
                return res.status(409).json({ success: false, message: 'A job with this code already exists.' });
            }
            console.error('JOB CREATE ERROR:', error.message);
            return res.status(503).json({ success: false, message: 'Could not create the job. Please try again.' });
        }
        if (!data?.jobcode || typeof data.jobdesc !== 'string') {
            console.error('JOB CREATE ERROR: Insert returned an invalid response.');
            return res.status(503).json({ success: false, message: 'Could not confirm the job was created. Please try again.' });
        }
        return res.status(201).json({ success: true, job: jobResponse(data) });
    } catch (error) {
        console.error('JOB CREATE ERROR:', error.message);
        return res.status(503).json({ success: false, message: 'Could not create the job. Please try again.' });
    }
});

app.patch('/api/jobs/:code', requireHRPermission('edit', 'jobs'), async (req, res) => {
    const code = typeof req.params.code === 'string' ? req.params.code.trim().toUpperCase() : '';
    const description = parseJobDescription(req.body);
    if (!/^[A-Z0-9]{1,4}$/.test(code) || !description) {
        return res.status(400).json({ success: false, message: 'Provide a valid job code and description.' });
    }

    try {
        const adminClient = createSupabaseAdminClient(activityActor(req.hrUser));
        const { data, error } = await adminClient
            .from('job')
            .update({ jobdesc: description })
            .eq('jobcode', code)
            .eq('is_deleted', false)
            .select('jobcode,jobdesc,stamp')
            .maybeSingle();
        if (error) {
            console.error('JOB UPDATE ERROR:', error.message);
            return res.status(503).json({ success: false, message: 'Could not update the job. Please try again.' });
        }
        if (!data) {
            return res.status(404).json({ success: false, message: 'Job not found.' });
        }
        return res.json({ success: true, job: jobResponse(data) });
    } catch (error) {
        console.error('JOB UPDATE ERROR:', error.message);
        return res.status(503).json({ success: false, message: 'Could not update the job. Please try again.' });
    }
});

app.delete('/api/jobs/:code', requireHRPermission('delete', 'jobs'), async (req, res) => {
    const code = typeof req.params.code === 'string' ? req.params.code.trim().toUpperCase() : '';
    if (!/^[A-Z0-9]{1,4}$/.test(code)) {
        return res.status(400).json({ success: false, message: 'Provide a valid job code.' });
    }

    try {
        const adminClient = createSupabaseAdminClient(activityActor(req.hrUser));
        const { data, error } = await adminClient
            .from('job')
            .update({ is_deleted: true })
            .eq('jobcode', code)
            .eq('is_deleted', false)
            .select('jobcode')
            .maybeSingle();
        if (error) {
            if (error.code === 'P0001' || error.code === '23503') {
                return res.status(409).json({
                    success: false,
                    message: 'Cannot archive a job while active job history records still reference it.'
                });
            }
            console.error('JOB ARCHIVE ERROR:', error.message);
            return res.status(503).json({ success: false, message: 'Could not archive the job. Please try again.' });
        }
        if (!data?.jobcode) {
            return res.status(404).json({ success: false, message: 'Job not found.' });
        }
        return res.json({ success: true });
    } catch (error) {
        console.error('JOB ARCHIVE ERROR:', error.message);
        return res.status(503).json({ success: false, message: 'Could not archive the job. Please try again.' });
    }
});

app.post('/api/jobs/:code/restore', requireHRPermission('delete', 'jobs'), async (req, res) => {
    const code = typeof req.params.code === 'string' ? req.params.code.trim().toUpperCase() : '';
    if (!/^[A-Z0-9]{1,4}$/.test(code)) {
        return res.status(400).json({ success: false, message: 'Provide a valid job code.' });
    }

    try {
        const adminClient = createSupabaseAdminClient(activityActor(req.hrUser));
        const { data, error } = await adminClient
            .from('job')
            .update({ is_deleted: false })
            .eq('jobcode', code)
            .eq('is_deleted', true)
            .select('jobcode')
            .maybeSingle();
        if (error) {
            console.error('JOB RESTORE ERROR:', error.message);
            return res.status(503).json({ success: false, message: 'Could not restore the job. Please try again.' });
        }
        if (!data?.jobcode) {
            return res.status(404).json({ success: false, message: 'Archived job not found.' });
        }
        return res.json({ success: true });
    } catch (error) {
        console.error('JOB RESTORE ERROR:', error.message);
        return res.status(503).json({ success: false, message: 'Could not restore the job. Please try again.' });
    }
});

app.get('/api/employees', requireHRPermission('view', 'employees'), async (req, res) => {
    const searchParam = req.query.search;
    const statusParam = req.query.status;
    const pageParam = req.query.page;
    const deletedParam = req.query.deleted;
    if ((searchParam !== undefined && typeof searchParam !== 'string') ||
        (statusParam !== undefined && typeof statusParam !== 'string') ||
        (pageParam !== undefined && typeof pageParam !== 'string') ||
        (deletedParam !== undefined && typeof deletedParam !== 'string')) {
        return res.status(400).json({ success: false, message: 'Provide a valid employee search, status, page, and archive filter.' });
    }

    const search = (searchParam || '').trim().toLowerCase();
    const status = statusParam || 'all';
    const page = pageParam === undefined ? 1 : Number(pageParam);
    const deletedOnly = deletedParam === 'true';
    const pageSize = 25;
    if (search.length > 100 || !['all', 'active', 'separated'].includes(status) ||
        !Number.isSafeInteger(page) || page < 1 || page > 1000000 ||
        (deletedParam !== undefined && !['true', 'false'].includes(deletedParam))) {
        return res.status(400).json({ success: false, message: 'Provide a valid employee search, status, page, and archive filter.' });
    }

    if (deletedOnly && !isAdmin(req.hrUser) &&
        !normalizePermissions(req.hrUser?.app_metadata?.permissions).hr.delete) {
        return res.status(403).json({ success: false, message: 'You do not have permission to view archived employees.' });
    }

    try {
        const adminClient = createSupabaseAdminClient();
        const allEmployees = [];
        for (let offset = 0; ; offset += productFetchPageSize) {
            const { data, error } = await adminClient
                .from('employee')
                .select('empno,firstname,lastname,hiredate,sepdate,is_deleted,stamp')
                .eq('is_deleted', deletedOnly)
                .order('lastname', { ascending: true })
                .order('firstname', { ascending: true })
                .order('empno', { ascending: true })
                .range(offset, offset + productFetchPageSize - 1);
            if (error) {
                console.error('EMPLOYEE LIST ERROR:', error.message);
                return res.status(503).json({ success: false, message: 'Could not load employees. Please try again.' });
            }
            if (!Array.isArray(data) || data.some((employee) =>
                typeof employee.empno !== 'string' ||
                (employee.firstname !== null && typeof employee.firstname !== 'string') ||
                (employee.lastname !== null && typeof employee.lastname !== 'string') ||
                (employee.hiredate !== null && typeof employee.hiredate !== 'string') ||
                (employee.sepdate !== null && typeof employee.sepdate !== 'string'))) {
                console.error('EMPLOYEE LIST ERROR: Employee query returned an invalid response.');
                return res.status(503).json({ success: false, message: 'Could not load employees. Please try again.' });
            }

            allEmployees.push(...data);
            if (data.length < productFetchPageSize) {
                break;
            }
        }

        const matches = allEmployees.filter((employee) => {
            const separated = employee.sepdate !== null;
            const matchesStatus = status === 'all' || (status === 'separated' ? separated : !separated);
            const searchable = `${employee.empno} ${employee.firstname || ''} ${employee.lastname || ''}`.toLowerCase();
            return matchesStatus && (!search || searchable.includes(search));
        });
        const offset = (page - 1) * pageSize;
        return res.json({
            success: true,
            employees: matches.slice(offset, offset + pageSize).map(employeeResponse),
            total: matches.length,
            page,
            pageSize
        });
    } catch (error) {
        console.error('EMPLOYEE LIST ERROR:', error.message);
        return res.status(503).json({ success: false, message: 'Could not load employees. Please try again.' });
    }
});

app.get('/api/employees/:employeeNo', requireHRPermission('edit', 'employees'), async (req, res) => {
    const employeeNo = typeof req.params.employeeNo === 'string' ? req.params.employeeNo.trim() : '';
    if (!/^\d{5}$/.test(employeeNo)) {
        return res.status(400).json({ success: false, message: 'Provide a valid employee number.' });
    }

    try {
        const adminClient = createSupabaseAdminClient();
        const { data, error } = await adminClient
            .from('employee')
            .select('empno,firstname,lastname,gender,birthdate,hiredate,sepdate')
            .eq('empno', employeeNo)
            .eq('is_deleted', false)
            .maybeSingle();
        if (error) {
            console.error('EMPLOYEE DETAILS ERROR:', error.message);
            return res.status(503).json({ success: false, message: 'Could not load employee details. Please try again.' });
        }
        if (!data) {
            return res.status(404).json({ success: false, message: 'Active employee not found.' });
        }
        return res.json({ success: true, employee: employeeEditResponse(data) });
    } catch (error) {
        console.error('EMPLOYEE DETAILS ERROR:', error.message);
        return res.status(503).json({ success: false, message: 'Could not load employee details. Please try again.' });
    }
});

app.post('/api/employees', requireHRPermission('create', 'employees'), async (req, res) => {
    const employee = parseEmployeeInput(req.body);
    if (!employee) {
        return res.status(400).json({
            success: false,
            message: 'Enter a five-digit employee number, valid names, gender, and hire date.'
        });
    }

    try {
        const adminClient = createSupabaseAdminClient(activityActor(req.hrUser));
        const { data, error } = await adminClient
            .from('employee')
            .insert(employee)
            .select('empno')
            .single();
        if (error) {
            if (error.code === '23505') {
                return res.status(409).json({ success: false, message: 'An employee with this number already exists.' });
            }
            console.error('EMPLOYEE CREATE ERROR:', error.message);
            return res.status(503).json({ success: false, message: 'Could not add the employee. Please try again.' });
        }
        if (!data?.empno) {
            console.error('EMPLOYEE CREATE ERROR: Insert returned an invalid response.');
            return res.status(503).json({ success: false, message: 'Could not confirm the employee was added. Please try again.' });
        }
        return res.status(201).json({ success: true, employeeNo: data.empno });
    } catch (error) {
        console.error('EMPLOYEE CREATE ERROR:', error.message);
        return res.status(503).json({ success: false, message: 'Could not add the employee. Please try again.' });
    }
});

app.patch('/api/employees/:employeeNo', requireHRPermission('edit', 'employees'), async (req, res) => {
    const employeeNo = typeof req.params.employeeNo === 'string' ? req.params.employeeNo.trim() : '';
    const employee = parseEmployeeFields(req.body);
    if (!/^\d{5}$/.test(employeeNo) || !employee) {
        return res.status(400).json({
            success: false,
            message: 'Provide a valid employee number, names, gender, and hire date.'
        });
    }

    try {
        const adminClient = createSupabaseAdminClient(activityActor(req.hrUser));
        const { data, error } = await adminClient
            .from('employee')
            .update(employee)
            .eq('empno', employeeNo)
            .eq('is_deleted', false)
            .select('empno')
            .maybeSingle();
        if (error) {
            console.error('EMPLOYEE UPDATE ERROR:', error.message);
            return res.status(503).json({ success: false, message: 'Could not update the employee. Please try again.' });
        }
        if (!data?.empno) {
            return res.status(404).json({ success: false, message: 'Active employee not found.' });
        }
        return res.json({ success: true, employeeNo: data.empno });
    } catch (error) {
        console.error('EMPLOYEE UPDATE ERROR:', error.message);
        return res.status(503).json({ success: false, message: 'Could not update the employee. Please try again.' });
    }
});

app.delete('/api/employees/:employeeNo', requireHRPermission('delete', 'employees'), async (req, res) => {
    const employeeNo = typeof req.params.employeeNo === 'string' ? req.params.employeeNo.trim() : '';
    if (!/^\d{5}$/.test(employeeNo)) {
        return res.status(400).json({ success: false, message: 'Provide a valid employee number.' });
    }

    try {
        const adminClient = createSupabaseAdminClient(activityActor(req.hrUser));
        const { data, error } = await adminClient
            .from('employee')
            .update({ is_deleted: true })
            .eq('empno', employeeNo)
            .eq('is_deleted', false)
            .select('empno')
            .maybeSingle();
        if (error) {
            console.error('EMPLOYEE ARCHIVE ERROR:', error.message);
            return res.status(503).json({ success: false, message: 'Could not archive the employee. Please try again.' });
        }
        if (!data?.empno) {
            return res.status(404).json({ success: false, message: 'Active employee not found.' });
        }
        return res.json({ success: true });
    } catch (error) {
        console.error('EMPLOYEE ARCHIVE ERROR:', error.message);
        return res.status(503).json({ success: false, message: 'Could not archive the employee. Please try again.' });
    }
});

app.post('/api/employees/:employeeNo/restore', requireHRPermission('delete', 'employees'), async (req, res) => {
    const employeeNo = typeof req.params.employeeNo === 'string' ? req.params.employeeNo.trim() : '';
    if (!/^\d{5}$/.test(employeeNo)) {
        return res.status(400).json({ success: false, message: 'Provide a valid employee number.' });
    }

    try {
        const adminClient = createSupabaseAdminClient(activityActor(req.hrUser));
        const { data, error } = await adminClient
            .from('employee')
            .update({ is_deleted: false })
            .eq('empno', employeeNo)
            .eq('is_deleted', true)
            .select('empno')
            .maybeSingle();
        if (error) {
            console.error('EMPLOYEE RESTORE ERROR:', error.message);
            return res.status(503).json({ success: false, message: 'Could not restore the employee. Please try again.' });
        }
        if (!data?.empno) {
            return res.status(404).json({ success: false, message: 'Archived employee not found.' });
        }
        return res.json({ success: true });
    } catch (error) {
        console.error('EMPLOYEE RESTORE ERROR:', error.message);
        return res.status(503).json({ success: false, message: 'Could not restore the employee. Please try again.' });
    }
});

async function validateJobHistoryReferences(adminClient, employeeNo, record, action) {
    const { data: employee, error: employeeError } = await adminClient
        .from('employee')
        .select('empno,hiredate,sepdate')
        .eq('empno', employeeNo)
        .eq('is_deleted', false)
        .maybeSingle();
    if (employeeError) {
        console.error('JOB HISTORY EMPLOYEE LOOKUP ERROR:', employeeError.message);
        return { failure: { status: 503, message: `Could not ${action} job history. Please try again.` } };
    }
    if (!employee) {
        return { failure: { status: 404, message: 'Active employee not found.' } };
    }
    if ((employee.hiredate && record.effdate < employee.hiredate) ||
        (employee.sepdate && record.effdate > employee.sepdate)) {
        return { failure: { status: 400, message: 'Effective date must fall within the employee employment dates.' } };
    }

    const { data: job, error: jobError } = await adminClient
        .from('job')
        .select('jobcode')
        .eq('jobcode', record.jobcode)
        .eq('is_deleted', false)
        .maybeSingle();
    if (jobError) {
        console.error('JOB HISTORY JOB LOOKUP ERROR:', jobError.message);
        return { failure: { status: 503, message: `Could not ${action} job history. Please try again.` } };
    }
    if (!job) {
        return { failure: { status: 400, message: 'Select an active job.' } };
    }

    if (record.deptcode) {
        const { data: department, error: departmentError } = await adminClient
            .from('department')
            .select('deptcode')
            .eq('deptcode', record.deptcode)
            .eq('is_deleted', false)
            .maybeSingle();
        if (departmentError) {
            console.error('JOB HISTORY DEPARTMENT LOOKUP ERROR:', departmentError.message);
            return { failure: { status: 503, message: `Could not ${action} job history. Please try again.` } };
        }
        if (!department) {
            return { failure: { status: 400, message: 'Select an active department.' } };
        }
    }

    return { employee, failure: null };
}

app.get('/api/employees/:employeeNo/job-history', requireHRPermission('view_job_history', 'job history'), async (req, res) => {
    const employeeNo = typeof req.params.employeeNo === 'string' ? req.params.employeeNo.trim() : '';
    if (!/^\d{5}$/.test(employeeNo)) {
        return res.status(400).json({ success: false, message: 'Provide a valid employee number.' });
    }

    try {
        const adminClient = createSupabaseAdminClient();
        const { data: employee, error: employeeError } = await adminClient
            .from('employee')
            .select('empno')
            .eq('empno', employeeNo)
            .eq('is_deleted', false)
            .maybeSingle();
        if (employeeError) {
            console.error('JOB HISTORY EMPLOYEE LOOKUP ERROR:', employeeError.message);
            return res.status(503).json({ success: false, message: 'Could not load job history. Please try again.' });
        }
        if (!employee) {
            return res.status(404).json({ success: false, message: 'Active employee not found.' });
        }

        const records = [];
        for (let offset = 0; ; offset += priceHistoryFetchPageSize) {
            const { data, error } = await adminClient
                .from('jobhistory')
                .select('empno,jobcode,effdate,salary,deptcode,is_deleted,stamp')
                .eq('empno', employeeNo)
                .eq('is_deleted', false)
                .order('effdate', { ascending: false })
                .order('jobcode', { ascending: true })
                .range(offset, offset + priceHistoryFetchPageSize - 1);
            if (error) {
                console.error('JOB HISTORY LIST ERROR:', error.message);
                return res.status(503).json({ success: false, message: 'Could not load job history. Please try again.' });
            }
            if (!Array.isArray(data) || data.some((record) =>
                typeof record.jobcode !== 'string' ||
                typeof record.effdate !== 'string' ||
                (record.salary !== null && !Number.isFinite(Number(record.salary))) ||
                (record.deptcode !== null && typeof record.deptcode !== 'string'))) {
                console.error('JOB HISTORY LIST ERROR: Job history query returned an invalid response.');
                return res.status(503).json({ success: false, message: 'Could not load job history. Please try again.' });
            }

            records.push(...data);
            if (data.length < priceHistoryFetchPageSize) {
                break;
            }
        }

        const [jobOptionsResult, departmentOptionsResult] = await Promise.all([
            fetchActiveJobHistoryOptions(adminClient, 'job', 'jobcode,jobdesc', 'jobcode'),
            fetchActiveJobHistoryOptions(adminClient, 'department', 'deptcode,deptname', 'deptcode')
        ]);
        if (jobOptionsResult.error) {
            console.error('JOB HISTORY JOB OPTIONS ERROR:', jobOptionsResult.error.message);
            return res.status(503).json({ success: false, message: 'Could not load job history options. Please try again.' });
        }
        if (departmentOptionsResult.error) {
            console.error('JOB HISTORY DEPARTMENT OPTIONS ERROR:', departmentOptionsResult.error.message);
            return res.status(503).json({ success: false, message: 'Could not load job history options. Please try again.' });
        }
        if (jobOptionsResult.data.some((job) =>
            typeof job.jobcode !== 'string' || (job.jobdesc !== null && typeof job.jobdesc !== 'string')) ||
            departmentOptionsResult.data.some((department) =>
                typeof department.deptcode !== 'string' ||
                (department.deptname !== null && typeof department.deptname !== 'string'))) {
            console.error('JOB HISTORY OPTIONS ERROR: Reference query returned invalid records.');
            return res.status(503).json({ success: false, message: 'Could not load job history options. Please try again.' });
        }
        return res.json({
            success: true,
            records: records.map(jobHistoryResponse),
            jobs: jobOptionsResult.data.map((job) => ({ code: job.jobcode, description: job.jobdesc || '' })),
            departments: departmentOptionsResult.data.map((department) => ({
                code: department.deptcode,
                name: department.deptname || ''
            }))
        });
    } catch (error) {
        console.error('JOB HISTORY LIST ERROR:', error.message);
        return res.status(503).json({ success: false, message: 'Could not load job history. Please try again.' });
    }
});

app.post('/api/employees/:employeeNo/job-history',
    requireHRPermission('view_job_history', 'job history'),
    requireHRPermission('create', 'job history'),
    async (req, res) => {
    const employeeNo = typeof req.params.employeeNo === 'string' ? req.params.employeeNo.trim() : '';
    const record = parseJobHistoryInput(req.body);
    if (!/^\d{5}$/.test(employeeNo) || !record) {
        return res.status(400).json({
            success: false,
            message: 'Enter a valid job, effective date, non-negative salary, and optional department.'
        });
    }

    try {
        const adminClient = createSupabaseAdminClient(activityActor(req.hrUser));
        const validation = await validateJobHistoryReferences(adminClient, employeeNo, record, 'add');
        if (validation.failure) {
            return res.status(validation.failure.status).json({ success: false, message: validation.failure.message });
        }

        const { data, error } = await adminClient
            .from('jobhistory')
            .insert({ empno: employeeNo, ...record })
            .select('empno,jobcode,effdate,salary,deptcode,stamp')
            .single();
        if (error) {
            if (error.code === '23505') {
                return res.status(409).json({ success: false, message: 'A job history record already exists for this employee, job, and effective date.' });
            }
            console.error('JOB HISTORY CREATE ERROR:', error.message);
            return res.status(503).json({ success: false, message: 'Could not add job history. Please try again.' });
        }
        if (!data?.jobcode || !data?.effdate) {
            console.error('JOB HISTORY CREATE ERROR: Insert returned an invalid response.');
            return res.status(503).json({ success: false, message: 'Could not confirm the job history was added. Please try again.' });
        }
        return res.status(201).json({ success: true, record: jobHistoryResponse(data) });
    } catch (error) {
        console.error('JOB HISTORY CREATE ERROR:', error.message);
        return res.status(503).json({ success: false, message: 'Could not add job history. Please try again.' });
    }
});

app.patch('/api/employees/:employeeNo/job-history/:jobCode/:effectiveDate',
    requireHRPermission('view_job_history', 'job history'),
    requireHRPermission('edit', 'job history'),
    async (req, res) => {
    const employeeNo = typeof req.params.employeeNo === 'string' ? req.params.employeeNo.trim() : '';
    const jobCode = typeof req.params.jobCode === 'string' ? req.params.jobCode.trim().toUpperCase() : '';
    const effectiveDate = req.params.effectiveDate;
    const record = parseJobHistoryInput(req.body);
    if (!/^\d{5}$/.test(employeeNo) || !/^[A-Z0-9]{1,4}$/.test(jobCode) ||
        !validEmployeeDate(effectiveDate) || !record) {
        return res.status(400).json({ success: false, message: 'Provide a valid employee, history key, and updated job history details.' });
    }

    try {
        const adminClient = createSupabaseAdminClient(activityActor(req.hrUser));
        const validation = await validateJobHistoryReferences(adminClient, employeeNo, record, 'update');
        if (validation.failure) {
            return res.status(validation.failure.status).json({ success: false, message: validation.failure.message });
        }

        const { data, error } = await adminClient
            .from('jobhistory')
            .update(record)
            .eq('empno', employeeNo)
            .eq('jobcode', jobCode)
            .eq('effdate', effectiveDate)
            .eq('is_deleted', false)
            .select('empno,jobcode,effdate,salary,deptcode,stamp')
            .maybeSingle();
        if (error) {
            if (error.code === '23505') {
                return res.status(409).json({ success: false, message: 'A job history record already exists for this employee, job, and effective date.' });
            }
            console.error('JOB HISTORY UPDATE ERROR:', error.message);
            return res.status(503).json({ success: false, message: 'Could not update job history. Please try again.' });
        }
        if (!data?.jobcode || !data?.effdate) {
            return res.status(404).json({ success: false, message: 'Job history record not found.' });
        }
        return res.json({ success: true, record: jobHistoryResponse(data) });
    } catch (error) {
        console.error('JOB HISTORY UPDATE ERROR:', error.message);
        return res.status(503).json({ success: false, message: 'Could not update job history. Please try again.' });
    }
});

app.delete('/api/employees/:employeeNo/job-history/:jobCode/:effectiveDate',
    requireHRPermission('view_job_history', 'job history'),
    requireHRPermission('delete', 'job history'),
    async (req, res) => {
    const employeeNo = typeof req.params.employeeNo === 'string' ? req.params.employeeNo.trim() : '';
    const jobCode = typeof req.params.jobCode === 'string' ? req.params.jobCode.trim().toUpperCase() : '';
    const effectiveDate = req.params.effectiveDate;
    if (!/^\d{5}$/.test(employeeNo) || !/^[A-Z0-9]{1,4}$/.test(jobCode) ||
        !validEmployeeDate(effectiveDate)) {
        return res.status(400).json({ success: false, message: 'Provide a valid employee number, job code, and effective date.' });
    }

    try {
        const adminClient = createSupabaseAdminClient(activityActor(req.hrUser));
        const { data: employee, error: employeeError } = await adminClient
            .from('employee')
            .select('empno')
            .eq('empno', employeeNo)
            .eq('is_deleted', false)
            .maybeSingle();
        if (employeeError) {
            console.error('JOB HISTORY EMPLOYEE LOOKUP ERROR:', employeeError.message);
            return res.status(503).json({ success: false, message: 'Could not delete job history. Please try again.' });
        }
        if (!employee) {
            return res.status(404).json({ success: false, message: 'Active employee not found.' });
        }

        const { data, error } = await adminClient
            .from('jobhistory')
            .update({ is_deleted: true })
            .eq('empno', employeeNo)
            .eq('jobcode', jobCode)
            .eq('effdate', effectiveDate)
            .eq('is_deleted', false)
            .select('effdate')
            .maybeSingle();
        if (error) {
            console.error('JOB HISTORY DELETE ERROR:', error.message);
            return res.status(503).json({ success: false, message: 'Could not delete job history. Please try again.' });
        }
        if (!data?.effdate) {
            return res.status(404).json({ success: false, message: 'Job history record not found.' });
        }
        return res.json({ success: true });
    } catch (error) {
        console.error('JOB HISTORY DELETE ERROR:', error.message);
        return res.status(503).json({ success: false, message: 'Could not delete job history. Please try again.' });
    }
});

app.get('/api/customers', async (req, res) => {
    const accessToken = getBearerToken(req);
    if (!accessToken) {
        return res.status(401).json({ success: false, message: 'Please sign in to continue.' });
    }

    const searchParam = req.query.search;
    const statusParam = req.query.status;
    const pageParam = req.query.page;
    const deletedParam = req.query.deleted;
    if ((searchParam !== undefined && typeof searchParam !== 'string') ||
        (statusParam !== undefined && typeof statusParam !== 'string') ||
        (pageParam !== undefined && typeof pageParam !== 'string') ||
        (deletedParam !== undefined && typeof deletedParam !== 'string')) {
        return res.status(400).json({ success: false, message: 'Provide a valid customer search, status, and page.' });
    }

    const search = (searchParam || '').trim();
    const status = statusParam || 'all';
    const page = pageParam === undefined ? 1 : Number(pageParam);
    const deletedOnly = deletedParam === 'true';
    if (search.length > 100 || !['all', 'active', 'inactive'].includes(status) ||
        !Number.isSafeInteger(page) || page < 1 || page > 1000000 ||
        (deletedParam !== undefined && !['true', 'false'].includes(deletedParam))) {
        return res.status(400).json({ success: false, message: 'Provide a valid customer search, status, and page.' });
    }

    try {
        const client = createSupabaseClient();
        const { data: userData, error: userError } = await client.auth.getUser(accessToken);
        if (userError || !userData.user) {
            return res.status(401).json({ success: false, message: 'Your session has expired. Please sign in again.' });
        }
        if (isBlocked(userData.user)) {
            return res.status(403).json({
                success: false,
                message: 'Your account has been blocked. Contact an administrator.'
            });
        }
        const customerPermissions = normalizePermissions(userData.user.app_metadata?.permissions).customer;
        if (!customerPermissions.view &&
            !isAdmin(userData.user)) {
            return res.status(403).json({ success: false, message: 'You do not have permission to view customers.' });
        }
        if (deletedOnly && !customerPermissions.delete && !isAdmin(userData.user)) {
            return res.status(403).json({ success: false, message: 'You do not have permission to view archived customers.' });
        }

        const adminClient = createSupabaseAdminClient();
        const { data, error } = await adminClient.rpc(
            deletedOnly ? 'search_deleted_customers' : 'search_customers',
            {
                p_search: search,
                p_status: status === 'all' ? null : status,
                p_limit: 25,
                p_offset: (page - 1) * 25
            }
        );
        if (error) {
            console.error('CUSTOMER LIST ERROR:', error.message);
            return res.status(503).json({ success: false, message: 'Could not load customers. Please try again.' });
        }
        if (!Array.isArray(data)) {
            console.error('CUSTOMER LIST ERROR: Search function returned an invalid response.');
            return res.status(503).json({ success: false, message: 'Could not load customers. Please try again.' });
        }

        const rows = data;
        return res.json({
            success: true,
            customers: rows.map((customer) => ({
                id: customer.id,
                fullName: customer.full_name,
                email: customer.email,
                phone: customer.phone,
                status: customer.status,
                createdAt: customer.created_at,
                stamp: {
                    action: customer.stamp_action || 'CREATED',
                    actor: customer.stamp_actor || 'system',
                    at: customer.stamp_at || customer.created_at
                }
            })),
            total: Number(rows[0]?.total_count || 0),
            page,
            pageSize: 25
        });
    } catch (error) {
        console.error('CUSTOMER LIST ERROR:', error.message);
        return res.status(503).json({ success: false, message: 'Could not load customers. Please try again.' });
    }
});

app.get('/api/products', async (req, res) => {
    const accessToken = getBearerToken(req);
    if (!accessToken) {
        return res.status(401).json({ success: false, message: 'Please sign in to continue.' });
    }

    const searchParam = req.query.search;
    const statusParam = req.query.status;
    const unitParam = req.query.unit;
    const pageParam = req.query.page;
    const deletedParam = req.query.deleted;
    if ((searchParam !== undefined && typeof searchParam !== 'string') ||
        (statusParam !== undefined && typeof statusParam !== 'string') ||
        (unitParam !== undefined && typeof unitParam !== 'string') ||
        (pageParam !== undefined && typeof pageParam !== 'string') ||
        (deletedParam !== undefined && typeof deletedParam !== 'string')) {
        return res.status(400).json({ success: false, message: 'Provide a valid product search, status, unit, page, and archive filter.' });
    }

    const search = (searchParam || '').trim();
    const status = (statusParam || 'all').trim().toLowerCase();
    const unit = (unitParam || 'all').trim().toLowerCase();
    const page = pageParam === undefined ? 1 : Number(pageParam);
    const deletedOnly = deletedParam === 'true';
    const validFilter = (value, maxLength) =>
        value === 'all' || (value.length > 0 && value.length <= maxLength && /^[a-z0-9 _-]+$/.test(value));
    if (search.length > 100 || !validFilter(status, 30) || !validFilter(unit, 20) ||
        !Number.isSafeInteger(page) || page < 1 || page > 1000000 ||
        (deletedParam !== undefined && !['true', 'false'].includes(deletedParam))) {
        return res.status(400).json({ success: false, message: 'Provide a valid product search, status, unit, page, and archive filter.' });
    }

    try {
        const client = createSupabaseClient();
        const { data: userData, error: userError } = await client.auth.getUser(accessToken);
        if (userError || !userData.user) {
            return res.status(401).json({ success: false, message: 'Your session has expired. Please sign in again.' });
        }
        if (isBlocked(userData.user) || isPending(userData.user)) {
            return res.status(403).json({
                success: false,
                message: isBlocked(userData.user)
                    ? 'Your account has been blocked. Contact an administrator.'
                    : 'Your account is pending approval.'
            });
        }
        const productPermissions = normalizePermissions(userData.user.app_metadata?.permissions).product;
        if (!productPermissions.view && !isAdmin(userData.user)) {
            return res.status(403).json({ success: false, message: 'You do not have permission to view products.' });
        }
        if (deletedOnly && !productPermissions.delete && !isAdmin(userData.user)) {
            return res.status(403).json({ success: false, message: 'You do not have permission to view archived products.' });
        }

        const adminClient = createSupabaseAdminClient();
        const allProducts = [];
        for (let offset = 0; ; offset += productFetchPageSize) {
            const { data, error } = await adminClient
                .from('product')
                .select('prodcode,description,unit,status,is_deleted,stamp')
                .eq('is_deleted', deletedOnly)
                .order('prodcode', { ascending: true })
                .range(offset, offset + productFetchPageSize - 1);
            if (error) {
                console.error('PRODUCT LIST ERROR:', error.message);
                return res.status(503).json({ success: false, message: 'Could not load products. Please try again.' });
            }
            if (!Array.isArray(data)) {
                console.error('PRODUCT LIST ERROR: Product query returned an invalid response.');
                return res.status(503).json({ success: false, message: 'Could not load products. Please try again.' });
            }

            allProducts.push(...data);
            if (data.length < productFetchPageSize) {
                break;
            }
        }

        const matches = allProducts.filter((product) => {
            const searchableText = `${product.prodcode || ''} ${product.description || ''}`.toLowerCase();
            return (!search || searchableText.includes(search.toLowerCase())) &&
                (status === 'all' || String(product.status || '').trim().toLowerCase() === status) &&
                (unit === 'all' || String(product.unit || '').trim().toLowerCase() === unit);
        });
        const units = [...new Set(allProducts
            .map((product) => String(product.unit || '').trim())
            .filter(Boolean))]
            .sort((left, right) => left.localeCompare(right));
        const statuses = [...new Set(allProducts
            .map((product) => String(product.status || '').trim())
            .filter(Boolean))]
            .sort((left, right) => left.localeCompare(right));
        const pageProducts = matches.slice((page - 1) * productPageSize, page * productPageSize);
        const currentPriceByCode = new Map();
        let unresolvedProductCodes = deletedOnly ? [] : pageProducts.map((product) => product.prodcode);
        const today = new Date().toISOString().slice(0, 10);
        while (unresolvedProductCodes.length) {
            const { data, error } = await adminClient
                .from('pricehist')
                .select('prodcode,effdate,unitprice')
                .in('prodcode', unresolvedProductCodes)
                .eq('is_deleted', false)
                .lte('effdate', today)
                .order('effdate', { ascending: false })
                .order('prodcode', { ascending: true })
                .range(0, priceHistoryFetchPageSize - 1);
            if (error) {
                console.error('CURRENT PRODUCT PRICE ERROR:', error.message);
                return res.status(503).json({ success: false, message: 'Could not load current product prices. Please try again.' });
            }
            if (!Array.isArray(data)) {
                console.error('CURRENT PRODUCT PRICE ERROR: Price query returned an invalid response.');
                return res.status(503).json({ success: false, message: 'Could not load current product prices. Please try again.' });
            }

            const requestedProductCodes = new Set(unresolvedProductCodes);
            for (const price of data) {
                if (!requestedProductCodes.has(price.prodcode)) {
                    console.error('CURRENT PRODUCT PRICE ERROR: Price query returned an invalid product code.');
                    return res.status(503).json({ success: false, message: 'Could not load current product prices. Please try again.' });
                }
                if (currentPriceByCode.has(price.prodcode)) {
                    continue;
                }
                const unitPrice = Number(price.unitprice);
                if (!price.effdate || !Number.isFinite(unitPrice) || unitPrice <= 0) {
                    console.error('CURRENT PRODUCT PRICE ERROR: Price query returned an invalid price record.');
                    return res.status(503).json({ success: false, message: 'Could not load current product prices. Please try again.' });
                }
                currentPriceByCode.set(price.prodcode, {
                    effectiveDate: price.effdate,
                    unitPrice
                });
            }
            if (data.length < priceHistoryFetchPageSize) {
                break;
            }
            unresolvedProductCodes = unresolvedProductCodes.filter((code) => !currentPriceByCode.has(code));
        }

        return res.json({
            success: true,
            products: pageProducts.map((product) => ({
                code: product.prodcode,
                description: product.description,
                unit: product.unit,
                status: product.status,
                currentPrice: currentPriceByCode.get(product.prodcode)?.unitPrice ?? null,
                currentPriceEffectiveDate: currentPriceByCode.get(product.prodcode)?.effectiveDate ?? null,
                stamp: product.stamp
            })),
            units,
            statuses,
            total: matches.length,
            page,
            pageSize: productPageSize
        });
    } catch (error) {
        console.error('PRODUCT LIST ERROR:', error.message);
        return res.status(503).json({ success: false, message: 'Could not load products. Please try again.' });
    }
});

function requireSalesPermission(action) {
    return async (req, res, next) => {
        const accessToken = getBearerToken(req);
        if (!accessToken) {
            return res.status(401).json({ success: false, message: 'Please sign in to continue.' });
        }

        try {
            const client = createSupabaseClient();
            const { data, error } = await client.auth.getUser(accessToken);
            if (error || !data.user) {
                return res.status(401).json({ success: false, message: 'Your session has expired. Please sign in again.' });
            }
            if (isBlocked(data.user) || isPending(data.user)) {
                return res.status(403).json({
                    success: false,
                    message: isBlocked(data.user)
                        ? 'Your account has been blocked. Contact an administrator.'
                        : 'Your account is pending approval.'
                });
            }
            if (!normalizePermissions(data.user.app_metadata?.permissions).sales[action] &&
                !isAdmin(data.user)) {
                return res.status(403).json({
                    success: false,
                    message: `You do not have permission to ${action} sales.`
                });
            }

            req.salesUser = data.user;
            return next();
        } catch (error) {
            console.error('SALES AUTHORIZATION ERROR:', error.message);
            return res.status(503).json({
                success: false,
                message: 'Could not verify sales permissions. Please try again.'
            });
        }
    };
}

function requireSalesListPermission(req, res, next) {
    const action = req.query.deleted === 'true' ? 'delete' : 'view';
    return requireSalesPermission(action)(req, res, next);
}

function requireProductPermission(action) {
    return async (req, res, next) => {
        const accessToken = getBearerToken(req);
        if (!accessToken) {
            return res.status(401).json({ success: false, message: 'Please sign in to continue.' });
        }

        try {
            const client = createSupabaseClient();
            const { data, error } = await client.auth.getUser(accessToken);
            if (error || !data.user) {
                return res.status(401).json({ success: false, message: 'Your session has expired. Please sign in again.' });
            }
            if (isBlocked(data.user) || isPending(data.user)) {
                return res.status(403).json({
                    success: false,
                    message: isBlocked(data.user)
                        ? 'Your account has been blocked. Contact an administrator.'
                        : 'Your account is pending approval.'
                });
            }
            if (!normalizePermissions(data.user.app_metadata?.permissions).product[action] &&
                !isAdmin(data.user)) {
                return res.status(403).json({ success: false, message: `You do not have permission to ${action} products.` });
            }

            req.productUser = data.user;
            return next();
        } catch (error) {
            console.error('PRODUCT AUTHORIZATION ERROR:', error.message);
            return res.status(503).json({
                success: false,
                message: 'Could not verify product permissions. Please try again.'
            });
        }
    };
}

const productUnits = ['pc', 'ea', 'mtr', 'pkg', 'ltr'];

function parseProductDetails(value) {
    const description = typeof value?.description === 'string' ? value.description.trim() : '';
    const unit = typeof value?.unit === 'string' ? value.unit.trim().toLowerCase() : '';
    const status = typeof value?.status === 'string' ? value.status.trim().toLowerCase() : '';
    if (!description || description.length > 30 ||
        !productUnits.includes(unit) ||
        !['active', 'inactive'].includes(status)) {
        return null;
    }

    return {
        description,
        unit,
        status: status === 'active' ? 'Active' : 'Inactive'
    };
}

app.post('/api/products', requireProductPermission('create'), async (req, res) => {
    const code = typeof req.body?.code === 'string' ? req.body.code.trim().toUpperCase() : '';
    const details = parseProductDetails(req.body);
    if (!/^[A-Z0-9]{1,6}$/.test(code) || !details) {
        return res.status(400).json({
            success: false,
            message: 'Enter a product code of up to 6 letters or numbers, a description of up to 30 characters, a valid unit, and a product status.'
        });
    }

    try {
        const adminClient = createSupabaseAdminClient(activityActor(req.productUser));
        const { data, error } = await adminClient
            .from('product')
            .insert({ prodcode: code, ...details })
            .select('prodcode,description,unit,status,stamp')
            .single();
        if (error) {
            if (error.code === '23505') {
                return res.status(409).json({ success: false, message: 'That product code already exists.' });
            }
            console.error('PRODUCT CREATE ERROR:', error.message);
            return res.status(503).json({ success: false, message: 'Could not create the product. Please try again.' });
        }
        if (!data?.prodcode) {
            console.error('PRODUCT CREATE ERROR: Insert returned an invalid response.');
            return res.status(503).json({ success: false, message: 'Could not confirm product creation. Please try again.' });
        }
        return res.status(201).json({
            success: true,
            product: {
                code: data.prodcode,
                description: data.description,
                unit: data.unit,
                status: data.status,
                stamp: data.stamp
            }
        });
    } catch (error) {
        console.error('PRODUCT CREATE ERROR:', error.message);
        return res.status(503).json({ success: false, message: 'Could not create the product. Please try again.' });
    }
});

app.patch('/api/products/:code', requireProductPermission('edit'), async (req, res) => {
    const code = typeof req.params.code === 'string' ? req.params.code.trim().toUpperCase() : '';
    const submittedCode = req.body?.code;
    if (!/^[A-Z0-9]{1,6}$/.test(code) ||
        (submittedCode !== undefined &&
            (typeof submittedCode !== 'string' || submittedCode.trim().toUpperCase() !== code))) {
        return res.status(400).json({ success: false, message: 'Provide a valid product code. Product codes cannot be changed.' });
    }
    const details = parseProductDetails(req.body);
    if (!details) {
        return res.status(400).json({
            success: false,
            message: 'Enter a description of up to 30 characters, a valid unit, and a product status.'
        });
    }

    try {
        const adminClient = createSupabaseAdminClient(activityActor(req.productUser));
        const { data, error } = await adminClient
            .from('product')
            .update(details)
            .eq('prodcode', code)
            .eq('is_deleted', false)
            .select('prodcode,description,unit,status,stamp')
            .maybeSingle();
        if (error) {
            console.error('PRODUCT UPDATE ERROR:', error.message);
            return res.status(503).json({ success: false, message: 'Could not update the product. Please try again.' });
        }
        if (!data) {
            return res.status(404).json({ success: false, message: 'Product not found.' });
        }
        if (!data.prodcode) {
            console.error('PRODUCT UPDATE ERROR: Update returned an invalid response.');
            return res.status(503).json({ success: false, message: 'Could not confirm the product update. Please try again.' });
        }
        return res.json({
            success: true,
            product: {
                code: data.prodcode,
                description: data.description,
                unit: data.unit,
                status: data.status,
                stamp: data.stamp
            }
        });
    } catch (error) {
        console.error('PRODUCT UPDATE ERROR:', error.message);
        return res.status(503).json({ success: false, message: 'Could not update the product. Please try again.' });
    }
});

app.delete('/api/products/:code', requireProductPermission('delete'), async (req, res) => {
    const code = typeof req.params.code === 'string' ? req.params.code.trim().toUpperCase() : '';
    if (!/^[A-Z0-9]{1,6}$/.test(code)) {
        return res.status(400).json({ success: false, message: 'Provide a valid product code.' });
    }

    try {
        const adminClient = createSupabaseAdminClient(activityActor(req.productUser));
        const { data, error } = await adminClient
            .from('product')
            .update({ is_deleted: true })
            .eq('prodcode', code)
            .eq('is_deleted', false)
            .select('prodcode')
            .maybeSingle();
        if (error) {
            if (error.code === 'P0001') {
                return res.status(409).json({
                    success: false,
                    message: 'Cannot archive this product while active sales or price history records still reference it.'
                });
            }
            console.error('PRODUCT ARCHIVE ERROR:', error.message);
            return res.status(503).json({ success: false, message: 'Could not archive the product. Please try again.' });
        }
        if (!data?.prodcode) {
            return res.status(404).json({ success: false, message: 'Active product not found.' });
        }
        return res.json({ success: true });
    } catch (error) {
        console.error('PRODUCT ARCHIVE ERROR:', error.message);
        return res.status(503).json({ success: false, message: 'Could not archive the product. Please try again.' });
    }
});

app.post('/api/products/:code/restore', requireProductPermission('delete'), async (req, res) => {
    const code = typeof req.params.code === 'string' ? req.params.code.trim().toUpperCase() : '';
    if (!/^[A-Z0-9]{1,6}$/.test(code)) {
        return res.status(400).json({ success: false, message: 'Provide a valid product code.' });
    }

    try {
        const adminClient = createSupabaseAdminClient(activityActor(req.productUser));
        const { data, error } = await adminClient
            .from('product')
            .update({ is_deleted: false })
            .eq('prodcode', code)
            .eq('is_deleted', true)
            .select('prodcode')
            .maybeSingle();
        if (error) {
            console.error('PRODUCT RESTORE ERROR:', error.message);
            return res.status(503).json({ success: false, message: 'Could not restore the product. Please try again.' });
        }
        if (!data?.prodcode) {
            return res.status(404).json({ success: false, message: 'Archived product not found.' });
        }
        return res.json({ success: true });
    } catch (error) {
        console.error('PRODUCT RESTORE ERROR:', error.message);
        return res.status(503).json({ success: false, message: 'Could not restore the product. Please try again.' });
    }
});

function validEffectiveDate(value) {
    if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) {
        return false;
    }

    const [year, month, day] = value.split('-').map(Number);
    const date = new Date(0);
    date.setUTCHours(0, 0, 0, 0);
    date.setUTCFullYear(year, month - 1, day);
    return year > 0 && date.getUTCFullYear() === year &&
        date.getUTCMonth() === month - 1 && date.getUTCDate() === day;
}

function parsePriceHistoryInput(value) {
    const effectiveDate = typeof value?.effectiveDate === 'string' ? value.effectiveDate.trim() : '';
    const unitPriceText = typeof value?.unitPrice === 'number'
        ? String(value.unitPrice)
        : typeof value?.unitPrice === 'string' ? value.unitPrice.trim() : '';
    if (!validEffectiveDate(effectiveDate) || !/^\d{1,8}(?:\.\d{1,2})?$/.test(unitPriceText)) {
        return null;
    }

    const unitPrice = Number(unitPriceText);
    if (!Number.isFinite(unitPrice) || unitPrice <= 0) {
        return null;
    }
    return { effdate: effectiveDate, unitprice: unitPrice };
}

async function findActiveProduct(adminClient, code) {
    return adminClient
        .from('product')
        .select('prodcode')
        .eq('prodcode', code)
        .eq('is_deleted', false)
        .maybeSingle();
}

function publicPriceHistoryEntry(price, user) {
    const entry = {
        effectiveDate: price.effdate,
        unitPrice: Number(price.unitprice)
    };
    if (isAdmin(user)) {
        entry.stamp = price.stamp;
    }
    return entry;
}

app.get('/api/products/:code/prices', requireProductPermission('view'), async (req, res) => {
    const code = typeof req.params.code === 'string' ? req.params.code.trim().toUpperCase() : '';
    if (!/^[A-Z0-9]{1,6}$/.test(code)) {
        return res.status(400).json({ success: false, message: 'Provide a valid product code.' });
    }

    try {
        const adminClient = createSupabaseAdminClient();
        const { data: product, error: productError } = await findActiveProduct(adminClient, code);
        if (productError) {
            console.error('PRICE HISTORY PRODUCT LOOKUP ERROR:', productError.message);
            return res.status(503).json({ success: false, message: 'Could not load price history. Please try again.' });
        }
        if (!product) {
            return res.status(404).json({ success: false, message: 'Active product not found.' });
        }

        const prices = [];
        const includeStamp = isAdmin(req.productUser);
        for (let offset = 0; ; offset += priceHistoryFetchPageSize) {
            const { data, error } = await adminClient
                .from('pricehist')
                .select(includeStamp
                    ? 'prodcode,effdate,unitprice,is_deleted,stamp'
                    : 'prodcode,effdate,unitprice,is_deleted')
                .eq('prodcode', code)
                .eq('is_deleted', false)
                .order('effdate', { ascending: false })
                .range(offset, offset + priceHistoryFetchPageSize - 1);
            if (error) {
                console.error('PRICE HISTORY LIST ERROR:', error.message);
                return res.status(503).json({ success: false, message: 'Could not load price history. Please try again.' });
            }
            if (!Array.isArray(data)) {
                console.error('PRICE HISTORY LIST ERROR: Price query returned an invalid response.');
                return res.status(503).json({ success: false, message: 'Could not load price history. Please try again.' });
            }

            prices.push(...data);
            if (data.length < priceHistoryFetchPageSize) {
                break;
            }
        }
        return res.json({
            success: true,
            prices: prices.map((price) => publicPriceHistoryEntry(price, req.productUser))
        });
    } catch (error) {
        console.error('PRICE HISTORY LIST ERROR:', error.message);
        return res.status(503).json({ success: false, message: 'Could not load price history. Please try again.' });
    }
});

app.post('/api/products/:code/prices', requireProductPermission('create'), async (req, res) => {
    const code = typeof req.params.code === 'string' ? req.params.code.trim().toUpperCase() : '';
    const price = parsePriceHistoryInput(req.body);
    if (!/^[A-Z0-9]{1,6}$/.test(code) || !price) {
        return res.status(400).json({
            success: false,
            message: 'Enter a valid effective date and a price greater than zero with up to two decimal places.'
        });
    }

    try {
        const adminClient = createSupabaseAdminClient(activityActor(req.productUser));
        const { data: product, error: productError } = await findActiveProduct(adminClient, code);
        if (productError) {
            console.error('PRICE HISTORY PRODUCT LOOKUP ERROR:', productError.message);
            return res.status(503).json({ success: false, message: 'Could not add the price. Please try again.' });
        }
        if (!product) {
            return res.status(404).json({ success: false, message: 'Active product not found.' });
        }

        const includeStamp = isAdmin(req.productUser);
        const { data, error } = await adminClient
            .from('pricehist')
            .insert({ prodcode: code, ...price })
            .select(includeStamp
                ? 'prodcode,effdate,unitprice,stamp'
                : 'prodcode,effdate,unitprice')
            .single();
        if (error) {
            if (error.code === '23505') {
                return res.status(409).json({
                    success: false,
                    message: 'A price record already exists for this product and effective date.'
                });
            }
            console.error('PRICE HISTORY CREATE ERROR:', error.message);
            return res.status(503).json({ success: false, message: 'Could not add the price. Please try again.' });
        }
        if (!data?.effdate) {
            console.error('PRICE HISTORY CREATE ERROR: Insert returned an invalid response.');
            return res.status(503).json({ success: false, message: 'Could not confirm the price was added. Please try again.' });
        }
        return res.status(201).json({
            success: true,
            price: publicPriceHistoryEntry(data, req.productUser)
        });
    } catch (error) {
        console.error('PRICE HISTORY CREATE ERROR:', error.message);
        return res.status(503).json({ success: false, message: 'Could not add the price. Please try again.' });
    }
});

app.patch('/api/products/:code/prices/:effectiveDate', requireProductPermission('edit'), async (req, res) => {
    const code = typeof req.params.code === 'string' ? req.params.code.trim().toUpperCase() : '';
    const effectiveDate = req.params.effectiveDate;
    const price = parsePriceHistoryInput(req.body);
    if (!/^[A-Z0-9]{1,6}$/.test(code) || !validEffectiveDate(effectiveDate) || !price) {
        return res.status(400).json({
            success: false,
            message: 'Provide a valid product code, existing effective date, and updated price details.'
        });
    }

    try {
        const adminClient = createSupabaseAdminClient(activityActor(req.productUser));
        const includeStamp = isAdmin(req.productUser);
        const { data, error } = await adminClient
            .from('pricehist')
            .update(price)
            .eq('prodcode', code)
            .eq('effdate', effectiveDate)
            .eq('is_deleted', false)
            .select(includeStamp
                ? 'prodcode,effdate,unitprice,stamp'
                : 'prodcode,effdate,unitprice')
            .maybeSingle();
        if (error) {
            if (error.code === '23505') {
                return res.status(409).json({
                    success: false,
                    message: 'A price record already exists for this product and effective date.'
                });
            }
            console.error('PRICE HISTORY UPDATE ERROR:', error.message);
            return res.status(503).json({ success: false, message: 'Could not update the price. Please try again.' });
        }
        if (!data?.effdate) {
            return res.status(404).json({ success: false, message: 'Price history record not found.' });
        }
        return res.json({
            success: true,
            price: publicPriceHistoryEntry(data, req.productUser)
        });
    } catch (error) {
        console.error('PRICE HISTORY UPDATE ERROR:', error.message);
        return res.status(503).json({ success: false, message: 'Could not update the price. Please try again.' });
    }
});

app.delete('/api/products/:code/prices/:effectiveDate', requireProductPermission('delete'), async (req, res) => {
    const code = typeof req.params.code === 'string' ? req.params.code.trim().toUpperCase() : '';
    const effectiveDate = req.params.effectiveDate;
    if (!/^[A-Z0-9]{1,6}$/.test(code) || !validEffectiveDate(effectiveDate)) {
        return res.status(400).json({ success: false, message: 'Provide a valid product code and effective date.' });
    }

    try {
        const adminClient = createSupabaseAdminClient(activityActor(req.productUser));
        const { data, error } = await adminClient
            .from('pricehist')
            .update({ is_deleted: true })
            .eq('prodcode', code)
            .eq('effdate', effectiveDate)
            .eq('is_deleted', false)
            .select('effdate')
            .maybeSingle();
        if (error) {
            console.error('PRICE HISTORY DELETE ERROR:', error.message);
            return res.status(503).json({ success: false, message: 'Could not delete the price. Please try again.' });
        }
        if (!data?.effdate) {
            return res.status(404).json({ success: false, message: 'Price history record not found.' });
        }
        return res.json({ success: true });
    } catch (error) {
        console.error('PRICE HISTORY DELETE ERROR:', error.message);
        return res.status(503).json({ success: false, message: 'Could not delete the price. Please try again.' });
    }
});

function requireCustomerPermission(action) {
    return async (req, res, next) => {
        const accessToken = getBearerToken(req);
        if (!accessToken) {
            return res.status(401).json({ success: false, message: 'Please sign in to continue.' });
        }

        try {
            const client = createSupabaseClient();
            const { data, error } = await client.auth.getUser(accessToken);
            if (error || !data.user) {
                return res.status(401).json({ success: false, message: 'Your session has expired. Please sign in again.' });
            }
            if (isBlocked(data.user) || isPending(data.user)) {
                return res.status(403).json({
                    success: false,
                    message: isBlocked(data.user)
                        ? 'Your account has been blocked. Contact an administrator.'
                        : 'Your account is pending approval.'
                });
            }
            if (!normalizePermissions(data.user.app_metadata?.permissions).customer[action] &&
                !isAdmin(data.user)) {
                return res.status(403).json({
                    success: false,
                    message: `You do not have permission to ${action} customers.`
                });
            }
            const fullName = data.user.user_metadata?.full_name;
            req.customerActor = (typeof fullName === 'string' ? fullName.trim() : '') ||
                data.user.email || data.user.id;
            return next();
        } catch (error) {
            console.error('CUSTOMER AUTHORIZATION ERROR:', error.message);
            return res.status(503).json({
                success: false,
                message: 'Could not verify customer permissions. Please try again.'
            });
        }
    };
}

function parseCustomerInput(value) {
    if (!value || typeof value !== 'object' || Array.isArray(value)) {
        return null;
    }

    const fullName = typeof value.fullName === 'string' ? value.fullName.trim() : '';
    const email = value.email === undefined || value.email === null
        ? ''
        : typeof value.email === 'string' ? value.email.trim() : null;
    const phone = value.phone === undefined || value.phone === null
        ? ''
        : typeof value.phone === 'string' ? value.phone.trim() : null;
    const status = value.status === undefined ? 'active' : value.status;
    if (!fullName || fullName.length > 150 ||
        email === null || email.length > 254 ||
        (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) ||
        phone === null || phone.length > 40 ||
        !['active', 'inactive'].includes(status)) {
        return null;
    }

    return {
        full_name: fullName,
        email: email || null,
        phone: phone || null,
        status
    };
}

function customerResponse(customer) {
    return {
        id: customer.id,
        fullName: customer.full_name,
        email: customer.email,
        phone: customer.phone,
        status: customer.status,
        createdAt: customer.created_at,
        stamp: {
            action: customer.stamp_action || 'CREATED',
            actor: customer.stamp_actor || 'system',
            at: customer.stamp_at || customer.created_at
        }
    };
}

app.post('/api/customers', requireCustomerPermission('create'), async (req, res) => {
    const customer = parseCustomerInput(req.body);
    if (!customer) {
        return res.status(400).json({
            success: false,
            message: 'Enter a valid name, email, phone, and customer status.'
        });
    }

    try {
        const adminClient = createSupabaseAdminClient();
        const stampAt = new Date().toISOString();
        const { data, error } = await adminClient
            .from('customers')
            .insert({
                ...customer,
                stamp_action: 'CREATED',
                stamp_actor: req.customerActor,
                stamp_at: stampAt
            })
            .select('id, full_name, email, phone, status, created_at, stamp_action, stamp_actor, stamp_at')
            .single();
        if (error) {
            console.error('CUSTOMER CREATE ERROR:', error.message);
            return res.status(503).json({ success: false, message: 'Could not create the customer. Please try again.' });
        }
        return res.status(201).json({ success: true, customer: customerResponse(data) });
    } catch (error) {
        console.error('CUSTOMER CREATE ERROR:', error.message);
        return res.status(503).json({ success: false, message: 'Could not create the customer. Please try again.' });
    }
});

app.patch('/api/customers/:id', requireCustomerPermission('edit'), async (req, res) => {
    const customerId = req.params.id;
    if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(customerId)) {
        return res.status(400).json({ success: false, message: 'Provide a valid customer ID.' });
    }

    const customer = parseCustomerInput(req.body);
    if (!customer) {
        return res.status(400).json({
            success: false,
            message: 'Enter a valid name, email, phone, and customer status.'
        });
    }

    try {
        const adminClient = createSupabaseAdminClient();
        const stampAt = new Date().toISOString();
        const { data, error } = await adminClient
            .from('customers')
            .update({
                ...customer,
                stamp_action: 'EDITED',
                stamp_actor: req.customerActor,
                stamp_at: stampAt
            })
            .eq('id', customerId)
            .is('deleted_at', null)
            .select('id, full_name, email, phone, status, created_at, stamp_action, stamp_actor, stamp_at')
            .maybeSingle();
        if (error) {
            console.error('CUSTOMER UPDATE ERROR:', error.message);
            return res.status(503).json({ success: false, message: 'Could not update the customer. Please try again.' });
        }
        if (!data) {
            return res.status(404).json({ success: false, message: 'Customer not found.' });
        }
        return res.json({ success: true, customer: customerResponse(data) });
    } catch (error) {
        console.error('CUSTOMER UPDATE ERROR:', error.message);
        return res.status(503).json({ success: false, message: 'Could not update the customer. Please try again.' });
    }
});

app.delete('/api/customers/:id', requireCustomerPermission('delete'), async (req, res) => {
    const customerId = req.params.id;
    if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(customerId)) {
        return res.status(400).json({ success: false, message: 'Provide a valid customer ID.' });
    }

    try {
        const adminClient = createSupabaseAdminClient();
        const stampAt = new Date().toISOString();
        const { data, error } = await adminClient
            .from('customers')
            .update({
                deleted_at: stampAt,
                stamp_action: 'DELETED',
                stamp_actor: req.customerActor,
                stamp_at: stampAt
            })
            .eq('id', customerId)
            .is('deleted_at', null)
            .select('id')
            .maybeSingle();
        if (error) {
            console.error('CUSTOMER ARCHIVE ERROR:', error.message);
            return res.status(503).json({ success: false, message: 'Could not archive the customer. Please try again.' });
        }
        if (!data) {
            return res.status(404).json({ success: false, message: 'Active customer not found.' });
        }
        return res.json({ success: true });
    } catch (error) {
        console.error('CUSTOMER ARCHIVE ERROR:', error.message);
        return res.status(503).json({ success: false, message: 'Could not archive the customer. Please try again.' });
    }
});

app.post('/api/customers/:id/restore', requireCustomerPermission('delete'), async (req, res) => {
    const customerId = req.params.id;
    if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(customerId)) {
        return res.status(400).json({ success: false, message: 'Provide a valid customer ID.' });
    }

    try {
        const adminClient = createSupabaseAdminClient();
        const stampAt = new Date().toISOString();
        const { data, error } = await adminClient
            .from('customers')
            .update({
                deleted_at: null,
                stamp_action: 'RESTORED',
                stamp_actor: req.customerActor,
                stamp_at: stampAt
            })
            .eq('id', customerId)
            .not('deleted_at', 'is', null)
            .select('id')
            .maybeSingle();
        if (error) {
            console.error('CUSTOMER RESTORE ERROR:', error.message);
            return res.status(503).json({ success: false, message: 'Could not restore the customer. Please try again.' });
        }
        if (!data) {
            return res.status(404).json({ success: false, message: 'Archived customer not found.' });
        }
        return res.json({ success: true });
    } catch (error) {
        console.error('CUSTOMER RESTORE ERROR:', error.message);
        return res.status(503).json({ success: false, message: 'Could not restore the customer. Please try again.' });
    }
});

app.get('/api/sales', requireSalesListPermission, async (req, res) => {
    const searchParam = req.query.search;
    const pageParam = req.query.page;
    const deletedParam = req.query.deleted;
    if ((searchParam !== undefined && typeof searchParam !== 'string') ||
        (pageParam !== undefined && typeof pageParam !== 'string') ||
        (deletedParam !== undefined && typeof deletedParam !== 'string')) {
        return res.status(400).json({ success: false, message: 'Provide a valid sales search, page, and archive filter.' });
    }

    const search = (searchParam || '').trim();
    const page = pageParam === undefined ? 1 : Number(pageParam);
    const showingDeleted = deletedParam === 'true';
    if (search.length > 100 || !Number.isSafeInteger(page) || page < 1 || page > 1000000 ||
        (deletedParam !== undefined && !['true', 'false'].includes(deletedParam))) {
        return res.status(400).json({ success: false, message: 'Provide a valid sales search, page, and archive filter.' });
    }

    try {
        const adminClient = createSupabaseAdminClient();
        const { data, error } = await adminClient.rpc('search_sales', {
            p_search: search,
            p_limit: salesPageSize,
            p_offset: (page - 1) * salesPageSize,
            p_is_deleted: showingDeleted
        });
        if (error) {
            console.error('SALES LIST ERROR:', error.message);
            return res.status(503).json({ success: false, message: 'Could not load sales. Please try again.' });
        }
        if (!Array.isArray(data) || data.some((sale) =>
            !sale ||
            typeof sale.transaction_no !== 'string' ||
            (sale.sale_date !== null && typeof sale.sale_date !== 'string') ||
            typeof sale.customer_no !== 'string' ||
            typeof sale.customer_name !== 'string' ||
            typeof sale.salesperson_no !== 'string' ||
            typeof sale.salesperson_name !== 'string' ||
            (sale.deleted_at !== null && typeof sale.deleted_at !== 'string') ||
            (sale.stamp !== null && sale.stamp !== undefined && typeof sale.stamp !== 'string') ||
            !Number.isSafeInteger(Number(sale.total_count)))) {
            console.error('SALES LIST ERROR: Search function returned an invalid response.');
            return res.status(503).json({ success: false, message: 'Could not load sales. Please try again.' });
        }

        const total = Number(data[0]?.total_count || 0);
        if (!Number.isSafeInteger(total) || total < 0) {
            console.error('SALES LIST ERROR: Search function returned an invalid total.');
            return res.status(503).json({ success: false, message: 'Could not load sales. Please try again.' });
        }
        return res.json({
            success: true,
            sales: data.map((sale) => ({
                transactionNo: sale.transaction_no,
                saleDate: sale.sale_date,
                customerNo: sale.customer_no,
                customerName: sale.customer_name,
                salespersonNo: sale.salesperson_no,
                salespersonName: sale.salesperson_name,
                deletedAt: sale.deleted_at,
                stamp: sale.stamp
            })),
            total,
            page,
            pageSize: salesPageSize
        });
    } catch (error) {
        console.error('SALES LIST ERROR:', error.message);
        return res.status(503).json({ success: false, message: 'Could not load sales. Please try again.' });
    }
});

app.delete('/api/sales/:transactionNo', requireSalesPermission('delete'), async (req, res) => {
    const transactionNo = typeof req.params.transactionNo === 'string'
        ? req.params.transactionNo.trim().toUpperCase()
        : '';
    if (!/^TR\d{6}$/.test(transactionNo)) {
        return res.status(400).json({ success: false, message: 'Provide a valid transaction number.' });
    }

    try {
        const adminClient = createSupabaseAdminClient(activityActor(req.salesUser));
        const { data, error } = await adminClient.rpc('set_sale_deleted', {
            p_transno: transactionNo,
            p_is_deleted: true
        });
        if (error) {
            if (error.code === 'P0002') {
                return res.status(404).json({ success: false, message: 'Active sale not found.' });
            }
            if (error.code === 'P0001' &&
                error.message === 'Sales with recorded payments cannot be archived.') {
                return res.status(409).json({ success: false, message: error.message });
            }
            if (error.code === 'P0001' &&
                /^Cannot delete sales row: \d+ active related record\(s\) still exist\.$/.test(error.message)) {
                console.error('SALE ARCHIVE CONFIGURATION ERROR: Apply migration 202612090006_sales_archive_preserve_details.sql.');
                return res.status(503).json({
                    success: false,
                    message: 'Sales archive setup is incomplete. Apply the latest Sales archive migration and try again.'
                });
            }
            console.error('SALE ARCHIVE ERROR:', error.message);
            return res.status(503).json({ success: false, message: 'Could not archive the sale. Please try again.' });
        }
        if (!Array.isArray(data) || data.length !== 1 || data[0].transaction_no !== transactionNo) {
            console.error('SALE ARCHIVE ERROR: Archive function returned an invalid response.');
            return res.status(503).json({ success: false, message: 'Could not confirm the sale was archived.' });
        }
        return res.json({ success: true });
    } catch (error) {
        console.error('SALE ARCHIVE ERROR:', error.message);
        return res.status(503).json({ success: false, message: 'Could not archive the sale. Please try again.' });
    }
});

app.post('/api/sales/:transactionNo/restore', requireSalesPermission('delete'), async (req, res) => {
    const transactionNo = typeof req.params.transactionNo === 'string'
        ? req.params.transactionNo.trim().toUpperCase()
        : '';
    if (!/^TR\d{6}$/.test(transactionNo)) {
        return res.status(400).json({ success: false, message: 'Provide a valid transaction number.' });
    }

    try {
        const adminClient = createSupabaseAdminClient(activityActor(req.salesUser));
        const { data, error } = await adminClient.rpc('set_sale_deleted', {
            p_transno: transactionNo,
            p_is_deleted: false
        });
        if (error) {
            if (error.code === 'P0002') {
                return res.status(404).json({ success: false, message: 'Archived sale not found.' });
            }
            console.error('SALE RESTORE ERROR:', error.message);
            return res.status(503).json({ success: false, message: 'Could not restore the sale. Please try again.' });
        }
        if (!Array.isArray(data) || data.length !== 1 || data[0].transaction_no !== transactionNo) {
            console.error('SALE RESTORE ERROR: Restore function returned an invalid response.');
            return res.status(503).json({ success: false, message: 'Could not confirm the sale was restored.' });
        }
        return res.json({ success: true });
    } catch (error) {
        console.error('SALE RESTORE ERROR:', error.message);
        return res.status(503).json({ success: false, message: 'Could not restore the sale. Please try again.' });
    }
});

app.get('/api/sales/options', requireSalesPermission('create'), async (req, res) => {
    try {
        const adminClient = createSupabaseAdminClient();
        const { data, error } = await adminClient.rpc('get_sales_header_options');
        if (error) {
            console.error('SALES OPTIONS ERROR:', error.message);
            return res.status(503).json({ success: false, message: 'Could not load sale header options. Please try again.' });
        }
        const validCustomers = Array.isArray(data?.customers) && data.customers.every((customer) =>
            customer &&
            typeof customer.customerNo === 'string' &&
            typeof customer.name === 'string'
        );
        const validSalespeople = Array.isArray(data?.salespeople) && data.salespeople.every((salesperson) =>
            salesperson &&
            typeof salesperson.employeeNo === 'string' &&
            typeof salesperson.name === 'string'
        );
        if (!data || typeof data !== 'object' || Array.isArray(data) ||
            !validCustomers || !validSalespeople) {
            console.error('SALES OPTIONS ERROR: Options function returned an invalid response.');
            return res.status(503).json({ success: false, message: 'Could not load sale header options. Please try again.' });
        }

        return res.json({ success: true, customers: data.customers, salespeople: data.salespeople });
    } catch (error) {
        console.error('SALES OPTIONS ERROR:', error.message);
        return res.status(503).json({ success: false, message: 'Could not load sale header options. Please try again.' });
    }
});

app.post('/api/sales', requireSalesPermission('create'), async (req, res) => {
    const sale = parseSaleHeaderInput(req.body);
    if (!sale) {
        return res.status(400).json({
            success: false,
            message: 'Choose a valid sale date, customer, and active salesperson.'
        });
    }

    try {
        const adminClient = createSupabaseAdminClient(activityActor(req.salesUser));
        const { data, error } = await adminClient.rpc('create_sale_header', {
            p_sales_date: sale.saleDate,
            p_customer_no: sale.customerNo,
            p_salesperson_no: sale.salespersonNo
        });
        if (error) {
            if (error.code === 'P0001' &&
                ['Select an active customer.', 'Select an active salesperson.'].includes(error.message)) {
                return res.status(400).json({ success: false, message: error.message });
            }
            if (error.code === '22003') {
                return res.status(409).json({ success: false, message: 'No sales transaction numbers remain.' });
            }
            if (error.code === '23505') {
                return res.status(409).json({ success: false, message: 'Could not assign a unique sales transaction number. Try again.' });
            }
            console.error('SALE CREATE ERROR:', error.message);
            return res.status(503).json({ success: false, message: 'Could not create the sale. Please try again.' });
        }
        if (!Array.isArray(data) || data.length !== 1 ||
            typeof data[0].transno !== 'string' ||
            typeof data[0].salesdate !== 'string' ||
            typeof data[0].custno !== 'string' ||
            typeof data[0].empno !== 'string') {
            console.error('SALE CREATE ERROR: Insert returned an invalid response.');
            return res.status(503).json({ success: false, message: 'Could not confirm the sale was created. Please try again.' });
        }

        return res.status(201).json({
            success: true,
            sale: {
                transactionNo: data[0].transno,
                saleDate: data[0].salesdate,
                customerNo: data[0].custno,
                salespersonNo: data[0].empno
            }
        });
    } catch (error) {
        console.error('SALE CREATE ERROR:', error.message);
        return res.status(503).json({ success: false, message: 'Could not create the sale. Please try again.' });
    }
});

async function findActiveSale(adminClient, transactionNo) {
    return adminClient
        .from('sales')
        .select('transno,salesdate,is_deleted')
        .eq('transno', transactionNo)
        .eq('is_deleted', false)
        .maybeSingle();
}

async function findSaleDateUnitPrice(adminClient, productCode, saleDate) {
    if (!validEffectiveDate(saleDate)) {
        return { price: null, error: null };
    }

    const { data, error } = await adminClient
        .from('pricehist')
        .select('prodcode,effdate,unitprice,is_deleted')
        .eq('prodcode', productCode)
        .eq('is_deleted', false)
        .lte('effdate', saleDate)
        .order('effdate', { ascending: false })
        .range(0, 0);
    if (error) {
        return { price: null, error };
    }
    if (!Array.isArray(data)) {
        return { price: null, error: new Error('Price history returned an invalid response.') };
    }
    if (!data.length) {
        return { price: null, error: null };
    }

    const price = Number(data[0].unitprice);
    if (!Number.isFinite(price) || price <= 0) {
        return { price: null, error: new Error('Price history returned an invalid unit price.') };
    }
    return { price, error: null };
}

async function loadSaleDetailProducts(adminClient, saleDate) {
    const products = [];
    for (let offset = 0; ; offset += productFetchPageSize) {
        const { data, error } = await adminClient
            .from('product')
            .select('prodcode,description,unit,is_deleted')
            .eq('is_deleted', false)
            .order('prodcode', { ascending: true })
            .range(offset, offset + productFetchPageSize - 1);
        if (error) {
            return { products: [], prices: new Map(), error };
        }
        if (!Array.isArray(data) || data.some((product) =>
            !product || typeof product.prodcode !== 'string' ||
            (product.description !== null && typeof product.description !== 'string') ||
            (product.unit !== null && typeof product.unit !== 'string')
        )) {
            return {
                products: [],
                prices: new Map(),
                error: new Error('Product query returned an invalid response.')
            };
        }
        products.push(...data);
        if (data.length < productFetchPageSize) {
            break;
        }
    }

    const prices = new Map();
    if (!validEffectiveDate(saleDate) || products.length === 0) {
        return { products, prices, error: null };
    }

    const productCodes = products.map((product) => product.prodcode);
    for (let offset = 0; ; offset += priceHistoryFetchPageSize) {
        const { data, error } = await adminClient
            .from('pricehist')
            .select('prodcode,effdate,unitprice,is_deleted')
            .in('prodcode', productCodes)
            .eq('is_deleted', false)
            .lte('effdate', saleDate)
            .order('effdate', { ascending: false })
            .order('prodcode', { ascending: true })
            .range(offset, offset + priceHistoryFetchPageSize - 1);
        if (error) {
            return { products: [], prices: new Map(), error };
        }
        if (!Array.isArray(data) || data.some((price) =>
            !price || typeof price.prodcode !== 'string' ||
            typeof price.effdate !== 'string' ||
            !Number.isFinite(Number(price.unitprice)) ||
            Number(price.unitprice) <= 0
        )) {
            return {
                products: [],
                prices: new Map(),
                error: new Error('Price history query returned an invalid response.')
            };
        }
        for (const price of data) {
            if (!prices.has(price.prodcode)) {
                prices.set(price.prodcode, Number(price.unitprice));
            }
        }
        if (data.length < priceHistoryFetchPageSize) {
            break;
        }
    }

    return { products, prices, error: null };
}

function saleDetailResponse(item, product, effectivePrice) {
    const unitPrice = item.unitprice === null || item.unitprice === undefined
        ? effectivePrice ?? null
        : Number(item.unitprice);
    return {
        productCode: item.prodcode,
        description: product?.description || item.prodcode,
        unit: product?.unit || '',
        quantity: Number(item.quantity),
        unitPrice,
        lineTotal: unitPrice === null ? null : Number(item.quantity) * unitPrice,
        stamp: item.stamp
    };
}

function salePaymentSummaryResponse(value, transactionNo) {
    if (!value || typeof value !== 'object' || Array.isArray(value) ||
        value.transactionNo !== transactionNo ||
        !validEmployeeDate(value.saleDate) ||
        !Array.isArray(value.payments)) {
        return null;
    }

    const totalFields = ['saleTotal', 'totalPaid', 'balance', 'overpaid'];
    const totals = Object.fromEntries(totalFields.map((field) => [field, Number(value[field])]));
    if (totalFields.some((field) => !Number.isFinite(totals[field]) || totals[field] < 0)) {
        return null;
    }

    const payments = value.payments.map((payment) => ({
        receiptNo: payment?.receiptNo,
        paymentDate: payment?.paymentDate,
        amount: Number(payment?.amount),
        stamp: payment?.stamp
    }));
    if (payments.some((payment) =>
        typeof payment.receiptNo !== 'string' ||
        !/^OR\d{6}$/.test(payment.receiptNo) ||
        !validEmployeeDate(payment.paymentDate) ||
        !Number.isFinite(payment.amount) ||
        payment.amount <= 0
    )) {
        return null;
    }

    return {
        transactionNo,
        saleDate: value.saleDate,
        ...totals,
        payments
    };
}

async function loadSalePaymentStamps(adminClient, transactionNo) {
    const payments = [];
    for (let offset = 0; ; offset += productFetchPageSize) {
        const { data, error } = await adminClient
            .from('payment')
            .select('orno,paydate,amount,stamp')
            .eq('transno', transactionNo)
            .eq('is_deleted', false)
            .order('paydate', { ascending: false })
            .order('orno', { ascending: false })
            .range(offset, offset + productFetchPageSize - 1);
        if (error) {
            return { payments: null, error };
        }
        if (!Array.isArray(data) || data.some((payment) =>
            !payment ||
            typeof payment.orno !== 'string' ||
            typeof payment.paydate !== 'string' ||
            !Number.isFinite(Number(payment.amount)))) {
            return {
                payments: null,
                error: new Error('Payment query returned an invalid response.')
            };
        }
        payments.push(...data);
        if (data.length < productFetchPageSize) {
            break;
        }
    }

    return {
        payments: payments.map((payment) => ({
            receiptNo: payment.orno,
            paymentDate: payment.paydate,
            amount: payment.amount,
            stamp: payment.stamp
        })),
        error: null
    };
}

app.get('/api/sales/:transactionNo/details', requireSalesPermission('view'), async (req, res) => {
    const transactionNo = typeof req.params.transactionNo === 'string'
        ? req.params.transactionNo.trim().toUpperCase()
        : '';
    if (!/^TR\d{6}$/.test(transactionNo)) {
        return res.status(400).json({ success: false, message: 'Provide a valid transaction number.' });
    }

    try {
        const adminClient = createSupabaseAdminClient();
        const { data: sale, error: saleError } = await findActiveSale(adminClient, transactionNo);
        if (saleError) {
            console.error('SALE DETAILS HEADER LOOKUP ERROR:', saleError.message);
            return res.status(503).json({ success: false, message: 'Could not load sale details. Please try again.' });
        }
        if (!sale) {
            return res.status(404).json({ success: false, message: 'Sale not found.' });
        }

        const items = [];
        for (let offset = 0; ; offset += productFetchPageSize) {
            const { data, error } = await adminClient
                .from('salesdetail')
                .select('transno,prodcode,quantity,unitprice,is_deleted,stamp')
                .eq('transno', transactionNo)
                .eq('is_deleted', false)
                .order('prodcode', { ascending: true })
                .range(offset, offset + productFetchPageSize - 1);
            if (error) {
                console.error('SALE DETAILS LIST ERROR:', error.message);
                return res.status(503).json({ success: false, message: 'Could not load sale details. Please try again.' });
            }
            if (!Array.isArray(data) || data.some((item) =>
                !item || typeof item.prodcode !== 'string' ||
                !Number.isFinite(Number(item.quantity)) ||
                Number(item.quantity) <= 0 ||
                (item.unitprice !== null && item.unitprice !== undefined &&
                    (!Number.isFinite(Number(item.unitprice)) || Number(item.unitprice) <= 0))
            )) {
                console.error('SALE DETAILS LIST ERROR: Detail query returned an invalid response.');
                return res.status(503).json({ success: false, message: 'Could not load sale details. Please try again.' });
            }
            items.push(...data);
            if (data.length < productFetchPageSize) {
                break;
            }
        }

        const { products, prices, error: productError } = await loadSaleDetailProducts(adminClient, sale.salesdate);
        if (productError) {
            console.error('SALE DETAILS PRODUCT LOOKUP ERROR:', productError.message);
            return res.status(503).json({ success: false, message: 'Could not load sale details. Please try again.' });
        }
        const productsByCode = new Map(products.map((product) => [product.prodcode, product]));
        return res.json({
            success: true,
            sale: { transactionNo: sale.transno, saleDate: sale.salesdate },
            items: items.map((item) =>
                saleDetailResponse(item, productsByCode.get(item.prodcode), prices.get(item.prodcode))
            ),
            products: products.map((product) => ({
                productCode: product.prodcode,
                description: product.description || product.prodcode,
                unit: product.unit || '',
                effectiveUnitPrice: prices.get(product.prodcode) ?? null
            }))
        });
    } catch (error) {
        console.error('SALE DETAILS LIST ERROR:', error.message);
        return res.status(503).json({ success: false, message: 'Could not load sale details. Please try again.' });
    }
});

app.post('/api/sales/:transactionNo/details', requireSalesPermission('create'), async (req, res) => {
    const transactionNo = typeof req.params.transactionNo === 'string'
        ? req.params.transactionNo.trim().toUpperCase()
        : '';
    const input = parseSaleDetailInput(req.body);
    if (!/^TR\d{6}$/.test(transactionNo) || !input) {
        return res.status(400).json({ success: false, message: 'Choose a valid product and quantity.' });
    }

    try {
        const adminClient = createSupabaseAdminClient(activityActor(req.salesUser));
        const { data: sale, error: saleError } = await findActiveSale(adminClient, transactionNo);
        if (saleError) {
            console.error('SALE DETAIL CREATE HEADER LOOKUP ERROR:', saleError.message);
            return res.status(503).json({ success: false, message: 'Could not add the sale item. Please try again.' });
        }
        if (!sale) {
            return res.status(404).json({ success: false, message: 'Sale not found.' });
        }

        const { data: product, error: productError } = await findActiveProduct(adminClient, input.productCode);
        if (productError) {
            console.error('SALE DETAIL CREATE PRODUCT LOOKUP ERROR:', productError.message);
            return res.status(503).json({ success: false, message: 'Could not add the sale item. Please try again.' });
        }
        if (!product) {
            return res.status(400).json({ success: false, message: 'Choose an active product.' });
        }

        const { price, error: priceError } = await findSaleDateUnitPrice(adminClient, input.productCode, sale.salesdate);
        if (priceError) {
            console.error('SALE DETAIL CREATE PRICE LOOKUP ERROR:', priceError.message);
            return res.status(503).json({ success: false, message: 'Could not determine the sale-date price. Please try again.' });
        }
        if (price === null) {
            return res.status(409).json({ success: false, message: 'No unit price exists on or before this sale date.' });
        }

        const { data: existing, error: existingError } = await adminClient
            .from('salesdetail')
            .select('transno,prodcode,is_deleted')
            .eq('transno', transactionNo)
            .eq('prodcode', input.productCode)
            .maybeSingle();
        if (existingError) {
            console.error('SALE DETAIL CREATE EXISTING ITEM LOOKUP ERROR:', existingError.message);
            return res.status(503).json({ success: false, message: 'Could not add the sale item. Please try again.' });
        }
        if (existing && !existing.is_deleted) {
            return res.status(409).json({ success: false, message: 'This product is already on the sale.' });
        }

        let data;
        let error;
        if (existing) {
            ({ data, error } = await adminClient
                .from('salesdetail')
                .update({ quantity: input.quantity, unitprice: price, is_deleted: false, deleted_at: null })
                .eq('transno', transactionNo)
                .eq('prodcode', input.productCode)
                .eq('is_deleted', true)
                .select('transno,prodcode,quantity,unitprice,is_deleted,stamp')
                .maybeSingle());
        } else {
            ({ data, error } = await adminClient
                .from('salesdetail')
                .insert({
                    transno: transactionNo,
                    prodcode: input.productCode,
                    quantity: input.quantity,
                    unitprice: price,
                    is_deleted: false,
                    deleted_at: null
                })
                .select('transno,prodcode,quantity,unitprice,is_deleted,stamp')
                .single());
        }
        if (error) {
            if (error.code === '23505') {
                return res.status(409).json({ success: false, message: 'This product is already on the sale.' });
            }
            if (error.code === 'P0001' &&
                error.message === 'Sale items cannot be changed after a payment has been recorded.') {
                return res.status(409).json({ success: false, message: error.message });
            }
            console.error('SALE DETAIL CREATE ERROR:', error.message);
            return res.status(503).json({ success: false, message: 'Could not add the sale item. Please try again.' });
        }
        if (!data || data.prodcode !== input.productCode) {
            console.error('SALE DETAIL CREATE ERROR: Insert returned an invalid response.');
            return res.status(503).json({ success: false, message: 'Could not confirm the sale item was added.' });
        }
        return res.status(201).json({
            success: true,
            item: saleDetailResponse(data, product, price)
        });
    } catch (error) {
        console.error('SALE DETAIL CREATE ERROR:', error.message);
        return res.status(503).json({ success: false, message: 'Could not add the sale item. Please try again.' });
    }
});

app.patch('/api/sales/:transactionNo/details/:productCode', requireSalesPermission('edit'), async (req, res) => {
    const transactionNo = typeof req.params.transactionNo === 'string'
        ? req.params.transactionNo.trim().toUpperCase()
        : '';
    const productCode = typeof req.params.productCode === 'string'
        ? req.params.productCode.trim().toUpperCase()
        : '';
    const input = parseSaleDetailInput(req.body);
    if (!/^TR\d{6}$/.test(transactionNo) || !/^[A-Z0-9]{1,6}$/.test(productCode) || !input) {
        return res.status(400).json({ success: false, message: 'Choose a valid product and quantity.' });
    }

    try {
        const adminClient = createSupabaseAdminClient(activityActor(req.salesUser));
        const { data: sale, error: saleError } = await findActiveSale(adminClient, transactionNo);
        if (saleError) {
            console.error('SALE DETAIL UPDATE HEADER LOOKUP ERROR:', saleError.message);
            return res.status(503).json({ success: false, message: 'Could not update the sale item. Please try again.' });
        }
        if (!sale) {
            return res.status(404).json({ success: false, message: 'Sale not found.' });
        }

        const { data: existing, error: existingError } = await adminClient
            .from('salesdetail')
            .select('transno,prodcode,quantity,unitprice,is_deleted,stamp')
            .eq('transno', transactionNo)
            .eq('prodcode', productCode)
            .eq('is_deleted', false)
            .maybeSingle();
        if (existingError) {
            console.error('SALE DETAIL UPDATE ITEM LOOKUP ERROR:', existingError.message);
            return res.status(503).json({ success: false, message: 'Could not update the sale item. Please try again.' });
        }
        if (!existing) {
            return res.status(404).json({ success: false, message: 'Sale item not found.' });
        }

        let unitPrice = input.productCode === productCode ? Number(existing.unitprice) : null;
        let product = null;
        if (input.productCode !== productCode) {
            const productResult = await findActiveProduct(adminClient, input.productCode);
            if (productResult.error) {
                console.error('SALE DETAIL UPDATE PRODUCT LOOKUP ERROR:', productResult.error.message);
                return res.status(503).json({ success: false, message: 'Could not update the sale item. Please try again.' });
            }
            product = productResult.data;
            if (!product) {
                return res.status(400).json({ success: false, message: 'Choose an active product.' });
            }
        }
        if (!Number.isFinite(unitPrice) || unitPrice <= 0) {
            const priceResult = await findSaleDateUnitPrice(adminClient, input.productCode, sale.salesdate);
            if (priceResult.error) {
                console.error('SALE DETAIL UPDATE PRICE LOOKUP ERROR:', priceResult.error.message);
                return res.status(503).json({ success: false, message: 'Could not determine the sale-date price. Please try again.' });
            }
            unitPrice = priceResult.price;
        }
        if (unitPrice === null) {
            return res.status(409).json({ success: false, message: 'No unit price exists on or before this sale date.' });
        }

        const { data, error } = await adminClient
            .from('salesdetail')
            .update({
                prodcode: input.productCode,
                quantity: input.quantity,
                unitprice: unitPrice
            })
            .eq('transno', transactionNo)
            .eq('prodcode', productCode)
            .eq('is_deleted', false)
            .select('transno,prodcode,quantity,unitprice,is_deleted')
            .maybeSingle();
        if (error) {
            if (error.code === '23505') {
                return res.status(409).json({ success: false, message: 'This product is already on the sale.' });
            }
            if (error.code === 'P0001' &&
                error.message === 'Sale items cannot be changed after a payment has been recorded.') {
                return res.status(409).json({ success: false, message: error.message });
            }
            console.error('SALE DETAIL UPDATE ERROR:', error.message);
            return res.status(503).json({ success: false, message: 'Could not update the sale item. Please try again.' });
        }
        if (!data) {
            return res.status(404).json({ success: false, message: 'Sale item not found.' });
        }
        return res.json({
            success: true,
            item: saleDetailResponse(data, product, unitPrice)
        });
    } catch (error) {
        console.error('SALE DETAIL UPDATE ERROR:', error.message);
        return res.status(503).json({ success: false, message: 'Could not update the sale item. Please try again.' });
    }
});

app.delete('/api/sales/:transactionNo/details/:productCode', requireSalesPermission('delete'), async (req, res) => {
    const transactionNo = typeof req.params.transactionNo === 'string'
        ? req.params.transactionNo.trim().toUpperCase()
        : '';
    const productCode = typeof req.params.productCode === 'string'
        ? req.params.productCode.trim().toUpperCase()
        : '';
    if (!/^TR\d{6}$/.test(transactionNo) || !/^[A-Z0-9]{1,6}$/.test(productCode)) {
        return res.status(400).json({ success: false, message: 'Provide a valid transaction and product number.' });
    }

    try {
        const adminClient = createSupabaseAdminClient(activityActor(req.salesUser));
        const { data: sale, error: saleError } = await findActiveSale(adminClient, transactionNo);
        if (saleError) {
            console.error('SALE DETAIL DELETE HEADER LOOKUP ERROR:', saleError.message);
            return res.status(503).json({ success: false, message: 'Could not remove the sale item. Please try again.' });
        }
        if (!sale) {
            return res.status(404).json({ success: false, message: 'Sale not found.' });
        }

        const { data, error } = await adminClient
            .from('salesdetail')
            .update({ is_deleted: true, deleted_at: new Date().toISOString() })
            .eq('transno', transactionNo)
            .eq('prodcode', productCode)
            .eq('is_deleted', false)
            .select('transno,prodcode')
            .maybeSingle();
        if (error) {
            if (error.code === 'P0001' &&
                error.message === 'Sale items cannot be changed after a payment has been recorded.') {
                return res.status(409).json({ success: false, message: error.message });
            }
            console.error('SALE DETAIL DELETE ERROR:', error.message);
            return res.status(503).json({ success: false, message: 'Could not remove the sale item. Please try again.' });
        }
        if (!data) {
            return res.status(404).json({ success: false, message: 'Sale item not found.' });
        }
        return res.json({ success: true });
    } catch (error) {
        console.error('SALE DETAIL DELETE ERROR:', error.message);
        return res.status(503).json({ success: false, message: 'Could not remove the sale item. Please try again.' });
    }
});

app.get('/api/sales/:transactionNo/payments', requireSalesPermission('view'), async (req, res) => {
    const transactionNo = typeof req.params.transactionNo === 'string'
        ? req.params.transactionNo.trim().toUpperCase()
        : '';
    if (!/^TR\d{6}$/.test(transactionNo)) {
        return res.status(400).json({ success: false, message: 'Provide a valid transaction number.' });
    }

    try {
        const adminClient = createSupabaseAdminClient();
        const { data, error } = await adminClient.rpc('get_sale_payment_summary', {
            p_transno: transactionNo
        });
        if (error) {
            if (error.code === 'P0002') {
                return res.status(404).json({ success: false, message: 'Sale not found.' });
            }
            if (error.code === 'P0001') {
                return res.status(409).json({ success: false, message: error.message });
            }
            console.error('SALE PAYMENT SUMMARY ERROR:', error.message);
            return res.status(503).json({ success: false, message: 'Could not load sale payments. Please try again.' });
        }

        const paymentStamps = await loadSalePaymentStamps(adminClient, transactionNo);
        if (paymentStamps.error) {
            console.error('SALE PAYMENT STAMPS ERROR:', paymentStamps.error.message);
            return res.status(503).json({ success: false, message: 'Could not load sale payments. Please try again.' });
        }
        const summary = salePaymentSummaryResponse({
            ...data,
            payments: paymentStamps.payments
        }, transactionNo);
        if (!summary) {
            console.error('SALE PAYMENT SUMMARY ERROR: Payment summary returned an invalid response.');
            return res.status(503).json({ success: false, message: 'Could not load sale payments. Please try again.' });
        }
        return res.json({ success: true, summary });
    } catch (error) {
        console.error('SALE PAYMENT SUMMARY ERROR:', error.message);
        return res.status(503).json({ success: false, message: 'Could not load sale payments. Please try again.' });
    }
});

app.post('/api/sales/:transactionNo/payments', requireSalesPermission('create'), async (req, res) => {
    const transactionNo = typeof req.params.transactionNo === 'string'
        ? req.params.transactionNo.trim().toUpperCase()
        : '';
    const input = parseSalePaymentInput(req.body);
    if (!/^TR\d{6}$/.test(transactionNo) || !input) {
        return res.status(400).json({ success: false, message: 'Provide a valid payment date and amount.' });
    }

    try {
        const adminClient = createSupabaseAdminClient(activityActor(req.salesUser));
        const { data, error } = await adminClient.rpc('record_sale_payment', {
            p_transno: transactionNo,
            p_pay_date: input.paymentDate,
            p_amount: input.amount
        });
        if (error) {
            if (error.code === 'P0002') {
                return res.status(404).json({ success: false, message: 'Sale not found.' });
            }
            if (error.code === 'P0001') {
                return res.status(409).json({ success: false, message: error.message });
            }
            if (error.code === '22003') {
                return res.status(409).json({ success: false, message: 'No more receipt numbers are available.' });
            }
            console.error('SALE PAYMENT CREATE ERROR:', error.message);
            return res.status(503).json({ success: false, message: 'Could not record the payment. Please try again.' });
        }

        const payment = data && typeof data === 'object' && !Array.isArray(data) ? data : null;
        const paymentStamps = await loadSalePaymentStamps(adminClient, transactionNo);
        if (paymentStamps.error) {
            console.error('SALE PAYMENT STAMPS ERROR:', paymentStamps.error.message);
            return res.status(503).json({ success: false, message: 'Could not confirm the payment was recorded.' });
        }
        const summary = salePaymentSummaryResponse(payment?.summary && {
            ...payment.summary,
            payments: paymentStamps.payments
        }, transactionNo);
        const amount = Number(payment?.amount);
        if (!payment || typeof payment.receiptNo !== 'string' ||
            !/^OR\d{6}$/.test(payment.receiptNo) ||
            !validEmployeeDate(payment.paymentDate) ||
            !Number.isFinite(amount) || amount <= 0 ||
            !summary ||
            !summary.payments.some((record) => record.receiptNo === payment.receiptNo)) {
            console.error('SALE PAYMENT CREATE ERROR: Payment RPC returned an invalid response.');
            return res.status(503).json({ success: false, message: 'Could not confirm the payment was recorded.' });
        }

        return res.status(201).json({
            success: true,
            payment: {
                receiptNo: payment.receiptNo,
                paymentDate: payment.paymentDate,
                amount
            },
            summary
        });
    } catch (error) {
        console.error('SALE PAYMENT CREATE ERROR:', error.message);
        return res.status(503).json({ success: false, message: 'Could not record the payment. Please try again.' });
    }
});

app.post('/api/modules/:module/authorize/:action', async (req, res) => {
    const accessToken = getBearerToken(req);
    if (!accessToken) {
        return res.status(401).json({ success: false, message: 'Please sign in to continue.' });
    }
    const { module, action } = req.params;
    if (!permissionModules.includes(module) ||
        (!permissionActions.includes(action) &&
            !(module === 'hr' && action === 'view_job_history') &&
            !(module === 'reports' && reportPermissionActions.includes(action)))) {
        return res.status(404).json({ success: false, message: 'Module action not found.' });
    }

    try {
        const client = createSupabaseClient();
        const { data, error } = await client.auth.getUser(accessToken);
        if (error || !data.user) {
            return res.status(401).json({ success: false, message: 'Your session has expired. Please sign in again.' });
        }
        if (isBlocked(data.user)) {
            return res.status(403).json({
                success: false,
                message: 'Your account has been blocked. Contact an administrator.'
            });
        }
        const permissions = normalizePermissions(data.user.app_metadata?.permissions);
        const hasPermission = action === 'view'
            ? canViewModule(permissions, module)
            : permissions[module][action];
        if (!hasPermission && !(action === 'view_job_history' && isAdmin(data.user))) {
            return res.status(403).json({
                success: false,
                message: action === 'view_job_history'
                    ? 'You do not have permission to view job history.'
                    : `You do not have permission to ${action} this module.`
            });
        }
        return res.json({ success: true, module, action });
    } catch (error) {
        console.error('MODULE ACTION AUTHORIZATION ERROR:', error.message);
        return res.status(503).json({ success: false, message: 'Could not verify module permissions. Please try again.' });
    }
});

async function fetchReportRows(adminClient, table, columns, orderFields, filters = []) {
    const rows = [];
    for (let offset = 0; ; offset += reportFetchPageSize) {
        let query = adminClient.from(table).select(columns);
        filters.forEach(({ field, value, operator }) => {
            if (operator === 'in') {
                query = query.in(field, value);
            } else if (operator === 'gte') {
                query = query.gte(field, value);
            } else if (operator === 'lte') {
                query = query.lte(field, value);
            } else {
                query = query.eq(field, value);
            }
        });
        orderFields.forEach((field) => {
            query = query.order(field, { ascending: true });
        });
        const { data, error } = await query.range(offset, offset + reportFetchPageSize - 1);
        if (error || !Array.isArray(data)) {
            return { data: null, error: error || new Error(`${table} report query returned an invalid response.`) };
        }

        rows.push(...data);
        if (data.length < reportFetchPageSize) {
            break;
        }
    }
    return { data: rows, error: null };
}

function parseTopReportFilters(query) {
    const { startDate, endDate, topN } = query;
    if (!validEmployeeDate(startDate) || !validEmployeeDate(endDate) ||
        startDate > endDate || typeof topN !== 'string' || !/^\d{1,3}$/.test(topN)) {
        return null;
    }

    const parsedTopN = Number(topN);
    if (!Number.isInteger(parsedTopN) || parsedTopN < 1 || parsedTopN > 100) {
        return null;
    }

    return { startDate, endDate, topN: parsedTopN };
}

async function fetchReportRowsByValues(adminClient, table, columns, orderFields, filters, field, values) {
    const uniqueValues = [...new Set(values)];
    const rows = [];
    for (let start = 0; start < uniqueValues.length; start += productFetchPageSize) {
        const result = await fetchReportRows(
            adminClient,
            table,
            columns,
            orderFields,
            [...filters, { field, operator: 'in', value: uniqueValues.slice(start, start + productFetchPageSize) }]
        );
        if (result.error) {
            return result;
        }
        rows.push(...result.data);
    }
    return { data: rows, error: null };
}

function calculateTopSalesReport(reportId, sales, details, customers, products, employees, topN) {
    const salesByNumber = new Map(sales.map((sale) => [sale.transno, {
        sale,
        totalCents: 0,
        lineCount: 0
    }]));
    const customersByNumber = new Map(customers.map((customer) => [customer.custno, customer]));
    const productsByCode = new Map(products.map((product) => [product.prodcode, product]));
    const employeesByNumber = new Map(employees.map((employee) => [employee.empno, employee]));
    const productTotals = new Map();

    for (const detail of details) {
        const transaction = salesByNumber.get(detail.transno);
        const quantity = Number(detail.quantity);
        const unitPrice = Number(detail.unitprice);
        const lineCents = Math.round(quantity * unitPrice * 100);
        if (!transaction || typeof detail.prodcode !== 'string' ||
            !Number.isFinite(quantity) || quantity <= 0 ||
            !Number.isFinite(unitPrice) || unitPrice <= 0 ||
            !Number.isSafeInteger(lineCents) || lineCents <= 0) {
            return { rows: null, error: new Error('Top sales report returned an invalid sale detail.') };
        }
        transaction.totalCents += lineCents;
        transaction.lineCount += 1;
        const productTotal = productTotals.get(detail.prodcode) || { quantity: 0, totalCents: 0 };
        productTotal.quantity += quantity;
        productTotal.totalCents += lineCents;
        if (!Number.isSafeInteger(transaction.totalCents) ||
            !Number.isFinite(productTotal.quantity) ||
            !Number.isSafeInteger(productTotal.totalCents)) {
            return { rows: null, error: new Error('Top sales report total exceeds the supported range.') };
        }
        productTotals.set(detail.prodcode, productTotal);
    }

    const customerTotals = new Map();
    const completedSales = [...salesByNumber.values()].filter((transaction) => transaction.lineCount > 0);
    for (const { sale, totalCents } of completedSales) {
        const customerTotal = customerTotals.get(sale.custno) || { totalCents: 0, transactionCount: 0 };
        customerTotal.totalCents += totalCents;
        customerTotal.transactionCount += 1;
        if (!Number.isSafeInteger(customerTotal.totalCents)) {
            return { rows: null, error: new Error('Top customers report total exceeds the supported range.') };
        }
        customerTotals.set(sale.custno, customerTotal);
    }

    if (reportId === 'top_customers') {
        return {
            rows: [...customerTotals.entries()]
                .map(([customerNo, total]) => {
                    const customer = customersByNumber.get(customerNo);
                    return {
                        customerNo,
                        customerName: customer.custname || customerNo,
                        transactionCount: total.transactionCount,
                        salesTotal: total.totalCents / 100,
                        stamp: customer.stamp
                    };
                })
                .sort((left, right) =>
                    right.salesTotal - left.salesTotal || left.customerNo.localeCompare(right.customerNo)
                )
                .slice(0, topN)
                .map((row, index) => ({ rank: index + 1, ...row })),
            error: null
        };
    }

    if (reportId === 'top_products') {
        return {
            rows: [...productTotals.entries()]
                .map(([productCode, total]) => {
                    const product = productsByCode.get(productCode);
                    return {
                        productCode,
                        description: product.description || productCode,
                        quantitySold: Math.round(total.quantity * 100) / 100,
                        salesTotal: total.totalCents / 100,
                        stamp: product.stamp
                    };
                })
                .sort((left, right) =>
                    right.salesTotal - left.salesTotal || left.productCode.localeCompare(right.productCode)
                )
                .slice(0, topN)
                .map((row, index) => ({ rank: index + 1, ...row })),
            error: null
        };
    }

    return {
        rows: completedSales
            .map(({ sale, totalCents }) => {
                const customer = customersByNumber.get(sale.custno);
                const employee = employeesByNumber.get(sale.empno);
                return {
                    transactionNo: sale.transno,
                    saleDate: sale.salesdate,
                    customerName: customer.custname || sale.custno,
                    salespersonName: [employee.firstname, employee.lastname].filter(Boolean).join(' ') || sale.empno,
                    salesTotal: totalCents / 100,
                    stamp: sale.stamp
                };
            })
            .sort((left, right) =>
                right.salesTotal - left.salesTotal ||
                right.saleDate.localeCompare(left.saleDate) ||
                left.transactionNo.localeCompare(right.transactionNo)
            )
            .slice(0, topN)
            .map((row, index) => ({ rank: index + 1, ...row })),
        error: null
    };
}

function reportDecimalCents(value) {
    const text = typeof value === 'string'
        ? value.trim()
        : typeof value === 'number' && Number.isFinite(value) ? String(value) : '';
    const match = text.match(/^(\d+)(?:\.(\d{1,2}))?$/);
    if (!match) return null;

    const cents = Number(match[1]) * 100 + Number((match[2] || '').padEnd(2, '0') || 0);
    return Number.isSafeInteger(cents) ? cents : null;
}

function calculateSalesBalanceReports(sales, details, payments, customers) {
    const salesByNumber = new Map(sales.map((sale) => [sale.transno, {
        sale,
        totalSubCents: 0,
        paidCents: 0,
        lineCount: 0
    }]));
    const customersByNumber = new Map(customers.map((customer) => [customer.custno, customer]));

    for (const detail of details) {
        const transaction = salesByNumber.get(detail.transno);
        const quantityCents = reportDecimalCents(detail.quantity);
        const unitPriceCents = reportDecimalCents(detail.unitprice);
        const lineSubCents = quantityCents * unitPriceCents;
        if (!transaction || typeof detail.prodcode !== 'string' ||
            !Number.isSafeInteger(quantityCents) || quantityCents <= 0 ||
            !Number.isSafeInteger(unitPriceCents) || unitPriceCents <= 0 ||
            !Number.isSafeInteger(lineSubCents) || lineSubCents <= 0) {
            return { transactionRows: null, customerRows: null, error: new Error('Balance report returned an invalid sale detail.') };
        }
        transaction.totalSubCents += lineSubCents;
        transaction.lineCount += 1;
        if (!Number.isSafeInteger(transaction.totalSubCents)) {
            return { transactionRows: null, customerRows: null, error: new Error('Balance report total exceeds the supported range.') };
        }
    }

    for (const payment of payments) {
        const transaction = salesByNumber.get(payment.transno);
        const amountCents = reportDecimalCents(payment.amount);
        if (!transaction || !Number.isSafeInteger(amountCents) || amountCents <= 0) {
            return { transactionRows: null, customerRows: null, error: new Error('Balance report returned an invalid payment.') };
        }
        transaction.paidCents += amountCents;
        if (!Number.isSafeInteger(transaction.paidCents)) {
            return { transactionRows: null, customerRows: null, error: new Error('Balance report paid total exceeds the supported range.') };
        }
    }

    const transactionRows = [];
    const customerTotals = new Map();
    for (const { sale, totalSubCents, paidCents, lineCount } of salesByNumber.values()) {
        if (!lineCount) continue;
        const customer = customersByNumber.get(sale.custno);
        if (!customer) {
            return { transactionRows: null, customerRows: null, error: new Error('Balance report could not resolve a sale customer.') };
        }
        const totalCents = Number.isSafeInteger(totalSubCents + 50)
            ? Math.floor((totalSubCents + 50) / 100)
            : null;
        if (!Number.isSafeInteger(totalCents)) {
            return { transactionRows: null, customerRows: null, error: new Error('Balance report total exceeds the supported range.') };
        }
        const balanceCents = Math.max(totalCents - paidCents, 0);
        const overpaidCents = Math.max(paidCents - totalCents, 0);
        transactionRows.push({
            transactionNo: sale.transno,
            saleDate: sale.salesdate,
            customerNo: sale.custno,
            customerName: customer.custname || sale.custno,
            saleTotal: totalCents / 100,
            totalPaid: paidCents / 100,
            balance: balanceCents / 100,
            overpaid: overpaidCents / 100,
            stamp: sale.stamp
        });

        const customerTotal = customerTotals.get(sale.custno) || {
            transactionCount: 0,
            salesCents: 0,
            paidCents: 0
        };
        customerTotal.transactionCount += 1;
        customerTotal.salesCents += totalCents;
        customerTotal.paidCents += paidCents;
        if ([
            customerTotal.salesCents,
            customerTotal.paidCents
        ].some((amount) => !Number.isSafeInteger(amount))) {
            return { transactionRows: null, customerRows: null, error: new Error('Customer balance total exceeds the supported range.') };
        }
        customerTotals.set(sale.custno, customerTotal);
    }

    const customerRows = [...customerTotals.entries()]
        .map(([customerNo, total]) => {
            const customer = customersByNumber.get(customerNo);
            return {
                customerNo,
                customerName: customer.custname || customerNo,
                transactionCount: total.transactionCount,
                salesTotal: total.salesCents / 100,
                totalPaid: total.paidCents / 100,
                balance: Math.max(total.salesCents - total.paidCents, 0) / 100,
                overpaid: Math.max(total.paidCents - total.salesCents, 0) / 100,
                stamp: customer.stamp
            };
        })
        .sort((left, right) => left.customerNo.localeCompare(right.customerNo));

    transactionRows.sort((left, right) =>
        left.saleDate.localeCompare(right.saleDate) || left.transactionNo.localeCompare(right.transactionNo)
    );
    return { transactionRows, customerRows, error: null };
}

async function fetchReportCurrentPrices(adminClient, productCodes, today) {
    const currentPrices = new Map();
    for (let start = 0; start < productCodes.length; start += productFetchPageSize) {
        const codes = productCodes.slice(start, start + productFetchPageSize);
        for (let offset = 0; ; offset += priceHistoryFetchPageSize) {
            const { data, error } = await adminClient
                .from('pricehist')
                .select('prodcode,effdate,unitprice')
                .in('prodcode', codes)
                .eq('is_deleted', false)
                .lte('effdate', today)
                .order('effdate', { ascending: false })
                .order('prodcode', { ascending: true })
                .range(offset, offset + priceHistoryFetchPageSize - 1);
            if (error || !Array.isArray(data)) {
                return {
                    data: null,
                    error: error || new Error('Current product price query returned an invalid response.')
                };
            }

            for (const price of data) {
                const unitPrice = Number(price.unitprice);
                if (!codes.includes(price.prodcode) || typeof price.effdate !== 'string' ||
                    !Number.isFinite(unitPrice) || unitPrice <= 0) {
                    return { data: null, error: new Error('Current product price query returned an invalid record.') };
                }
                if (!currentPrices.has(price.prodcode)) {
                    currentPrices.set(price.prodcode, {
                        unitPrice,
                        effectiveDate: price.effdate
                    });
                }
            }

            const allCodesHavePrices = codes.every((code) => currentPrices.has(code));
            if (data.length < priceHistoryFetchPageSize || allCodesHavePrices) {
                break;
            }
        }
    }
    return { data: currentPrices, error: null };
}

app.get('/api/reports/:reportId', async (req, res) => {
    const reportId = req.params.reportId;
    const report = Object.prototype.hasOwnProperty.call(reportDefinitions, reportId)
        ? reportDefinitions[reportId]
        : null;
    if (!report) {
        return res.status(404).json({ success: false, message: 'Report not found.' });
    }

    const accessToken = getBearerToken(req);
    if (!accessToken) {
        return res.status(401).json({ success: false, message: 'Please sign in to continue.' });
    }

    let user;
    try {
        const client = createSupabaseClient();
        const { data, error } = await client.auth.getUser(accessToken);
        if (error || !data.user) {
            return res.status(401).json({ success: false, message: 'Your session has expired. Please sign in again.' });
        }
        user = data.user;
    } catch (error) {
        console.error('REPORT AUTHORIZATION ERROR:', error.message);
        return res.status(503).json({ success: false, message: 'Could not verify report permissions. Please try again.' });
    }

    if (isBlocked(user) || isPending(user)) {
        return res.status(403).json({
            success: false,
            message: isBlocked(user)
                ? 'Your account has been blocked. Contact an administrator.'
                : 'Your account is pending approval.'
        });
    }
    const permissions = normalizePermissions(user.app_metadata?.permissions);
    if (!permissions.reports[report.permission] && !isAdmin(user)) {
        return res.status(403).json({ success: false, message: 'You do not have permission to view this report.' });
    }
    if (reportId === 'employee_job_history' &&
        !permissions.hr.view_job_history && !isAdmin(user)) {
        return res.status(403).json({ success: false, message: 'You do not have permission to view job history.' });
    }

    const reportFilters = report.requiresFilters ? parseTopReportFilters(req.query) : null;
    if (report.requiresFilters && !reportFilters) {
        return res.status(400).json({
            success: false,
            message: 'Provide a valid start date, end date, and Top N from 1 to 100.'
        });
    }

    try {
        const adminClient = createSupabaseAdminClient();
        let rows;

        if (reportId === 'product_master_list') {
            const productsResult = await fetchReportRows(
                adminClient,
                'product',
                'prodcode,description,unit,status,stamp',
                ['prodcode'],
                [{ field: 'is_deleted', value: false }]
            );
            if (productsResult.error) {
                console.error('PRODUCT MASTER REPORT ERROR:', productsResult.error.message);
                return res.status(503).json({ success: false, message: 'Could not load the Product Master List. Please try again.' });
            }
            if (productsResult.data.some((product) =>
                typeof product.prodcode !== 'string' ||
                (product.description !== null && typeof product.description !== 'string') ||
                (product.unit !== null && typeof product.unit !== 'string') ||
                (product.status !== null && typeof product.status !== 'string'))) {
                console.error('PRODUCT MASTER REPORT ERROR: Product query returned invalid records.');
                return res.status(503).json({ success: false, message: 'Could not load the Product Master List. Please try again.' });
            }
            const pricesResult = await fetchReportCurrentPrices(
                adminClient,
                productsResult.data.map((product) => product.prodcode),
                new Date().toISOString().slice(0, 10)
            );
            if (pricesResult.error) {
                console.error('PRODUCT MASTER REPORT PRICE ERROR:', pricesResult.error.message);
                return res.status(503).json({ success: false, message: 'Could not load current product prices. Please try again.' });
            }
            rows = productsResult.data.map((product) => {
                const price = pricesResult.data.get(product.prodcode);
                return {
                    code: product.prodcode,
                    description: product.description || '',
                    unit: product.unit || '',
                    status: product.status || '',
                    currentPrice: price?.unitPrice ?? null,
                    currentPriceEffectiveDate: price?.effectiveDate ?? null,
                    stamp: product.stamp
                };
            });
        } else if (reportId === 'active_employees' || reportId === 'all_employees') {
            const employeesResult = await fetchReportRows(
                adminClient,
                'employee',
                'empno,firstname,lastname,hiredate,sepdate,stamp',
                ['lastname', 'firstname', 'empno'],
                [{ field: 'is_deleted', value: false }]
            );
            if (employeesResult.error || employeesResult.data.some((employee) =>
                typeof employee.empno !== 'string' ||
                (employee.firstname !== null && typeof employee.firstname !== 'string') ||
                (employee.lastname !== null && typeof employee.lastname !== 'string') ||
                (employee.hiredate !== null && typeof employee.hiredate !== 'string') ||
                (employee.sepdate !== null && typeof employee.sepdate !== 'string'))) {
                console.error('EMPLOYEE REPORT ERROR:', employeesResult.error?.message || 'Employee query returned invalid records.');
                return res.status(503).json({ success: false, message: 'Could not load the employee report. Please try again.' });
            }
            rows = employeesResult.data
                .filter((employee) => reportId === 'all_employees' || employee.sepdate === null)
                .map(employeeResponse);
        } else if (reportId === 'balance_per_transaction' || reportId === 'balance_per_customer') {
            const salesResult = await fetchReportRows(
                adminClient,
                'sales',
                'transno,salesdate,custno,empno,stamp',
                ['salesdate', 'transno'],
                [{ field: 'is_deleted', value: false }]
            );
            if (salesResult.error || salesResult.data.some((sale) =>
                typeof sale.transno !== 'string' || !/^TR\d{6}$/.test(sale.transno) ||
                !validEmployeeDate(sale.salesdate) ||
                typeof sale.custno !== 'string' ||
                typeof sale.empno !== 'string')) {
                console.error('SALES BALANCE REPORT ERROR:', salesResult.error?.message || 'Sales query returned invalid records.');
                return res.status(503).json({ success: false, message: 'Could not load the sales balance report. Please try again.' });
            }

            if (!salesResult.data.length) {
                rows = [];
            } else {
                const salesNumbers = salesResult.data.map((sale) => sale.transno);
                const [detailsResult, paymentsResult, customersResult] = await Promise.all([
                    fetchReportRowsByValues(
                        adminClient,
                        'salesdetail',
                        'transno,prodcode,quantity,unitprice',
                        ['transno', 'prodcode'],
                        [{ field: 'is_deleted', value: false }],
                        'transno',
                        salesNumbers
                    ),
                    fetchReportRowsByValues(
                        adminClient,
                        'payment',
                        'transno,amount',
                        ['transno'],
                        [{ field: 'is_deleted', value: false }],
                        'transno',
                        salesNumbers
                    ),
                    fetchReportRowsByValues(
                        adminClient,
                        'customer',
                        'custno,custname,stamp',
                        ['custno'],
                        [],
                        'custno',
                        [...new Set(salesResult.data.map((sale) => sale.custno))]
                    )
                ]);
                if (detailsResult.error || paymentsResult.error || customersResult.error) {
                    console.error(
                        'SALES BALANCE REPORT LOOKUP ERROR:',
                        detailsResult.error?.message || paymentsResult.error?.message || customersResult.error?.message
                    );
                    return res.status(503).json({ success: false, message: 'Could not load the sales balance report. Please try again.' });
                }
                if (detailsResult.data.some((detail) =>
                        typeof detail.transno !== 'string' ||
                        typeof detail.prodcode !== 'string' ||
                        !Number.isFinite(Number(detail.quantity)) ||
                        Number(detail.quantity) <= 0 ||
                        !Number.isFinite(Number(detail.unitprice)) ||
                        Number(detail.unitprice) <= 0) ||
                    paymentsResult.data.some((payment) =>
                        typeof payment.transno !== 'string' ||
                        !Number.isFinite(Number(payment.amount)) ||
                        Number(payment.amount) <= 0) ||
                    customersResult.data.some((customer) =>
                        typeof customer.custno !== 'string' ||
                        (customer.custname !== null && typeof customer.custname !== 'string'))) {
                    console.error('SALES BALANCE REPORT ERROR: Report query returned invalid records.');
                    return res.status(503).json({ success: false, message: 'Could not load the sales balance report. Please try again.' });
                }

                const customerNumbers = new Set(customersResult.data.map((customer) => customer.custno));
                if (salesResult.data.some((sale) => !customerNumbers.has(sale.custno))) {
                    console.error('SALES BALANCE REPORT ERROR: A sale customer could not be resolved.');
                    return res.status(503).json({ success: false, message: 'Could not load the sales balance report. Please try again.' });
                }
                const result = calculateSalesBalanceReports(
                    salesResult.data,
                    detailsResult.data,
                    paymentsResult.data,
                    customersResult.data
                );
                if (result.error) {
                    console.error('SALES BALANCE REPORT ERROR:', result.error.message);
                    return res.status(503).json({ success: false, message: 'Could not generate the sales balance report. Please try again.' });
                }
                rows = reportId === 'balance_per_transaction' ? result.transactionRows : result.customerRows;
            }
        } else if (report.requiresFilters) {
            const salesResult = await fetchReportRows(
                adminClient,
                'sales',
                'transno,salesdate,custno,empno,stamp',
                ['salesdate', 'transno'],
                [
                    { field: 'is_deleted', value: false },
                    { field: 'salesdate', operator: 'gte', value: reportFilters.startDate },
                    { field: 'salesdate', operator: 'lte', value: reportFilters.endDate }
                ]
            );
            if (salesResult.error || salesResult.data.some((sale) =>
                typeof sale.transno !== 'string' || !/^TR\d{6}$/.test(sale.transno) ||
                !validEmployeeDate(sale.salesdate) ||
                typeof sale.custno !== 'string' ||
                typeof sale.empno !== 'string')) {
                console.error('TOP SALES REPORT ERROR:', salesResult.error?.message || 'Sales query returned invalid records.');
                return res.status(503).json({ success: false, message: 'Could not load the sales report. Please try again.' });
            }

            if (!salesResult.data.length) {
                rows = [];
            } else {
                const salesNumbers = salesResult.data.map((sale) => sale.transno);
                const [detailsResult, customersResult, employeesResult] = await Promise.all([
                    fetchReportRowsByValues(
                        adminClient,
                        'salesdetail',
                        'transno,prodcode,quantity,unitprice',
                        ['transno', 'prodcode'],
                        [{ field: 'is_deleted', value: false }],
                        'transno',
                        salesNumbers
                    ),
                    fetchReportRowsByValues(
                        adminClient,
                        'customer',
                        'custno,custname,stamp',
                        ['custno'],
                        [],
                        'custno',
                        [...new Set(salesResult.data.map((sale) => sale.custno))]
                    ),
                    fetchReportRowsByValues(
                        adminClient,
                        'employee',
                        'empno,firstname,lastname',
                        ['empno'],
                        [],
                        'empno',
                        [...new Set(salesResult.data.map((sale) => sale.empno))]
                    )
                ]);
                if (detailsResult.error || customersResult.error || employeesResult.error) {
                    console.error(
                        'TOP SALES REPORT LOOKUP ERROR:',
                        detailsResult.error?.message || customersResult.error?.message || employeesResult.error?.message
                    );
                    return res.status(503).json({ success: false, message: 'Could not load the sales report. Please try again.' });
                }
                if (detailsResult.data.some((detail) =>
                        typeof detail.transno !== 'string' ||
                        typeof detail.prodcode !== 'string' ||
                        !Number.isFinite(Number(detail.quantity)) ||
                        Number(detail.quantity) <= 0 ||
                        !Number.isFinite(Number(detail.unitprice)) ||
                        Number(detail.unitprice) <= 0) ||
                    customersResult.data.some((customer) =>
                        typeof customer.custno !== 'string' ||
                        (customer.custname !== null && typeof customer.custname !== 'string')) ||
                    employeesResult.data.some((employee) =>
                        typeof employee.empno !== 'string' ||
                        (employee.firstname !== null && typeof employee.firstname !== 'string') ||
                        (employee.lastname !== null && typeof employee.lastname !== 'string'))) {
                    console.error('TOP SALES REPORT LOOKUP ERROR: Report query returned invalid records.');
                    return res.status(503).json({ success: false, message: 'Could not load the sales report. Please try again.' });
                }

                const productsResult = await fetchReportRowsByValues(
                    adminClient,
                    'product',
                    'prodcode,description,stamp',
                    ['prodcode'],
                    [],
                    'prodcode',
                    [...new Set(detailsResult.data.map((detail) => detail.prodcode))]
                );
                if (productsResult.error) {
                    console.error('TOP SALES REPORT PRODUCT LOOKUP ERROR:', productsResult.error.message);
                    return res.status(503).json({ success: false, message: 'Could not load the sales report. Please try again.' });
                }
                const customerNumbers = new Set(customersResult.data.map((customer) => customer.custno));
                const employeeNumbers = new Set(employeesResult.data.map((employee) => employee.empno));
                const productCodes = new Set(productsResult.data.map((product) => product.prodcode));
                if (productsResult.data.some((product) =>
                    typeof product.prodcode !== 'string' ||
                    (product.description !== null && typeof product.description !== 'string')) ||
                    salesResult.data.some((sale) =>
                        !customerNumbers.has(sale.custno) || !employeeNumbers.has(sale.empno)) ||
                    detailsResult.data.some((detail) =>
                        !productCodes.has(detail.prodcode))) {
                    console.error('TOP SALES REPORT LOOKUP ERROR: A referenced sales record could not be resolved.');
                    return res.status(503).json({ success: false, message: 'Could not load the sales report. Please try again.' });
                }

                const result = calculateTopSalesReport(
                    reportId,
                    salesResult.data,
                    detailsResult.data,
                    customersResult.data,
                    productsResult.data,
                    employeesResult.data,
                    reportFilters.topN
                );
                if (result.error) {
                    console.error('TOP SALES REPORT ERROR:', result.error.message);
                    return res.status(503).json({ success: false, message: 'Could not generate the sales report. Please try again.' });
                }
                rows = result.rows;
            }
        } else {
            const [employeesResult, historyResult, jobsResult, departmentsResult] = await Promise.all([
                fetchReportRows(
                    adminClient,
                    'employee',
                    'empno,firstname,lastname',
                    ['lastname', 'firstname', 'empno'],
                    [{ field: 'is_deleted', value: false }]
                ),
                fetchReportRows(
                    adminClient,
                    'jobhistory',
                    'empno,jobcode,effdate,salary,deptcode,stamp',
                    ['empno', 'effdate'],
                    [{ field: 'is_deleted', value: false }]
                ),
                fetchReportRows(adminClient, 'job', 'jobcode,jobdesc', ['jobcode']),
                fetchReportRows(adminClient, 'department', 'deptcode,deptname', ['deptcode'])
            ]);
            const queryError = employeesResult.error || historyResult.error ||
                jobsResult.error || departmentsResult.error;
            if (queryError) {
                console.error('EMPLOYEE JOB HISTORY REPORT ERROR:', queryError.message);
                return res.status(503).json({ success: false, message: 'Could not load the Employee Job History report. Please try again.' });
            }
            if (employeesResult.data.some((employee) =>
                typeof employee.empno !== 'string' ||
                (employee.firstname !== null && typeof employee.firstname !== 'string') ||
                (employee.lastname !== null && typeof employee.lastname !== 'string')) ||
                historyResult.data.some((record) =>
                    typeof record.empno !== 'string' ||
                    typeof record.jobcode !== 'string' ||
                    typeof record.effdate !== 'string' ||
                    (record.salary !== null && !Number.isFinite(Number(record.salary))) ||
                    (record.deptcode !== null && typeof record.deptcode !== 'string')) ||
                jobsResult.data.some((job) =>
                    typeof job.jobcode !== 'string' ||
                    (job.jobdesc !== null && typeof job.jobdesc !== 'string')) ||
                departmentsResult.data.some((department) =>
                    typeof department.deptcode !== 'string' ||
                    (department.deptname !== null && typeof department.deptname !== 'string'))) {
                console.error('EMPLOYEE JOB HISTORY REPORT ERROR: Report query returned invalid records.');
                return res.status(503).json({ success: false, message: 'Could not load the Employee Job History report. Please try again.' });
            }

            const employeeByNumber = new Map(employeesResult.data.map((employee) => [
                employee.empno,
                employeeResponse({ ...employee, hiredate: null, sepdate: null }).fullName
            ]));
            const jobByCode = new Map(jobsResult.data.map((job) => [job.jobcode, job.jobdesc || job.jobcode]));
            const departmentByCode = new Map(departmentsResult.data.map((department) => [
                department.deptcode,
                department.deptname || department.deptcode
            ]));
            rows = historyResult.data
                .filter((record) => employeeByNumber.has(record.empno))
                .map((record) => ({
                    employeeNo: record.empno,
                    fullName: employeeByNumber.get(record.empno),
                    effectiveDate: record.effdate,
                    jobCode: record.jobcode,
                    jobDescription: jobByCode.get(record.jobcode) || record.jobcode,
                    departmentCode: record.deptcode,
                    departmentName: record.deptcode
                        ? departmentByCode.get(record.deptcode) || record.deptcode
                        : '',
                    salary: record.salary === null ? null : Number(record.salary),
                    stamp: record.stamp
                }));
        }

        return res.json({
            success: true,
            reportId,
            title: report.title,
            generatedAt: new Date().toISOString(),
            rows,
            ...(reportFilters ? { filters: reportFilters } : {})
        });
    } catch (error) {
        console.error('REPORT GENERATION ERROR:', error.message);
        return res.status(503).json({ success: false, message: 'Could not generate the report. Please try again.' });
    }
});

app.patch('/api/admin/users/:id/approve', requireSuperAdmin, async (req, res) => {
    try {
        const adminClient = createSupabaseAdminClient();
        const { data: existing, error: findError } = await adminClient.auth.admin.getUserById(req.params.id);
        if (findError || !existing.user) {
            return res.status(404).json({ success: false, message: 'User not found.' });
        }
        if (isBlocked(existing.user)) {
            return res.status(400).json({ success: false, message: 'Unblock this account before approving it.' });
        }

        if (publicUser(existing.user).status !== 'pending') {
            return res.status(409).json({ success: false, message: 'This account is not awaiting approval.' });
        }

        const { data, error } = await adminClient.auth.admin.updateUserById(req.params.id, {
            email_confirm: true,
            app_metadata: {
                ...existing.user.app_metadata,
                status: 'approved',
                activity_stamp: activityStamp('APPROVED', req.adminUser)
            },
            user_metadata: {
                ...existing.user.user_metadata,
                registration_request_status: 'approved'
            }
        });
        if (error) {
            console.error('APPROVE USER ERROR:', { message: error.message, status: error.status, code: error.code });
            return res.status(400).json({ success: false, message: error.message || 'Could not approve this user.' });
        }

        let emailNotificationSent = false;
        try {
            await sendAuthEmail({
                to: data.user.email,
                type: 'account_approved',
                name: data.user.user_metadata?.full_name || ''
            });
            emailNotificationSent = true;
        } catch (emailError) {
            console.error('APPROVAL EMAIL ERROR:', emailError.message);
        }

        return res.json({
            success: true,
            user: publicUser(data.user),
            emailNotificationSent,
            message: emailNotificationSent
                ? 'Account approved. An approval email was sent to the user.'
                : 'Account approved, but the notification email could not be sent. Check Gmail SMTP settings.'
        });
    } catch (error) {
        console.error('APPROVE USER SERVER ERROR:', error.message);
        return res.status(503).json({
            success: false,
            message: 'Could not approve this user. Please try again.'
        });
    }
});

app.post('/api/admin/users', requireAdmin, async (req, res) => {
    const fullName = typeof req.body?.fullName === 'string' ? req.body.fullName.trim() : '';
    const email = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : '';
    const password = typeof req.body?.password === 'string' ? req.body.password : '';
    const role = typeof req.body?.role === 'string' ? req.body.role : 'User';

    if (!fullName || fullName.length > 100) {
        return res.status(400).json({ success: false, message: 'Enter a name up to 100 characters long.' });
    }
    if (!email || email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
        return res.status(400).json({ success: false, message: 'Enter a valid email address.' });
    }
    if ([...configuredEmails('ADMIN_EMAILS'), ...configuredEmails('SUPERADMIN_EMAILS')].includes(email)) {
        return res.status(409).json({
            success: false,
            message: 'Administrator emails are reserved and cannot be assigned to another account.'
        });
    }
    if (password.length < 8 || password.length > 128) {
        return res.status(400).json({ success: false, message: 'The temporary password must be between 8 and 128 characters.' });
    }
    if (!['Admin', 'User'].includes(role)) {
        return res.status(400).json({ success: false, message: 'Choose a valid user role.' });
    }
    if (role === 'Admin' && !isSuperAdmin(req.adminUser)) {
        return res.status(403).json({ success: false, message: 'Only a Superadmin can designate administrators.' });
    }

    try {
        const adminClient = createSupabaseAdminClient();
        const { data, error } = await adminClient.auth.admin.createUser({
            email,
            password,
            email_confirm: true,
            user_metadata: { full_name: fullName },
            app_metadata: {
                status: 'approved',
                role: 'User',
                blocked: false,
                permissions: emptyPermissions(),
                activity_stamp: activityStamp('CREATED', req.adminUser)
            }
        });

        if (error) {
            console.error('ADD USER ERROR:', { message: error.message, status: error.status, code: error.code });
            return res.status(400).json({
                success: false,
                message: error.message || 'Could not add this user.'
            });
        }

        if (role === 'Admin') {
            const target = data.user;
            const beforeState = { role: publicUser(target).role };
            const afterState = { role: 'Admin' };
            const audit = await writeAuditEntry(adminClient, req.adminUser, target, 'role_changed', beforeState, afterState);
            if (audit.error) {
                return res.status(503).json({
                    success: false,
                    message: 'Could not write the required audit log. The account was created without administrator privileges.'
                });
            }

            const { data: updated, error: roleError } = await adminClient.auth.admin.updateUserById(target.id, {
                app_metadata: {
                    ...target.app_metadata,
                    role: 'Admin',
                    activity_stamp: activityStamp('EDITED', req.adminUser)
                }
            });
            if (roleError || !updated.user) {
                await updateAuditStatus(adminClient, audit.id, 'failed');
                console.error('DESIGNATE ADMIN ERROR:', roleError?.message || 'Updated user was not returned.');
                return res.status(503).json({
                    success: false,
                    message: 'Could not assign the administrator role. The account remains a regular user.'
                });
            }

            const auditStatusError = await updateAuditStatus(adminClient, audit.id, 'succeeded');
            if (auditStatusError) {
                return res.status(503).json({
                    success: false,
                    message: 'Administrator role was assigned, but the audit status could not be updated. Check the audit log.'
                });
            }
            return res.status(201).json({ success: true, user: publicUser(updated.user) });
        }

        return res.status(201).json({ success: true, user: publicUser(data.user) });
    } catch (error) {
        console.error('ADD USER SERVER ERROR:', error.message);
        return res.status(503).json({
            success: false,
            message: 'Could not add this user. Check the server configuration and try again.'
        });
    }
});

app.patch('/api/admin/users/:id', requireAdmin, async (req, res) => {
    const fullName = typeof req.body?.fullName === 'string' ? req.body.fullName.trim() : '';
    const email = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : '';

    if (!fullName || fullName.length > 100) {
        return res.status(400).json({ success: false, message: 'Enter a name up to 100 characters long.' });
    }
    if (!email || email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
        return res.status(400).json({ success: false, message: 'Enter a valid email address.' });
    }
    try {
        const adminClient = createSupabaseAdminClient();
        const { data: existing, error: findError } = await adminClient.auth.admin.getUserById(req.params.id);
        if (findError || !existing.user) {
            return res.status(404).json({ success: false, message: 'User not found.' });
        }
        if (email !== (existing.user.email || '').toLowerCase() &&
            [...configuredEmails('ADMIN_EMAILS'), ...configuredEmails('SUPERADMIN_EMAILS')].includes(email)) {
            return res.status(409).json({
                success: false,
                message: 'Administrator emails are reserved and cannot be assigned to another account.'
            });
        }

        const { data, error } = await adminClient.auth.admin.updateUserById(req.params.id, {
            email,
            email_confirm: true,
            user_metadata: {
                ...existing.user.user_metadata,
                full_name: fullName
            },
            app_metadata: {
                ...existing.user.app_metadata,
                activity_stamp: activityStamp('EDITED', req.adminUser)
            }
        });
        if (error) {
            console.error('EDIT USER ERROR:', { message: error.message, status: error.status, code: error.code });
            return res.status(400).json({ success: false, message: error.message || 'Could not update this user.' });
        }

        return res.json({ success: true, user: publicUser(data.user) });
    } catch (error) {
        console.error('EDIT USER SERVER ERROR:', error.message);
        return res.status(503).json({
            success: false,
            message: 'Could not update this user. Please try again.'
        });
    }
});

app.patch('/api/admin/users/:id/rights', requireAdmin, async (req, res) => {
    if (!validPermissions(req.body?.permissions)) {
        return res.status(400).json({ success: false, message: 'Provide a complete and valid permissions matrix.' });
    }

    try {
        const adminClient = createSupabaseAdminClient();
        const { data: existing, error: findError } = await adminClient.auth.admin.getUserById(req.params.id);
        if (findError || !existing.user) {
            return res.status(404).json({ success: false, message: 'User not found.' });
        }
        if (isAdmin(existing.user)) {
            return res.status(403).json({ success: false, message: 'Module rights cannot be assigned to administrator accounts.' });
        }

        const beforeState = normalizePermissions(existing.user.app_metadata?.permissions);
        const afterState = normalizePermissions(req.body.permissions);
        const audit = await writeAuditEntry(
            adminClient,
            req.adminUser,
            existing.user,
            'module_rights_changed',
            beforeState,
            afterState
        );
        if (audit.error) {
            return res.status(503).json({
                success: false,
                message: 'Could not write the required audit log. No changes were saved.'
            });
        }

        const { data, error } = await adminClient.auth.admin.updateUserById(req.params.id, {
            app_metadata: {
                ...existing.user.app_metadata,
                permissions: afterState,
                activity_stamp: activityStamp('EDITED', req.adminUser)
            }
        });
        if (error || !data.user) {
            await updateAuditStatus(adminClient, audit.id, 'failed');
            console.error('UPDATE USER RIGHTS ERROR:', error?.message || 'Updated user was not returned.');
            return res.status(400).json({
                success: false,
                message: error?.message || 'Could not update module rights.'
            });
        }

        const auditStatusError = await updateAuditStatus(adminClient, audit.id, 'succeeded');
        if (auditStatusError) {
            return res.status(503).json({
                success: false,
                message: 'Module rights were saved, but the audit status could not be updated. Check the audit log.'
            });
        }
        return res.json({ success: true, user: publicUser(data.user) });
    } catch (error) {
        console.error('UPDATE USER RIGHTS SERVER ERROR:', error.message);
        return res.status(503).json({
            success: false,
            message: 'Could not update module rights. Please try again.'
        });
    }
});

app.patch('/api/admin/users/:id/role', requireSuperAdmin, async (req, res) => {
    const role = typeof req.body?.role === 'string' ? req.body.role : '';
    if (!['Admin', 'User'].includes(role)) {
        return res.status(400).json({ success: false, message: 'Choose a valid user role.' });
    }
    if (req.params.id === req.adminUser.id) {
        return res.status(400).json({ success: false, message: 'You cannot change your own administrator role.' });
    }

    try {
        const adminClient = createSupabaseAdminClient();
        const { data: existing, error: findError } = await adminClient.auth.admin.getUserById(req.params.id);
        if (findError || !existing.user) {
            return res.status(404).json({ success: false, message: 'User not found.' });
        }
        if (isSuperAdmin(existing.user)) {
            return res.status(400).json({ success: false, message: 'Superadmin access is controlled by SUPERADMIN_EMAILS.' });
        }
        if (configuredEmails('ADMIN_EMAILS').includes((existing.user.email || '').toLowerCase())) {
            return res.status(400).json({ success: false, message: 'This configured administrator cannot be changed here.' });
        }

        const currentRole = publicUser(existing.user).role;
        if (currentRole === role) {
            return res.json({ success: true, user: publicUser(existing.user) });
        }
        const audit = await writeAuditEntry(
            adminClient,
            req.adminUser,
            existing.user,
            'role_changed',
            { role: currentRole },
            { role }
        );
        if (audit.error) {
            return res.status(503).json({
                success: false,
                message: 'Could not write the required audit log. No changes were saved.'
            });
        }

        const { data, error } = await adminClient.auth.admin.updateUserById(req.params.id, {
            app_metadata: {
                ...existing.user.app_metadata,
                role,
                activity_stamp: activityStamp('EDITED', req.adminUser)
            }
        });
        if (error || !data.user) {
            await updateAuditStatus(adminClient, audit.id, 'failed');
            console.error('DESIGNATE ADMIN ERROR:', {
                message: error?.message || 'Updated user was not returned.',
                status: error?.status,
                code: error?.code
            });
            return res.status(400).json({
                success: false,
                message: error?.message || 'Could not change this user role.'
            });
        }

        const auditStatusError = await updateAuditStatus(adminClient, audit.id, 'succeeded');
        if (auditStatusError) {
            return res.status(503).json({
                success: false,
                message: 'User role was changed, but the audit status could not be updated. Check the audit log.'
            });
        }

        return res.json({ success: true, user: publicUser(data.user) });
    } catch (error) {
        console.error('DESIGNATE ADMIN SERVER ERROR:', error.message);
        return res.status(503).json({
            success: false,
            message: 'Could not change this user role. Please try again.'
        });
    }
});

app.patch('/api/admin/users/:id/block', requireAdmin, async (req, res) => {
    const blocked = req.body?.blocked;
    if (typeof blocked !== 'boolean') {
        return res.status(400).json({ success: false, message: 'Choose whether to block or unblock this user.' });
    }
    if (req.params.id === req.adminUser.id && blocked) {
        return res.status(400).json({ success: false, message: 'You cannot block your own administrator account.' });
    }

    try {
        const adminClient = createSupabaseAdminClient();
        const { data: existing, error: findError } = await adminClient.auth.admin.getUserById(req.params.id);
        if (findError || !existing.user) {
            return res.status(404).json({ success: false, message: 'User not found.' });
        }
        if (isSuperAdmin(existing.user) && !isSuperAdmin(req.adminUser)) {
            return res.status(403).json({ success: false, message: 'Only a Superadmin can block another Superadmin.' });
        }

        const { data, error } = await adminClient.auth.admin.updateUserById(req.params.id, {
            app_metadata: {
                ...existing.user.app_metadata,
                blocked,
                activity_stamp: activityStamp(blocked ? 'BLOCKED' : 'UNBLOCKED', req.adminUser)
            }
        });
        if (error) {
            console.error('BLOCK USER ERROR:', { message: error.message, status: error.status, code: error.code });
            return res.status(400).json({ success: false, message: error.message || 'Could not update this user.' });
        }

        return res.json({ success: true, user: publicUser(data.user) });
    } catch (error) {
        console.error('BLOCK USER SERVER ERROR:', error.message);
        return res.status(503).json({
            success: false,
            message: 'Could not update this user. Please try again.'
        });
    }
});

app.post('/api/auth/password-reset/request', async (req, res) => {
    const email = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : '';

    if (!email || email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
        return res.status(400).json({
            success: false,
            message: 'Please enter a valid email address.'
        });
    }

    try {
        const adminClient = createSupabaseAdminClient();
        const user = await findUserByEmail(adminClient, email);
        if (!user || isBlocked(user) || publicUser(user).status !== 'active' || !user.email_confirmed_at) {
            return res.status(404).json({
                success: false,
                message: 'No active account was found for that email address.'
            });
        }

        const otp = randomInt(0, 1000000).toString().padStart(6, '0');
        const { data, error } = await adminClient.rpc('request_password_reset_otp', {
            p_user_id: user.id,
            p_token_hash: hashPasswordResetOtp(user.id, otp),
            p_expires_at: new Date(Date.now() + 10 * 60 * 1000).toISOString(),
            p_now: new Date().toISOString()
        });
        if (error) throw error;

        const issuance = Array.isArray(data) ? data[0] : data;
        if (!issuance?.issued) {
            return res.status(429).json({
                success: false,
                retryAfterSeconds: issuance?.retry_after_seconds || 60,
                message: `Please wait ${issuance?.retry_after_seconds || 60} seconds before requesting another code.`
            });
        }

        await sendAuthEmail({
            to: user.email,
            type: 'password_reset_otp',
            otp
        });

        return res.json({
            success: true,
            resendAfterSeconds: 60,
            message: 'A 6-digit password reset code has been sent to your email. It expires in 10 minutes.'
        });
    } catch (error) {
        console.error('PASSWORD RESET SERVER ERROR:', error.message);
        return res.status(503).json({
            success: false,
            message: 'Password reset is temporarily unavailable. Please try again later.'
        });
    }
});

app.post('/api/auth/password-reset/verify', async (req, res) => {
    const email = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : '';
    const otp = typeof req.body?.otp === 'string' ? req.body.otp.trim() : '';
    const password = typeof req.body?.password === 'string' ? req.body.password : '';
    const confirmPassword = typeof req.body?.confirmPassword === 'string' ? req.body.confirmPassword : '';

    if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || !/^\d{6}$/.test(otp)) {
        return res.status(400).json({
            success: false,
            message: 'Enter the registered email address and its 6-digit OTP code.'
        });
    }

    if (password.length < 8 || password.length > 128) {
        return res.status(400).json({
            success: false,
            message: 'Your password must be between 8 and 128 characters.'
        });
    }
    if (password !== confirmPassword) {
        return res.status(400).json({ success: false, message: 'Your passwords do not match.' });
    }

    try {
        const adminClient = createSupabaseAdminClient();
        const user = await findUserByEmail(adminClient, email);
        if (!user || isBlocked(user) || publicUser(user).status !== 'active' || !user.email_confirmed_at) {
            return res.status(400).json({
                success: false,
                message: 'The OTP is invalid, expired, or has already been used. Request a new code.'
            });
        }

        const { data: claimed, error: claimError } = await adminClient.rpc('claim_password_reset_token', {
            p_user_id: user.id,
            p_token_hash: hashPasswordResetOtp(user.id, otp),
            p_now: new Date().toISOString()
        });
        if (claimError) throw claimError;
        if (claimed !== true) {
            return res.status(400).json({
                success: false,
                message: 'The OTP is invalid, expired, or has already been used. Request a new code.'
            });
        }

        const audit = await writeAuditEntry(
            adminClient,
            user,
            user,
            'password_reset',
            { password_updated: false },
            { password_updated: true }
        );
        if (audit.error) {
            return res.status(503).json({
                success: false,
                message: 'Could not write the password reset audit entry. Request a new OTP and try again.'
            });
        }

        const { error } = await adminClient.auth.admin.updateUserById(user.id, { password });
        if (error) {
            await updateAuditStatus(adminClient, audit.id, 'failed');
            console.error('PASSWORD RESET UPDATE ERROR:', { status: error.status, code: error.code, message: error.message });
            return res.status(error.status === 429 ? 429 : 400).json({
                success: false,
                message: error.status === 429
                    ? 'Too many password changes. Please wait and request a new code.'
                    : 'Could not update the password. Request a new code and try again.'
            });
        }

        const auditStatusError = await updateAuditStatus(adminClient, audit.id, 'succeeded');
        if (auditStatusError) {
            return res.status(503).json({
                success: false,
                message: 'Your password was changed, but the audit status could not be updated. Contact support.'
            });
        }

        return res.json({
            success: true,
            message: 'Your password has been updated. You can now sign in.'
        });
    } catch (error) {
        console.error('PASSWORD RESET CONFIRM SERVER ERROR:', error.message);
        return res.status(503).json({
            success: false,
            message: 'Password reset is temporarily unavailable. Please try again later.'
        });
    }
});

app.post('/api/auth/login', async (req, res) => {
    const email = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : '';
    const password = typeof req.body?.password === 'string' ? req.body.password : '';

    if (!email || email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ||
        !password || password.length > 128) {
        return res.status(400).json({
            success: false,
            message: 'Enter a valid email address and password.'
        });
    }

    try {
        const client = createSupabaseClient();
        const { data, error } = await client.auth.signInWithPassword({ email, password });

        if (error || !data.user || !data.session) {
            if (error?.code === 'email_not_confirmed') {
                return res.status(403).json({
                    success: false,
                    message: 'Your account is waiting for Superadmin approval. We will email you after it is approved.'
                });
            }
            console.warn('LOGIN REJECTED:', {
                status: error?.status,
                code: error?.code,
                message: error?.message || 'Supabase did not return a user session.'
            });
            return res.status(401).json({
                success: false,
                message: 'Email or password is incorrect.'
            });
        }

        if (isPending(data.user)) {
            await client.auth.signOut({ scope: 'local' });
            return res.status(403).json({
                success: false,
                message: 'Your email is confirmed, but your account is still waiting for Superadmin approval.'
            });
        }

        if (isBlocked(data.user)) {
            const { error: signOutError } = await client.auth.signOut({ scope: 'local' });
            if (signOutError) {
                console.error('BLOCKED USER SIGN-OUT ERROR:', signOutError.message);
            }
            return res.status(403).json({
                success: false,
                message: 'Your account has been blocked. Contact an administrator.'
            });
        }

        return res.json({
            success: true,
            session: sessionResponse(data.session),
            user: publicUser(data.user)
        });
    } catch (error) {
        console.error('LOGIN SERVER ERROR:', error.message);
        return res.status(503).json({
            success: false,
            message: 'Login is temporarily unavailable. Please try again.'
        });
    }
});

app.get('/api/auth/session', async (req, res) => {
    const accessToken = getBearerToken(req);
    if (!accessToken) {
        return res.status(401).json({ success: false, message: 'No active session.' });
    }

    try {
        const client = createSupabaseClient();
        const { data, error } = await client.auth.getUser(accessToken);

        if (error || !data.user) {
            return res.status(401).json({
                success: false,
                message: 'Your session has expired. Please sign in again.'
            });
        }

        if (isBlocked(data.user)) {
            return res.status(403).json({
                success: false,
                message: 'Your account has been blocked. Contact an administrator.'
            });
        }

        return res.json({ success: true, user: publicUser(data.user) });
    } catch (error) {
        console.error('SESSION CHECK ERROR:', error.message);
        return res.status(503).json({
            success: false,
            message: 'Could not verify your session. Please try again.'
        });
    }
});

app.post('/api/auth/refresh', async (req, res) => {
    const refreshToken = typeof req.body?.refreshToken === 'string' ? req.body.refreshToken : '';
    if (!refreshToken) {
        return res.status(400).json({ success: false, message: 'A refresh token is required.' });
    }

    try {
        const client = createSupabaseClient();
        const { data, error } = await client.auth.refreshSession({ refresh_token: refreshToken });

        if (error || !data.user || !data.session) {
            return res.status(401).json({
                success: false,
                message: 'Your session has expired. Please sign in again.'
            });
        }

        if (isBlocked(data.user)) {
            const { error: signOutError } = await client.auth.signOut({ scope: 'local' });
            if (signOutError) {
                console.error('BLOCKED SESSION SIGN-OUT ERROR:', signOutError.message);
            }
            return res.status(403).json({
                success: false,
                message: 'Your account has been blocked. Contact an administrator.'
            });
        }

        return res.json({
            success: true,
            session: sessionResponse(data.session),
            user: publicUser(data.user)
        });
    } catch (error) {
        console.error('SESSION REFRESH ERROR:', error.message);
        return res.status(503).json({
            success: false,
            message: 'Could not refresh your session. Please sign in again.'
        });
    }
});

app.post('/api/auth/logout', async (req, res) => {
    const accessToken = getBearerToken(req);
    const refreshToken = typeof req.body?.refreshToken === 'string' ? req.body.refreshToken : '';
    if (!accessToken || !refreshToken) {
        return res.status(400).json({ success: false, message: 'An active session is required.' });
    }

    try {
        const client = createSupabaseClient();
        const { error: sessionError } = await client.auth.setSession({
            access_token: accessToken,
            refresh_token: refreshToken
        });

        if (sessionError) {
            return res.status(401).json({
                success: false,
                message: 'Your session has expired. Please sign in again.'
            });
        }

        const { error } = await client.auth.signOut({ scope: 'local' });
        if (error) {
            console.error('LOGOUT ERROR:', error.message);
            return res.status(503).json({
                success: false,
                message: 'Could not end the session. Please try again.'
            });
        }

        return res.json({ success: true });
    } catch (error) {
        console.error('LOGOUT SERVER ERROR:', error.message);
        return res.status(503).json({
            success: false,
            message: 'Could not log out. Please try again.'
        });
    }
});

app.use((error, req, res, next) => {
    if (error instanceof SyntaxError && 'body' in error) {
        return res.status(400).json({ success: false, message: 'Request body must be valid JSON.' });
    }
    console.error('SERVER ERROR:', error.message);
    return res.status(500).json({ success: false, message: 'Unexpected server error.' });
});

if (require.main === module) {
    app.listen(PORT, () => {
        console.log(`HOPE ERP Backend running on port ${PORT}`);
    });
}

module.exports = app;
module.exports.app = app;
