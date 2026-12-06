const express = require('express');
const cors = require('cors');
const path = require('path');
const { createSupabaseClient } = require('./config/supabase');
const createSupabaseAdminClient = require('./config/supabaseAdmin');

const app = express();
const PORT = Number(process.env.APP_PORT) || 3000;
const frontendPath = path.resolve(__dirname, '../Frontend');
const permissionModules = ['customer', 'product', 'hr', 'sales', 'reports'];
const permissionActions = ['view', 'create', 'edit', 'delete'];

app.use(cors());
app.use(express.json({ limit: '16kb' }));
app.use(express.static(frontendPath, { index: false }));

function emptyPermissions() {
    return Object.fromEntries(permissionModules.map(module => [
        module,
        Object.fromEntries(permissionActions.map(action => [action, false]))
    ]));
}

function normalizePermissions(value) {
    const permissions = emptyPermissions();
    if (!value || typeof value !== 'object' || Array.isArray(value)) return permissions;
    for (const module of permissionModules) {
        if (!value[module] || typeof value[module] !== 'object') continue;
        for (const action of permissionActions) {
            permissions[module][action] = value[module][action] === true;
        }
    }
    return permissions;
}

function validPermissions(value) {
    return value && typeof value === 'object' && !Array.isArray(value) &&
        permissionModules.every(module =>
            value[module] && typeof value[module] === 'object' &&
            permissionActions.every(action => typeof value[module][action] === 'boolean'));
}

function getBearerToken(req) {
    const match = (req.get('authorization') || '').match(/^Bearer\s+(.+)$/i);
    return match ? match[1] : '';
}

function configuredEmails(name) {
    return (process.env[name] || '').split(',').map(value => value.trim().toLowerCase()).filter(Boolean);
}

function isSuperAdmin(user) {
    const configured = configuredEmails('SUPERADMIN_EMAILS');
    const bootstrap = configured.length ? configured : configuredEmails('ADMIN_EMAILS').slice(0, 1);
    return bootstrap.includes((user.email || '').toLowerCase());
}

function isPending(user) {
    return user.app_metadata?.status !== 'approved' && !isSuperAdmin(user);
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
            : Object.fromEntries(permissionModules.map(module => [
                module,
                Object.fromEntries(permissionActions.map(action => [action, true]))
            ])),
        status: user.app_metadata?.blocked === true
            ? 'blocked'
            : isPending(user) ? 'pending' : 'active'
    };
}

function isAdmin(user) {
    return ['Admin', 'Superadmin'].includes(publicUser(user).role);
}

function isBlocked(user) {
    return user.app_metadata?.blocked === true;
}

function requireRole(requiredRole) {
    return (req, res, next) => {
        const token = getBearerToken(req);
        if (!token) return res.status(401).json({ success: false, message: 'Please sign in to continue.' });

        (async () => {
            const client = createSupabaseClient();
            const { data, error } = await client.auth.getUser(token);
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
            if (requiredRole === 'Superadmin' && !isSuperAdmin(data.user)) {
                return res.status(403).json({ success: false, message: 'Superadmin access is required.' });
            }
            if (requiredRole === 'Admin' && !isAdmin(data.user)) {
                return res.status(403).json({ success: false, message: 'Administrator access is required.' });
            }
            req.adminUser = data.user;
            return next();
        })().catch(error => {
            console.error('ADMIN AUTHORIZATION ERROR:', error.message);
            return res.status(503).json({ success: false, message: 'Could not verify administrator access. Please try again.' });
        });
    };
}

const requireAdmin = requireRole('Admin');
const requireSuperAdmin = requireRole('Superadmin');

async function writeAuditEntry(adminClient, actor, target, eventType, beforeState, afterState) {
    const { data, error } = await adminClient.from('application_audit_log').insert({
        actor_user_id: actor.id,
        actor_email: actor.email || '',
        target_user_id: target.id,
        target_email: target.email || '',
        event_type: eventType,
        before_state: beforeState,
        after_state: afterState,
        status: 'pending'
    }).select('id').single();

    if (error || !data?.id) {
        return { error: error || new Error('Audit entry was not returned.') };
    }
    return { id: data.id };
}

