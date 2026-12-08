const { after, before, test } = require('node:test');
const assert = require('node:assert/strict');
const { randomUUID } = require('node:crypto');

process.env.SUPERADMIN_EMAILS = 'super@example.test,second-super@example.test';
process.env.ADMIN_EMAILS = 'admin@example.test,super@example.test,second-super@example.test';

const users = new Map([
    ['super', {
        id: 'super', email: 'super@example.test', user_metadata: { full_name: 'Super' },
        app_metadata: { role: 'User', status: 'approved', permissions: {} }
    }],
    ['second-super', {
        id: 'second-super', email: 'second-super@example.test', user_metadata: { full_name: 'Second Super' },
        app_metadata: { role: 'User', status: 'approved', permissions: {} }
    }],
    ['admin', {
        id: 'admin', email: 'admin@example.test', user_metadata: { full_name: 'Admin' },
        app_metadata: { role: 'Admin', status: 'approved', permissions: {} }
    }],
    ['user', {
        id: 'user', email: 'user@example.test', user_metadata: { full_name: 'User' },
        app_metadata: { role: 'User', status: 'approved', permissions: {} }
    }],
    ['pending', {
        id: 'pending', email: 'pending@example.test', user_metadata: { full_name: 'Pending' },
        app_metadata: { role: 'User', status: 'pending', permissions: { customer: { view: true } } }
    }],
    ['other-admin', {
        id: 'other-admin', email: 'other-admin@example.test', user_metadata: { full_name: 'Other Admin' },
        app_metadata: { role: 'Admin', status: 'approved', permissions: {} }
    }]
]);
const auditLog = [];
const customerRecords = [
    { id: 'customer-1', full_name: 'Ada Lovelace', email: 'ada@example.test', phone: '555-0101', status: 'active', created_at: '2026-01-03T00:00:00.000Z' },
    { id: 'customer-2', full_name: 'Grace Hopper', email: 'grace@example.test', phone: '555-0102', status: 'inactive', created_at: '2026-01-02T00:00:00.000Z' },
    { id: 'customer-3', full_name: 'Alan Turing', email: 'alan@example.test', phone: '555-0103', status: 'active', created_at: '2026-01-01T00:00:00.000Z' },
    ...Array.from({ length: 24 }, (_, index) => ({
        id: `customer-${index + 4}`,
        full_name: `Test Customer ${index + 4}`,
        email: `customer-${index + 4}@example.test`,
        phone: `555-${String(index + 4).padStart(4, '0')}`,
        status: 'active',
        created_at: '2025-12-31T00:00:00.000Z'
    }))
];
let auditUnavailable = false;

require.cache[require.resolve('../src/config/supabase')] = {
    id: require.resolve('../src/config/supabase'),
    filename: require.resolve('../src/config/supabase'),
    loaded: true,
    exports: {
        createSupabaseClient: () => ({
            auth: {
                getUser: async (token) => ({
                    data: { user: users.get(token) || null },
                    error: users.has(token) ? null : new Error('Invalid token')
                })
            }
        })
    }
};

require.cache[require.resolve('../src/config/supabaseAdmin')] = {
    id: require.resolve('../src/config/supabaseAdmin'),
    filename: require.resolve('../src/config/supabaseAdmin'),
    loaded: true,
    exports: () => ({
        auth: {
            admin: {
                createUser: async (attributes) => {
                    const user = {
                        id: randomUUID(),
                        email: attributes.email,
                        user_metadata: attributes.user_metadata,
                        app_metadata: attributes.app_metadata
                    };
                    users.set(user.id, user);
                    return { data: { user }, error: null };
                },
                getUserById: async (id) => ({
                    data: { user: users.get(id) || null },
                    error: users.has(id) ? null : new Error('User not found')
                }),
                updateUserById: async (id, changes) => {
                    const user = users.get(id);
                    if (!user) {
                        return { data: { user: null }, error: new Error('User not found') };
                    }
                    Object.assign(user, changes);
                    return { data: { user }, error: null };
                },
                listUsers: async ({ page, perPage }) => {
                    const allUsers = [...users.values()];
                    return { data: { users: allUsers.slice((page - 1) * perPage, page * perPage) }, error: null };
                }
            }
        },
        rpc: async (name, args) => {
            if (name === 'search_customers') {
                const search = args.p_search.toLowerCase();
                const matches = customerRecords.filter((customer) =>
                    (!args.p_status || customer.status === args.p_status) &&
                    [customer.full_name, customer.email, customer.phone]
                        .some((value) => value.toLowerCase().includes(search))
                );
                const rows = matches
                    .slice(args.p_offset, args.p_offset + args.p_limit)
                    .map((customer) => ({ ...customer, total_count: matches.length }));
                return { data: rows, error: null };
            }
            return { data: null, error: new Error('Unknown RPC') };
        },
        from: (table) => {
            if (table === 'customers') {
                return {
                    insert: (entry) => ({
                        select: () => ({
                            single: async () => {
                                const customer = {
                                    id: randomUUID(),
                                    ...structuredClone(entry),
                                    created_at: new Date().toISOString()
                                };
                                customerRecords.unshift(customer);
                                return { data: customer, error: null };
                            }
                        })
                    }),
                    update: (changes) => ({
                        eq: (_field, id) => ({
                            select: () => ({
                                maybeSingle: async () => {
                                    const customer = customerRecords.find((item) => item.id === id);
                                    if (customer) Object.assign(customer, changes);
                                    return { data: customer || null, error: null };
                                }
                            })
                        })
                    })
                };
            }

            assert.equal(table, 'audit_log');
            return {
                insert: (entry) => {
                    return {
                        select: () => ({
                            single: async () => {
                                if (auditUnavailable) {
                                    return { data: null, error: new Error('audit table unavailable') };
                                }
                                const inserted = { id: randomUUID(), ...structuredClone(entry) };
                                auditLog.push(inserted);
                                return { data: { id: inserted.id }, error: null };
                            }
                        })
                    };
                },
                update: (changes) => ({
                    eq: async (_field, id) => {
                        const entry = auditLog.find((item) => item.id === id);
                        Object.assign(entry, changes);
                        return { error: null };
                    }
                })
            };
        }
    })
};

