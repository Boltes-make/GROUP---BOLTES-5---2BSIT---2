const { after, before, test } = require('node:test');
const assert = require('node:assert/strict');
const { randomUUID } = require('node:crypto');

process.env.SUPERADMIN_EMAILS = 'super@example.test,second-super@example.test';
process.env.ADMIN_EMAILS = 'admin@example.test,super@example.test,second-super@example.test';
process.env.SUPABASE_SERVICE_ROLE_KEY ||= 'test-service-role-key';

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
        app_metadata: { role: 'User', status: 'approved', permissions: {} },
        email_confirmed_at: new Date().toISOString()
    }],
    ['pending', {
        id: 'pending', email: 'pending@example.test', user_metadata: { full_name: 'Pending' },
        app_metadata: { role: 'User', status: 'pending', permissions: {} }
    }],
    ['other-admin', {
        id: 'other-admin', email: 'other-admin@example.test', user_metadata: { full_name: 'Other Admin' },
        app_metadata: { role: 'Admin', status: 'approved', permissions: {} }
    }]
]);
const auditLog = [];
const authEmailTokens = [];
const passwordResetTokens = [];
const customerRecords = [
    { id: 'customer-1', full_name: 'Ada Lovelace', email: 'ada@example.test', phone: '555-0101', status: 'active', created_at: '2026-01-03T00:00:00.000Z', deleted_at: null },
    { id: 'customer-2', full_name: 'Grace Hopper', email: 'grace@example.test', phone: '555-0102', status: 'inactive', created_at: '2026-01-02T00:00:00.000Z', deleted_at: null },
    { id: 'customer-3', full_name: 'Alan Turing', email: 'alan@example.test', phone: '555-0103', status: 'active', created_at: '2026-01-01T00:00:00.000Z', deleted_at: null },
    ...Array.from({ length: 24 }, (_, index) => ({
        id: `customer-${index + 4}`,
        full_name: `Test Customer ${index + 4}`,
        email: `customer-${index + 4}@example.test`,
        phone: `555-${String(index + 4).padStart(4, '0')}`,
        status: 'active',
        created_at: '2025-12-31T00:00:00.000Z',
        deleted_at: null
    }))
];
const productRecords = [
    { prodcode: 'AD0001', description: 'Toshiba Canvio 1 TB', unit: 'ea', status: 'Active', is_deleted: false },
    { prodcode: 'AK0001', description: 'HP Pavilion DV6000', unit: 'pc', status: 'Active', is_deleted: false },
    { prodcode: 'AM0001', description: 'MS Wireless Mouse', unit: 'pc', status: 'Inactive', is_deleted: false },
    { prodcode: 'ZZ0001', description: 'Retired product', unit: 'ea', status: 'Active', is_deleted: true }
];
const departmentRecords = [
    { deptcode: 'ACT', deptname: 'Accounting', is_deleted: false },
    { deptcode: 'HRD', deptname: 'Human Resource', is_deleted: false },
    { deptcode: 'OLD', deptname: 'Archived Department', is_deleted: true }
];
const departmentHistoryRefs = new Set(['ACT']);
const jobRecords = [
    { jobcode: 'PRES', jobdesc: 'President', is_deleted: false },
    { jobcode: 'HRS', jobdesc: 'HR Specialist', is_deleted: false },
    { jobcode: 'OLD', jobdesc: 'Retired Job', is_deleted: true }
];
const jobHistoryRefs = new Set(['PRES']);
const jobHistoryRecords = [
    { empno: '00001', jobcode: 'HRS', effdate: '2010-05-11', salary: 48000, deptcode: 'HRD', is_deleted: false },
    { empno: '00001', jobcode: 'PRES', effdate: '2011-01-01', salary: 60000, deptcode: 'OLD', is_deleted: true }
];
const legacyCustomerRecords = [
    { custno: 'C0001', custname: 'Ada Customer', is_deleted: false },
    { custno: 'C0002', custname: 'Archived Customer', is_deleted: true }
];
const saleRecords = [
    { transno: 'TR000001', salesdate: '2026-01-01', custno: 'C0001', empno: '00001', is_deleted: false, deleted_at: null },
    { transno: 'TR000002', salesdate: '2026-01-02', custno: 'C0001', empno: '00003', is_deleted: false, deleted_at: null }
];
const salesDetailRecords = [
    { transno: 'TR000001', prodcode: 'AD0001', quantity: 2, unitprice: 100, is_deleted: false },
    { transno: 'TR000001', prodcode: 'AK0001', quantity: 1, unitprice: 90, is_deleted: true }
];
const paymentRecords = [];
let nextSalesNumber = 2;
let nextPaymentNumber = 0;
const employeeRecords = [
    { empno: '00001', firstname: 'John', lastname: 'Smith', gender: 'M', birthdate: '1985-02-20', hiredate: '2010-05-11', sepdate: null, is_deleted: false },
    { empno: '00003', firstname: 'Jane', lastname: 'Smith', gender: 'F', birthdate: '1990-05-16', hiredate: '2010-05-11', sepdate: null, is_deleted: false },
    { empno: '00015', firstname: 'Maggie', lastname: 'Zulueta', gender: 'F', birthdate: '1990-08-03', hiredate: '2010-07-05', sepdate: '2011-03-30', is_deleted: false },
    { empno: '00017', firstname: 'Nelia', lastname: 'Celestino', gender: 'F', birthdate: '1984-10-24', hiredate: '2010-07-05', sepdate: null, is_deleted: true },
    ...Array.from({ length: 24 }, (_, index) => ({
        empno: String(index + 100).padStart(5, '0'),
        firstname: `Employee ${index + 1}`,
        lastname: 'Test',
        gender: 'M',
        birthdate: null,
        hiredate: '2020-01-01',
        sepdate: null,
        is_deleted: false
    }))
];
const priceHistoryRecords = [
    { prodcode: 'AD0001', effdate: '2020-01-01', unitprice: 100, is_deleted: false },
    { prodcode: 'AD0001', effdate: '2021-01-01', unitprice: 125.5, is_deleted: false },
    { prodcode: 'AD0001', effdate: '2019-01-01', unitprice: 90, is_deleted: true }
];
const sentAuthEmails = [];
let auditUnavailable = false;
let auditReadUnavailable = false;
let auditReadLegacySchema = false;
let createUserError = null;
let productUpdateError = null;
let sendAuthEmailError = null;
let userLookupFetchFailures = 0;

function mockSalePaymentSummary(transactionNo) {
    const sale = saleRecords.find((record) => record.transno === transactionNo && !record.is_deleted);
    if (!sale) {
        return {
            data: null,
            error: Object.assign(new Error('Sale not found.'), { code: 'P0002' })
        };
    }

    const items = salesDetailRecords.filter((item) =>
        item.transno === transactionNo && !item.is_deleted
    );
    if (items.some((item) => !Number.isFinite(Number(item.unitprice)) || Number(item.unitprice) <= 0)) {
        return {
            data: null,
            error: Object.assign(new Error('Sale items contain missing prices.'), { code: 'P0001' })
        };
    }

    const payments = paymentRecords.filter((payment) =>
        payment.transno === transactionNo && !payment.is_deleted
    );
    const saleTotal = Math.round(items.reduce((total, item) =>
        total + Number(item.quantity) * Number(item.unitprice), 0) * 100) / 100;
    const totalPaid = Math.round(payments.reduce((total, payment) =>
        total + Number(payment.amount), 0) * 100) / 100;
    return {
        data: {
            transactionNo,
            saleDate: sale.salesdate,
            saleTotal,
            totalPaid,
            balance: Math.max(saleTotal - totalPaid, 0),
            overpaid: Math.max(totalPaid - saleTotal, 0),
            payments: payments
                .slice()
                .sort((left, right) =>
                    right.paydate.localeCompare(left.paydate) || right.orno.localeCompare(left.orno)
                )
                .map((payment) => ({
                    receiptNo: payment.orno,
                    paymentDate: payment.paydate,
                    amount: payment.amount
                }))
        },
        error: null
    };
}

require.cache[require.resolve('../src/services/email')] = {
    id: require.resolve('../src/services/email'),
    filename: require.resolve('../src/services/email'),
    loaded: true,
    exports: {
        sendAuthEmail: async (message) => {
            if (sendAuthEmailError) throw sendAuthEmailError;
            sentAuthEmails.push(message);
        }
    }
};