async function updateAuditStatus(adminClient, auditId, status) {
    const { error } = await adminClient.from('application_audit_log').update({ status }).eq('id', auditId);
    return error;
}

function sessionResponse(session) {
    return { accessToken: session.access_token, refreshToken: session.refresh_token, expiresAt: session.expires_at };
}

app.get('/api/health', (req, res) => res.json({ success: true, service: 'HOPE ERP Backend' }));
app.get('/', (req, res) => res.sendFile(path.join(frontendPath, 'index.html')));

app.post('/api/register', async (req, res) => {
    const fullName = typeof req.body?.fullName === 'string' ? req.body.fullName.trim() : '';
    const email = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : '';
    const password = typeof req.body?.password === 'string' ? req.body.password : '';
    if (!fullName || fullName.length > 100) return res.status(400).json({ success: false, message: 'Enter a name up to 100 characters.' });
    if (!email || email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return res.status(400).json({ success: false, message: 'Enter a valid email address.' });
    if (password.length < 8 || password.length > 128) return res.status(400).json({ success: false, message: 'Password must be between 8 and 128 characters.' });
    if ([...configuredEmails('ADMIN_EMAILS'), ...configuredEmails('SUPERADMIN_EMAILS')].includes(email)) {
        return res.status(409).json({ success: false, message: 'This administrator email is reserved.' });
    }
    try {
        const adminClient = createSupabaseAdminClient();
        const { error } = await adminClient.auth.admin.createUser({
            email,
            password,
            email_confirm: true,
            user_metadata: { full_name: fullName },
            app_metadata: { status: 'pending', role: 'User', blocked: false, permissions: emptyPermissions() }
        });
        if (error) return res.status(400).json({ success: false, message: error.message || 'Could not register this account.' });
        return res.status(201).json({ success: true, status: 'pending', message: 'Your account request is pending approval.' });
    } catch (error) {
        console.error('REGISTRATION SERVER ERROR:', error.message);
        return res.status(503).json({ success: false, message: 'Registration is temporarily unavailable.' });
    }
});

app.post('/api/auth/login', async (req, res) => {
    const email = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : '';
    const password = typeof req.body?.password === 'string' ? req.body.password : '';
    if (!email || !password) return res.status(400).json({ success: false, message: 'Enter your email and password.' });
    try {
        const client = createSupabaseClient();
        const { data, error } = await client.auth.signInWithPassword({ email, password });
        if (error || !data.user || !data.session) return res.status(401).json({ success: false, message: 'Email or password is incorrect.' });
        if (isBlocked(data.user) || isPending(data.user)) {
            await client.auth.signOut({ scope: 'global' });
            return res.status(403).json({
                success: false,
                message: isBlocked(data.user) ? 'Your account has been blocked. Contact an administrator.' : 'Your account is pending approval.'
            });
        }
        return res.json({ success: true, session: sessionResponse(data.session), user: publicUser(data.user) });
    } catch (error) {
        console.error('LOGIN SERVER ERROR:', error.message);
        return res.status(503).json({ success: false, message: 'Login is temporarily unavailable.' });
    }
});

app.post('/api/auth/password-reset/request', async (req, res) => {
    const email = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : '';
    if (!email) return res.status(400).json({ success: false, message: 'Enter a valid email address.' });
    try {
        const client = createSupabaseClient();
        const redirectTo = process.env.AUTH_REDIRECT_URL?.trim() || `http://localhost:${PORT}/`;
        const { error } = await client.auth.resetPasswordForEmail(email, { redirectTo });
        if (error) return res.status(error.status === 429 ? 429 : 400).json({
            success: false,
            message: 'Could not request a password reset.'
        });
        return res.json({ success: true, message: 'If an account exists for that email, a reset link has been sent.' });
    } catch (error) {
        console.error('PASSWORD RESET REQUEST ERROR:', error.message);
        return res.status(503).json({ success: false, message: 'Password reset is temporarily unavailable.' });
    }
});

app.post('/api/auth/password-reset/confirm', async (req, res) => {
    const accessToken = typeof req.body?.accessToken === 'string' ? req.body.accessToken : '';
    const refreshToken = typeof req.body?.refreshToken === 'string' ? req.body.refreshToken : '';
    const password = typeof req.body?.password === 'string' ? req.body.password : '';
    if (!accessToken || !refreshToken) return res.status(400).json({ success: false, message: 'The reset link is invalid or expired.' });
    if (password.length < 8 || password.length > 128) return res.status(400).json({ success: false, message: 'Password must be between 8 and 128 characters.' });
    try {
        const client = createSupabaseClient();
        const { data: sessionData, error: sessionError } = await client.auth.setSession({ access_token: accessToken, refresh_token: refreshToken });
        if (sessionError || !sessionData.user) return res.status(401).json({ success: false, message: 'The reset link is invalid or expired.' });
        const { error } = await client.auth.updateUser({ password });
        if (error) return res.status(400).json({ success: false, message: 'Could not update the password.' });
        await client.auth.signOut({ scope: 'local' });
        return res.json({ success: true, message: 'Your password has been updated.' });
    } catch (error) {
        console.error('PASSWORD RESET CONFIRM ERROR:', error.message);
        return res.status(503).json({ success: false, message: 'Password reset is temporarily unavailable.' });
    }
});

app.get('/api/admin/users', requireAdmin, async (req, res) => {
    try {
        const adminClient = createSupabaseAdminClient();
        const users = [];
        let page = 1;
        while (true) {
            const { data, error } = await adminClient.auth.admin.listUsers({ page, perPage: 1000 });
            if (error) return res.status(503).json({ success: false, message: 'Could not load users.' });
            users.push(...data.users);
            if (data.users.length < 1000) break;
            page += 1;
        }
        return res.json({ success: true, users: users.map(publicUser) });
    } catch (error) {
        console.error('USER LIST SERVER ERROR:', error.message);
        return res.status(503).json({ success: false, message: 'User management is temporarily unavailable.' });
    }
});

app.get('/api/modules/:module', async (req, res) => {
    const token = getBearerToken(req);
    if (!token) return res.status(401).json({ success: false, message: 'Please sign in to continue.' });
    const module = req.params.module;
    if (!['dashboard', 'users', 'settings', ...permissionModules].includes(module)) {
        return res.status(404).json({ success: false, message: 'Module not found.' });
    }
    try {
        const client = createSupabaseClient();
        const { data, error } = await client.auth.getUser(token);
        if (error || !data.user) return res.status(401).json({ success: false, message: 'Your session has expired. Please sign in again.' });
        if (isBlocked(data.user) || isPending(data.user)) return res.status(403).json({ success: false, message: 'Account access is not active.' });
        if (module === 'users' && !isAdmin(data.user)) return res.status(403).json({ success: false, message: 'Administrator access is required.' });
        if (permissionModules.includes(module) && !normalizePermissions(data.user.app_metadata?.permissions)[module].view) {
            return res.status(403).json({ success: false, message: 'You do not have permission to view this module.' });
        }
        return res.json({ success: true, module });
    } catch (error) {
        return res.status(503).json({ success: false, message: 'Could not verify module permissions.' });
    }
});

app.post('/api/modules/:module/authorize/:action', async (req, res) => {
    const token = getBearerToken(req);
    if (!token) return res.status(401).json({ success: false, message: 'Please sign in to continue.' });
    const { module, action } = req.params;
    if (!permissionModules.includes(module) || !permissionActions.includes(action)) {
        return res.status(404).json({ success: false, message: 'Module action not found.' });
    }
    try {
        const client = createSupabaseClient();
        const { data, error } = await client.auth.getUser(token);
        if (error || !data.user) return res.status(401).json({ success: false, message: 'Your session has expired. Please sign in again.' });
        if (isBlocked(data.user) || isPending(data.user)) return res.status(403).json({ success: false, message: 'Account access is not active.' });
        if (!normalizePermissions(data.user.app_metadata?.permissions)[module][action]) {
            return res.status(403).json({ success: false, message: `You do not have permission to ${action} this module.` });
        }
        return res.json({ success: true, module, action });
    } catch (error) {
        return res.status(503).json({ success: false, message: 'Could not verify module permissions.' });
    }
});

app.post('/api/admin/users', requireAdmin, async (req, res) => {
    const fullName = typeof req.body?.fullName === 'string' ? req.body.fullName.trim() : '';
    const email = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : '';
    const password = typeof req.body?.password === 'string' ? req.body.password : '';
    const role = typeof req.body?.role === 'string' ? req.body.role : 'User';
    if (!fullName || fullName.length > 100) return res.status(400).json({ success: false, message: 'Enter a valid name.' });
    if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return res.status(400).json({ success: false, message: 'Enter a valid email.' });
    if (password.length < 8 || password.length > 128) return res.status(400).json({ success: false, message: 'The temporary password must be 8-128 characters.' });
    if (!['Admin', 'User'].includes(role)) return res.status(400).json({ success: false, message: 'Choose a valid role.' });
    if ([...configuredEmails('ADMIN_EMAILS'), ...configuredEmails('SUPERADMIN_EMAILS')].includes(email)) {
        return res.status(409).json({ success: false, message: 'Administrator emails are reserved.' });
    }
    if (role === 'Admin' && !isSuperAdmin(req.adminUser)) return res.status(403).json({ success: false, message: 'Only a Superadmin can designate administrators.' });
    try {
        const adminClient = createSupabaseAdminClient();
        const { data, error } = await adminClient.auth.admin.createUser({
            email,
            password,
            email_confirm: true,
            user_metadata: { full_name: fullName },
            app_metadata: { status: 'approved', role: 'User', blocked: false, permissions: emptyPermissions() }
        });
        if (error || !data.user) return res.status(400).json({ success: false, message: error?.message || 'Could not add this user.' });
        if (role !== 'Admin') return res.status(201).json({ success: true, user: publicUser(data.user) });

        const audit = await writeAuditEntry(adminClient, req.adminUser, data.user, 'role_changed',
            { role: 'User' }, { role: 'Admin' });
        if (audit.error) return res.status(503).json({ success: false, message: 'Could not write the required audit log.' });
        const { data: updated, error: roleError } = await adminClient.auth.admin.updateUserById(data.user.id, {
            app_metadata: { ...data.user.app_metadata, role: 'Admin' }
        });
        if (roleError || !updated.user) {
            await updateAuditStatus(adminClient, audit.id, 'failed');
            return res.status(503).json({ success: false, message: 'Could not assign the administrator role.' });
        }
        const auditStatusError = await updateAuditStatus(adminClient, audit.id, 'succeeded');
        if (auditStatusError) return res.status(503).json({ success: false, message: 'Role assigned, but audit status could not be updated.' });
        return res.status(201).json({ success: true, user: publicUser(updated.user) });
    } catch (error) {
        console.error('ADD USER SERVER ERROR:', error.message);
        return res.status(503).json({ success: false, message: 'Could not add this user.' });
    }
});

app.patch('/api/admin/users/:id/rights', requireAdmin, async (req, res) => {
    if (!validPermissions(req.body?.permissions)) return res.status(400).json({ success: false, message: 'Provide a complete permissions matrix.' });
    try {
        const adminClient = createSupabaseAdminClient();
        const { data: existing, error: findError } = await adminClient.auth.admin.getUserById(req.params.id);
        if (findError || !existing.user) return res.status(404).json({ success: false, message: 'User not found.' });
        if (isAdmin(existing.user)) return res.status(403).json({ success: false, message: 'Module rights cannot be assigned to administrator accounts.' });
        const beforeState = normalizePermissions(existing.user.app_metadata?.permissions);
        const afterState = normalizePermissions(req.body.permissions);
        const audit = await writeAuditEntry(adminClient, req.adminUser, existing.user, 'module_rights_changed', beforeState, afterState);
        if (audit.error) return res.status(503).json({ success: false, message: 'Could not write the required audit log.' });
        const { data, error } = await adminClient.auth.admin.updateUserById(existing.user.id, {
            app_metadata: { ...existing.user.app_metadata, permissions: afterState }
        });
        if (error || !data.user) {
            await updateAuditStatus(adminClient, audit.id, 'failed');
            return res.status(400).json({ success: false, message: 'Could not update module rights.' });
        }
        const auditStatusError = await updateAuditStatus(adminClient, audit.id, 'succeeded');
        if (auditStatusError) return res.status(503).json({ success: false, message: 'Rights changed, but audit status could not be updated.' });
        return res.json({ success: true, user: publicUser(data.user) });
    } catch (error) {
        console.error('UPDATE USER RIGHTS SERVER ERROR:', error.message);
        return res.status(503).json({ success: false, message: 'Could not update module rights.' });
    }
});

app.patch('/api/admin/users/:id/role', requireSuperAdmin, async (req, res) => {
    const role = typeof req.body?.role === 'string' ? req.body.role : '';
    if (!['Admin', 'User'].includes(role)) return res.status(400).json({ success: false, message: 'Choose a valid role.' });
    if (req.params.id === req.adminUser.id) return res.status(400).json({ success: false, message: 'You cannot change your own role.' });
    try {
        const adminClient = createSupabaseAdminClient();
        const { data: existing, error: findError } = await adminClient.auth.admin.getUserById(req.params.id);
        if (findError || !existing.user) return res.status(404).json({ success: false, message: 'User not found.' });
        if (isSuperAdmin(existing.user)) return res.status(400).json({ success: false, message: 'Superadmin access is controlled by configuration.' });
        if (configuredEmails('ADMIN_EMAILS').includes((existing.user.email || '').toLowerCase())) {
            return res.status(400).json({ success: false, message: 'This configured administrator cannot be changed here.' });
        }
        const audit = await writeAuditEntry(adminClient, req.adminUser, existing.user, 'role_changed',
            { role: publicUser(existing.user).role }, { role });
        if (audit.error) return res.status(503).json({ success: false, message: 'Could not write the required audit log.' });
        const { data, error } = await adminClient.auth.admin.updateUserById(existing.user.id, {
            app_metadata: { ...existing.user.app_metadata, role }
        });
        if (error || !data.user) {
            await updateAuditStatus(adminClient, audit.id, 'failed');
            return res.status(400).json({ success: false, message: 'Could not change this user role.' });
        }
        const auditStatusError = await updateAuditStatus(adminClient, audit.id, 'succeeded');
        if (auditStatusError) return res.status(503).json({ success: false, message: 'Role changed, but audit status could not be updated.' });
        return res.json({ success: true, user: publicUser(data.user) });
    } catch (error) {
        return res.status(503).json({ success: false, message: 'Could not change this user role.' });
    }
});

app.patch('/api/admin/users/:id/block', requireAdmin, async (req, res) => {
    const blocked = req.body?.blocked;
    if (typeof blocked !== 'boolean') return res.status(400).json({ success: false, message: 'Choose whether to block or unblock this user.' });
    if (req.params.id === req.adminUser.id && blocked) return res.status(400).json({ success: false, message: 'You cannot block your own account.' });
    try {
        const adminClient = createSupabaseAdminClient();
        const { data: existing, error: findError } = await adminClient.auth.admin.getUserById(req.params.id);
        if (findError || !existing.user) return res.status(404).json({ success: false, message: 'User not found.' });
        if (isSuperAdmin(existing.user) && blocked && !isSuperAdmin(req.adminUser)) {
            return res.status(403).json({ success: false, message: 'Only a Superadmin can block another Superadmin.' });
        }
        if (blocked && isSuperAdmin(existing.user)) {
            const { data: allUsers } = await adminClient.auth.admin.listUsers({ page: 1, perPage: 1000 });
            const activeSuperadmins = (allUsers?.users || []).filter(user =>
                isSuperAdmin(user) && user.app_metadata?.blocked !== true
            );
            if (activeSuperadmins.length <= 1) return res.status(400).json({ success: false, message: 'The last active Superadmin cannot be blocked.' });
        }
        const { data, error } = await adminClient.auth.admin.updateUserById(existing.user.id, {
            app_metadata: { ...existing.user.app_metadata, blocked }
        });
        if (error || !data.user) return res.status(400).json({ success: false, message: 'Could not update this user.' });
        return res.json({ success: true, user: publicUser(data.user) });
    } catch (error) {
        return res.status(503).json({ success: false, message: 'Could not update this user.' });
    }
});

app.patch('/api/admin/users/:id/approve', requireSuperAdmin, async (req, res) => {
    try {
        const adminClient = createSupabaseAdminClient();
        const { data: existing, error: findError } = await adminClient.auth.admin.getUserById(req.params.id);
        if (findError || !existing.user) return res.status(404).json({ success: false, message: 'User not found.' });
        if (isBlocked(existing.user)) return res.status(400).json({ success: false, message: 'Unblock this account before approving it.' });
        const { data, error } = await adminClient.auth.admin.updateUserById(existing.user.id, {
            app_metadata: { ...existing.user.app_metadata, status: 'approved' }
        });
        if (error || !data.user) return res.status(400).json({ success: false, message: 'Could not approve this user.' });
        return res.json({ success: true, user: publicUser(data.user) });
    } catch (error) {
        return res.status(503).json({ success: false, message: 'Could not approve this user.' });
    }
});

app.patch('/api/admin/users/:id', requireAdmin, async (req, res) => {
    const fullName = typeof req.body?.fullName === 'string' ? req.body.fullName.trim() : '';
    const email = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : '';
    if (!fullName || !email) return res.status(400).json({ success: false, message: 'Enter a name and email.' });
    try {
        const adminClient = createSupabaseAdminClient();
        const { data: existing, error: findError } = await adminClient.auth.admin.getUserById(req.params.id);
        if (findError || !existing.user) return res.status(404).json({ success: false, message: 'User not found.' });
        const { data, error } = await adminClient.auth.admin.updateUserById(existing.user.id, {
            email,
            email_confirm: true,
            user_metadata: { ...existing.user.user_metadata, full_name: fullName }
        });
        if (error || !data.user) return res.status(400).json({ success: false, message: 'Could not update this user.' });
        return res.json({ success: true, user: publicUser(data.user) });
    } catch (error) {
        return res.status(503).json({ success: false, message: 'Could not update this user.' });
    }
});

app.get('/api/auth/session', async (req, res) => {
    const token = getBearerToken(req);
    if (!token) return res.status(401).json({ success: false, message: 'No active session.' });
    try {
        const client = createSupabaseClient();
        const { data, error } = await client.auth.getUser(token);
        if (error || !data.user) return res.status(401).json({ success: false, message: 'Your session has expired.' });
        if (isBlocked(data.user) || isPending(data.user)) return res.status(403).json({ success: false, message: 'Account access is not active.' });
        return res.json({ success: true, user: publicUser(data.user) });
    } catch (error) {
        return res.status(503).json({ success: false, message: 'Could not verify the session.' });
    }
});

app.post('/api/auth/refresh', async (req, res) => {
    const refreshToken = typeof req.body?.refreshToken === 'string' ? req.body.refreshToken : '';
    if (!refreshToken) return res.status(400).json({ success: false, message: 'A refresh token is required.' });
    try {
        const client = createSupabaseClient();
        const { data, error } = await client.auth.refreshSession({ refresh_token: refreshToken });
        if (error || !data.user || !data.session) return res.status(401).json({ success: false, message: 'Your session has expired.' });
        if (isBlocked(data.user) || isPending(data.user)) return res.status(403).json({ success: false, message: 'Account access is not active.' });
        return res.json({ success: true, session: sessionResponse(data.session), user: publicUser(data.user) });
    } catch (error) {
        return res.status(503).json({ success: false, message: 'Could not refresh the session.' });
    }
});

app.post('/api/auth/logout', async (req, res) => {
    const token = getBearerToken(req);
    if (!token) return res.status(400).json({ success: false, message: 'An active session is required.' });
    try {
        const client = createSupabaseClient();
        const { data, error } = await client.auth.getUser(token);
        if (error || !data.user) return res.json({ success: true });
        await client.auth.signOut({ scope: 'local' });
        return res.json({ success: true });
    } catch (error) {
        return res.status(503).json({ success: false, message: 'Could not log out.' });
    }
});

app.use((error, req, res, next) => {
    if (error instanceof SyntaxError) return res.status(400).json({ success: false, message: 'Invalid JSON.' });
    console.error('SERVER ERROR:', error.message);
    return res.status(500).json({ success: false, message: 'Unexpected server error.' });
});

if (require.main === module) {
    app.listen(PORT, () => console.log(`HOPE ERP Backend running on port ${PORT}`));
}

module.exports = { app };