const { app } = require('../src/server');
let server;
let baseUrl;

before(async () => {
    server = app.listen(0);
    await new Promise((resolve) => server.once('listening', resolve));
    baseUrl = `http://127.0.0.1:${server.address().port}`;
});

after(async () => {
    await new Promise((resolve, reject) => server.close((error) => error ? reject(error) : resolve()));
});

async function request(pathname, token, options = {}) {
    const response = await fetch(`${baseUrl}${pathname}`, {
        ...options,
        headers: {
            ...(options.body ? { 'content-type': 'application/json' } : {}),
            authorization: `Bearer ${token}`,
            ...options.headers
        },
        body: options.body ? JSON.stringify(options.body) : undefined
    });
    return { status: response.status, body: await response.json() };
}

function rights({ customer = [], product = [], hr = [], sales = [], reports = [] } = {}) {
    const result = {};
    for (const [module, actions] of Object.entries({ customer, product, hr, sales, reports })) {
        result[module] = Object.fromEntries(['view', 'create', 'edit', 'delete'].map((action) => [
            action, actions.includes(action)
        ]));
    }
    return result;
}

test('module and action checks enforce assigned rights server-side', async () => {
    users.get('user').app_metadata.permissions = rights();
    assert.equal((await request('/api/modules/customer', 'user')).status, 403);
    assert.equal((await request('/api/modules/customer/authorize/create', 'user', { method: 'POST' })).status, 403);

    users.get('user').app_metadata.permissions = rights({ customer: ['view', 'create'] });
    assert.equal((await request('/api/modules/customer', 'user')).status, 200);
    assert.equal((await request('/api/modules/customer/authorize/create', 'user', { method: 'POST' })).status, 200);
    assert.equal((await request('/api/modules/customer/authorize/delete', 'user', { method: 'POST' })).status, 403);
    assert.equal((await request('/api/modules/customer', 'admin')).status, 200);
});

test('customer list requires view permission and supports search, status filters, and pagination', async () => {
    users.get('user').app_metadata.permissions = rights();
    assert.equal((await request('/api/customers', 'user')).status, 403);
    assert.equal((await request('/api/customers', 'pending')).status, 403);

    users.get('user').app_metadata.permissions = rights({ customer: ['view'] });
    const searchResult = await request('/api/customers?search=grace&status=inactive', 'user');
    assert.equal(searchResult.status, 200);
    assert.equal(searchResult.body.total, 1);
    assert.equal(searchResult.body.customers[0].fullName, 'Grace Hopper');

    const pageResult = await request('/api/customers?page=2', 'user');
    assert.equal(pageResult.status, 200);
    assert.equal(pageResult.body.page, 2);
    assert.equal(pageResult.body.customers.length, 2);
    assert.equal(pageResult.body.total, 27);

    assert.equal((await request('/api/customers?status=unknown', 'user')).status, 400);
});