require.cache[require.resolve('../src/config/supabase')] = {
    id: require.resolve('../src/config/supabase'),
    filename: require.resolve('../src/config/supabase'),
    loaded: true,
    exports: {
        createSupabaseClient: () => ({
            auth: {
                signUp: async ({ email, password, options }) => {
                    const user = {
                        id: 'registered-user',
                        email,
                        user_metadata: options.data,
                        app_metadata: {}
                    };
                    users.set(user.id, user);
                    return {
                        data: {
                            user,
                            session: signupReturnsSession ? { access_token: 'signup-session' } : null
                        },
                        error: null
                    };
                },
                signInWithPassword: async ({ email, password }) => {
                    const user = [...users.values()].find((candidate) =>
                        candidate.email === email && candidate.password === password
                    );
                    if (!user) return { data: {}, error: new Error('Invalid credentials') };
                    if (!user.email_confirmed_at) {
                        return { data: {}, error: Object.assign(new Error('Email not confirmed'), { code: 'email_not_confirmed' }) };
                    }
                    return { data: { user, session: { access_token: user.id, refresh_token: 'refresh-token' } }, error: null };
                },
                signOut: async () => ({ error: null }),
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
                    if (createUserError) {
                        return { data: { user: null }, error: createUserError };
                    }
                    const user = {
                        id: randomUUID(),
                        email: attributes.email,
                        password: attributes.password,
                        user_metadata: attributes.user_metadata,
                        app_metadata: attributes.app_metadata || {},
                        email_confirmed_at: attributes.email_confirm ? new Date().toISOString() : null
                    };
                    users.set(user.id, user);
                    return { data: { user }, error: null };
                },
                deleteUser: async (id) => {
                    users.delete(id);
                    return { data: { user: null }, error: null };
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
                    if (changes.email_confirm === true) {
                        user.email_confirmed_at = new Date().toISOString();
                    }
                    return { data: { user }, error: null };
                },
                listUsers: async ({ page, perPage }) => {
                    if (userLookupFetchFailures > 0) {
                        userLookupFetchFailures -= 1;
                        throw new Error('fetch failed');
                    }
                    const allUsers = [...users.values()];
                    return { data: { users: allUsers.slice((page - 1) * perPage, page * perPage) }, error: null };
                }
            }
        },
        rpc: async (name, args) => {
            if (name === 'request_password_reset_otp') {
                const mostRecent = passwordResetTokens
                    .filter((token) => token.user_id === args.p_user_id)
                    .sort((left, right) => new Date(right.created_at) - new Date(left.created_at))[0];
                if (mostRecent && Date.now() - new Date(mostRecent.created_at).getTime() < 60000) {
                    const retryAfter = Math.ceil((60000 - (Date.now() - new Date(mostRecent.created_at).getTime())) / 1000);
                    return { data: [{ issued: false, retry_after_seconds: retryAfter }], error: null };
                }
                const previous = passwordResetTokens.filter((token) => token.user_id === args.p_user_id && !token.used);
                previous.forEach((token) => { token.used = true; });
                const token = {
                    user_id: args.p_user_id,
                    token_hash: args.p_token_hash,
                    expires_at: args.p_expires_at,
                    created_at: args.p_now,
                    attempts: 0,
                    used: false
                };
                passwordResetTokens.push(token);
                return { data: [{ issued: true, retry_after_seconds: 60 }], error: null };
            }
            if (name === 'claim_password_reset_token') {
                const token = passwordResetTokens.find((candidate) =>
                    candidate.user_id === args.p_user_id && candidate.used === false && candidate.expires_at > args.p_now
                );
                if (!token) return { data: false, error: null };
                if (token.token_hash !== args.p_token_hash) {
                    token.attempts += 1;
                    if (token.attempts >= 5) token.used = true;
                    return { data: false, error: null };
                }
                token.used = true;
                return { data: true, error: null };
            }
            if (name === 'get_sale_payment_summary') {
                return mockSalePaymentSummary(args.p_transno);
            }
            if (name === 'set_sale_deleted') {
                const sale = saleRecords.find((entry) => entry.transno === args.p_transno);
                if (sale?.legacyArchiveBlocked) {
                    return {
                        data: null,
                        error: Object.assign(
                            new Error('Cannot delete sales row: 1 active related record(s) still exist.'),
                            { code: 'P0001' }
                        )
                    };
                }
                if (!sale || sale.is_deleted === args.p_is_deleted) {
                    return {
                        data: null,
                        error: Object.assign(new Error('Sale not found.'), { code: 'P0002' })
                    };
                }
                if (args.p_is_deleted && paymentRecords.some((payment) =>
                    payment.transno === args.p_transno
                )) {
                    return {
                        data: null,
                        error: Object.assign(new Error('Sales with recorded payments cannot be archived.'), {
                            code: 'P0001'
                        })
                    };
                }
                sale.is_deleted = args.p_is_deleted;
                sale.deleted_at = args.p_is_deleted ? new Date().toISOString() : null;
                return {
                    data: [{ transaction_no: sale.transno, deleted_at: sale.deleted_at }],
                    error: null
                };
            }
            if (name === 'record_sale_payment') {
                const summaryResult = mockSalePaymentSummary(args.p_transno);
                if (summaryResult.error) return summaryResult;
                const summary = summaryResult.data;
                if (summary.saleTotal <= 0) {
                    return {
                        data: null,
                        error: Object.assign(new Error('Add priced sale items before recording a payment.'), {
                            code: 'P0001'
                        })
                    };
                }
                if (args.p_amount > summary.balance) {
                    return {
                        data: null,
                        error: Object.assign(new Error('Payment exceeds the outstanding balance.'), {
                            code: 'P0001'
                        })
                    };
                }
                nextPaymentNumber += 1;
                const payment = {
                    orno: `OR${String(nextPaymentNumber).padStart(6, '0')}`,
                    paydate: args.p_pay_date,
                    amount: args.p_amount,
                    transno: args.p_transno,
                    is_deleted: false
                };
                paymentRecords.push(payment);
                const updatedSummary = mockSalePaymentSummary(args.p_transno);
                return {
                    data: {
                        receiptNo: payment.orno,
                        paymentDate: payment.paydate,
                        amount: payment.amount,
                        summary: updatedSummary.data
                    },
                    error: null
                };
            }
            if (name === 'search_customers' || name === 'search_deleted_customers') {
                const search = args.p_search.toLowerCase();
                const deletedOnly = name === 'search_deleted_customers';
                const matches = customerRecords.filter((customer) =>
                    (deletedOnly ? customer.deleted_at !== null : customer.deleted_at === null) &&
                    (!args.p_status || customer.status === args.p_status) &&
                    [customer.full_name, customer.email, customer.phone]
                        .some((value) => value.toLowerCase().includes(search))
                );
                const rows = matches
                    .slice(args.p_offset, args.p_offset + args.p_limit)
                    .map((customer) => ({ ...customer, total_count: matches.length }));
                return { data: rows, error: null };
            }
            if (name === 'search_sales') {
                const search = args.p_search.toLowerCase();
                const matches = saleRecords.filter((sale) => {
                    if (sale.is_deleted !== args.p_is_deleted) return false;
                    const customer = legacyCustomerRecords.find((entry) => entry.custno === sale.custno);
                    const employee = employeeRecords.find((entry) => entry.empno === sale.empno);
                    const searchable = [
                        sale.transno,
                        sale.salesdate,
                        sale.custno,
                        customer?.custname || sale.custno,
                        sale.empno,
                        `${employee?.firstname || ''} ${employee?.lastname || ''}`
                    ];
                    return searchable.some((value) => value.toLowerCase().includes(search));
                });
                const rows = matches
                    .sort((left, right) =>
                        right.salesdate.localeCompare(left.salesdate) || right.transno.localeCompare(left.transno)
                    )
                    .slice(args.p_offset, args.p_offset + args.p_limit)
                    .map((sale) => {
                        const customer = legacyCustomerRecords.find((entry) => entry.custno === sale.custno);
                        const employee = employeeRecords.find((entry) => entry.empno === sale.empno);
                        return {
                            transaction_no: sale.transno,
                            sale_date: sale.salesdate,
                            customer_no: sale.custno,
                            customer_name: customer?.custname || sale.custno,
                            salesperson_no: sale.empno,
                            salesperson_name: employee
                                ? `${employee.firstname} ${employee.lastname}`.trim()
                                : sale.empno,
                            deleted_at: sale.deleted_at,
                            stamp: sale.stamp,
                            total_count: matches.length
                        };
                    });
                return { data: rows, error: null };
            }
            if (name === 'get_sales_header_options') {
                return {
                    data: {
                        customers: legacyCustomerRecords
                            .filter((customer) => !customer.is_deleted)
                            .map((customer) => ({ customerNo: customer.custno, name: customer.custname })),
                        salespeople: employeeRecords
                            .filter((employee) => !employee.is_deleted && !employee.sepdate)
                            .map((employee) => ({
                                employeeNo: employee.empno,
                                name: `${employee.firstname} ${employee.lastname}`.trim()
                            }))
                    },
                    error: null
                };
            }
            if (name === 'create_sale_header') {
                const customer = legacyCustomerRecords.find((entry) =>
                    entry.custno === args.p_customer_no && !entry.is_deleted
                );
                if (!customer) {
                    return { data: null, error: Object.assign(new Error('Select an active customer.'), { code: 'P0001' }) };
                }
                const employee = employeeRecords.find((entry) =>
                    entry.empno === args.p_salesperson_no && !entry.is_deleted && !entry.sepdate
                );
                if (!employee) {
                    return { data: null, error: Object.assign(new Error('Select an active salesperson.'), { code: 'P0001' }) };
                }
                nextSalesNumber += 1;
                const sale = {
                    transno: `TR${String(nextSalesNumber).padStart(6, '0')}`,
                    salesdate: args.p_sales_date,
                    custno: args.p_customer_no,
                    empno: args.p_salesperson_no,
                    is_deleted: false,
                    deleted_at: null
                };
                saleRecords.push(sale);
                return {
                    data: [{
                        transno: sale.transno,
                        salesdate: sale.salesdate,
                        custno: sale.custno,
                        empno: sale.empno
                    }],
                    error: null
                };
            }
            return { data: null, error: new Error('Unknown RPC') };
        },
        from: (table) => {
            if (table === 'sales') {
                return {
                    select: () => {
                        const filters = [];
                        const orders = [];
                        const matches = (item) => filters.every(({ field, value, operator }) => {
                            if (operator === 'in') return value.includes(item[field]);
                            if (operator === 'gte') return item[field] >= value;
                            if (operator === 'lte') return item[field] <= value;
                            return item[field] === value;
                        });
                        const query = {
                            eq: (field, value) => { filters.push({ field, value }); return query; },
                            in: (field, value) => { filters.push({ field, value, operator: 'in' }); return query; },
                            gte: (field, value) => { filters.push({ field, value, operator: 'gte' }); return query; },
                            lte: (field, value) => { filters.push({ field, value, operator: 'lte' }); return query; },
                            order: (field, options = {}) => {
                                orders.push({ field, ascending: options.ascending !== false });
                                return query;
                            },
                            range: async (start, end) => {
                                const rows = saleRecords
                                    .filter(matches)
                                    .sort((left, right) => {
                                        for (const order of orders) {
                                            const result = String(left[order.field] || '')
                                                .localeCompare(String(right[order.field] || ''));
                                            if (result !== 0) return order.ascending ? result : -result;
                                        }
                                        return 0;
                                    })
                                    .slice(start, end + 1);
                                return { data: structuredClone(rows), error: null };
                            },
                            maybeSingle: async () => {
                                const sale = saleRecords.find(matches);
                                return { data: sale ? structuredClone(sale) : null, error: null };
                            }
                        };
                        return query;
                    }
                };
            }
            if (table === 'salesdetail') {
                return {
                    insert: (entry) => ({
                        select: () => ({
                            single: async () => {
                                if (paymentRecords.some((payment) =>
                                    payment.transno === entry.transno && !payment.is_deleted
                                )) {
                                    return {
                                        data: null,
                                        error: Object.assign(new Error(
                                            'Sale items cannot be changed after a payment has been recorded.'
                                        ), { code: 'P0001' })
                                    };
                                }
                                const duplicate = salesDetailRecords.some((item) =>
                                    item.transno === entry.transno && item.prodcode === entry.prodcode
                                );
                                if (duplicate) {
                                    return {
                                        data: null,
                                        error: Object.assign(new Error('duplicate sale detail key'), { code: '23505' })
                                    };
                                }
                                const item = { ...structuredClone(entry), is_deleted: false };
                                salesDetailRecords.push(item);
                                return { data: structuredClone(item), error: null };
                            }
                        })
                    }),
                    update: (changes) => {
                        const filters = {};
                        const query = {
                            eq: (field, value) => { filters[field] = value; return query; },
                            select: () => query,
                            maybeSingle: async () => {
                                const item = salesDetailRecords.find((record) =>
                                    Object.entries(filters).every(([field, value]) => record[field] === value)
                                );
                                if (!item) return { data: null, error: null };
                                if (paymentRecords.some((payment) =>
                                    payment.transno === item.transno && !payment.is_deleted
                                )) {
                                    return {
                                        data: null,
                                        error: Object.assign(new Error(
                                            'Sale items cannot be changed after a payment has been recorded.'
                                        ), { code: 'P0001' })
                                    };
                                }
                                const nextProductCode = changes.prodcode || item.prodcode;
                                const duplicate = salesDetailRecords.some((record) =>
                                    record !== item && record.transno === item.transno &&
                                    record.prodcode === nextProductCode
                                );
                                if (duplicate) {
                                    return {
                                        data: null,
                                        error: Object.assign(new Error('duplicate sale detail key'), { code: '23505' })
                                    };
                                }
                                Object.assign(item, structuredClone(changes));
                                return { data: structuredClone(item), error: null };
                            }
                        };
                        return query;
                    },
                    select: () => {
                        const filters = {};
                        const valueFilters = {};
                        const orders = [];
                        const query = {
                            eq: (field, value) => { filters[field] = value; return query; },
                            in: (field, values) => { valueFilters[field] = values; return query; },
                            order: (field, options = {}) => {
                                orders.push({ field, ascending: options.ascending !== false });
                                return query;
                            },
                            range: async (start, end) => {
                                const rows = salesDetailRecords
                                    .filter((item) =>
                                        Object.entries(filters).every(([field, value]) => item[field] === value) &&
                                        Object.entries(valueFilters).every(([field, values]) => values.includes(item[field]))
                                    )
                                    .sort((left, right) => {
                                        for (const order of orders) {
                                            const result = String(left[order.field] || '').localeCompare(String(right[order.field] || ''));
                                            if (result) return order.ascending ? result : -result;
                                        }
                                        return 0;
                                    })
                                    .slice(start, end + 1);
                                return { data: structuredClone(rows), error: null };
                            },
                            maybeSingle: async () => {
                                const item = salesDetailRecords.find((record) =>
                                    Object.entries(filters).every(([field, value]) => record[field] === value)
                                );
                                return { data: item ? structuredClone(item) : null, error: null };
                            }
                        };
                        return query;
                    }
                };
            }
            if (table === 'customer') {
                return {
                    select: () => {
                        const valueFilters = {};
                        const orders = [];
                        const query = {
                            in: (field, values) => { valueFilters[field] = values; return query; },
                            order: (field, options = {}) => {
                                orders.push({ field, ascending: options.ascending !== false });
                                return query;
                            },
                            range: async (start, end) => {
                                const rows = legacyCustomerRecords
                                    .filter((customer) =>
                                        Object.entries(valueFilters).every(([field, values]) => values.includes(customer[field]))
                                    )
                                    .sort((left, right) => {
                                        for (const order of orders) {
                                            const result = String(left[order.field] || '')
                                                .localeCompare(String(right[order.field] || ''));
                                            if (result !== 0) return order.ascending ? result : -result;
                                        }
                                        return 0;
                                    })
                                    .slice(start, end + 1);
                                return { data: structuredClone(rows), error: null };
                            }
                        };
                        return query;
                    }
                };
            }
            if (table === 'payment') {
                return {
                    select: () => {
                        const filters = {};
                        const valueFilters = {};
                        const orders = [];
                        const query = {
                            eq: (field, value) => { filters[field] = value; return query; },
                            in: (field, values) => { valueFilters[field] = values; return query; },
                            order: (field, options = {}) => {
                                orders.push({ field, ascending: options.ascending !== false });
                                return query;
                            },
                            range: async (start, end) => {
                                const rows = paymentRecords
                                    .filter((payment) =>
                                        Object.entries(filters).every(([field, value]) => payment[field] === value) &&
                                        Object.entries(valueFilters).every(([field, values]) => values.includes(payment[field]))
                                    )
                                    .sort((left, right) => {
                                        for (const order of orders) {
                                            const result = String(left[order.field] || '')
                                                .localeCompare(String(right[order.field] || ''));
                                            if (result !== 0) return order.ascending ? result : -result;
                                        }
                                        return 0;
                                    })
                                    .slice(start, end + 1);
                                return { data: structuredClone(rows), error: null };
                            }
                        };
                        return query;
                    }
                };
            }
            if (table === 'auth_email_tokens') {
                return {
                    insert: async (entry) => {
                        authEmailTokens.push({ id: randomUUID(), ...structuredClone(entry) });
                        return { error: null };
                    },
                    delete: () => {
                        const filters = {};
                        const query = {
                            eq: (field, value) => { filters[field] = value; return query; },
                            select: () => query,
                            maybeSingle: async () => {
                                const index = authEmailTokens.findIndex((entry) =>
                                    Object.entries(filters).every(([field, value]) => entry[field] === value)
                                );
                                if (index < 0) return { data: null, error: null };
                                const [deleted] = authEmailTokens.splice(index, 1);
                                return { data: deleted, error: null };
                            },
                            then: (resolve, reject) => {
                                const removed = authEmailTokens.filter((entry) =>
                                    Object.entries(filters).every(([field, value]) => entry[field] === value)
                                );
                                for (const entry of removed) {
                                    authEmailTokens.splice(authEmailTokens.indexOf(entry), 1);
                                }
                                return Promise.resolve({ error: null }).then(resolve, reject);
                            }
                        };
                        return query;
                    },
                    select: () => {
                        const filters = {};
                        const query = {
                            eq: (field, value) => { filters[field] = value; return query; },
                            gt: (field, value) => { filters[`gt:${field}`] = value; return query; },
                            maybeSingle: async () => {
                                const entry = authEmailTokens.find((candidate) =>
                                    Object.entries(filters).every(([field, value]) => field.startsWith('gt:')
                                        ? candidate[field.slice(3)] > value
                                        : candidate[field] === value)
                                );
                                return { data: entry || null, error: null };
                            }
                        };
                        return query;
                    }
                };
            }
            if (table === 'customers') {
                return {
                    insert: (entry) => ({
                        select: () => ({
                            single: async () => {
                                const customer = {
                                    id: randomUUID(),
                                    ...structuredClone(entry),
                                    created_at: new Date().toISOString(),
                                    deleted_at: null
                                };
                                customerRecords.unshift(customer);
                                return { data: customer, error: null };
                            }
                        })
                    }),
                    update: (changes) => {
                        let customerId;
                        const predicates = [];
                        const query = {
                            eq: (field, value) => {
                                if (field === 'id') customerId = value;
                                else predicates.push((item) => item[field] === value);
                                return query;
                            },
                            is: (field, value) => {
                                predicates.push((item) => item[field] === value);
                                return query;
                            },
                            not: (field, operator, value) => {
                                predicates.push((item) => operator === 'is' && item[field] !== value);
                                return query;
                            },
                            select: () => query,
                            maybeSingle: async () => {
                                const customer = customerRecords.find((item) =>
                                    item.id === customerId && predicates.every((predicate) => predicate(item))
                                );
                                if (customer) Object.assign(customer, changes);
                                return { data: customer || null, error: null };
                            }
                        };
                        return query;
                    }
                };
            }
            if (table === 'department') {
                return {
                    insert: (entry) => ({
                        select: () => ({
                            single: async () => {
                                if (departmentRecords.some((item) => item.deptcode === entry.deptcode)) {
                                    return {
                                        data: null,
                                        error: Object.assign(new Error('duplicate department code'), { code: '23505' })
                                    };
                                }
                                const department = { ...structuredClone(entry), is_deleted: false };
                                departmentRecords.push(department);
                                return { data: structuredClone(department), error: null };
                            }
                        })
                    }),
                    update: (changes) => {
                        const filters = {};
                        const query = {
                            eq: (field, value) => { filters[field] = value; return query; },
                            select: () => query,
                            maybeSingle: async () => {
                                const department = departmentRecords.find((item) =>
                                    Object.entries(filters).every(([field, value]) => item[field] === value)
                                );
                                if (!department) return { data: null, error: null };
                                if (changes.is_deleted === true && departmentHistoryRefs.has(department.deptcode)) {
                                    return {
                                        data: null,
                                        error: Object.assign(new Error('active job history references department'), { code: 'P0001' })
                                    };
                                }
                                Object.assign(department, structuredClone(changes));
                                return { data: structuredClone(department), error: null };
                            }
                        };
                        return query;
                    },
                    select: () => {
                        const filters = {};
                        let orderField = 'deptcode';
                        let ascending = true;
                        const query = {
                            eq: (field, value) => { filters[field] = value; return query; },
                            order: (field, options = {}) => {
                                orderField = field;
                                ascending = options.ascending !== false;
                                return query;
                            },
                            range: async (start, end) => {
                                const rows = departmentRecords
                                    .filter((item) => Object.entries(filters).every(([field, value]) => item[field] === value))
                                    .sort((left, right) => {
                                        const result = String(left[orderField]).localeCompare(String(right[orderField]));
                                        return ascending ? result : -result;
                                    })
                                    .slice(start, end + 1);
                                return { data: structuredClone(rows), error: null };
                            },
                            maybeSingle: async () => {
                                const department = departmentRecords.find((item) =>
                                    Object.entries(filters).every(([field, value]) => item[field] === value)
                                );
                                return { data: department ? structuredClone(department) : null, error: null };
                            }
                        };
                        return query;
                    }
                };
            }
            if (table === 'job') {
                return {
                    insert: (entry) => ({
                        select: () => ({
                            single: async () => {
                                if (jobRecords.some((item) => item.jobcode === entry.jobcode)) {
                                    return {
                                        data: null,
                                        error: Object.assign(new Error('duplicate job code'), { code: '23505' })
                                    };
                                }
                                const job = { ...structuredClone(entry), is_deleted: false };
                                jobRecords.push(job);
                                return { data: structuredClone(job), error: null };
                            }
                        })
                    }),
                    update: (changes) => {
                        const filters = {};
                        const query = {
                            eq: (field, value) => { filters[field] = value; return query; },
                            select: () => query,
                            maybeSingle: async () => {
                                const job = jobRecords.find((item) =>
                                    Object.entries(filters).every(([field, value]) => item[field] === value)
                                );
                                if (!job) return { data: null, error: null };
                                if (changes.is_deleted === true && jobHistoryRefs.has(job.jobcode)) {
                                    return {
                                        data: null,
                                        error: Object.assign(new Error('active job history references job'), { code: 'P0001' })
                                    };
                                }
                                Object.assign(job, structuredClone(changes));
                                return { data: structuredClone(job), error: null };
                            }
                        };
                        return query;
                    },
                    select: () => {
                        const filters = {};
                        let orderField = 'jobcode';
                        let ascending = true;
                        const query = {
                            eq: (field, value) => { filters[field] = value; return query; },
                            order: (field, options = {}) => {
                                orderField = field;
                                ascending = options.ascending !== false;
                                return query;
                            },
                            range: async (start, end) => {
                                const rows = jobRecords
                                    .filter((item) => Object.entries(filters).every(([field, value]) => item[field] === value))
                                    .sort((left, right) => {
                                        const result = String(left[orderField]).localeCompare(String(right[orderField]));
                                        return ascending ? result : -result;
                                    })
                                    .slice(start, end + 1);
                                return { data: structuredClone(rows), error: null };
                            },
                            maybeSingle: async () => {
                                const job = jobRecords.find((item) =>
                                    Object.entries(filters).every(([field, value]) => item[field] === value)
                                );
                                return { data: job ? structuredClone(job) : null, error: null };
                            }
                        };
                        return query;
                    }
                };
            }
            if (table === 'employee') {
                return {
                    insert: (entry) => ({
                        select: () => ({
                            single: async () => {
                                if (employeeRecords.some((employee) => employee.empno === entry.empno)) {
                                    return {
                                        data: null,
                                        error: Object.assign(new Error('duplicate employee number'), { code: '23505' })
                                    };
                                }
                                const employee = { ...structuredClone(entry), is_deleted: false };
                                employeeRecords.push(employee);
                                return { data: structuredClone(employee), error: null };
                            }
                        })
                    }),
                    update: (changes) => {
                        const filters = {};
                        const query = {
                            eq: (field, value) => { filters[field] = value; return query; },
                            select: () => query,
                            maybeSingle: async () => {
                                const employee = employeeRecords.find((item) =>
                                    Object.entries(filters).every(([field, value]) => item[field] === value)
                                );
                                if (!employee) return { data: null, error: null };
                                Object.assign(employee, structuredClone(changes));
                                return { data: structuredClone(employee), error: null };
                            }
                        };
                        return query;
                    },
                    select: () => {
                        const filters = {};
                        const valueFilters = {};
                        const orders = [];
                        const query = {
                            eq: (field, value) => { filters[field] = value; return query; },
                            in: (field, values) => { valueFilters[field] = values; return query; },
                            order: (field, options = {}) => {
                                orders.push({ field, ascending: options.ascending !== false });
                                return query;
                            },
                            range: async (start, end) => {
                                const rows = employeeRecords
                                    .filter((employee) =>
                                        Object.entries(filters).every(([field, value]) => employee[field] === value) &&
                                        Object.entries(valueFilters).every(([field, values]) => values.includes(employee[field]))
                                    )
                                    .sort((left, right) => {
                                        for (const order of orders) {
                                            const result = String(left[order.field] || '')
                                                .localeCompare(String(right[order.field] || ''));
                                            if (result !== 0) {
                                                return order.ascending ? result : -result;
                                            }
                                        }
                                        return 0;
                                    })
                                    .slice(start, end + 1);
                                return { data: structuredClone(rows), error: null };
                            },
                            maybeSingle: async () => {
                                const employee = employeeRecords.find((item) =>
                                    Object.entries(filters).every(([field, value]) => item[field] === value)
                                );
                                return { data: employee ? structuredClone(employee) : null, error: null };
                            }
                        };
                        return query;
                    }
                };
            }
            if (table === 'product') {
                return {
                    insert: (entry) => ({
                        select: () => ({
                            single: async () => {
                                if (productRecords.some((product) => product.prodcode === entry.prodcode)) {
                                    return {
                                        data: null,
                                        error: Object.assign(new Error('duplicate product code'), { code: '23505' })
                                    };
                                }
                                const product = { ...structuredClone(entry), is_deleted: false };
                                productRecords.push(product);
                                return { data: structuredClone(product), error: null };
                            }
                        })
                    }),
                    update: (changes) => {
                        const filters = {};
                        const query = {
                            eq: (field, value) => { filters[field] = value; return query; },
                            select: () => query,
                            maybeSingle: async () => {
                                if (productUpdateError) {
                                    return { data: null, error: productUpdateError };
                                }
                                const product = productRecords.find((item) =>
                                    Object.entries(filters).every(([field, value]) => item[field] === value)
                                );
                                if (product) Object.assign(product, structuredClone(changes));
                                return { data: product ? structuredClone(product) : null, error: null };
                            }
                        };
                        return query;
                    },
                    select: () => {
                        const filters = {};
                        const valueFilters = {};
                        const query = {
                            eq: (field, value) => { filters[field] = value; return query; },
                            in: (field, values) => { valueFilters[field] = values; return query; },
                            order: () => query,
                            maybeSingle: async () => {
                                const product = productRecords.find((item) =>
                                    Object.entries(filters).every(([field, value]) => item[field] === value)
                                );
                                return { data: product ? structuredClone(product) : null, error: null };
                            },
                            range: async (start, end) => {
                                const rows = productRecords
                                    .filter((product) =>
                                        Object.entries(filters).every(([field, value]) => product[field] === value) &&
                                        Object.entries(valueFilters).every(([field, values]) => values.includes(product[field]))
                                    )
                                    .sort((left, right) => left.prodcode.localeCompare(right.prodcode))
                                    .slice(start, end + 1);
                                return { data: rows, error: null };
                            }
                        };
                        return query;
                    }
                };
            }
            if (table === 'jobhistory') {
                return {
                    insert: (entry) => ({
                        select: () => ({
                            single: async () => {
                                const duplicate = jobHistoryRecords.some((record) =>
                                    record.empno === entry.empno &&
                                    record.jobcode === entry.jobcode &&
                                    record.effdate === entry.effdate
                                );
                                if (duplicate) {
                                    return {
                                        data: null,
                                        error: Object.assign(new Error('duplicate job history key'), { code: '23505' })
                                    };
                                }
                                const record = { ...structuredClone(entry), is_deleted: false };
                                jobHistoryRecords.push(record);
                                return { data: structuredClone(record), error: null };
                            }
                        })
                    }),
                    update: (changes) => {
                        const filters = {};
                        const query = {
                            eq: (field, value) => { filters[field] = value; return query; },
                            select: () => query,
                            maybeSingle: async () => {
                                const record = jobHistoryRecords.find((item) =>
                                    Object.entries(filters).every(([field, value]) => item[field] === value)
                                );
                                if (!record) return { data: null, error: null };
                                const nextEmployeeNo = changes.empno || record.empno;
                                const nextJobCode = changes.jobcode || record.jobcode;
                                const nextEffectiveDate = changes.effdate || record.effdate;
                                const duplicate = jobHistoryRecords.some((item) =>
                                    item !== record && item.empno === nextEmployeeNo &&
                                    item.jobcode === nextJobCode && item.effdate === nextEffectiveDate
                                );
                                if (duplicate) {
                                    return {
                                        data: null,
                                        error: Object.assign(new Error('duplicate job history key'), { code: '23505' })
                                    };
                                }
                                Object.assign(record, structuredClone(changes));
                                return { data: structuredClone(record), error: null };
                            }
                        };
                        return query;
                    },
                    select: () => {
                        const predicates = [];
                        const orderFields = [];
                        const query = {
                            eq: (field, value) => {
                                predicates.push((record) => record[field] === value);
                                return query;
                            },
                            order: (field, options = {}) => {
                                orderFields.push({ field, ascending: options.ascending !== false });
                                return query;
                            },
                            range: async (start, end) => {
                                const rows = jobHistoryRecords
                                    .filter((record) => predicates.every((predicate) => predicate(record)))
                                    .sort((left, right) => {
                                        for (const { field, ascending } of orderFields) {
                                            const result = String(left[field] || '').localeCompare(String(right[field] || ''));
                                            if (result) return ascending ? result : -result;
                                        }
                                        return 0;
                                    })
                                    .slice(start, end + 1);
                                return { data: structuredClone(rows), error: null };
                            }
                        };
                        return query;
                    }
                };
            }
            if (table === 'pricehist') {
                return {
                    insert: (entry) => {
                        const query = {
                            select: () => query,
                            single: async () => {
                                const duplicate = priceHistoryRecords.some((price) =>
                                    price.prodcode === entry.prodcode && price.effdate === entry.effdate
                                );
                                if (duplicate) {
                                    return {
                                        data: null,
                                        error: Object.assign(new Error('duplicate price history key'), { code: '23505' })
                                    };
                                }
                                const price = {
                                    ...structuredClone(entry),
                                    is_deleted: false,
                                    stamp: 'ADD Admin 2026-12-10 10:00 AM'
                                };
                                priceHistoryRecords.push(price);
                                return { data: structuredClone(price), error: null };
                            }
                        };
                        return query;
                    },
                    update: (changes) => {
                        const filters = {};
                        const query = {
                            eq: (field, value) => { filters[field] = value; return query; },
                            select: () => query,
                            maybeSingle: async () => {
                                const price = priceHistoryRecords.find((item) =>
                                    Object.entries(filters).every(([field, value]) => item[field] === value)
                                );
                                if (!price) return { data: null, error: null };
                                const nextEffectiveDate = changes.effdate || price.effdate;
                                const duplicate = priceHistoryRecords.some((item) =>
                                    item !== price && item.prodcode === price.prodcode &&
                                    item.effdate === nextEffectiveDate
                                );
                                if (duplicate) {
                                    return {
                                        data: null,
                                        error: Object.assign(new Error('duplicate price history key'), { code: '23505' })
                                    };
                                }
                                Object.assign(price, structuredClone(changes));
                                price.stamp = 'EDIT Admin 2026-12-10 10:01 AM';
                                return { data: structuredClone(price), error: null };
                            }
                        };
                        return query;
                    },
                    select: () => {
                        const predicates = [];
                        const orderFields = [];
                        const query = {
                            eq: (field, value) => {
                                predicates.push((price) => price[field] === value);
                                return query;
                            },
                            in: (field, values) => {
                                predicates.push((price) => values.includes(price[field]));
                                return query;
                            },
                            lte: (field, value) => {
                                predicates.push((price) => price[field] <= value);
                                return query;
                            },
                            order: (field, options = {}) => {
                                orderFields.push({ field, ascending: options.ascending !== false });
                                return query;
                            },
                            range: async (start, end) => {
                                const rows = priceHistoryRecords
                                    .filter((price) => predicates.every((predicate) => predicate(price)))
                                    .sort((left, right) => {
                                        for (const { field, ascending } of orderFields) {
                                            const result = String(left[field]).localeCompare(String(right[field]));
                                            if (result) return ascending ? result : -result;
                                        }
                                        return 0;
                                    })
                                    .slice(start, end + 1);
                                return { data: structuredClone(rows), error: null };
                            }
                        };
                        return query;
                    }
                };
            }
            assert.equal(table, 'audit_log');
            return {
                select: (columns) => {
                    const orderFields = [];
                    const query = {
                        order: (field, options = {}) => {
                            orderFields.push({ field, ascending: options.ascending !== false });
                            return query;
                        },
                        range: async (start, end) => {
                            if (auditReadUnavailable) {
                                return { data: null, count: null, error: new Error('audit table unavailable') };
                            }
                            if (auditReadLegacySchema && columns.includes('created_at')) {
                                return {
                                    data: null,
                                    count: null,
                                    error: Object.assign(new Error('column audit_log.created_at does not exist'), { code: '42703' })
                                };
                            }
                            const sourceRows = auditReadLegacySchema
                                ? auditLog.map(({ created_at: actionAt, ...entry }) => ({ ...entry, action_at: actionAt }))
                                : auditLog;
                            const rows = sourceRows.slice().sort((left, right) => {
                                for (const { field, ascending } of orderFields) {
                                    const result = String(left[field] || '').localeCompare(String(right[field] || ''));
                                    if (result) return ascending ? result : -result;
                                }
                                return 0;
                            }).slice(start, end + 1);
                            return { data: structuredClone(rows), count: auditLog.length, error: null };
                        }
                    };
                    return query;
                },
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

test('exports the Express app and serves the local frontend', async () => {
    assert.equal(typeof app, 'function');
    const response = await fetch(`${baseUrl}/index.html`);
    assert.equal(response.status, 200);
    const frontend = await response.text();
    assert.match(frontend, /<title>Account access \| HOPE Community<\/title>/);
    assert.match(frontend, /<th scope="col">Stamp<\/th>/);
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

function rights({
    customer = [],
    product = [],
    hr = [],
    sales = [],
    reports = [],
    viewJobHistory = false
} = {}) {
    const result = {};
    const reportActions = [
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
    for (const [module, actions] of Object.entries({ customer, product, hr, sales, reports })) {
        const moduleActions = module === 'reports'
            ? ['view', 'create', 'edit', 'delete', ...reportActions]
            : ['view', 'create', 'edit', 'delete'];
        result[module] = Object.fromEntries(moduleActions.map((action) => [
            action, actions.includes(action)
        ]));
    }
    result.hr.view_job_history = viewJobHistory;
    return result;
}

test('module and action checks enforce assigned rights server-side', async () => {
    users.get('user').app_metadata.permissions = rights();
    assert.equal((await request('/api/modules/customer', 'user')).status, 403);
    assert.equal((await request('/api/modules/customer/authorize/create', 'user', { method: 'POST' })).status, 403);
    assert.equal((await request('/api/modules/hr', 'user')).status, 403);

    users.get('user').app_metadata.permissions = rights({ customer: ['view', 'create'] });
    assert.equal((await request('/api/modules/customer', 'user')).status, 200);
    assert.equal((await request('/api/modules/customer/authorize/create', 'user', { method: 'POST' })).status, 200);
    assert.equal((await request('/api/modules/customer/authorize/delete', 'user', { method: 'POST' })).status, 403);
    users.get('user').app_metadata.permissions = rights({ hr: ['view'] });
    assert.equal((await request('/api/modules/hr/authorize/view_job_history', 'user', { method: 'POST' })).status, 403);
    users.get('user').app_metadata.permissions = rights({ hr: ['view'], viewJobHistory: true });
    assert.equal((await request('/api/modules/hr/authorize/view_job_history', 'user', { method: 'POST' })).status, 200);
    assert.equal((await request('/api/modules/hr/authorize/view_job_history', 'admin', { method: 'POST' })).status, 200);
    users.get('user').app_metadata.permissions = rights({ hr: ['view'] });
    assert.equal((await request('/api/modules/hr', 'user')).status, 200);
    assert.equal((await request('/api/modules/customer', 'admin')).status, 200);
});

test('department list and CRUD require individual HR rights and archive without losing history', async () => {
    const originalDepartments = structuredClone(departmentRecords);
    try {
        users.get('user').app_metadata.permissions = rights();
        assert.equal((await request('/api/departments', 'user')).status, 403);

        users.get('user').app_metadata.permissions = rights({ hr: ['view'] });
        const searchResult = await request('/api/departments?search=human', 'user');
        assert.equal(searchResult.status, 200);
        assert.equal(searchResult.body.total, 1);
        assert.deepEqual(searchResult.body.departments[0], { code: 'HRD', name: 'Human Resource' });
        assert.equal((await request('/api/departments?page=0', 'user')).status, 400);
        assert.equal((await request(`/api/departments?search=${'x'.repeat(101)}`, 'user')).status, 400);
        assert.equal((await request('/api/departments?deleted=maybe', 'user')).status, 400);
        assert.equal((await request('/api/departments', 'pending')).status, 403);

        const newDepartment = { code: 't01', name: 'Test Department' };
        assert.equal((await request('/api/departments', 'user', {
            method: 'POST',
            body: newDepartment
        })).status, 403);
        users.get('user').app_metadata.permissions = rights({ hr: ['create'] });
        assert.equal((await request('/api/departments', 'user', {
            method: 'POST',
            body: { ...newDepartment, code: 'TOOLONG' }
        })).status, 400);
        const created = await request('/api/departments', 'user', {
            method: 'POST',
            body: newDepartment
        });
        assert.equal(created.status, 201);
        assert.deepEqual(created.body.department, { code: 'T01', name: 'Test Department' });
        assert.equal((await request('/api/departments', 'user', {
            method: 'POST',
            body: { ...newDepartment, code: 'T01' }
        })).status, 409);

        assert.equal((await request('/api/departments/T01', 'user', {
            method: 'PATCH',
            body: { name: 'Updated Department' }
        })).status, 403);
        users.get('user').app_metadata.permissions = rights({ hr: ['edit'] });
        const updated = await request('/api/departments/T01', 'user', {
            method: 'PATCH',
            body: { name: 'Updated Department' }
        });
        assert.equal(updated.status, 200);
        assert.deepEqual(updated.body.department, { code: 'T01', name: 'Updated Department' });
        assert.equal((await request('/api/departments/T01', 'user', {
            method: 'PATCH',
            body: { name: 'x'.repeat(21) }
        })).status, 400);

        assert.equal((await request('/api/departments/T01', 'user', { method: 'DELETE' })).status, 403);
        users.get('user').app_metadata.permissions = rights({ hr: ['delete'] });
        assert.equal((await request('/api/departments/ACT', 'user', { method: 'DELETE' })).status, 409);
        assert.equal((await request('/api/departments/T01', 'user', { method: 'DELETE' })).status, 200);

        users.get('user').app_metadata.permissions = rights({ hr: ['view'] });
        const listAfterArchive = await request('/api/departments', 'user');
        assert.equal(listAfterArchive.body.departments.some((department) => department.code === 'T01'), false);
        assert.equal(listAfterArchive.body.departments.some((department) => department.code === 'OLD'), false);
        assert.equal((await request('/api/departments?deleted=true', 'user')).status, 403);

        users.get('user').app_metadata.permissions = rights({ hr: ['view', 'delete'] });
        const archivedDepartments = await request('/api/departments?deleted=true', 'user');
        assert.equal(archivedDepartments.status, 200);
        assert.deepEqual(archivedDepartments.body.departments.map((department) => department.code), ['OLD', 'T01']);
        users.get('user').app_metadata.permissions = rights({ hr: ['view'] });
        assert.equal((await request('/api/departments/T01/restore', 'user', { method: 'POST' })).status, 403);

        users.get('user').app_metadata.permissions = rights({ hr: ['view', 'delete'] });
        assert.equal((await request('/api/departments/T01/restore', 'user', { method: 'POST' })).status, 200);
        const archivedAfterRestore = await request('/api/departments?deleted=true', 'user');
        assert.equal(archivedAfterRestore.body.departments.some((department) => department.code === 'T01'), false);
        const activeAfterRestore = await request('/api/departments', 'user');
        assert.equal(activeAfterRestore.body.departments.some((department) => department.code === 'T01'), true);
    } finally {
        departmentRecords.splice(0, departmentRecords.length, ...originalDepartments);
        users.get('user').app_metadata.permissions = rights();
    }
});

test('job list and CRUD require individual HR rights and archive without losing history', async () => {
    const originalJobs = structuredClone(jobRecords);
    try {
        users.get('user').app_metadata.permissions = rights();
        assert.equal((await request('/api/jobs', 'user')).status, 403);

        users.get('user').app_metadata.permissions = rights({ hr: ['view'] });
        const searchResult = await request('/api/jobs?search=hr', 'user');
        assert.equal(searchResult.status, 200);
        assert.equal(searchResult.body.total, 1);
        assert.deepEqual(searchResult.body.jobs[0], { code: 'HRS', description: 'HR Specialist' });
        assert.equal((await request('/api/jobs?page=0', 'user')).status, 400);
        assert.equal((await request(`/api/jobs?search=${'x'.repeat(101)}`, 'user')).status, 400);
        assert.equal((await request('/api/jobs?deleted=maybe', 'user')).status, 400);

        const newJob = { code: 't01', description: 'Test Job' };
        assert.equal((await request('/api/jobs', 'user', {
            method: 'POST',
            body: newJob
        })).status, 403);
        users.get('user').app_metadata.permissions = rights({ hr: ['create'] });
        assert.equal((await request('/api/jobs', 'user', {
            method: 'POST',
            body: { ...newJob, code: 'TOOLONG' }
        })).status, 400);
        assert.equal((await request('/api/jobs', 'user', {
            method: 'POST',
            body: { ...newJob, description: 'x'.repeat(21) }
        })).status, 400);
        const created = await request('/api/jobs', 'user', {
            method: 'POST',
            body: newJob
        });
        assert.equal(created.status, 201);
        assert.deepEqual(created.body.job, { code: 'T01', description: 'Test Job' });
        assert.equal((await request('/api/jobs', 'user', {
            method: 'POST',
            body: { ...newJob, code: 'T01' }
        })).status, 409);

        assert.equal((await request('/api/jobs/T01', 'user', {
            method: 'PATCH',
            body: { description: 'Updated Job' }
        })).status, 403);
        users.get('user').app_metadata.permissions = rights({ hr: ['edit'] });
        const updated = await request('/api/jobs/T01', 'user', {
            method: 'PATCH',
            body: { description: 'Updated Job' }
        });
        assert.equal(updated.status, 200);
        assert.deepEqual(updated.body.job, { code: 'T01', description: 'Updated Job' });
        assert.equal((await request('/api/jobs/T01', 'user', {
            method: 'PATCH',
            body: { description: 'x'.repeat(21) }
        })).status, 400);

        assert.equal((await request('/api/jobs/T01', 'user', { method: 'DELETE' })).status, 403);
        users.get('user').app_metadata.permissions = rights({ hr: ['delete'] });
        assert.equal((await request('/api/jobs/PRES', 'user', { method: 'DELETE' })).status, 409);
        assert.equal((await request('/api/jobs/T01', 'user', { method: 'DELETE' })).status, 200);

        users.get('user').app_metadata.permissions = rights({ hr: ['view'] });
        const listAfterArchive = await request('/api/jobs', 'user');
        assert.equal(listAfterArchive.body.jobs.some((job) => job.code === 'T01'), false);
        assert.equal(listAfterArchive.body.jobs.some((job) => job.code === 'OLD'), false);
        assert.equal((await request('/api/jobs?deleted=true', 'user')).status, 403);

        users.get('user').app_metadata.permissions = rights({ hr: ['view', 'delete'] });
        const archivedJobs = await request('/api/jobs?deleted=true', 'user');
        assert.equal(archivedJobs.status, 200);
        assert.deepEqual(archivedJobs.body.jobs.map((job) => job.code), ['OLD', 'T01']);
        users.get('user').app_metadata.permissions = rights({ hr: ['view'] });
        assert.equal((await request('/api/jobs/T01/restore', 'user', { method: 'POST' })).status, 403);

        users.get('user').app_metadata.permissions = rights({ hr: ['view', 'delete'] });
        assert.equal((await request('/api/jobs/T01/restore', 'user', { method: 'POST' })).status, 200);
        const archivedAfterRestore = await request('/api/jobs?deleted=true', 'user');
        assert.equal(archivedAfterRestore.body.jobs.some((job) => job.code === 'T01'), false);
        const activeAfterRestore = await request('/api/jobs', 'user');
        assert.equal(activeAfterRestore.body.jobs.some((job) => job.code === 'T01'), true);
    } finally {
        jobRecords.splice(0, jobRecords.length, ...originalJobs);
        users.get('user').app_metadata.permissions = rights();
    }
});

test('employee directory requires HR view permission and supports search, status filters, and pagination', async () => {
    try {
        users.get('user').app_metadata.permissions = rights();
        assert.equal((await request('/api/employees', 'user')).status, 403);

        users.get('user').app_metadata.permissions = rights({ hr: ['view'] });
        const searchResult = await request('/api/employees?search=smith&status=active', 'user');
        assert.equal(searchResult.status, 200);
        assert.equal(searchResult.body.total, 2);
        assert.deepEqual(searchResult.body.employees.map((employee) => employee.fullName), ['Jane Smith', 'John Smith']);
        assert.equal(searchResult.body.employees[0].birthdate, undefined);
        assert.equal(searchResult.body.employees[0].gender, undefined);

        const separated = await request('/api/employees?search=00015&status=separated', 'user');
        assert.equal(separated.status, 200);
        assert.deepEqual(separated.body.employees[0], {
            employeeNo: '00015',
            fullName: 'Maggie Zulueta',
            hireDate: '2010-07-05',
            separationDate: '2011-03-30',
            status: 'Separated'
        });
        assert.equal((await request('/api/employees?status=unknown', 'user')).status, 400);
        assert.equal((await request('/api/employees?page=0', 'user')).status, 400);
        assert.equal((await request('/api/employees?deleted=maybe', 'user')).status, 400);
        assert.equal((await request(`/api/employees?search=${'x'.repeat(101)}`, 'user')).status, 400);
        assert.equal((await request('/api/employees', 'pending')).status, 403);

        const secondPage = await request('/api/employees?page=2', 'user');
        assert.equal(secondPage.status, 200);
        assert.equal(secondPage.body.total, 27);
        assert.equal(secondPage.body.page, 2);
        assert.equal(secondPage.body.employees.length, 2);
        const active = await request('/api/employees?status=active', 'user');
        assert.equal(active.body.total, 26);
        const activeIds = active.body.employees.map((employee) => employee.employeeNo);
        assert.equal(activeIds.includes('00017'), false);
    } finally {
        users.get('user').app_metadata.permissions = rights();
    }
});

test('employee create and edit enforce HR rights, validate fields, and keep employee numbers immutable', async () => {
    const originalEmployees = structuredClone(employeeRecords);
    const employee = {
        employeeNo: '00999',
        firstName: 'Noah',
        lastName: 'Sample',
        gender: 'M',
        birthDate: '1996-04-15',
        hireDate: '2024-01-15',
        separationDate: ''
    };

    try {
        users.get('user').app_metadata.permissions = rights();
        assert.equal((await request('/api/employees', 'user', { method: 'POST', body: employee })).status, 403);
        assert.equal((await request('/api/employees/00001', 'user')).status, 403);
        assert.equal((await request('/api/employees/00001', 'user', {
            method: 'PATCH',
            body: { firstName: 'Updated', lastName: 'Name', hireDate: '2024-01-15' }
        })).status, 403);

        users.get('user').app_metadata.permissions = rights({ hr: ['create'] });
        assert.equal((await request('/api/employees', 'user', {
            method: 'POST',
            body: { ...employee, employeeNo: '999' }
        })).status, 400);
        assert.equal((await request('/api/employees', 'user', {
            method: 'POST',
            body: { ...employee, employeeNo: '00001' }
        })).status, 409);
        assert.equal((await request('/api/employees', 'user', {
            method: 'POST',
            body: { ...employee, birthDate: '2024-02-31' }
        })).status, 400);
        assert.equal((await request('/api/employees', 'user', {
            method: 'POST',
            body: { ...employee, birthDate: 19960415 }
        })).status, 400);
        assert.equal((await request('/api/employees', 'user', {
            method: 'POST',
            body: { ...employee, gender: 'X' }
        })).status, 400);
        assert.equal((await request('/api/employees', 'user', {
            method: 'POST',
            body: { ...employee, separationDate: '2023-12-31' }
        })).status, 400);

        const createResult = await request('/api/employees', 'user', { method: 'POST', body: employee });
        assert.equal(createResult.status, 201);
        assert.equal(createResult.body.employeeNo, '00999');
        assert.equal((await request('/api/employees/00999', 'user')).status, 403);
        assert.equal((await request('/api/employees/00999', 'user', {
            method: 'PATCH',
            body: { ...employee, firstName: 'Changed' }
        })).status, 403);

        users.get('user').app_metadata.permissions = rights({ hr: ['edit'] });
        const detailResult = await request('/api/employees/00999', 'user');
        assert.equal(detailResult.status, 200);
        assert.equal(detailResult.body.employee.birthDate, '1996-04-15');

        const updateResult = await request('/api/employees/00999', 'user', {
            method: 'PATCH',
            body: { ...employee, employeeNo: '88888', firstName: 'Updated' }
        });
        assert.equal(updateResult.status, 200);
        const updatedEmployee = employeeRecords.find((item) => item.empno === '00999');
        assert.equal(updatedEmployee.empno, '00999');
        assert.equal(updatedEmployee.firstname, 'Updated');
        assert.equal((await request('/api/employees/99998', 'user', {
            method: 'PATCH',
            body: { ...employee, firstName: 'Missing' }
        })).status, 404);
        assert.equal((await request('/api/employees/notvalid', 'user')).status, 400);

        const separatedUpdate = await request('/api/employees/00999', 'user', {
            method: 'PATCH',
            body: { ...employee, firstName: 'Updated', separationDate: '2025-01-15' }
        });
        assert.equal(separatedUpdate.status, 200);
        assert.equal(updatedEmployee.sepdate, '2025-01-15');
        assert.equal(updatedEmployee.is_deleted, false);
        users.get('user').app_metadata.permissions = rights({ hr: ['view', 'edit'] });
        const separatedResult = await request('/api/employees?search=00999&status=separated', 'user');
        assert.equal(separatedResult.status, 200);
        assert.equal(separatedResult.body.total, 1);
        assert.equal(separatedResult.body.employees[0].status, 'Separated');
    } finally {
        employeeRecords.splice(0, employeeRecords.length, ...originalEmployees);
        users.get('user').app_metadata.permissions = rights();
    }
});

test('employee soft delete and restore require HR delete permission and use the archive filter', async () => {
    const originalEmployees = structuredClone(employeeRecords);
    try {
        users.get('user').app_metadata.permissions = rights({ hr: ['view'] });
        assert.equal((await request('/api/employees?deleted=true', 'user')).status, 403);
        assert.equal((await request('/api/employees/00001', 'user', { method: 'DELETE' })).status, 403);
        assert.equal((await request('/api/employees/00017/restore', 'user', { method: 'POST' })).status, 403);

        users.get('user').app_metadata.permissions = rights({ hr: ['view', 'delete'] });
        const archiveResult = await request('/api/employees/00001', 'user', { method: 'DELETE' });
        assert.equal(archiveResult.status, 200);
        assert.equal(employeeRecords.find((employee) => employee.empno === '00001').is_deleted, true);

        const activeEmployees = await request('/api/employees?search=00001', 'user');
        assert.equal(activeEmployees.status, 200);
        assert.equal(activeEmployees.body.total, 0);
        const archivedEmployees = await request('/api/employees?deleted=true', 'user');
        assert.equal(archivedEmployees.status, 200);
        assert.deepEqual(
            archivedEmployees.body.employees.map((employee) => employee.employeeNo),
            ['00017', '00001']
        );

        const restoreResult = await request('/api/employees/00001/restore', 'user', { method: 'POST' });
        assert.equal(restoreResult.status, 200);
        assert.equal(employeeRecords.find((employee) => employee.empno === '00001').is_deleted, false);
        assert.equal((await request('/api/employees?deleted=true', 'user')).body.employees.some(
            (employee) => employee.employeeNo === '00001'
        ), false);
        assert.equal((await request('/api/employees/notvalid', 'user', { method: 'DELETE' })).status, 400);
        assert.equal((await request('/api/employees/00001/restore', 'user', { method: 'POST' })).status, 404);
    } finally {
        employeeRecords.splice(0, employeeRecords.length, ...originalEmployees);
        users.get('user').app_metadata.permissions = rights();
    }
});

test('employee job history enforces HR rights, validates effective records, and retains deleted rows', async () => {
    const originalJobHistory = structuredClone(jobHistoryRecords);
    const basePath = '/api/employees/00001/job-history';
    const newRecord = {
        jobCode: 'HRS',
        effectiveDate: '2011-06-01',
        departmentCode: 'ACT',
        salary: 55000
    };

    try {
        users.get('user').app_metadata.permissions = rights();
        assert.equal((await request(basePath, 'user')).status, 403);
        assert.equal((await request(basePath, 'user', { method: 'POST', body: newRecord })).status, 403);

        users.get('user').app_metadata.permissions = rights({ hr: ['view'] });
        assert.equal((await request(basePath, 'user')).status, 403);
        assert.equal((await request(basePath, 'user', { method: 'POST', body: newRecord })).status, 403);

        users.get('user').app_metadata.permissions = rights({ hr: ['view'], viewJobHistory: true });
        const history = await request(basePath, 'user');
        assert.equal(history.status, 200);
        assert.equal(history.body.records.length, 1);
        assert.deepEqual(history.body.records[0], {
            jobCode: 'HRS',
            effectiveDate: '2010-05-11',
            salary: 48000,
            departmentCode: 'HRD'
        });
        assert.deepEqual(history.body.jobs.map((job) => job.code), ['HRS', 'PRES']);
        assert.deepEqual(history.body.departments.map((department) => department.code), ['ACT', 'HRD']);
        assert.equal((await request('/api/employees/99999/job-history', 'user')).status, 404);
        assert.equal((await request('/api/employees/notvalid/job-history', 'user')).status, 400);
        assert.equal((await request(basePath, 'user', { method: 'POST', body: newRecord })).status, 403);

        users.get('user').app_metadata.permissions = rights({ hr: ['create'] });
        assert.equal((await request(basePath, 'user', { method: 'POST', body: newRecord })).status, 403);
        users.get('user').app_metadata.permissions = rights({ hr: ['create'], viewJobHistory: true });
        assert.equal((await request(basePath, 'user', {
            method: 'POST',
            body: { ...newRecord, salary: -1 }
        })).status, 400);
        assert.equal((await request(basePath, 'user', {
            method: 'POST',
            body: { ...newRecord, salary: 123.456 }
        })).status, 400);
        assert.equal((await request(basePath, 'user', {
            method: 'POST',
            body: { ...newRecord, effectiveDate: '2010-05-10' }
        })).status, 400);
        assert.equal((await request(basePath, 'user', {
            method: 'POST',
            body: { ...newRecord, jobCode: 'OLD' }
        })).status, 400);
        assert.equal((await request(basePath, 'user', {
            method: 'POST',
            body: { ...newRecord, departmentCode: 'OLD' }
        })).status, 400);
        assert.equal((await request('/api/employees/00015/job-history', 'user', {
            method: 'POST',
            body: { ...newRecord, effectiveDate: '2011-04-01' }
        })).status, 400);

        const createResult = await request(basePath, 'user', { method: 'POST', body: newRecord });
        assert.equal(createResult.status, 201);
        assert.equal(createResult.body.record.salary, 55000);
        assert.equal((await request(basePath, 'user', { method: 'POST', body: newRecord })).status, 409);
        assert.equal((await request(basePath, 'user', {
            method: 'POST',
            body: { ...newRecord, jobCode: 'PRES', effectiveDate: '2011-01-01' }
        })).status, 409);

        users.get('user').app_metadata.permissions = rights({ hr: ['edit'] });
        assert.equal((await request(`${basePath}/HRS/2011-06-01`, 'user', {
            method: 'PATCH',
            body: { ...newRecord, effectiveDate: '2011-07-01', salary: 60000 }
        })).status, 403);
        users.get('user').app_metadata.permissions = rights({
            hr: ['create', 'edit'],
            viewJobHistory: true
        });
        const originalPath = `${basePath}/HRS/2011-06-01`;
        assert.equal((await request(originalPath, 'user', {
            method: 'PATCH',
            body: { ...newRecord, effectiveDate: '2011-07-01', salary: 60000 }
        })).status, 200);
        const duplicateUpdate = await request(`${basePath}/HRS/2011-07-01`, 'user', {
            method: 'PATCH',
            body: { ...newRecord, effectiveDate: '2010-05-11' }
        });
        assert.equal(duplicateUpdate.status, 409);
        assert.equal((await request(`${basePath}/HRS/2011-07-01`, 'user', {
            method: 'DELETE'
        })).status, 403);
        users.get('user').app_metadata.permissions = rights({ hr: ['delete'] });
        assert.equal((await request(`${basePath}/HRS/2011-07-01`, 'user', {
            method: 'DELETE'
        })).status, 403);
        users.get('user').app_metadata.permissions = rights({
            hr: ['edit', 'delete'],
            viewJobHistory: true
        });
        assert.equal((await request('/api/employees/00017/job-history/HRS/2020-01-01', 'user', {
            method: 'PATCH',
            body: newRecord
        })).status, 404);

        users.get('user').app_metadata.permissions = rights({
            hr: ['view', 'create', 'edit', 'delete'],
            viewJobHistory: true
        });
        assert.equal((await request('/api/employees/00017/job-history/HRS/2020-01-01', 'user', {
            method: 'DELETE'
        })).status, 404);
        const deleteResult = await request(`${basePath}/HRS/2011-07-01`, 'user', { method: 'DELETE' });
        assert.equal(deleteResult.status, 200);
        assert.equal(jobHistoryRecords.find((record) =>
            record.empno === '00001' && record.effdate === '2011-07-01'
        ).is_deleted, true);
        const activeHistory = await request(basePath, 'user');
        assert.equal(activeHistory.body.records.length, 1);
        assert.equal((await request(`${basePath}/HRS/2011-07-01`, 'user', {
            method: 'DELETE'
        })).status, 404);
        assert.equal((await request(basePath, 'admin')).status, 200);
    } finally {
        jobHistoryRecords.splice(0, jobHistoryRecords.length, ...originalJobHistory);
        users.get('user').app_metadata.permissions = rights();
    }
});

test('customer list requires view permission and supports search, status filters, and pagination', async () => {
    users.get('user').app_metadata.permissions = rights();
    assert.equal((await request('/api/customers', 'user')).status, 403);

    users.get('user').app_metadata.permissions = rights({ customer: ['view'] });
    const searchResult = await request('/api/customers?search=grace&status=inactive', 'user');
    assert.equal(searchResult.status, 200);
    assert.equal(searchResult.body.total, 1);
    assert.equal(searchResult.body.customers[0].fullName, 'Grace Hopper');
    assert.deepEqual(searchResult.body.customers[0].stamp, {
        action: 'CREATED',
        actor: 'system',
        at: customerRecords[1].created_at
    });

    const pageResult = await request('/api/customers?page=2', 'user');
    assert.equal(pageResult.status, 200);
    assert.equal(pageResult.body.page, 2);
    assert.equal(pageResult.body.customers.length, 2);
    assert.equal(pageResult.body.total, 27);

    assert.equal((await request('/api/customers?status=unknown', 'user')).status, 400);
});

test('sales list requires view permission, searches sale headers, and validates pagination', async () => {
    users.get('user').app_metadata.permissions = rights();
    assert.equal((await request('/api/sales', 'user')).status, 403);

    users.get('user').app_metadata.permissions = rights({ sales: ['view'] });
    const result = await request('/api/sales?search=ada', 'user');
    assert.equal(result.status, 200);
    assert.equal(result.body.total, 2);
    assert.equal(result.body.sales[0].transactionNo, 'TR000002');
    assert.equal(result.body.sales[0].customerName, 'Ada Customer');
    const salespersonSearch = await request('/api/sales?search=00003', 'user');
    assert.equal(salespersonSearch.status, 200);
    assert.equal(salespersonSearch.body.total, 1);
    assert.equal(salespersonSearch.body.sales[0].salespersonNo, '00003');
    assert.equal((await request('/api/sales?page=0', 'user')).status, 400);
    assert.equal((await request('/api/sales?page=1&page=2', 'user')).status, 400);
    assert.equal((await request('/api/sales?deleted=unknown', 'user')).status, 400);
    assert.equal((await request('/api/sales', 'admin')).status, 200);
});

test('CRUD table APIs return legacy activity stamps for main and nested records', async () => {
    const records = [
        departmentRecords.find((record) => record.deptcode === 'HRD'),
        jobRecords.find((record) => record.jobcode === 'HRS'),
        employeeRecords.find((record) => record.empno === '00001'),
        jobHistoryRecords.find((record) => record.empno === '00001' && !record.is_deleted),
        productRecords.find((record) => record.prodcode === 'AD0001'),
        priceHistoryRecords.find((record) => record.prodcode === 'AD0001' && record.effdate === '2021-01-01'),
        saleRecords.find((record) => record.transno === 'TR000001'),
        salesDetailRecords.find((record) => record.transno === 'TR000001' && !record.is_deleted),
        legacyCustomerRecords.find((record) => record.custno === 'C0001')
    ];
    const originalStamps = records.map((record) => record.stamp);
    const payment = {
        orno: 'OR999998',
        paydate: '2026-12-09',
        amount: 10,
        transno: 'TR000001',
        is_deleted: false,
        stamp: 'ADD Admin 2026-12-09 10:00 AM'
    };
    const stamp = 'EDIT User 2026-12-09 09:00 AM';
    records.forEach((record) => { record.stamp = stamp; });
    paymentRecords.push(payment);

    try {
        users.get('user').app_metadata.permissions = rights({
            product: ['view'],
            hr: ['view'],
            sales: ['view'],
            reports: [
                'view_product_master_list',
                'view_active_employees',
                'view_all_employees',
                'view_employee_job_history',
                'view_top_customers',
                'view_top_products',
                'view_top_sales',
                'view_balance_per_transaction',
                'view_balance_per_customer'
            ],
            viewJobHistory: true
        });

        assert.equal((await request('/api/departments', 'user')).body.departments
            .find((record) => record.code === 'HRD').stamp, stamp);
        assert.equal((await request('/api/jobs', 'user')).body.jobs
            .find((record) => record.code === 'HRS').stamp, stamp);
        assert.equal((await request('/api/employees?search=00001', 'user')).body.employees[0].stamp, stamp);
        assert.equal((await request('/api/employees/00001/job-history', 'user')).body.records[0].stamp, stamp);
        assert.equal((await request('/api/products?search=AD0001', 'user')).body.products[0].stamp, stamp);
        const userPrices = (await request('/api/products/AD0001/prices', 'user')).body.prices;
        const userPrice = userPrices.find((record) => record.effectiveDate === '2021-01-01');
        assert.equal(Object.prototype.hasOwnProperty.call(userPrice, 'stamp'), false);
        assert.equal((await request('/api/sales?search=TR000001', 'user')).body.sales[0].stamp, stamp);
        assert.equal((await request('/api/sales/TR000001/details', 'user')).body.items[0].stamp, stamp);
        assert.equal((await request('/api/sales/TR000001/payments', 'user')).body.summary.payments[0].stamp,
            payment.stamp);

        assert.equal((await request('/api/reports/product_master_list', 'user')).body.rows
            .find((record) => record.code === 'AD0001').stamp, stamp);
        assert.equal((await request('/api/reports/active_employees', 'user')).body.rows
            .find((record) => record.employeeNo === '00001').stamp, stamp);
        assert.equal((await request('/api/reports/employee_job_history', 'user')).body.rows[0].stamp, stamp);

        const topFilters = '?startDate=2026-01-01&endDate=2026-01-02&topN=10';
        assert.equal((await request(`/api/reports/top_customers${topFilters}`, 'user')).body.rows
            .find((record) => record.customerNo === 'C0001').stamp, stamp);
        assert.equal((await request(`/api/reports/top_products${topFilters}`, 'user')).body.rows
            .find((record) => record.productCode === 'AD0001').stamp, stamp);
        assert.equal((await request(`/api/reports/top_sales${topFilters}`, 'user')).body.rows
            .find((record) => record.transactionNo === 'TR000001').stamp, stamp);
        assert.equal((await request('/api/reports/balance_per_transaction', 'user')).body.rows
            .find((record) => record.transactionNo === 'TR000001').stamp, stamp);
        assert.equal((await request('/api/reports/balance_per_customer', 'user')).body.rows
            .find((record) => record.customerNo === 'C0001').stamp, stamp);
    } finally {
        records.forEach((record, index) => {
            if (originalStamps[index] === undefined) delete record.stamp;
            else record.stamp = originalStamps[index];
        });
        paymentRecords.splice(paymentRecords.indexOf(payment), 1);
        users.get('user').app_metadata.permissions = rights();
    }
});

test('sales archive and restore require delete rights, preserve details, and block recorded payments', async () => {
    const originalSales = structuredClone(saleRecords);
    const originalDetails = structuredClone(salesDetailRecords);
    const originalPayments = structuredClone(paymentRecords);
    try {
        users.get('user').app_metadata.permissions = rights();
        assert.equal((await request('/api/sales/TR000002', 'user', { method: 'DELETE' })).status, 403);
        assert.equal((await request('/api/sales/TR000002/restore', 'user', { method: 'POST' })).status, 403);
        assert.equal((await request('/api/sales?deleted=true', 'user')).status, 403);

        const preservedDetails = [
            { transno: 'TR000002', prodcode: 'AD0001', quantity: 2, unitprice: 125.5, is_deleted: false, deleted_at: null },
            { transno: 'TR000002', prodcode: 'AK0001', quantity: 1, unitprice: 90, is_deleted: true, deleted_at: '2026-12-01T00:00:00.000Z' }
        ];
        salesDetailRecords.push(...structuredClone(preservedDetails));

        users.get('user').app_metadata.permissions = rights({ sales: ['delete'] });
        const saleToArchive = saleRecords.find((sale) => sale.transno === 'TR000002');
        saleToArchive.legacyArchiveBlocked = true;
        const staleArchiveSetup = await request('/api/sales/TR000002', 'user', { method: 'DELETE' });
        assert.equal(staleArchiveSetup.status, 503);
        assert.match(staleArchiveSetup.body.message, /Sales archive setup is incomplete/);
        delete saleToArchive.legacyArchiveBlocked;

        const archived = await request('/api/sales/TR000002', 'user', { method: 'DELETE' });
        assert.equal(archived.status, 200);
        assert.deepEqual(
            salesDetailRecords.filter((item) => item.transno === 'TR000002'),
            preservedDetails
        );

        const archivedSales = await request('/api/sales?deleted=true', 'user');
        assert.equal(archivedSales.status, 200);
        assert.equal(archivedSales.body.total, 1);
        assert.equal(archivedSales.body.sales[0].transactionNo, 'TR000002');
        assert.ok(archivedSales.body.sales[0].deletedAt);
        users.get('user').app_metadata.permissions = rights({ sales: ['view'] });
        const activeSales = await request('/api/sales', 'user');
        assert.equal(activeSales.body.total, 1);

        users.get('user').app_metadata.permissions = rights({ sales: ['delete'] });
        const restored = await request('/api/sales/TR000002/restore', 'user', { method: 'POST' });
        assert.equal(restored.status, 200);
        assert.equal(saleRecords.find((sale) => sale.transno === 'TR000002').deleted_at, null);
        assert.deepEqual(
            salesDetailRecords.filter((item) => item.transno === 'TR000002'),
            preservedDetails
        );

        paymentRecords.push({
            orno: 'OR999999',
            paydate: '2026-12-09',
            amount: 10,
            transno: 'TR000001',
            is_deleted: true
        });
        const paidSaleArchive = await request('/api/sales/TR000001', 'user', { method: 'DELETE' });
        assert.equal(paidSaleArchive.status, 409);
        assert.equal(paidSaleArchive.body.message, 'Sales with recorded payments cannot be archived.');
        assert.equal(saleRecords.find((sale) => sale.transno === 'TR000001').is_deleted, false);
    } finally {
        saleRecords.splice(0, saleRecords.length, ...originalSales);
        salesDetailRecords.splice(0, salesDetailRecords.length, ...originalDetails);
        paymentRecords.splice(0, paymentRecords.length, ...originalPayments);
        users.get('user').app_metadata.permissions = rights();
    }
});

test('sale header options and creation require sales.create and assign transaction numbers', async () => {
    const previousSales = saleRecords.length;
    const previousSequence = nextSalesNumber;
    try {
        users.get('user').app_metadata.permissions = rights({ sales: ['view'] });
        assert.equal((await request('/api/sales/options', 'user')).status, 403);
        assert.equal((await request('/api/sales', 'user', {
            method: 'POST',
            body: { saleDate: '2026-12-09', customerNo: 'C0001', salespersonNo: '00001' }
        })).status, 403);

        users.get('user').app_metadata.permissions = rights({ sales: ['create'] });
        const options = await request('/api/sales/options', 'user');
        assert.equal(options.status, 200);
        assert.deepEqual(options.body.customers, [{ customerNo: 'C0001', name: 'Ada Customer' }]);
        assert.equal(options.body.salespeople.some((person) => person.employeeNo === '00015'), false);
        assert.equal(options.body.salespeople.some((person) => person.employeeNo === '00017'), false);

        const invalidDate = await request('/api/sales', 'user', {
            method: 'POST',
            body: { saleDate: '2026-02-30', customerNo: 'C0001', salespersonNo: '00001' }
        });
        assert.equal(invalidDate.status, 400);
        const archivedCustomer = await request('/api/sales', 'user', {
            method: 'POST',
            body: { saleDate: '2026-12-09', customerNo: 'C0002', salespersonNo: '00001' }
        });
        assert.equal(archivedCustomer.status, 400);

        const created = await request('/api/sales', 'user', {
            method: 'POST',
            body: { saleDate: '2026-12-09', customerNo: 'C0001', salespersonNo: '00001' }
        });
        assert.equal(created.status, 201);
        assert.equal(created.body.sale.transactionNo, 'TR000003');
        assert.equal(saleRecords.length, previousSales + 1);
    } finally {
        saleRecords.splice(previousSales);
        nextSalesNumber = previousSequence;
        users.get('user').app_metadata.permissions = rights();
    }
});

test('sale details require sales.view and show captured and sale-date prices', async () => {
    try {
        users.get('user').app_metadata.permissions = rights();
        assert.equal((await request('/api/sales/TR000001/details', 'user')).status, 403);

        users.get('user').app_metadata.permissions = rights({ sales: ['view'] });
        const result = await request('/api/sales/TR000001/details', 'user');
        assert.equal(result.status, 200);
        assert.deepEqual(result.body.sale, { transactionNo: 'TR000001', saleDate: '2026-01-01' });
        assert.deepEqual(result.body.items, [{
            productCode: 'AD0001',
            description: 'Toshiba Canvio 1 TB',
            unit: 'ea',
            quantity: 2,
            unitPrice: 100,
            lineTotal: 200
        }]);
        assert.equal(
            result.body.products.find((product) => product.productCode === 'AD0001').effectiveUnitPrice,
            125.5
        );
    } finally {
        users.get('user').app_metadata.permissions = rights();
    }
});

test('sale item CRUD enforces sales rights, snapshots price by sale date, and soft-deletes', async () => {
    const originalItems = structuredClone(salesDetailRecords);
    try {
        users.get('user').app_metadata.permissions = rights({ sales: ['view'] });
        assert.equal((await request('/api/sales/TR000002/details', 'user', {
            method: 'POST',
            body: { productCode: 'AD0001', quantity: 1 }
        })).status, 403);

        users.get('user').app_metadata.permissions = rights({ sales: ['create'] });
        assert.equal((await request('/api/sales/TR000002/details', 'user', {
            method: 'POST',
            body: { productCode: 'AD0001', quantity: '0' }
        })).status, 400);
        assert.equal((await request('/api/sales/TR000002/details', 'user', {
            method: 'POST',
            body: { productCode: 'ZZ0001', quantity: 1 }
        })).status, 400);
        assert.equal((await request('/api/sales/TR000002/details', 'user', {
            method: 'POST',
            body: { productCode: 'AK0001', quantity: 1 }
        })).status, 409);

        const created = await request('/api/sales/TR000002/details', 'user', {
            method: 'POST',
            body: { productCode: 'AD0001', quantity: '2.5' }
        });
        assert.equal(created.status, 201);
        assert.equal(created.body.item.unitPrice, 125.5);
        assert.equal(created.body.item.quantity, 2.5);
        assert.equal((await request('/api/sales/TR000002/details', 'user', {
            method: 'POST',
            body: { productCode: 'AD0001', quantity: 1 }
        })).status, 409);

        users.get('user').app_metadata.permissions = rights({ sales: ['edit'] });
        const updated = await request('/api/sales/TR000001/details/AD0001', 'user', {
            method: 'PATCH',
            body: { productCode: 'AD0001', quantity: 3 }
        });
        assert.equal(updated.status, 200);
        assert.equal(updated.body.item.quantity, 3);
        assert.equal(updated.body.item.unitPrice, 100);
        assert.equal((await request('/api/sales/TR000001/details/AD0001', 'user', {
            method: 'PATCH',
            body: { productCode: 'AD0001', quantity: 0 }
        })).status, 400);
        assert.equal((await request('/api/sales/TR000001/details/AD0001', 'user', {
            method: 'PATCH',
            body: { productCode: 'AK0001', quantity: 3 }
        })).status, 409);
        assert.equal((await request('/api/sales/TR000001/details/AD0001', 'user', {
            method: 'DELETE'
        })).status, 403);

        users.get('user').app_metadata.permissions = rights({ sales: ['delete'] });
        const removed = await request('/api/sales/TR000001/details/AD0001', 'user', { method: 'DELETE' });
        assert.equal(removed.status, 200);
        const deletedItem = salesDetailRecords.find((item) =>
            item.transno === 'TR000001' && item.prodcode === 'AD0001'
        );
        assert.equal(deletedItem.is_deleted, true);
        assert.ok(deletedItem.deleted_at);

        users.get('user').app_metadata.permissions = rights({ sales: ['create'] });
        const restored = await request('/api/sales/TR000001/details', 'user', {
            method: 'POST',
            body: { productCode: 'AD0001', quantity: 4 }
        });
        assert.equal(restored.status, 201);
        assert.equal(restored.body.item.unitPrice, 125.5);
        assert.equal(salesDetailRecords.find((item) =>
            item.transno === 'TR000001' && item.prodcode === 'AD0001'
        ).deleted_at, null);
        assert.equal(salesDetailRecords.find((item) =>
            item.transno === 'TR000001' && item.prodcode === 'AD0001'
        ).is_deleted, false);
    } finally {
        salesDetailRecords.splice(0, salesDetailRecords.length, ...originalItems);
        users.get('user').app_metadata.permissions = rights();
    }
});

test('sale payments allow partial payment but reject overpayment and later item changes', async () => {
    const previousPayments = paymentRecords.length;
    const previousSequence = nextPaymentNumber;
    try {
        users.get('user').app_metadata.permissions = rights();
        assert.equal((await request('/api/sales/TR000001/payments', 'user')).status, 403);
        assert.equal((await request('/api/sales/TR000001/payments', 'user', {
            method: 'POST',
            body: { paymentDate: '2026-12-09', amount: '75.00' }
        })).status, 403);

        users.get('user').app_metadata.permissions = rights({ sales: ['view'] });
        const initial = await request('/api/sales/TR000001/payments', 'user');
        assert.equal(initial.status, 200);
        assert.deepEqual(initial.body.summary, {
            transactionNo: 'TR000001',
            saleDate: '2026-01-01',
            saleTotal: 200,
            totalPaid: 0,
            balance: 200,
            overpaid: 0,
            payments: []
        });
        assert.equal((await request('/api/sales/TR000001/payments', 'user', {
            method: 'POST',
            body: { paymentDate: '2026-12-09', amount: '75.00' }
        })).status, 403);
        assert.equal((await request('/api/sales/invalid/payments', 'user')).status, 400);

        users.get('user').app_metadata.permissions = rights({ sales: ['create'] });
        assert.equal((await request('/api/sales/TR000001/payments', 'user', {
            method: 'POST',
            body: { paymentDate: '2026-02-30', amount: '75.00' }
        })).status, 400);
        assert.equal((await request('/api/sales/TR000001/payments', 'user', {
            method: 'POST',
            body: { paymentDate: '2026-12-09', amount: '1.001' }
        })).status, 400);
        const emptySale = await request('/api/sales/TR000002/payments', 'user', {
            method: 'POST',
            body: { paymentDate: '2026-12-09', amount: '1.00' }
        });
        assert.equal(emptySale.status, 409);
        assert.equal(emptySale.body.message, 'Add priced sale items before recording a payment.');

        const partial = await request('/api/sales/TR000001/payments', 'user', {
            method: 'POST',
            body: { paymentDate: '2026-12-09', amount: '75.00' }
        });
        assert.equal(partial.status, 201);
        assert.equal(partial.body.payment.receiptNo, 'OR000001');
        assert.equal(partial.body.summary.totalPaid, 75);
        assert.equal(partial.body.summary.balance, 125);

        const overpayment = await request('/api/sales/TR000001/payments', 'user', {
            method: 'POST',
            body: { paymentDate: '2026-12-09', amount: '125.01' }
        });
        assert.equal(overpayment.status, 409);
        assert.equal(overpayment.body.message, 'Payment exceeds the outstanding balance.');

        users.get('user').app_metadata.permissions = rights({ sales: ['edit'] });
        const lockedItem = await request('/api/sales/TR000001/details/AD0001', 'user', {
            method: 'PATCH',
            body: { productCode: 'AD0001', quantity: 3 }
        });
        assert.equal(lockedItem.status, 409);

        users.get('user').app_metadata.permissions = rights({ sales: ['create'] });
        const finalPayment = await request('/api/sales/TR000001/payments', 'user', {
            method: 'POST',
            body: { paymentDate: '2026-12-10', amount: '125.00' }
        });
        assert.equal(finalPayment.status, 201);
        assert.equal(finalPayment.body.summary.totalPaid, 200);
        assert.equal(finalPayment.body.summary.balance, 0);
        assert.equal(finalPayment.body.summary.payments.length, 2);

        const paidSale = await request('/api/sales/TR000001/payments', 'user', {
            method: 'POST',
            body: { paymentDate: '2026-12-10', amount: '0.01' }
        });
        assert.equal(paidSale.status, 409);
    } finally {
        paymentRecords.splice(previousPayments);
        nextPaymentNumber = previousSequence;
        users.get('user').app_metadata.permissions = rights();
    }
});

test('product list requires product.view and supports search, unit, status, and deleted-record filters', async () => {
    users.get('user').app_metadata.permissions = rights();
    assert.equal((await request('/api/products', 'user')).status, 403);

    users.get('user').app_metadata.permissions = rights({ product: ['view'] });
    const searchResult = await request('/api/products?search=hp&unit=pc&status=active', 'user');
    assert.equal(searchResult.status, 200);
    assert.equal(searchResult.body.total, 1);
    assert.equal(searchResult.body.products[0].code, 'AK0001');
    assert.deepEqual(searchResult.body.units, ['ea', 'pc']);
    assert.deepEqual(searchResult.body.statuses, ['Active', 'Inactive']);

    const inactiveResult = await request('/api/products?status=inactive', 'user');
    assert.equal(inactiveResult.status, 200);
    assert.equal(inactiveResult.body.total, 1);
    assert.equal(inactiveResult.body.products[0].code, 'AM0001');

    const allProducts = await request('/api/products', 'user');
    assert.equal(allProducts.status, 200);
    assert.equal(allProducts.body.total, 3);
    assert.equal(allProducts.body.products.some((product) => product.code === 'ZZ0001'), false);
    assert.equal((await request('/api/products?deleted=true', 'user')).status, 403);

    users.get('user').app_metadata.permissions = rights({ product: ['view', 'delete'] });
    const archivedProducts = await request('/api/products?deleted=true', 'user');
    assert.equal(archivedProducts.status, 200);
    assert.equal(archivedProducts.body.total, 1);
    assert.equal(archivedProducts.body.products[0].code, 'ZZ0001');

    assert.equal((await request('/api/products?status=active%2Cstatus.eq.inactive', 'user')).status, 400);
    assert.equal((await request('/api/products?page=0', 'user')).status, 400);
    assert.equal((await request('/api/products?deleted=maybe', 'user')).status, 400);
    users.get('user').app_metadata.permissions = rights({ product: ['view'] });
});

test('product list displays the latest active price effective today or earlier', async () => {
    const yesterday = new Date(Date.now() - 86400000).toISOString().slice(0, 10);
    const today = new Date().toISOString().slice(0, 10);
    const tomorrow = new Date(Date.now() + 86400000).toISOString().slice(0, 10);
    const addedRecords = [
        { prodcode: 'AD0001', effdate: yesterday, unitprice: 170, is_deleted: false },
        { prodcode: 'AD0001', effdate: today, unitprice: 999, is_deleted: true },
        { prodcode: 'AD0001', effdate: tomorrow, unitprice: 250, is_deleted: false }
    ];
    priceHistoryRecords.push(...addedRecords);

    try {
        users.get('user').app_metadata.permissions = rights({ product: ['view'] });
        const result = await request('/api/products', 'user');
        assert.equal(result.status, 200);
        const currentProduct = result.body.products.find((product) => product.code === 'AD0001');
        const productWithoutHistory = result.body.products.find((product) => product.code === 'AK0001');
        assert.equal(currentProduct.currentPrice, 170);
        assert.equal(currentProduct.currentPriceEffectiveDate, yesterday);
        assert.equal(productWithoutHistory.currentPrice, null);
        assert.equal(productWithoutHistory.currentPriceEffectiveDate, null);
    } finally {
        for (const record of addedRecords) {
            const index = priceHistoryRecords.indexOf(record);
            if (index >= 0) priceHistoryRecords.splice(index, 1);
        }
        users.get('user').app_metadata.permissions = rights();
    }
});

test('reports require their individual rights and return only the matching records', async () => {
    const originalPermissions = structuredClone(users.get('user').app_metadata.permissions);
    try {
        users.get('user').app_metadata.permissions = rights({ reports: ['view'] });
        assert.equal((await request('/api/reports/product_master_list', 'user')).status, 403);
        assert.equal((await request('/api/modules/reports', 'user')).status, 200);
        assert.equal((await request('/api/reports/not-a-report', 'user')).status, 404);

        users.get('user').app_metadata.permissions = rights({ reports: ['view_product_master_list'] });
        assert.equal((await request('/api/modules/reports', 'user')).status, 200);
        const products = await request('/api/reports/product_master_list', 'user');
        assert.equal(products.status, 200);
        assert.equal(products.body.reportId, 'product_master_list');
        assert.equal(products.body.rows.length, 3);
        assert.equal(products.body.rows.some((product) => product.code === 'ZZ0001'), false);
        assert.equal(products.body.rows.find((product) => product.code === 'AD0001').currentPrice, 125.5);
        assert.equal(products.body.rows.find((product) => product.code === 'AK0001').currentPrice, null);
        assert.equal((await request('/api/reports/active_employees', 'user')).status, 403);

        users.get('user').app_metadata.permissions = rights({ reports: ['view_active_employees'] });
        const activeEmployees = await request('/api/reports/active_employees', 'user');
        assert.equal(activeEmployees.status, 200);
        assert.equal(activeEmployees.body.rows.some((employee) => employee.employeeNo === '00001'), true);
        assert.equal(activeEmployees.body.rows.some((employee) => employee.employeeNo === '00015'), false);
        assert.equal(activeEmployees.body.rows.some((employee) => employee.employeeNo === '00017'), false);
        assert.equal((await request('/api/reports/all_employees', 'user')).status, 403);

        users.get('user').app_metadata.permissions = rights({ reports: ['view_all_employees'] });
        const allEmployees = await request('/api/reports/all_employees', 'user');
        assert.equal(allEmployees.status, 200);
        assert.equal(allEmployees.body.rows.some((employee) => employee.employeeNo === '00015'), true);
        assert.equal(allEmployees.body.rows.some((employee) => employee.employeeNo === '00017'), false);
    } finally {
        users.get('user').app_metadata.permissions = originalPermissions;
    }
});

test('employee job history report also requires the sensitive HR history right', async () => {
    const originalPermissions = structuredClone(users.get('user').app_metadata.permissions);
    try {
        users.get('user').app_metadata.permissions = rights({
            reports: ['view_employee_job_history']
        });
        assert.equal((await request('/api/reports/employee_job_history', 'user')).status, 403);

        users.get('user').app_metadata.permissions = rights({
            reports: ['view_employee_job_history'],
            viewJobHistory: true
        });
        const result = await request('/api/reports/employee_job_history', 'user');
        assert.equal(result.status, 200);
        assert.deepEqual(result.body.rows, [{
            employeeNo: '00001',
            fullName: 'John Smith',
            effectiveDate: '2010-05-11',
            jobCode: 'HRS',
            jobDescription: 'HR Specialist',
            departmentCode: 'HRD',
            departmentName: 'Human Resource',
            salary: 48000
        }]);
    } finally {
        users.get('user').app_metadata.permissions = originalPermissions;
    }
});

test('top reports enforce individual rights and validate their date and Top N filters', async () => {
    const originalPermissions = structuredClone(users.get('user').app_metadata.permissions);
    const query = '?startDate=2026-01-01&endDate=2026-01-31&topN=10';
    try {
        users.get('user').app_metadata.permissions = rights({
            reports: ['view_top_customers']
        });
        assert.equal((await request(`/api/reports/top_customers${query}`, 'user')).status, 200);
        assert.equal((await request('/api/reports/top_customers?startDate=2026-01-01&endDate=2026-01-31&topN=100', 'user')).status, 200);
        assert.equal((await request(`/api/reports/top_products${query}`, 'user')).status, 403);
        assert.equal((await request(`/api/reports/top_sales${query}`, 'user')).status, 403);
        assert.equal((await request('/api/reports/top_customers?startDate=2026-02-01&endDate=2026-01-01&topN=10', 'user')).status, 400);
        assert.equal((await request('/api/reports/top_customers?startDate=2026-01-01&endDate=2026-01-31&topN=101', 'user')).status, 400);
    } finally {
        users.get('user').app_metadata.permissions = originalPermissions;
    }
});

test('top reports rank active sales by revenue within inclusive dates and limit results to Top N', async () => {
    const originalPermissions = structuredClone(users.get('user').app_metadata.permissions);
    const extraSales = [
        { transno: 'TR000003', salesdate: '2026-01-02', custno: 'C0002', empno: '00003', is_deleted: false },
        { transno: 'TR000004', salesdate: '2026-02-01', custno: 'C0001', empno: '00001', is_deleted: false },
        { transno: 'TR000005', salesdate: '2026-01-02', custno: 'C0001', empno: '00001', is_deleted: true }
    ];
    const extraDetails = [
        { transno: 'TR000002', prodcode: 'AK0001', quantity: 1, unitprice: 90, is_deleted: false },
        { transno: 'TR000003', prodcode: 'AD0001', quantity: 1, unitprice: 100, is_deleted: false },
        { transno: 'TR000003', prodcode: 'AM0001', quantity: 100, unitprice: 100, is_deleted: true },
        { transno: 'TR000004', prodcode: 'AD0001', quantity: 10, unitprice: 100, is_deleted: false },
        { transno: 'TR000005', prodcode: 'AM0001', quantity: 100, unitprice: 100, is_deleted: false }
    ];
    saleRecords.push(...extraSales);
    salesDetailRecords.push(...extraDetails);

    try {
        users.get('user').app_metadata.permissions = rights({
            reports: ['view_top_customers', 'view_top_products', 'view_top_sales']
        });
        const query = '?startDate=2026-01-01&endDate=2026-01-02&topN=10';
        const customers = await request(`/api/reports/top_customers${query}`, 'user');
        assert.equal(customers.status, 200);
        assert.deepEqual(customers.body.rows, [
            { rank: 1, customerNo: 'C0001', customerName: 'Ada Customer', transactionCount: 2, salesTotal: 290 },
            { rank: 2, customerNo: 'C0002', customerName: 'Archived Customer', transactionCount: 1, salesTotal: 100 }
        ]);
        assert.deepEqual(customers.body.filters, {
            startDate: '2026-01-01',
            endDate: '2026-01-02',
            topN: 10
        });

        const products = await request(`/api/reports/top_products${query}`, 'user');
        assert.equal(products.status, 200);
        assert.deepEqual(products.body.rows, [
            { rank: 1, productCode: 'AD0001', description: 'Toshiba Canvio 1 TB', quantitySold: 3, salesTotal: 300 },
            { rank: 2, productCode: 'AK0001', description: 'HP Pavilion DV6000', quantitySold: 1, salesTotal: 90 }
        ]);

        const sales = await request('/api/reports/top_sales?startDate=2026-01-01&endDate=2026-01-02&topN=2', 'user');
        assert.equal(sales.status, 200);
        assert.deepEqual(sales.body.rows, [
            {
                rank: 1,
                transactionNo: 'TR000001',
                saleDate: '2026-01-01',
                customerName: 'Ada Customer',
                salespersonName: 'John Smith',
                salesTotal: 200
            },
            {
                rank: 2,
                transactionNo: 'TR000003',
                saleDate: '2026-01-02',
                customerName: 'Archived Customer',
                salespersonName: 'Jane Smith',
                salesTotal: 100
            }
        ]);
    } finally {
        for (const sale of extraSales) {
            const index = saleRecords.indexOf(sale);
            if (index >= 0) saleRecords.splice(index, 1);
        }
        for (const detail of extraDetails) {
            const index = salesDetailRecords.indexOf(detail);
            if (index >= 0) salesDetailRecords.splice(index, 1);
        }
        users.get('user').app_metadata.permissions = originalPermissions;
    }
});

test('balance reports require separate report rights and calculate outstanding amounts per transaction and customer', async () => {
    const originalPermissions = structuredClone(users.get('user').app_metadata.permissions);
    const addedSales = [
        { transno: 'TR000003', salesdate: '2026-03-01', custno: 'C0002', empno: '00003', is_deleted: false },
        { transno: 'TR000004', salesdate: '2026-04-01', custno: 'C0001', empno: '00001', is_deleted: true },
        { transno: 'TR000005', salesdate: '2026-05-01', custno: 'C0001', empno: '00003', is_deleted: false }
    ];
    const addedDetails = [
        { transno: 'TR000001', prodcode: 'AK0001', quantity: 1, unitprice: 500, is_deleted: true },
        { transno: 'TR000002', prodcode: 'AK0001', quantity: 1, unitprice: 90, is_deleted: false },
        { transno: 'TR000003', prodcode: 'AM0001', quantity: 1, unitprice: 100, is_deleted: false },
        { transno: 'TR000003', prodcode: 'AD0001', quantity: 0.05, unitprice: 0.05, is_deleted: false },
        { transno: 'TR000003', prodcode: 'AK0001', quantity: 0.05, unitprice: 0.05, is_deleted: false },
        { transno: 'TR000004', prodcode: 'AM0001', quantity: 5, unitprice: 100, is_deleted: false },
        { transno: 'TR000005', prodcode: 'AM0001', quantity: 1, unitprice: 100, is_deleted: false }
    ];
    const addedPayments = [
        { orno: 'OR000001', paydate: '2026-01-03', amount: 75, transno: 'TR000001', is_deleted: false },
        { orno: 'OR000002', paydate: '2026-01-04', amount: 300, transno: 'TR000001', is_deleted: true },
        { orno: 'OR000003', paydate: '2026-01-04', amount: 90, transno: 'TR000002', is_deleted: false },
        { orno: 'OR000004', paydate: '2026-03-02', amount: 150, transno: 'TR000003', is_deleted: false },
        { orno: 'OR000005', paydate: '2026-05-02', amount: 150, transno: 'TR000005', is_deleted: false }
    ];
    saleRecords.push(...addedSales);
    salesDetailRecords.push(...addedDetails);
    paymentRecords.push(...addedPayments);

    try {
        users.get('user').app_metadata.permissions = rights({
            reports: ['view_balance_per_transaction']
        });
        const transactions = await request('/api/reports/balance_per_transaction', 'user');
        assert.equal(transactions.status, 200);
        assert.deepEqual(transactions.body.rows, [
            {
                transactionNo: 'TR000001',
                saleDate: '2026-01-01',
                customerNo: 'C0001',
                customerName: 'Ada Customer',
                saleTotal: 200,
                totalPaid: 75,
                balance: 125,
                overpaid: 0
            },
            {
                transactionNo: 'TR000002',
                saleDate: '2026-01-02',
                customerNo: 'C0001',
                customerName: 'Ada Customer',
                saleTotal: 90,
                totalPaid: 90,
                balance: 0,
                overpaid: 0
            },
            {
                transactionNo: 'TR000003',
                saleDate: '2026-03-01',
                customerNo: 'C0002',
                customerName: 'Archived Customer',
                saleTotal: 100.01,
                totalPaid: 150,
                balance: 0,
                overpaid: 49.99
            },
            {
                transactionNo: 'TR000005',
                saleDate: '2026-05-01',
                customerNo: 'C0001',
                customerName: 'Ada Customer',
                saleTotal: 100,
                totalPaid: 150,
                balance: 0,
                overpaid: 50
            }
        ]);
        assert.equal((await request('/api/reports/balance_per_customer', 'user')).status, 403);

        users.get('user').app_metadata.permissions = rights({
            reports: ['view_balance_per_customer']
        });
        const customers = await request('/api/reports/balance_per_customer', 'user');
        assert.equal(customers.status, 200);
        assert.deepEqual(customers.body.rows, [
            {
                customerNo: 'C0001',
                customerName: 'Ada Customer',
                transactionCount: 3,
                salesTotal: 390,
                totalPaid: 315,
                balance: 75,
                overpaid: 0
            },
            {
                customerNo: 'C0002',
                customerName: 'Archived Customer',
                transactionCount: 1,
                salesTotal: 100.01,
                totalPaid: 150,
                balance: 0,
                overpaid: 49.99
            }
        ]);
        assert.equal((await request('/api/reports/balance_per_transaction', 'user')).status, 403);
    } finally {
        for (const sale of addedSales) {
            const index = saleRecords.indexOf(sale);
            if (index >= 0) saleRecords.splice(index, 1);
        }
        for (const detail of addedDetails) {
            const index = salesDetailRecords.indexOf(detail);
            if (index >= 0) salesDetailRecords.splice(index, 1);
        }
        for (const payment of addedPayments) {
            const index = paymentRecords.indexOf(payment);
            if (index >= 0) paymentRecords.splice(index, 1);
        }
        users.get('user').app_metadata.permissions = originalPermissions;
    }
});

test('product create and edit enforce permissions, validate fields, and preserve product codes', async () => {
    const body = {
        code: ' bd0004 ',
        description: '  Test product  ',
        unit: 'PC',
        status: 'active'
    };
    users.get('user').app_metadata.permissions = rights();
    users.get('pending').app_metadata.permissions = rights({ product: ['create', 'edit'] });
    assert.equal((await request('/api/products', 'user', { method: 'POST', body })).status, 403);
    assert.equal((await request('/api/products', 'pending', { method: 'POST', body })).status, 403);

    users.get('user').app_metadata.permissions = rights({ product: ['create'] });
    assert.equal((await request('/api/products', 'user', {
        method: 'POST',
        body: { ...body, code: 'TOO-LONG' }
    })).status, 400);
    assert.equal((await request('/api/products', 'user', {
        method: 'POST',
        body: { ...body, unit: 'box' }
    })).status, 400);
    assert.equal((await request('/api/products', 'user', {
        method: 'POST',
        body: { ...body, description: 'x'.repeat(31) }
    })).status, 400);

    const created = await request('/api/products', 'user', { method: 'POST', body });
    assert.equal(created.status, 201);
    assert.deepEqual(created.body.product, {
        code: 'BD0004',
        description: 'Test product',
        unit: 'pc',
        status: 'Active'
    });
    assert.equal((await request('/api/products', 'user', { method: 'POST', body })).status, 409);

    const updateBody = { ...created.body.product, code: 'BD0004', description: 'Updated product', status: 'Inactive' };
    assert.equal((await request('/api/products/BD0004', 'user', {
        method: 'PATCH',
        body: updateBody
    })).status, 403);

    users.get('user').app_metadata.permissions = rights({ product: ['edit'] });
    const updated = await request('/api/products/BD0004', 'user', {
        method: 'PATCH',
        body: { ...updateBody, code: 'BD0005' }
    });
    assert.equal(updated.status, 400);

    const successfulUpdate = await request('/api/products/BD0004', 'user', {
        method: 'PATCH',
        body: updateBody
    });
    assert.equal(successfulUpdate.status, 200);
    assert.equal(successfulUpdate.body.product.code, 'BD0004');
    assert.equal(successfulUpdate.body.product.description, 'Updated product');
    assert.equal(successfulUpdate.body.product.status, 'Inactive');
    assert.equal((await request('/api/products/INVALID', 'user', {
        method: 'PATCH',
        body: updateBody
    })).status, 400);
    assert.equal((await request('/api/products/ZZ9999', 'user', {
        method: 'PATCH',
        body: { ...updateBody, code: 'ZZ9999' }
    })).status, 404);
});

test('product archive and restore enforce delete permission and preserve archived records', async () => {
    const product = {
        prodcode: 'ZX0001',
        description: 'Restorable product',
        unit: 'pc',
        status: 'Active',
        is_deleted: false
    };
    productRecords.push(product);

    try {
        users.get('user').app_metadata.permissions = rights({ product: ['view'] });
        assert.equal((await request('/api/products/ZX0001', 'user', { method: 'DELETE' })).status, 403);
        assert.equal((await request('/api/products?deleted=true', 'user')).status, 403);
        assert.equal((await request('/api/products/ZX0001/restore', 'user', { method: 'POST' })).status, 403);

        users.get('user').app_metadata.permissions = rights({ product: ['view', 'delete'] });
        productUpdateError = Object.assign(
            new Error('Cannot delete product row: active related records still exist.'),
            { code: 'P0001' }
        );
        const blockedArchive = await request('/api/products/ZX0001', 'user', { method: 'DELETE' });
        assert.equal(blockedArchive.status, 409);
        assert.match(blockedArchive.body.message, /active sales or price history/i);
        productUpdateError = null;

        const archived = await request('/api/products/ZX0001', 'user', { method: 'DELETE' });
        assert.equal(archived.status, 200);
        assert.equal(product.is_deleted, true);
        assert.equal(productRecords.includes(product), true);

        const currentList = await request('/api/products?search=ZX0001', 'user');
        assert.equal(currentList.status, 200);
        assert.equal(currentList.body.total, 0);

        const archivedList = await request('/api/products?search=ZX0001&deleted=true', 'user');
        assert.equal(archivedList.status, 200);
        assert.equal(archivedList.body.total, 1);
        assert.equal(archivedList.body.products[0].code, 'ZX0001');
        assert.equal((await request('/api/products/ZX0001', 'user', { method: 'DELETE' })).status, 404);

        const restored = await request('/api/products/ZX0001/restore', 'user', { method: 'POST' });
        assert.equal(restored.status, 200);
        assert.equal(product.is_deleted, false);
        assert.equal((await request('/api/products/ZX0001/restore', 'user', { method: 'POST' })).status, 404);

        const restoredList = await request('/api/products?search=ZX0001', 'user');
        assert.equal(restoredList.status, 200);
        assert.equal(restoredList.body.total, 1);
        assert.equal(restoredList.body.products[0].code, 'ZX0001');
    } finally {
        productUpdateError = null;
        const index = productRecords.indexOf(product);
        if (index >= 0) productRecords.splice(index, 1);
        users.get('user').app_metadata.permissions = rights();
    }
});

test('price history listing requires view permission and excludes deleted prices', async () => {
    users.get('user').app_metadata.permissions = rights();
    assert.equal((await request('/api/products/AD0001/prices', 'user')).status, 403);

    users.get('user').app_metadata.permissions = rights({ product: ['view'] });
    const result = await request('/api/products/AD0001/prices', 'user');
    assert.equal(result.status, 200);
    assert.deepEqual(result.body.prices, [
        { effectiveDate: '2021-01-01', unitPrice: 125.5 },
        { effectiveDate: '2020-01-01', unitPrice: 100 }
    ]);
    assert.equal((await request('/api/products/ZZ0001/prices', 'user')).status, 404);
    assert.equal((await request('/api/products/INVALID!/prices', 'user')).status, 400);
    users.get('user').app_metadata.permissions = rights();
});

test('price history stamps are visible only to Admin and Superadmin', async () => {
    const price = priceHistoryRecords.find((record) =>
        record.prodcode === 'AD0001' && record.effdate === '2021-01-01'
    );
    const originalStamp = price.stamp;
    price.stamp = 'EDIT Admin 2026-12-10 10:00 AM';
    try {
        users.get('user').app_metadata.permissions = rights({ product: ['view'] });
        const regularUser = await request('/api/products/AD0001/prices', 'user');
        const regularPrice = regularUser.body.prices.find((record) =>
            record.effectiveDate === '2021-01-01'
        );
        assert.equal(Object.prototype.hasOwnProperty.call(regularPrice, 'stamp'), false);

        for (const role of ['admin', 'super']) {
            const administrator = await request('/api/products/AD0001/prices', role);
            const administratorPrice = administrator.body.prices.find((record) =>
                record.effectiveDate === '2021-01-01'
            );
            assert.equal(administratorPrice.stamp, price.stamp);
        }
    } finally {
        if (originalStamp === undefined) delete price.stamp;
        else price.stamp = originalStamp;
        users.get('user').app_metadata.permissions = rights();
    }
});

test('price history create, edit, and delete validate inputs and enforce product permissions', async () => {
    const initialRecords = structuredClone(priceHistoryRecords);
    const createBody = { effectiveDate: '2025-02-28', unitPrice: 12.35 };
    try {
        users.get('user').app_metadata.permissions = rights();
        users.get('pending').app_metadata.permissions = rights({ product: ['create'] });
        assert.equal((await request('/api/products/AD0001/prices', 'user', {
            method: 'POST',
            body: createBody
        })).status, 403);
        assert.equal((await request('/api/products/AD0001/prices', 'pending', {
            method: 'POST',
            body: createBody
        })).status, 403);

        users.get('user').app_metadata.permissions = rights({ product: ['create'] });
        assert.equal((await request('/api/products/AD0001/prices', 'user', {
            method: 'POST',
            body: { ...createBody, effectiveDate: '2025-02-31' }
        })).status, 400);
        assert.equal((await request('/api/products/AD0001/prices', 'user', {
            method: 'POST',
            body: { ...createBody, unitPrice: 0 }
        })).status, 400);
        assert.equal((await request('/api/products/AD0001/prices', 'user', {
            method: 'POST',
            body: { ...createBody, unitPrice: 100000000 }
        })).status, 400);
        assert.equal((await request('/api/products/ZZ0001/prices', 'user', {
            method: 'POST',
            body: createBody
        })).status, 404);

        const created = await request('/api/products/AD0001/prices', 'user', {
            method: 'POST',
            body: createBody
        });
        assert.equal(created.status, 201);
        assert.deepEqual(created.body.price, createBody);
        assert.equal((await request('/api/products/AD0001/prices', 'user', {
            method: 'POST',
            body: createBody
        })).status, 409);

        assert.equal((await request('/api/products/AD0001/prices/2025-02-28', 'user', {
            method: 'PATCH',
            body: { effectiveDate: '2024-12-01', unitPrice: 15.5 }
        })).status, 403);
        users.get('user').app_metadata.permissions = rights({ product: ['edit'] });
        assert.equal((await request('/api/products/AD0001/prices/not-a-date', 'user', {
            method: 'PATCH',
            body: { effectiveDate: '2024-12-01', unitPrice: 15.5 }
        })).status, 400);
        assert.equal((await request('/api/products/AD0001/prices/2025-02-28', 'user', {
            method: 'PATCH',
            body: { effectiveDate: '2024-12-01', unitPrice: 0 }
        })).status, 400);
        const updated = await request('/api/products/AD0001/prices/2025-02-28', 'user', {
            method: 'PATCH',
            body: { effectiveDate: '2024-12-01', unitPrice: 15.5 }
        });
        assert.equal(updated.status, 200);
        assert.deepEqual(updated.body.price, { effectiveDate: '2024-12-01', unitPrice: 15.5 });
        assert.equal((await request('/api/products/AD0001/prices/2024-12-01', 'user', {
            method: 'PATCH',
            body: { effectiveDate: '2021-01-01', unitPrice: 20 }
        })).status, 409);

        assert.equal((await request('/api/products/AD0001/prices/2024-12-01', 'user', {
            method: 'DELETE'
        })).status, 403);
        users.get('user').app_metadata.permissions = rights({ product: ['view', 'delete'] });
        const deleted = await request('/api/products/AD0001/prices/2024-12-01', 'user', {
            method: 'DELETE'
        });
        assert.equal(deleted.status, 200);
        const deletedRecord = priceHistoryRecords.find((price) =>
            price.prodcode === 'AD0001' && price.effdate === '2024-12-01'
        );
        assert.equal(deletedRecord.is_deleted, true);

        users.get('user').app_metadata.permissions = rights({ product: ['view', 'create'] });
        const visiblePrices = await request('/api/products/AD0001/prices', 'user');
        assert.equal(visiblePrices.body.prices.some((price) => price.effectiveDate === '2024-12-01'), false);
        assert.equal((await request('/api/products/AD0001/prices', 'user', {
            method: 'POST',
            body: { effectiveDate: '2024-12-01', unitPrice: 15.5 }
        })).status, 409);
        users.get('user').app_metadata.permissions = rights({ product: ['delete'] });
        assert.equal((await request('/api/products/AD0001/prices/2024-12-01', 'user', {
            method: 'DELETE'
        })).status, 404);
    } finally {
        priceHistoryRecords.splice(0, priceHistoryRecords.length, ...initialRecords);
        users.get('user').app_metadata.permissions = rights();
        users.get('pending').app_metadata.permissions = rights();
    }
});

test('registration creates a pending Supabase user without email; approval confirms and emails the user', async () => {
    const sentEmailCount = sentAuthEmails.length;
    const result = await request('/api/register', undefined, {
        method: 'POST',
        body: {
            fullName: 'New Member',
            email: 'new-member@example.test',
            password: 'a-strong-password'
        }
    });

    assert.equal(result.status, 201);
    assert.equal(result.body.confirmationEmailSent, undefined);
    assert.match(result.body.message, /registration successful/i);
    assert.match(result.body.message, /waiting for Superadmin approval/i);
    assert.equal(sentAuthEmails.length, sentEmailCount);
    const user = [...users.values()].find((candidate) => candidate.email === 'new-member@example.test');
    assert.equal(user.user_metadata.registration_request_status, 'pending');
    assert.equal(user.email_confirmed_at, null);
    assert.equal(user.app_metadata.activity_stamp.action, 'CREATED');
    assert.equal(user.app_metadata.activity_stamp.actor, 'New Member');

    const pendingLogin = await request('/api/auth/login', undefined, {
        method: 'POST',
        body: { email: user.email, password: 'a-strong-password' }
    });
    assert.equal(pendingLogin.status, 403);

    const approval = await request(`/api/admin/users/${user.id}/approve`, 'super', {
        method: 'PATCH',
        body: {}
    });
    assert.equal(approval.status, 200);
    assert.equal(approval.body.user.status, 'active');
    assert.equal(approval.body.user.stamp.action, 'APPROVED');
    assert.equal(approval.body.user.stamp.actor, 'Super');
    assert.equal(approval.body.emailNotificationSent, true);
    assert.ok(user.email_confirmed_at);
    assert.equal(user.user_metadata.registration_request_status, 'approved');
    assert.equal(sentAuthEmails.at(-1).type, 'account_approved');
    assert.equal(sentAuthEmails.at(-1).name, 'New Member');

    const activeLogin = await request('/api/auth/login', undefined, {
        method: 'POST',
        body: { email: user.email, password: 'a-strong-password' }
    });
    assert.equal(activeLogin.status, 200);

    const dashboard = await request('/api/modules/dashboard', user.id);
    assert.equal(dashboard.status, 200);
    assert.equal(dashboard.body.module, 'dashboard');
    assert.equal((await request('/api/admin/users', user.id)).status, 403);
});

test('audit log is Superadmin-only, paginated, and reports read failures', async () => {
    const existingEntries = auditLog.splice(0, auditLog.length);
    const entries = Array.from({ length: 26 }, (_, index) => ({
        id: `audit-viewer-${String(index).padStart(2, '0')}`,
        actor_email: 'super@example.test',
        target_email: 'user@example.test',
        event_type: 'role_changed',
        before_state: { role: 'User' },
        after_state: { role: 'Admin' },
        status: 'succeeded',
        created_at: new Date(Date.UTC(2026, 11, 9, 0, index)).toISOString()
    }));
    auditLog.push(...entries);

    try {
        assert.equal((await request('/api/modules/audit-log', 'user')).status, 403);
        assert.equal((await request('/api/modules/audit-log', 'admin')).status, 403);
        assert.equal((await request('/api/admin/audit-log', 'admin')).status, 403);
        assert.equal((await request('/api/modules/audit-log', 'super')).status, 200);

        const result = await request('/api/admin/audit-log?page=1', 'super');
        assert.equal(result.status, 200);
        assert.equal(result.body.entries.length, 25);
        assert.equal(result.body.entries[0].id, entries[25].id);
        assert.equal(result.body.total, 26);
        assert.equal(result.body.page, 1);
        assert.equal(result.body.pageSize, 25);

        const secondPage = await request('/api/admin/audit-log?page=2', 'super');
        assert.equal(secondPage.status, 200);
        assert.deepEqual(secondPage.body.entries, [entries[0]]);
        assert.equal(secondPage.body.page, 2);

        auditReadLegacySchema = true;
        const legacyResult = await request('/api/admin/audit-log?page=1', 'super');
        assert.equal(legacyResult.status, 200);
        assert.equal(legacyResult.body.entries[0].id, entries[25].id);
        assert.equal(legacyResult.body.entries[0].created_at, entries[25].created_at);
        auditReadLegacySchema = false;

        assert.equal((await request('/api/admin/audit-log?page=0', 'super')).status, 400);

        auditReadUnavailable = true;
        const unavailable = await request('/api/admin/audit-log', 'super');
        assert.equal(unavailable.status, 503);
        assert.match(unavailable.body.message, /could not load the audit log/i);
    } finally {
        auditReadUnavailable = false;
        auditReadLegacySchema = false;
        auditLog.splice(0, auditLog.length, ...existingEntries);
    }
});

test('registration reports Supabase transport failures as service unavailable', async () => {
    createUserError = Object.assign(new Error('fetch failed'), { status: 0 });
    try {
        const result = await request('/api/register', undefined, {
            method: 'POST',
            body: {
                fullName: 'Network Error',
                email: 'network-error@example.test',
                password: 'a-strong-password'
            }
        });
        assert.equal(result.status, 503);
        assert.match(result.body.message, /connect to Supabase Auth/i);
    } finally {
        createUserError = null;
    }
});

test('password reset sends a six-digit OTP and updates the password once', async () => {
    const requestResult = await request('/api/auth/password-reset/request', undefined, {
        method: 'POST',
        body: { email: 'user@example.test' }
    });
    assert.equal(requestResult.status, 200);
    assert.equal(requestResult.body.resendAfterSeconds, 60);
    const resetEmail = sentAuthEmails.at(-1);
    const firstOtpRecord = passwordResetTokens.at(-1);
    assert.equal(resetEmail.type, 'password_reset_otp');
    assert.match(resetEmail.otp, /^\d{6}$/);
    assert.notEqual(passwordResetTokens.at(-1).token_hash, resetEmail.otp);

    const cooldown = await request('/api/auth/password-reset/request', undefined, {
        method: 'POST',
        body: { email: 'user@example.test' }
    });
    assert.equal(cooldown.status, 429);

    firstOtpRecord.created_at = new Date(Date.now() - 61000).toISOString();
    const resent = await request('/api/auth/password-reset/request', undefined, {
        method: 'POST',
        body: { email: 'user@example.test' }
    });
    assert.equal(resent.status, 200);
    assert.equal(firstOtpRecord.used, true);
    assert.equal(passwordResetTokens.filter((token) => token.user_id === 'user' && !token.used).length, 1);
    const activeResetEmail = sentAuthEmails.at(-1);

    const mismatch = await request('/api/auth/password-reset/verify', undefined, {
        method: 'POST',
        body: { email: 'user@example.test', otp: activeResetEmail.otp, password: 'a-new-strong-password', confirmPassword: 'a-different-password' }
    });
    assert.equal(mismatch.status, 400);
    assert.notEqual(users.get('user').password, 'a-new-strong-password');

    const resetResult = await request('/api/auth/password-reset/verify', undefined, {
        method: 'POST',
        body: { email: 'user@example.test', otp: activeResetEmail.otp, password: 'a-new-strong-password', confirmPassword: 'a-new-strong-password' }
    });
    assert.equal(resetResult.status, 200);
    assert.equal(resetResult.body.success, true);
    assert.equal(users.get('user').password, 'a-new-strong-password');
    assert.equal(auditLog.at(-1).event_type, 'password_reset');
    assert.equal(auditLog.at(-1).status, 'succeeded');

    assert.equal((await request('/api/auth/password-reset/verify', undefined, {
        method: 'POST',
        body: { email: 'user@example.test', otp: activeResetEmail.otp, password: 'another-strong-password', confirmPassword: 'another-strong-password' }
    })).status, 400);
});

test('password reset OTP request rejects blocked and pending users', async () => {
    users.set('blocked-reset-user', {
        id: 'blocked-reset-user', email: 'blocked-reset@example.test', email_confirmed_at: new Date().toISOString(),
        user_metadata: {}, app_metadata: { status: 'approved', blocked: true }
    });
    users.set('pending-reset-user', {
        id: 'pending-reset-user', email: 'pending-reset@example.test', email_confirmed_at: null,
        user_metadata: { registration_request_status: 'pending' }, app_metadata: { status: 'pending' }
    });

    for (const email of ['blocked-reset@example.test', 'pending-reset@example.test']) {
        const result = await request('/api/auth/password-reset/request', undefined, {
            method: 'POST',
            body: { email }
        });
        assert.equal(result.status, 404);
    }
});

test('password reset rejects expired codes and invalidates after five wrong attempts', async () => {
    users.set('expired-otp-user', {
        id: 'expired-otp-user',
        email: 'expired-otp@example.test',
        password: 'original-password',
        email_confirmed_at: new Date().toISOString(),
        user_metadata: { full_name: 'Expired OTP User' },
        app_metadata: { status: 'approved', blocked: false }
    });

    const expiredRequest = await request('/api/auth/password-reset/request', undefined, {
        method: 'POST',
        body: { email: 'expired-otp@example.test' }
    });
    assert.equal(expiredRequest.status, 200);
    const expiredOtp = sentAuthEmails.at(-1).otp;
    const expiredRecord = passwordResetTokens.find((token) => token.user_id === 'expired-otp-user');
    expiredRecord.expires_at = new Date(Date.now() - 1000).toISOString();
    const expiredVerification = await request('/api/auth/password-reset/verify', undefined, {
        method: 'POST',
        body: { email: 'expired-otp@example.test', otp: expiredOtp, password: 'a-new-password', confirmPassword: 'a-new-password' }
    });
    assert.equal(expiredVerification.status, 400);
    assert.equal(users.get('expired-otp-user').password, 'original-password');

    users.set('guess-limit-user', {
        id: 'guess-limit-user',
        email: 'guess-limit@example.test',
        password: 'original-password',
        email_confirmed_at: new Date().toISOString(),
        user_metadata: { full_name: 'Guess Limit User' },
        app_metadata: { status: 'approved', blocked: false }
    });
    const guessRequest = await request('/api/auth/password-reset/request', undefined, {
        method: 'POST',
        body: { email: 'guess-limit@example.test' }
    });
    assert.equal(guessRequest.status, 200);
    const validOtp = sentAuthEmails.at(-1).otp;

    for (let attempt = 0; attempt < 5; attempt += 1) {
        const wrongOtp = attempt === 0 ? (validOtp === '000000' ? '000001' : '000000') : '999999';
        const result = await request('/api/auth/password-reset/verify', undefined, {
            method: 'POST',
            body: { email: 'guess-limit@example.test', otp: wrongOtp, password: 'a-new-password', confirmPassword: 'a-new-password' }
        });
        assert.equal(result.status, 400);
    }

    assert.equal(passwordResetTokens.find((token) => token.user_id === 'guess-limit-user').used, true);
    assert.equal(users.get('guess-limit-user').password, 'original-password');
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
    assert.equal(created.body.customer.stamp.action, 'CREATED');
    assert.equal(created.body.customer.stamp.actor, users.get('user').user_metadata.full_name);
    assert.ok(Number.isFinite(Date.parse(created.body.customer.stamp.at)));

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
    assert.equal(updated.body.customer.stamp.action, 'EDITED');
    assert.equal(updated.body.customer.stamp.actor, users.get('user').user_metadata.full_name);
    assert.ok(Number.isFinite(Date.parse(updated.body.customer.stamp.at)));

    assert.equal((await request('/api/customers/invalid-id', 'user', {
        method: 'PATCH',
        body: updatedBody
    })).status, 400);
    assert.equal((await request('/api/customers/00000000-0000-4000-8000-000000000000', 'user', {
        method: 'PATCH',
        body: updatedBody
    })).status, 404);
});

test('customer archive and restore enforce permissions without deleting the record', async () => {
    const customer = {
        id: randomUUID(),
        full_name: 'Katherine Johnson',
        email: 'katherine-archive@example.test',
        phone: '555-0198',
        status: 'active',
        created_at: new Date().toISOString(),
        deleted_at: null
    };
    customerRecords.unshift(customer);

    try {
        users.get('user').app_metadata.permissions = rights({ customer: ['view'] });
        assert.equal((await request(`/api/customers/${customer.id}`, 'user', { method: 'DELETE' })).status, 403);
        assert.equal((await request('/api/customers?deleted=true', 'user')).status, 403);
        assert.equal((await request(`/api/customers/${customer.id}/restore`, 'user', { method: 'POST' })).status, 403);

        users.get('user').app_metadata.permissions = rights({ customer: ['view', 'delete'] });
        const archived = await request(`/api/customers/${customer.id}`, 'user', { method: 'DELETE' });
        assert.equal(archived.status, 200);
        assert.ok(customer.deleted_at);
        assert.equal(customer.stamp_action, 'DELETED');
        assert.equal(customer.stamp_actor, users.get('user').user_metadata.full_name);
        assert.ok(Number.isFinite(Date.parse(customer.stamp_at)));
        assert.ok(customerRecords.includes(customer));

        const activeList = await request('/api/customers', 'user');
        assert.equal(activeList.status, 200);
        assert.equal(activeList.body.customers.some((item) => item.id === customer.id), false);

        const archivedList = await request('/api/customers?deleted=true', 'user');
        assert.equal(archivedList.status, 200);
        assert.equal(archivedList.body.customers[0].id, customer.id);
        assert.equal(archivedList.body.customers[0].stamp.action, 'DELETED');
        assert.equal((await request(`/api/customers/${customer.id}`, 'user', { method: 'DELETE' })).status, 404);

        const restored = await request(`/api/customers/${customer.id}/restore`, 'user', { method: 'POST' });
        assert.equal(restored.status, 200);
        assert.equal(customer.deleted_at, null);
        assert.equal(customer.stamp_action, 'RESTORED');
        assert.equal(customer.stamp_actor, users.get('user').user_metadata.full_name);
        assert.ok(Number.isFinite(Date.parse(customer.stamp_at)));
        assert.equal((await request(`/api/customers/${customer.id}/restore`, 'user', { method: 'POST' })).status, 404);

        const restoredList = await request('/api/customers', 'user');
        assert.equal(restoredList.status, 200);
        assert.equal(restoredList.body.customers.some((item) => item.id === customer.id), true);
    } finally {
        customerRecords.splice(customerRecords.indexOf(customer), 1);
        users.get('user').app_metadata.permissions = rights();
    }
});

test('rights changes require a successful persistent audit entry', async () => {
    auditLog.length = 0;
    const assigned = rights({ reports: ['view', 'edit', 'view_active_employees'] });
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