test('customer create and edit enforce permissions, validate input, and persist changes', async () => {
    users.get('user').app_metadata.permissions = rights();
    users.get('pending').app_metadata.permissions = rights({ customer: ['create', 'edit'] });
    const body = {
        fullName: '  Katherine Johnson  ',
        email: 'katherine@example.test',
        phone: '555-0199',
        status: 'active'
    };
    assert.equal((await request('/api/customers', 'user', { method: 'POST', body })).status, 403);
    assert.equal((await request('/api/customers', 'pending', { method: 'POST', body })).status, 403);

    users.get('user').app_metadata.permissions = rights({ customer: ['create'] });
    assert.equal((await request('/api/customers', 'user', {
        method: 'POST',
        body: { ...body, email: 'not-an-email' }
    })).status, 400);
    assert.equal((await request('/api/customers', 'user', {
        method: 'POST',
        body: { ...body, fullName: ' ' }
    })).status, 400);

    const created = await request('/api/customers', 'user', { method: 'POST', body });
    assert.equal(created.status, 201);
    assert.equal(created.body.customer.fullName, 'Katherine Johnson');
    assert.equal(created.body.customer.email, body.email);

    const updatedBody = { ...body, fullName: 'Katherine G. Johnson', status: 'inactive' };
    assert.equal((await request(`/api/customers/${created.body.customer.id}`, 'user', {
        method: 'PATCH',
        body: updatedBody
    })).status, 403);

    users.get('user').app_metadata.permissions = rights({ customer: ['edit'] });
    const updated = await request(`/api/customers/${created.body.customer.id}`, 'user', {
        method: 'PATCH',
        body: updatedBody
    });
    assert.equal(updated.status, 200);
    assert.equal(updated.body.customer.fullName, 'Katherine G. Johnson');
    assert.equal(updated.body.customer.status, 'inactive');

    assert.equal((await request('/api/customers/invalid-id', 'user', {
        method: 'PATCH',
        body: updatedBody
    })).status, 400);
    assert.equal((await request('/api/customers/00000000-0000-4000-8000-000000000000', 'user', {
        method: 'PATCH',
        body: updatedBody
    })).status, 404);
});

test('rights changes require a successful persistent audit entry', async () => {
    auditLog.length = 0;
    const assigned = rights({ reports: ['view', 'edit'] });
    const result = await request('/api/admin/users/user/rights', 'admin', {
        method: 'PATCH',
        body: { permissions: assigned }
    });
    assert.equal(result.status, 200);
    assert.deepEqual(result.body.user.permissions, assigned);
    assert.equal(auditLog.length, 1);
    assert.equal(auditLog[0].event_type, 'module_rights_changed');
    assert.equal(auditLog[0].status, 'succeeded');
    assert.deepEqual(auditLog[0].after_state, assigned);
});

test('rights are not changed when the required audit insert fails', async () => {
    const previous = structuredClone(users.get('user').app_metadata.permissions);
    auditUnavailable = true;
    const result = await request('/api/admin/users/user/rights', 'admin', {
        method: 'PATCH',
        body: { permissions: rights({ sales: ['view', 'create'] }) }
    });
    auditUnavailable = false;
    assert.equal(result.status, 503);
    assert.match(result.body.message, /audit log/i);
    assert.deepEqual(users.get('user').app_metadata.permissions, previous);
});

test('admins cannot assign rights to administrator accounts', async () => {
    const result = await request('/api/admin/users/other-admin/rights', 'admin', {
        method: 'PATCH',
        body: { permissions: rights({ reports: ['view'] }) }
    });
    assert.equal(result.status, 403);
});

test('new Admin designation is audited before the account receives the Admin role', async () => {
    auditLog.length = 0;
    const result = await request('/api/admin/users', 'super', {
        method: 'POST',
        body: {
            fullName: 'New Admin',
            email: 'new-admin@example.test',
            password: 'a-strong-demo-password',
            role: 'Admin'
        }
    });
    assert.equal(result.status, 201);
    assert.equal(result.body.user.role, 'Admin');
    assert.equal(auditLog.length, 1);
    assert.equal(auditLog[0].event_type, 'role_changed');
    assert.equal(auditLog[0].status, 'succeeded');
});

test('role changes are not applied when the required audit insert fails', async () => {
    auditLog.length = 0;
    auditUnavailable = true;
    const result = await request('/api/admin/users/user/role', 'super', {
        method: 'PATCH',
        body: { role: 'Admin' }
    });
    auditUnavailable = false;
    assert.equal(result.status, 503);
    assert.match(result.body.message, /audit log/i);
    assert.equal(users.get('user').app_metadata.role, 'User');
});

test('blocking another Superadmin leaves one active and self-blocking is rejected', async () => {
    assert.equal((await request('/api/admin/users/super/block', 'super', {
        method: 'PATCH',
        body: { blocked: true }
    })).status, 400);

    const result = await request('/api/admin/users/second-super/block', 'super', {
        method: 'PATCH',
        body: { blocked: true }
    });
    assert.equal(result.status, 200);
    assert.equal(users.get('second-super').app_metadata.blocked, true);
    assert.equal(users.get('super').app_metadata.blocked, undefined);
});
