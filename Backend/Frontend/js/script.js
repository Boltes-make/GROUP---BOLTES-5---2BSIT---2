const authGrid = document.querySelector('#auth-grid');
const appPanel = document.querySelector('#app-panel');
const loginForm = document.querySelector('#login-form');
const registerForm = document.querySelector('#register-form');
const loginCard = document.querySelector('#login-card');
const registerCard = document.querySelector('#register-card');
const resetCard = document.querySelector('#password-reset');
const resetRequestForm = document.querySelector('#reset-request-form');
const resetPasswordForm = document.querySelector('#reset-password-form');
const userForm = document.querySelector('#user-form');
const rightsDialog = document.querySelector('#rights-dialog');
const rightsForm = document.querySelector('#rights-form');
const loginMessage = document.querySelector('#login-message');
const registerMessage = document.querySelector('#form-message');
const resetRequestMessage = document.querySelector('#reset-request-message');
const resetPasswordMessage = document.querySelector('#reset-password-message');
const sessionMessage = document.querySelector('#session-message');
const usersMessage = document.querySelector('#users-message');
const auditLogMessage = document.querySelector('#audit-log-message');
const userFormMessage = document.querySelector('#user-form-message');
const rightsMessage = document.querySelector('#rights-message');
const customersMessage = document.querySelector('#customers-message');
const productsMessage = document.querySelector('#products-message');
const salesMessage = document.querySelector('#sales-message');
const reportsMessage = document.querySelector('#reports-message');
const departmentsMessage = document.querySelector('#departments-message');
const jobsMessage = document.querySelector('#jobs-message');
const employeesMessage = document.querySelector('#employees-message');
const employeeDialog = document.querySelector('#employee-dialog');
const employeeForm = document.querySelector('#employee-form');
const employeeFormMessage = document.querySelector('#employee-form-message');
const employeeJobHistoryDialog = document.querySelector('#employee-job-history-dialog');
const employeeJobHistoryMessage = document.querySelector('#employee-job-history-message');
const employeeProfileDialog = document.querySelector('#employee-profile-dialog');
const employeeProfileMessage = document.querySelector('#employee-profile-message');
const jobHistoryForm = document.querySelector('#job-history-form');
const jobHistoryFormMessage = document.querySelector('#job-history-form-message');
const departmentViewFilter = document.querySelector('#department-view-filter');
const jobViewFilter = document.querySelector('#job-view-filter');
const employeeStatusFilter = document.querySelector('#employee-status-filter');
const employeeViewFilter = document.querySelector('#employee-view-filter');
const customerViewFilter = document.querySelector('#customer-view-filter');
const productViewFilter = document.querySelector('#product-view-filter');
const salesViewFilter = document.querySelector('#sales-view-filter');
const reportOutput = document.querySelector('#report-output');
const customerDialog = document.querySelector('#customer-dialog');
const customerForm = document.querySelector('#customer-form');
const customerFormMessage = document.querySelector('#customer-form-message');
const saleDialog = document.querySelector('#sale-dialog');
const saleForm = document.querySelector('#sale-form');
const saleFormMessage = document.querySelector('#sale-form-message');
const saleDetailsDialog = document.querySelector('#sale-details-dialog');
const saleDetailsMessage = document.querySelector('#sale-details-message');
const saleItemForm = document.querySelector('#sale-item-form');
const saleItemFormMessage = document.querySelector('#sale-item-form-message');
const salePaymentsDialog = document.querySelector('#sale-payments-dialog');
const salePaymentsMessage = document.querySelector('#sale-payments-message');
const salePaymentForm = document.querySelector('#sale-payment-form');
const salePaymentFormMessage = document.querySelector('#sale-payment-form-message');
const productDialog = document.querySelector('#product-dialog');
const productForm = document.querySelector('#product-form');
const productFormMessage = document.querySelector('#product-form-message');
const departmentDialog = document.querySelector('#department-dialog');
const departmentForm = document.querySelector('#department-form');
const departmentFormMessage = document.querySelector('#department-form-message');
const jobDialog = document.querySelector('#job-dialog');
const jobForm = document.querySelector('#job-form');
const jobFormMessage = document.querySelector('#job-form-message');
const priceHistoryDialog = document.querySelector('#price-history-dialog');
const priceHistoryMessage = document.querySelector('#price-history-message');
const priceEditorForm = document.querySelector('#price-editor-form');
const priceFormMessage = document.querySelector('#price-form-message');
const loginButton = document.querySelector('#login-button');
const registerButton = document.querySelector('#submit-button');
const resetRequestButton = document.querySelector('#reset-request-button');
const resetPasswordButton = document.querySelector('#reset-password-button');
const resendOtpButton = document.querySelector('#resend-otp-button');
const logoutButton = document.querySelector('#logout-button');
const saveUserButton = document.querySelector('#save-user-button');
const saveCustomerButton = document.querySelector('#save-customer-button');
const saveProductButton = document.querySelector('#save-product-button');
const saveSaleButton = document.querySelector('#save-sale-button');
const saveSaleItemButton = document.querySelector('#save-sale-item-button');
const saveSalePaymentButton = document.querySelector('#save-sale-payment-button');
const saveDepartmentButton = document.querySelector('#save-department-button');
const saveJobButton = document.querySelector('#save-job-button');
const saveEmployeeButton = document.querySelector('#save-employee-button');
const saveJobHistoryButton = document.querySelector('#save-job-history-button');
const savePriceButton = document.querySelector('#save-price-button');
const storageKey = 'hope-community-session';
const moduleDefinitions = [
  { id: 'customer', title: 'Customer', description: 'Customer workspace.' },
  { id: 'product', title: 'Product', description: 'Manage, browse, search, and filter products.' },
  { id: 'hr', title: 'Human Resources', description: 'Human Resources workspace.' },
  { id: 'sales', title: 'Sales', description: 'Sales workspace.' },
  { id: 'reports', title: 'Reports', description: 'Reports workspace.' }
];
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
const permissionActionColumns = [...permissionActions, 'view_job_history', ...reportPermissionActions];
const reportDefinitions = [
  {
    id: 'product_master_list',
    permission: 'view_product_master_list',
    title: 'Product Master List',
    description: 'Current and inactive products with their latest effective prices.',
    columns: [
      ['Product code', 'code'],
      ['Description', 'description'],
      ['Unit', 'unit'],
      ['Current price', 'currentPrice'],
      ['Price effective date', 'currentPriceEffectiveDate'],
      ['Status', 'status'],
      ['Stamp', 'stamp']
    ]
  },
  {
    id: 'active_employees',
    permission: 'view_active_employees',
    title: 'Active Employees',
    description: 'Employees who have not been separated.',
    columns: [
      ['Employee no.', 'employeeNo'],
      ['Employee name', 'fullName'],
      ['Hire date', 'hireDate'],
      ['Status', 'status'],
      ['Stamp', 'stamp']
    ]
  },
  {
    id: 'all_employees',
    permission: 'view_all_employees',
    title: 'All Employees',
    description: 'Active and separated employees, excluding archived records.',
    columns: [
      ['Employee no.', 'employeeNo'],
      ['Employee name', 'fullName'],
      ['Hire date', 'hireDate'],
      ['Separation date', 'separationDate'],
      ['Status', 'status'],
      ['Stamp', 'stamp']
    ]
  },
  {
    id: 'employee_job_history',
    permission: 'view_employee_job_history',
    title: 'Employee Job History',
    description: 'Employee assignments, departments, effective dates, and salary.',
    columns: [
      ['Employee no.', 'employeeNo'],
      ['Employee name', 'fullName'],
      ['Effective date', 'effectiveDate'],
      ['Job', 'jobDescription'],
      ['Department', 'departmentName'],
      ['Salary', 'salary'],
      ['Stamp', 'stamp']
    ]
  },
  {
    id: 'top_customers',
    permission: 'view_top_customers',
    title: 'Top Customers',
    description: 'Customers ranked by sales revenue within a selected date range.',
    requiresFilters: true,
    columns: [
      ['Rank', 'rank'],
      ['Customer no.', 'customerNo'],
      ['Customer name', 'customerName'],
      ['Transactions', 'transactionCount'],
      ['Sales revenue', 'salesTotal'],
      ['Stamp', 'stamp']
    ]
  },
  {
    id: 'top_products',
    permission: 'view_top_products',
    title: 'Top Products',
    description: 'Products ranked by sales revenue, with quantities sold.',
    requiresFilters: true,
    columns: [
      ['Rank', 'rank'],
      ['Product code', 'productCode'],
      ['Product', 'description'],
      ['Quantity sold', 'quantitySold'],
      ['Sales revenue', 'salesTotal'],
      ['Stamp', 'stamp']
    ]
  },
  {
    id: 'top_sales',
    permission: 'view_top_sales',
    title: 'Top Sales',
    description: 'Highest-value sales transactions within a selected date range.',
    requiresFilters: true,
    columns: [
      ['Rank', 'rank'],
      ['Transaction no.', 'transactionNo'],
      ['Sale date', 'saleDate'],
      ['Customer', 'customerName'],
      ['Salesperson', 'salespersonName'],
      ['Sales total', 'salesTotal'],
      ['Stamp', 'stamp']
    ]
  },
  {
    id: 'balance_per_transaction',
    permission: 'view_balance_per_transaction',
    title: 'Balance per Transaction',
    description: 'Sale total, payments received, outstanding balance, and overpayment for each transaction.',
    columns: [
      ['Transaction no.', 'transactionNo'],
      ['Sale date', 'saleDate'],
      ['Customer', 'customerName'],
      ['Sale total', 'saleTotal'],
      ['Paid', 'totalPaid'],
      ['Balance', 'balance'],
      ['Overpaid', 'overpaid'],
      ['Stamp', 'stamp']
    ]
  },
  {
    id: 'balance_per_customer',
    permission: 'view_balance_per_customer',
    title: 'Balance per Customer',
    description: 'All-time sales, payments received, outstanding balance, and overpayment totals by customer.',
    columns: [
      ['Customer no.', 'customerNo'],
      ['Customer name', 'customerName'],
      ['Transactions', 'transactionCount'],
      ['Sales total', 'salesTotal'],
      ['Paid', 'totalPaid'],
      ['Balance', 'balance'],
      ['Overpaid', 'overpaid'],
      ['Stamp', 'stamp']
    ]
  }
];
const isLocalPreview = window.location.protocol === 'file:' ||
  ['localhost', '127.0.0.1'].includes(window.location.hostname);
const apiBaseUrl = window.location.protocol === 'file:' ? 'http://localhost:3000' : window.location.origin;
let currentUser = null;
let users = [];
let auditLogPage = 1;
let auditLogRequestId = 0;
let customers = [];
let products = [];
let sales = [];
let saleDetailItems = [];
let saleDetailProducts = [];
let selectedSaleDetails = null;
let selectedPaymentsSale = null;
let salePaymentSummary = null;
let departments = [];
let jobs = [];
let employees = [];
let employeeJobHistory = [];
let employeeJobHistoryJobs = [];
let employeeJobHistoryDepartments = [];
let selectedHistoryEmployee = null;
let employeeProfileRequestId = 0;
let priceHistory = [];
let selectedPriceProduct = null;
let reportRequestId = 0;
let customerPage = 1;
const customerPageSize = 25;
let productPage = 1;
const productPageSize = 25;
let salesPage = 1;
const salesPageSize = 25;
let departmentPage = 1;
const departmentPageSize = 25;
let jobPage = 1;
const jobPageSize = 25;
let employeePage = 1;
const employeePageSize = 25;
let customerSearchTimer = null;
let customerRequestId = 0;
let productSearchTimer = null;
let productRequestId = 0;
let salesSearchTimer = null;
let salesRequestId = 0;
let saleOptionsRequestId = 0;
let saleDetailsRequestId = 0;
let salePaymentsRequestId = 0;
let departmentSearchTimer = null;
let departmentRequestId = 0;
let jobSearchTimer = null;
let jobRequestId = 0;
let employeeSearchTimer = null;
let employeeRequestId = 0;
let employeeJobHistoryRequestId = 0;
let priceHistoryRequestId = 0;
let sessionRefreshPromise = null;
let pendingResetEmail = '';
let otpResendTimer = null;

sessionStorage.removeItem('hope-community-demo-role');
localStorage.removeItem('hope-community-demo-users');
localStorage.removeItem('hope-community-demo-audit-log');

document.querySelectorAll('[data-password-toggle]').forEach((button) => {
  button.addEventListener('click', () => {
    const input = document.getElementById(button.dataset.passwordToggle);
    const shouldShow = input.type === 'password';

    input.type = shouldShow ? 'text' : 'password';
    button.textContent = shouldShow ? 'Hide' : 'Show';
    button.setAttribute('aria-pressed', String(shouldShow));
    button.setAttribute(
      'aria-label',
      `${shouldShow ? 'Hide' : 'Show'} ${input.id.includes('confirm') ? 'confirmation password' : 'password'}`
    );
  });
});

loginForm.addEventListener('submit', async (event) => {
  event.preventDefault();
  clearMessage(loginMessage);
  setButtonBusy(loginButton, true, 'Signing in...');

  try {
    const formData = new FormData(loginForm);
    const result = await apiRequest('/api/auth/login', {
      method: 'POST',
      body: {
        email: formData.get('email').trim(),
        password: formData.get('password')
      }
    });

    saveSession(result.session);
    showSignedIn(result.user);
    loginForm.reset();
  } catch (error) {
    showMessage(loginMessage, 'error', error.message);
  } finally {
    setButtonBusy(loginButton, false, 'Sign in');
  }
});

document.querySelector('#forgot-password-link').addEventListener('click', (event) => {
  event.preventDefault();
  const loginEmail = loginForm.elements.email.value.trim();
  if (loginEmail) {
    resetRequestForm.elements.email.value = loginEmail;
  }
  showResetPanel();
  document.querySelector('#reset-email').focus();
});

document.querySelector('#show-register-link').addEventListener('click', (event) => {
  event.preventDefault();
  clearMessage(registerMessage);
  loginCard.hidden = true;
  registerCard.hidden = false;
  resetCard.hidden = true;
  authGrid.classList.remove('reset-mode');
  authGrid.classList.add('single-mode');
  registerForm.elements.fullName.focus();
});

document.querySelectorAll('[data-return-login]').forEach((link) => {
  link.addEventListener('click', (event) => {
    event.preventDefault();
    showLoginPanel();
    loginForm.elements.email.focus();
  });
});

appPanel.addEventListener('click', async (event) => {
  const button = event.target.closest('[data-app-view]');
  if (button) {
    event.preventDefault();
    await setAppView(button.dataset.appView);
  }
});

document.querySelector('#report-cards').addEventListener('click', (event) => {
  const button = event.target.closest('button[data-report-id]');
  if (button) {
    void loadReport(button.dataset.reportId);
  }
});
document.querySelector('#report-cards').addEventListener('submit', (event) => {
  const form = event.target.closest('form[data-report-id]');
  if (!form) return;
  event.preventDefault();
  if (!form.reportValidity()) return;
  const formData = new FormData(form);
  void loadReport(form.dataset.reportId, {
    startDate: formData.get('startDate'),
    endDate: formData.get('endDate'),
    topN: formData.get('topN')
  });
});
document.querySelector('#report-print-button').addEventListener('click', () => window.print());

document.querySelector('#add-user-button').addEventListener('click', () => openUserEditor());
document.querySelector('#cancel-user-button').addEventListener('click', closeUserEditor);
document.querySelector('#audit-log-previous-button').addEventListener('click', () => {
  if (auditLogPage > 1) {
    auditLogPage -= 1;
    void loadAuditLog();
  }
});
document.querySelector('#audit-log-next-button').addEventListener('click', () => {
  auditLogPage += 1;
  void loadAuditLog();
});
document.querySelector('#cancel-rights-button').addEventListener('click', () => rightsDialog.close());
document.querySelector('#add-sale-button').addEventListener('click', () => {
  void openSaleEditor();
});
document.querySelector('#cancel-sale-button').addEventListener('click', closeSaleEditor);
saleDialog.addEventListener('close', () => {
  saleOptionsRequestId += 1;
  saleForm.reset();
  clearMessage(saleFormMessage);
});
document.querySelector('#close-sale-details-button').addEventListener('click', () => {
  saleDetailsDialog.close();
});
document.querySelector('#add-sale-item-button').addEventListener('click', () => {
  openSaleItemEditor();
});
document.querySelector('#cancel-sale-item-button').addEventListener('click', closeSaleItemEditor);
document.querySelector('#sale-item-product').addEventListener('change', updateSaleItemPricePreview);
document.querySelector('#sale-details-table-body').addEventListener('click', async (event) => {
  const button = event.target.closest('[data-sale-item-action]');
  if (!button || !selectedSaleDetails) {
    return;
  }
  const item = saleDetailItems.find((record) =>
    record.productCode === button.dataset.productCode
  );
  if (!item) {
    return;
  }
  if (button.dataset.saleItemAction === 'edit') {
    openSaleItemEditor(item);
    return;
  }
  if (button.dataset.saleItemAction !== 'delete' ||
      !window.confirm(`Remove ${item.description} (${item.productCode}) from this sale?`)) {
    return;
  }

  button.disabled = true;
  try {
    await apiRequest(
      `/api/sales/${encodeURIComponent(selectedSaleDetails.transactionNo)}/details/${encodeURIComponent(item.productCode)}`,
      { method: 'DELETE', accessToken: readSession()?.accessToken }
    );
    await loadSaleDetails();
    if (!saleDetailsMessage.classList.contains('error')) {
      showMessage(saleDetailsMessage, 'success', 'Sale item removed.');
    }
  } catch (error) {
    showMessage(saleDetailsMessage, 'error', error.message);
    button.disabled = false;
  }
});
saleItemForm.addEventListener('submit', async (event) => {
  event.preventDefault();
  clearMessage(saleItemFormMessage);
  if (!selectedSaleDetails) {
    return;
  }
  const originalProductCode = saleItemForm.dataset.productCode;
  const isEditing = Boolean(originalProductCode);
  const formData = new FormData(saleItemForm);
  const body = {
    productCode: formData.get('productCode'),
    quantity: formData.get('quantity')
  };
  setButtonBusy(saveSaleItemButton, true, isEditing ? 'Saving changes...' : 'Adding item...');

  try {
    await apiRequest(
      isEditing
        ? `/api/sales/${encodeURIComponent(selectedSaleDetails.transactionNo)}/details/${encodeURIComponent(originalProductCode)}`
        : `/api/sales/${encodeURIComponent(selectedSaleDetails.transactionNo)}/details`,
      {
        method: isEditing ? 'PATCH' : 'POST',
        accessToken: readSession()?.accessToken,
        body
      }
    );
    closeSaleItemEditor();
    await loadSaleDetails();
    if (!saleDetailsMessage.classList.contains('error')) {
      showMessage(saleDetailsMessage, 'success', isEditing ? 'Sale item updated.' : 'Sale item added.');
    }
  } catch (error) {
    showMessage(saleItemFormMessage, 'error', error.message);
  } finally {
    setButtonBusy(saveSaleItemButton, false, isEditing ? 'Save Changes' : 'Add Item');
  }
});
saleDetailsDialog.addEventListener('close', () => {
  saleDetailsRequestId += 1;
  selectedSaleDetails = null;
  saleDetailItems = [];
  saleDetailProducts = [];
  closeSaleItemEditor();
  clearMessage(saleDetailsMessage);
});
document.querySelector('#close-sale-payments-button').addEventListener('click', () => {
  salePaymentsDialog.close();
});
document.querySelector('#add-sale-payment-button').addEventListener('click', openSalePaymentEditor);
document.querySelector('#cancel-sale-payment-button').addEventListener('click', closeSalePaymentEditor);
salePaymentForm.addEventListener('submit', async (event) => {
  event.preventDefault();
  clearMessage(salePaymentFormMessage);
  if (!selectedPaymentsSale || !salePaymentSummary) {
    return;
  }
  const formData = new FormData(salePaymentForm);
  const body = {
    paymentDate: formData.get('paymentDate'),
    amount: formData.get('amount')
  };
  setButtonBusy(saveSalePaymentButton, true, 'Recording payment...');

  let result;
  try {
    result = await apiRequest(
      `/api/sales/${encodeURIComponent(selectedPaymentsSale.transactionNo)}/payments`,
      {
        method: 'POST',
        accessToken: readSession()?.accessToken,
        body
      }
    );
  } catch (error) {
    if (error.message === 'Payment exceeds the outstanding balance.') {
      closeSalePaymentEditor();
      showMessage(salePaymentsMessage, 'error', error.message);
      void loadSalePayments(true);
    } else {
      showMessage(salePaymentFormMessage, 'error', error.message);
    }
    return;
  } finally {
    setButtonBusy(saveSalePaymentButton, false, 'Record Payment');
  }

  closeSalePaymentEditor();
  showMessage(salePaymentsMessage, 'success', `Payment ${result.payment.receiptNo} recorded.`);
  void loadSalePayments(true);
});
salePaymentsDialog.addEventListener('close', () => {
  salePaymentsRequestId += 1;
  selectedPaymentsSale = null;
  salePaymentSummary = null;
  closeSalePaymentEditor();
  clearMessage(salePaymentsMessage);
});
document.querySelector('#sales-table-body').addEventListener('click', (event) => {
  const button = event.target.closest('[data-sale-action]');
  if (!button) {
    return;
  }
  const sale = sales.find((record) => record.transactionNo === button.dataset.transactionNo);
  if (sale && button.dataset.saleAction === 'details') {
    void openSaleDetails(sale);
  }
  if (sale && button.dataset.saleAction === 'payments') {
    void openSalePayments(sale);
  }
  if (sale && ['archive', 'restore'].includes(button.dataset.saleAction)) {
    void updateSaleArchiveStatus(sale, button.dataset.saleAction, button);
  }
});
document.querySelector('#sales-search').addEventListener('input', () => {
  clearTimeout(salesSearchTimer);
  salesSearchTimer = setTimeout(() => {
    salesPage = 1;
    loadSales();
  }, 250);
});
document.querySelector('#sales-previous-page').addEventListener('click', () => {
  if (salesPage > 1) {
    salesPage -= 1;
    loadSales();
  }
});
document.querySelector('#sales-next-page').addEventListener('click', () => {
  salesPage += 1;
  loadSales();
});
salesViewFilter.addEventListener('change', () => {
  salesPage = 1;
  loadSales();
});
document.querySelector('#user-search').addEventListener('input', renderUsers);
document.querySelector('#customer-search').addEventListener('input', () => {
  clearTimeout(customerSearchTimer);
  customerSearchTimer = setTimeout(() => {
    customerPage = 1;
    loadCustomers();
  }, 250);
});
document.querySelector('#product-search').addEventListener('input', () => {
  clearTimeout(productSearchTimer);
  productSearchTimer = setTimeout(() => {
    productPage = 1;
    loadProducts();
  }, 250);
});
document.querySelector('#product-unit-filter').addEventListener('change', () => {
  productPage = 1;
  loadProducts();
});
document.querySelector('#product-status-filter').addEventListener('change', () => {
  productPage = 1;
  loadProducts();
});
productViewFilter.addEventListener('change', () => {
  productPage = 1;
  loadProducts();
});
document.querySelector('#product-previous-page').addEventListener('click', () => {
  if (productPage > 1) {
    productPage -= 1;
    loadProducts();
  }
});
document.querySelector('#product-next-page').addEventListener('click', () => {
  productPage += 1;
  loadProducts();
});
document.querySelector('#department-search').addEventListener('input', () => {
  clearTimeout(departmentSearchTimer);
  departmentSearchTimer = setTimeout(() => {
    departmentPage = 1;
    loadDepartments();
  }, 250);
});
document.querySelector('#department-previous-page').addEventListener('click', () => {
  if (departmentPage > 1) {
    departmentPage -= 1;
    loadDepartments();
  }
});
document.querySelector('#department-next-page').addEventListener('click', () => {
  departmentPage += 1;
  loadDepartments();
});
departmentViewFilter.addEventListener('change', () => {
  departmentPage = 1;
  loadDepartments();
});
document.querySelector('#add-department-button').addEventListener('click', () => openDepartmentEditor());
document.querySelector('#cancel-department-button').addEventListener('click', closeDepartmentEditor);
document.querySelector('#departments-table-body').addEventListener('click', async (event) => {
  const button = event.target.closest('[data-department-action]');
  if (!button) {
    return;
  }
  const department = departments.find((item) => item.code === button.dataset.departmentCode);
  if (!department) {
    return;
  }
  if (button.dataset.departmentAction === 'edit') {
    openDepartmentEditor(department);
    return;
  }
  const restoring = button.dataset.departmentAction === 'restore';
  if ((!restoring && button.dataset.departmentAction !== 'delete') ||
      !window.confirm(`${restoring ? 'Restore' : 'Archive'} ${department.code} - ${department.name}?`)) {
    return;
  }

  try {
    await apiRequest(
      `/api/departments/${encodeURIComponent(department.code)}${restoring ? '/restore' : ''}`,
      {
        method: restoring ? 'POST' : 'DELETE',
        accessToken: readSession()?.accessToken
      }
    );
    departmentPage = 1;
    await loadDepartments();
    if (!departmentsMessage.classList.contains('error')) {
      showMessage(departmentsMessage, 'success', restoring ? 'Department restored.' : 'Department archived.');
    }
  } catch (error) {
    showMessage(departmentsMessage, 'error', error.message);
  }
});
departmentForm.addEventListener('submit', async (event) => {
  event.preventDefault();
  clearMessage(departmentFormMessage);
  const departmentCode = departmentForm.dataset.departmentCode;
  const isEditing = Boolean(departmentCode);
  const formData = new FormData(departmentForm);
  const body = {
    code: formData.get('code').trim().toUpperCase(),
    name: formData.get('name').trim()
  };
  setButtonBusy(saveDepartmentButton, true, isEditing ? 'Saving changes...' : 'Adding department...');

  try {
    await apiRequest(
      isEditing ? `/api/departments/${encodeURIComponent(departmentCode)}` : '/api/departments',
      {
        method: isEditing ? 'PATCH' : 'POST',
        accessToken: readSession()?.accessToken,
        body: isEditing ? { name: body.name } : body
      }
    );
    closeDepartmentEditor();
    departmentPage = 1;
    await loadDepartments();
    if (!departmentsMessage.classList.contains('error')) {
      showMessage(departmentsMessage, 'success', isEditing ? 'Department updated.' : 'Department added.');
    }
  } catch (error) {
    showMessage(departmentFormMessage, 'error', error.message);
  } finally {
    setButtonBusy(saveDepartmentButton, false, isEditing ? 'Save Changes' : 'Add Department');
  }
});
document.querySelector('#job-search').addEventListener('input', () => {
  clearTimeout(jobSearchTimer);
  jobSearchTimer = setTimeout(() => {
    jobPage = 1;
    loadJobs();
  }, 250);
});
document.querySelector('#job-previous-page').addEventListener('click', () => {
  if (jobPage > 1) {
    jobPage -= 1;
    loadJobs();
  }
});
document.querySelector('#job-next-page').addEventListener('click', () => {
  jobPage += 1;
  loadJobs();
});
jobViewFilter.addEventListener('change', () => {
  jobPage = 1;
  loadJobs();
});
document.querySelector('#employee-search').addEventListener('input', () => {
  clearTimeout(employeeSearchTimer);
  employeeSearchTimer = setTimeout(() => {
    employeePage = 1;
    loadEmployees();
  }, 250);
});
employeeStatusFilter.addEventListener('change', () => {
  employeePage = 1;
  loadEmployees();
});
employeeViewFilter.addEventListener('change', () => {
  employeePage = 1;
  loadEmployees();
});
document.querySelector('#employee-previous-page').addEventListener('click', () => {
  if (employeePage > 1) {
    employeePage -= 1;
    loadEmployees();
  }
});
document.querySelector('#employee-next-page').addEventListener('click', () => {
  employeePage += 1;
  loadEmployees();
});
document.querySelector('#add-employee-button').addEventListener('click', () => openEmployeeEditor());
document.querySelector('#cancel-employee-button').addEventListener('click', closeEmployeeEditor);
document.querySelector('#employees-table-body').addEventListener('click', async (event) => {
  const button = event.target.closest('[data-employee-action]');
  if (!button) {
    return;
  }

  const employee = employees.find((item) => item.employeeNo === button.dataset.employeeNo);
  if (!employee) {
    return;
  }
  const action = button.dataset.employeeAction;
  if (action === 'profile') {
    openEmployeeProfile(employee);
    return;
  }
  if (action === 'history') {
    openEmployeeJobHistory(employee);
    return;
  }
  if (action === 'edit') {
    try {
      const result = await apiRequest(`/api/employees/${encodeURIComponent(employee.employeeNo)}`, {
        accessToken: readSession()?.accessToken
      });
      openEmployeeEditor(result.employee);
    } catch (error) {
      showMessage(employeesMessage, 'error', error.message);
    }
    return;
  }

  const restoring = action === 'restore';
  if ((!restoring && action !== 'archive') ||
      !window.confirm(`${restoring ? 'Restore' : 'Archive'} employee ${employee.employeeNo} - ${employee.fullName}?`)) {
    return;
  }

  try {
    await apiRequest(
      `/api/employees/${encodeURIComponent(employee.employeeNo)}${restoring ? '/restore' : ''}`,
      {
        method: restoring ? 'POST' : 'DELETE',
        accessToken: readSession()?.accessToken
      }
    );
    employeePage = 1;
    await loadEmployees();
    if (!employeesMessage.classList.contains('error')) {
      showMessage(employeesMessage, 'success', restoring ? 'Employee restored.' : 'Employee archived.');
    }
  } catch (error) {
    showMessage(employeesMessage, 'error', error.message);
  }
});
document.querySelector('#add-job-button').addEventListener('click', () => openJobEditor());
document.querySelector('#cancel-job-button').addEventListener('click', closeJobEditor);
document.querySelector('#jobs-table-body').addEventListener('click', async (event) => {
  const button = event.target.closest('[data-job-action]');
  if (!button) {
    return;
  }
  const job = jobs.find((item) => item.code === button.dataset.jobCode);
  if (!job) {
    return;
  }
  if (button.dataset.jobAction === 'edit') {
    openJobEditor(job);
    return;
  }
  const restoring = button.dataset.jobAction === 'restore';
  if ((!restoring && button.dataset.jobAction !== 'archive') ||
      !window.confirm(`${restoring ? 'Restore' : 'Archive'} ${job.code} - ${job.description}?`)) {
    return;
  }

  try {
    await apiRequest(
      `/api/jobs/${encodeURIComponent(job.code)}${restoring ? '/restore' : ''}`,
      {
        method: restoring ? 'POST' : 'DELETE',
        accessToken: readSession()?.accessToken
      }
    );
    jobPage = 1;
    await loadJobs();
    if (!jobsMessage.classList.contains('error')) {
      showMessage(jobsMessage, 'success', restoring ? 'Job restored.' : 'Job archived.');
    }
  } catch (error) {
    showMessage(jobsMessage, 'error', error.message);
  }
});
jobForm.addEventListener('submit', async (event) => {
  event.preventDefault();
  clearMessage(jobFormMessage);
  const jobCode = jobForm.dataset.jobCode;
  const isEditing = Boolean(jobCode);
  const formData = new FormData(jobForm);
  const body = {
    code: formData.get('code').trim().toUpperCase(),
    description: formData.get('description').trim()
  };
  setButtonBusy(saveJobButton, true, isEditing ? 'Saving changes...' : 'Adding job...');

  try {
    await apiRequest(
      isEditing ? `/api/jobs/${encodeURIComponent(jobCode)}` : '/api/jobs',
      {
        method: isEditing ? 'PATCH' : 'POST',
        accessToken: readSession()?.accessToken,
        body: isEditing ? { description: body.description } : body
      }
    );
    closeJobEditor();
    jobPage = 1;
    await loadJobs();
    if (!jobsMessage.classList.contains('error')) {
      showMessage(jobsMessage, 'success', isEditing ? 'Job updated.' : 'Job added.');
    }
  } catch (error) {
    showMessage(jobFormMessage, 'error', error.message);
  } finally {
    setButtonBusy(saveJobButton, false, isEditing ? 'Save Changes' : 'Add Job');
  }
});
employeeForm.addEventListener('submit', async (event) => {
  event.preventDefault();
  clearMessage(employeeFormMessage);
  const employeeNo = employeeForm.dataset.employeeNo;
  const isEditing = Boolean(employeeNo);
  const formData = new FormData(employeeForm);
  const body = {
    firstName: formData.get('firstName').trim(),
    lastName: formData.get('lastName').trim(),
    gender: formData.get('gender'),
    birthDate: formData.get('birthDate'),
    hireDate: formData.get('hireDate'),
    separationDate: formData.get('separationDate')
  };
  if (!isEditing) {
    body.employeeNo = formData.get('employeeNo').trim();
  }
  setButtonBusy(saveEmployeeButton, true, isEditing ? 'Saving changes...' : 'Adding employee...');

  try {
    await apiRequest(
      isEditing ? `/api/employees/${encodeURIComponent(employeeNo)}` : '/api/employees',
      {
        method: isEditing ? 'PATCH' : 'POST',
        accessToken: readSession()?.accessToken,
        body
      }
    );
    closeEmployeeEditor();
    employeePage = 1;
    await loadEmployees();
    if (!employeesMessage.classList.contains('error')) {
      showMessage(employeesMessage, 'success', isEditing ? 'Employee updated.' : 'Employee added.');
    }
  } catch (error) {
    showMessage(employeeFormMessage, 'error', error.message);
  } finally {
    setButtonBusy(saveEmployeeButton, false, isEditing ? 'Save Changes' : 'Add Employee');
  }
});
document.querySelector('#add-job-history-button').addEventListener('click', () => openJobHistoryEditor());
document.querySelector('#cancel-job-history-button').addEventListener('click', closeJobHistoryEditor);
document.querySelector('#close-employee-job-history-button').addEventListener('click', () => {
  employeeJobHistoryDialog.close();
});
employeeJobHistoryDialog.addEventListener('close', () => {
  employeeJobHistoryRequestId += 1;
  selectedHistoryEmployee = null;
  employeeJobHistory = [];
  employeeJobHistoryJobs = [];
  employeeJobHistoryDepartments = [];
  closeJobHistoryEditor();
  document.querySelector('#employee-job-history-count').textContent = '';
  document.querySelector('#employee-job-history-table-body').replaceChildren();
  clearMessage(employeeJobHistoryMessage);
});
document.querySelector('#close-employee-profile-button').addEventListener('click', () => {
  employeeProfileDialog.close();
});
employeeProfileDialog.addEventListener('close', () => {
  employeeProfileRequestId += 1;
  document.querySelector('#employee-profile-job-timeline').replaceChildren();
  document.querySelector('#employee-profile-timeline-count').textContent = '';
  clearMessage(employeeProfileMessage);
});
jobHistoryForm.addEventListener('submit', async (event) => {
  event.preventDefault();
  clearMessage(jobHistoryFormMessage);
  if (!selectedHistoryEmployee) {
    showMessage(jobHistoryFormMessage, 'error', 'Select an employee before editing job history.');
    return;
  }

  const formData = new FormData(jobHistoryForm);
  const originalJobCode = jobHistoryForm.dataset.jobCode;
  const originalEffectiveDate = jobHistoryForm.dataset.effectiveDate;
  const isEditing = Boolean(originalJobCode && originalEffectiveDate);
  const body = {
    jobCode: formData.get('jobCode'),
    effectiveDate: formData.get('effectiveDate'),
    departmentCode: formData.get('departmentCode') || null,
    salary: Number(formData.get('salary'))
  };
  const employeePath = `/api/employees/${encodeURIComponent(selectedHistoryEmployee.employeeNo)}/job-history`;
  const endpoint = isEditing
    ? `${employeePath}/${encodeURIComponent(originalJobCode)}/${encodeURIComponent(originalEffectiveDate)}`
    : employeePath;
  setButtonBusy(saveJobHistoryButton, true, isEditing ? 'Saving changes...' : 'Adding record...');

  try {
    await apiRequest(endpoint, {
      method: isEditing ? 'PATCH' : 'POST',
      accessToken: readSession()?.accessToken,
      body
    });
    closeJobHistoryEditor();
    const loaded = await loadEmployeeJobHistory();
    if (loaded) {
      showMessage(employeeJobHistoryMessage, 'success', isEditing ? 'Job history updated.' : 'Job history added.');
    }
  } catch (error) {
    showMessage(jobHistoryFormMessage, 'error', error.message);
  } finally {
    setButtonBusy(saveJobHistoryButton, false, isEditing ? 'Save Changes' : 'Add Record');
  }
});
document.querySelector('#employee-job-history-table-body').addEventListener('click', async (event) => {
  const button = event.target.closest('[data-job-history-action]');
  if (!button || !selectedHistoryEmployee) {
    return;
  }

  const record = employeeJobHistory.find((item) =>
    item.jobCode === button.dataset.jobCode && item.effectiveDate === button.dataset.effectiveDate
  );
  if (!record) {
    return;
  }
  if (button.dataset.jobHistoryAction === 'edit') {
    openJobHistoryEditor(record);
    return;
  }
  if (button.dataset.jobHistoryAction !== 'delete' ||
      !window.confirm(`Delete the ${record.jobCode} record effective ${record.effectiveDate}? It will be retained for audit.`)) {
    return;
  }

  try {
    await apiRequest(
      `/api/employees/${encodeURIComponent(selectedHistoryEmployee.employeeNo)}/job-history/${encodeURIComponent(record.jobCode)}/${encodeURIComponent(record.effectiveDate)}`,
      { method: 'DELETE', accessToken: readSession()?.accessToken }
    );
    if (await loadEmployeeJobHistory()) {
      showMessage(employeeJobHistoryMessage, 'success', 'Job history deleted.');
    }
  } catch (error) {
    showMessage(employeeJobHistoryMessage, 'error', error.message);
  }
});
document.querySelector('#add-product-button').addEventListener('click', () => openProductEditor());
document.querySelector('#cancel-product-button').addEventListener('click', closeProductEditor);
document.querySelector('#add-price-button').addEventListener('click', () => openPriceEditor());
document.querySelector('#cancel-price-editor-button').addEventListener('click', closePriceEditor);
document.querySelector('#close-price-history-button').addEventListener('click', () => priceHistoryDialog.close());
priceHistoryDialog.addEventListener('close', () => {
  priceHistoryRequestId += 1;
  selectedPriceProduct = null;
  priceHistory = [];
  closePriceEditor();
  document.querySelector('#price-history-count').textContent = '';
  document.querySelector('#add-price-button').hidden = true;
  document.querySelector('#price-history-table-body').replaceChildren();
  clearMessage(priceHistoryMessage);
});
priceEditorForm.addEventListener('submit', async (event) => {
  event.preventDefault();
  clearMessage(priceFormMessage);
  if (!selectedPriceProduct) {
    showMessage(priceFormMessage, 'error', 'Select a product before editing its price history.');
    return;
  }

  const formData = new FormData(priceEditorForm);
  const originalDate = priceEditorForm.dataset.effectiveDate;
  const isEditing = Boolean(originalDate);
  const body = {
    effectiveDate: formData.get('effectiveDate'),
    unitPrice: Number(formData.get('unitPrice'))
  };
  const productCode = encodeURIComponent(selectedPriceProduct.code);
  setButtonBusy(savePriceButton, true, isEditing ? 'Saving changes...' : 'Adding price...');

  try {
    await apiRequest(
      isEditing
        ? `/api/products/${productCode}/prices/${encodeURIComponent(originalDate)}`
        : `/api/products/${productCode}/prices`,
      {
        method: isEditing ? 'PATCH' : 'POST',
        accessToken: readSession()?.accessToken,
        body
      }
    );

    closePriceEditor();
    const loaded = await loadPriceHistory();
    if (loaded) {
      showMessage(priceHistoryMessage, 'success', isEditing ? 'Price updated.' : 'Price added.');
    }
  } catch (error) {
    showMessage(priceFormMessage, 'error', error.message);
  } finally {
    setButtonBusy(savePriceButton, false, isEditing ? 'Save Changes' : 'Add Price');
  }
});
document.querySelector('#price-history-table-body').addEventListener('click', async (event) => {
  const button = event.target.closest('[data-price-action]');
  if (!button || !selectedPriceProduct) {
    return;
  }
  const price = priceHistory.find((item) => item.effectiveDate === button.dataset.effectiveDate);
  if (!price) {
    return;
  }
  if (button.dataset.priceAction === 'edit') {
    openPriceEditor(price);
    return;
  }
  if (button.dataset.priceAction !== 'delete' ||
      !window.confirm(`Delete the price effective ${price.effectiveDate} for ${selectedPriceProduct.code}? The record will be retained for audit.`)) {
    return;
  }

  try {
    await apiRequest(
      `/api/products/${encodeURIComponent(selectedPriceProduct.code)}/prices/${encodeURIComponent(price.effectiveDate)}`,
      { method: 'DELETE', accessToken: readSession()?.accessToken }
    );
    const loaded = await loadPriceHistory();
    if (loaded) {
      showMessage(priceHistoryMessage, 'success', 'Price deleted.');
    }
  } catch (error) {
    showMessage(priceHistoryMessage, 'error', error.message);
  }
});
document.querySelector('#products-table-body').addEventListener('click', async (event) => {
  const button = event.target.closest('[data-product-action]');
  if (!button) {
    return;
  }
  const product = products.find((item) => item.code === button.dataset.productCode);
  if (!product) {
    return;
  }
  if (button.dataset.productAction === 'prices') {
    openPriceHistory(product);
    return;
  }
  if (button.dataset.productAction === 'edit') {
    openProductEditor(product);
    return;
  }

  const restoring = button.dataset.productAction === 'restore';
  if (!restoring && !window.confirm(`Archive ${product.code}? You can restore it later.`)) {
    return;
  }

  try {
    await apiRequest(
      `/api/products/${encodeURIComponent(product.code)}${restoring ? '/restore' : ''}`,
      {
        method: restoring ? 'POST' : 'DELETE',
        accessToken: readSession()?.accessToken
      }
    );
    productPage = 1;
    await loadProducts();
    if (!productsMessage.classList.contains('error')) {
      showMessage(productsMessage, 'success', restoring ? 'Product restored.' : 'Product archived.');
    }
  } catch (error) {
    showMessage(productsMessage, 'error', error.message);
  }
});
document.querySelector('#customer-status-filter').addEventListener('change', () => {
  customerPage = 1;
  loadCustomers();
});
customerViewFilter.addEventListener('change', () => {
  customerPage = 1;
  loadCustomers();
});
document.querySelector('#customer-previous-page').addEventListener('click', () => {
  if (customerPage > 1) {
    customerPage -= 1;
    loadCustomers();
  }
});
document.querySelector('#customer-next-page').addEventListener('click', () => {
  customerPage += 1;
  loadCustomers();
});
document.querySelector('#add-customer-button').addEventListener('click', () => openCustomerEditor());
document.querySelector('#cancel-customer-button').addEventListener('click', closeCustomerEditor);
document.querySelector('#customers-table-body').addEventListener('click', async (event) => {
  const button = event.target.closest('[data-customer-action]');
  if (!button) {
    return;
  }
  const customer = customers.find((item) => item.id === button.dataset.customerId);
  if (!customer) {
    return;
  }
  if (button.dataset.customerAction === 'edit') {
    openCustomerEditor(customer);
    return;
  }

  const restoring = button.dataset.customerAction === 'restore';
  if (!restoring && !window.confirm(`Archive ${customer.fullName}? You can restore it later.`)) {
    return;
  }

  try {
    await apiRequest(
      `/api/customers/${encodeURIComponent(customer.id)}${restoring ? '/restore' : ''}`,
      {
        method: restoring ? 'POST' : 'DELETE',
        accessToken: readSession()?.accessToken
      }
    );
    customerPage = 1;
    await loadCustomers();
    if (!customersMessage.classList.contains('error')) {
      showMessage(customersMessage, 'success', restoring ? 'Customer restored.' : 'Customer archived.');
    }
  } catch (error) {
    showMessage(customersMessage, 'error', error.message);
  }
});

buildRightsMatrix();
document.querySelector('#rights-all-button').addEventListener('click', () => setAllRights(true));
document.querySelector('#rights-none-button').addEventListener('click', () => setAllRights(false));
document.querySelector('#rights-table-body').addEventListener('change', (event) => {
  const input = event.target;
  if (input.matches('[data-module-toggle]')) {
    const moduleId = input.dataset.moduleToggle;
    document.querySelectorAll(`[data-module="${moduleId}"]`).forEach((action) => {
      action.checked = input.checked;
    });
    if (moduleId === 'hr') {
      syncReportsModuleView();
      updateModuleToggle('reports');
    }
  } else if (input.matches('[data-module-action]')) {
    const { module: moduleId, moduleAction } = input.dataset;
    if (moduleId === 'reports' && moduleAction === 'view' && !input.checked) {
      reportPermissionActions.forEach((action) => {
        document.querySelector(`[data-module="reports"][data-module-action="${action}"]`).checked = false;
      });
    } else if (
      (moduleId === 'reports' && reportPermissionActions.includes(moduleAction)) ||
      (moduleId === 'hr' && moduleAction === 'view_job_history')
    ) {
      syncReportsModuleView();
    }
    updateModuleToggle(moduleId);
    if (moduleId === 'hr' && moduleAction === 'view_job_history') {
      updateModuleToggle('reports');
    }
  }
});

document.querySelector('#users-table-body').addEventListener('click', async (event) => {
  const button = event.target.closest('[data-user-action]');
  if (!button) {
    return;
  }

  const user = users.find((item) => item.id === button.dataset.userId);
  if (!user) {
    showMessage(usersMessage, 'error', 'That user is no longer available. Reload the user list and try again.');
    return;
  }

  if (button.dataset.userAction === 'edit') {
    openUserEditor(user);
    return;
  }

  if (button.dataset.userAction === 'rights') {
    openRightsDialog(user);
    return;
  }

  if (button.dataset.userAction === 'approve') {
    button.disabled = true;
    clearMessage(usersMessage);
    try {
      const result = await apiRequest(`/api/admin/users/${encodeURIComponent(user.id)}/approve`, {
        method: 'PATCH',
        accessToken: readSession()?.accessToken,
        body: {}
      });
      await loadUsers();
      showMessage(usersMessage, result.emailNotificationSent ? 'success' : 'error', result.message);
    } catch (error) {
      showMessage(usersMessage, 'error', error.message);
      button.disabled = false;
    }
    return;
  }

  const shouldBlock = user.status !== 'blocked';
  const action = shouldBlock ? 'block' : 'unblock';
  if (!window.confirm(`Are you sure you want to ${action} ${user.fullName || user.email}?`)) {
    return;
  }

  button.disabled = true;
  clearMessage(usersMessage);
  try {
    await apiRequest(`/api/admin/users/${encodeURIComponent(user.id)}/block`, {
      method: 'PATCH',
      accessToken: readSession()?.accessToken,
      body: { blocked: shouldBlock }
    });
    await loadUsers();
    showMessage(usersMessage, 'success', `User ${shouldBlock ? 'blocked' : 'unblocked'} successfully.`);
  } catch (error) {
    showMessage(usersMessage, 'error', error.message);
    button.disabled = false;
  }
});

rightsForm.addEventListener('submit', async (event) => {
  event.preventDefault();
  const targetId = rightsForm.dataset.userId;
  const target = users.find((user) => user.id === targetId);
  if (!target) {
    showMessage(rightsMessage, 'error', 'That user is no longer available. Reload the user list and try again.');
    return;
  }
  const permissions = readRightsMatrix();
  clearMessage(rightsMessage);
  const saveButton = document.querySelector('#save-rights-button');
  setButtonBusy(saveButton, true, 'Saving rights...');
  try {
    await apiRequest(`/api/admin/users/${encodeURIComponent(target.id)}/rights`, {
      method: 'PATCH',
      accessToken: readSession()?.accessToken,
      body: { permissions }
    });
    rightsDialog.close();
    await loadUsers();
    showMessage(usersMessage, 'success', `Module rights for ${target.fullName || target.email} were saved.`);
  } catch (error) {
    showMessage(rightsMessage, 'error', error.message);
  } finally {
    setButtonBusy(saveButton, false, 'Save rights');
  }
});

userForm.addEventListener('submit', async (event) => {
  event.preventDefault();
  clearMessage(userFormMessage);
  setButtonBusy(saveUserButton, true, userForm.dataset.userId ? 'Saving changes...' : 'Adding user...');

  const formData = new FormData(userForm);
  const userId = userForm.dataset.userId;
  const body = {
    fullName: formData.get('fullName').trim(),
    email: formData.get('email').trim()
  };
  const selectedRole = formData.get('role');
  const shouldChangeRole = Boolean(
    userId &&
    currentUser?.role === 'Superadmin' &&
    selectedRole !== userForm.dataset.originalRole
  );
  if (!userId) {
    body.password = formData.get('password');
    if (currentUser?.role === 'Superadmin') {
      body.role = selectedRole;
    }
  }

  try {
    let result;
    if (userId) {
      const accessToken = readSession()?.accessToken;
      result = await apiRequest(`/api/admin/users/${encodeURIComponent(userId)}`, {
        method: 'PATCH',
        accessToken,
        body
      });
      if (shouldChangeRole) {
        await apiRequest(`/api/admin/users/${encodeURIComponent(userId)}/role`, {
          method: 'PATCH',
          accessToken,
          body: { role: selectedRole }
        });
      }
    } else {
      result = await apiRequest('/api/admin/users', {
        method: 'POST',
        accessToken: readSession()?.accessToken,
        body
      });
    }
    closeUserEditor();
    await loadUsers();
    showMessage(usersMessage, 'success', userId
      ? shouldChangeRole
        ? 'User details and role updated successfully.'
        : 'User details updated successfully.'
      : `${result.user.fullName || result.user.email} was added successfully.`);
  } catch (error) {
    showMessage(userFormMessage, 'error', error.message);
  } finally {
    setButtonBusy(saveUserButton, false, userId ? 'Save Changes' : 'Add User');
  }
});

resetRequestForm.addEventListener('submit', async (event) => {
  event.preventDefault();
  clearMessage(resetRequestMessage);
  setButtonBusy(resetRequestButton, true, 'Sending OTP...');

  try {
    const result = await apiRequest('/api/auth/password-reset/request', {
      method: 'POST',
      body: { email: resetRequestForm.elements.email.value.trim() }
    });
    pendingResetEmail = resetRequestForm.elements.email.value.trim();
    resetRequestForm.hidden = true;
    resetPasswordForm.hidden = false;
    resetPasswordForm.elements.otp.focus();
    startOtpCooldown(result.resendAfterSeconds || 60);
    showMessage(resetPasswordMessage, 'success', result.message);
  } catch (error) {
    showMessage(resetRequestMessage, 'error', error.message);
  } finally {
    setButtonBusy(resetRequestButton, false, 'Send OTP Code');
  }
});

resendOtpButton.addEventListener('click', async () => {
  if (!pendingResetEmail) {
    showResetPanel();
    resetRequestForm.hidden = false;
    resetPasswordForm.hidden = true;
    return;
  }

  resendOtpButton.disabled = true;
  clearMessage(resetPasswordMessage);
  try {
    const result = await apiRequest('/api/auth/password-reset/request', {
      method: 'POST',
      body: { email: pendingResetEmail }
    });
    resetPasswordForm.elements.otp.value = '';
    showMessage(resetPasswordMessage, 'success', result.message);
    startOtpCooldown(result.resendAfterSeconds || 60);
  } catch (error) {
    showMessage(resetPasswordMessage, 'error', error.message);
    if (error.status === 429) {
      startOtpCooldown(error.retryAfterSeconds || 60);
    } else {
      resendOtpButton.disabled = false;
      resendOtpButton.textContent = 'Resend OTP';
    }
  }
});

resetPasswordForm.addEventListener('submit', async (event) => {
  event.preventDefault();
  clearMessage(resetPasswordMessage);

  const password = resetPasswordForm.elements.password.value;
  const confirmPassword = resetPasswordForm.elements.confirmPassword.value;
  if (password !== confirmPassword) {
    showMessage(resetPasswordMessage, 'error', 'Your passwords do not match.');
    document.querySelector('#confirm-new-password').focus();
    return;
  }

  if (!pendingResetEmail) {
    showMessage(resetPasswordMessage, 'error', 'Request a password reset code first.');
    return;
  }

  setButtonBusy(resetPasswordButton, true, 'Updating password...');
  try {
    const result = await apiRequest('/api/auth/password-reset/verify', {
      method: 'POST',
      body: {
        email: pendingResetEmail,
        otp: resetPasswordForm.elements.otp.value.trim(),
        password,
        confirmPassword
      }
    });
    clearOtpCooldown();
    pendingResetEmail = '';
    resetPasswordForm.reset();
    showLoginPanel();
    resetRequestForm.reset();
    showMessage(loginMessage, 'success', result.message);
  } catch (error) {
    showMessage(resetPasswordMessage, 'error', error.message);
  } finally {
    setButtonBusy(resetPasswordButton, false, 'Verify & Update Password');
  }
});

registerForm.addEventListener('submit', async (event) => {
  event.preventDefault();
  clearMessage(registerMessage);

  const formData = new FormData(registerForm);
  const password = formData.get('password');
  const confirmPassword = formData.get('confirmPassword');

  if (password !== confirmPassword) {
    showMessage(registerMessage, 'error', 'Your passwords do not match.');
    document.querySelector('#confirm-password').focus();
    return;
  }

  setButtonBusy(registerButton, true, 'Creating account...');

  try {
    const result = await apiRequest('/api/register', {
      method: 'POST',
      body: {
        fullName: formData.get('fullName').trim(),
        email: formData.get('email').trim(),
        password
      }
    });

    registerForm.reset();
    resetPasswordToggles(registerForm);
    showMessage(
      registerMessage,
      'success',
      result.message
    );
  } catch (error) {
    showMessage(registerMessage, 'error', error.message);
  } finally {
    setButtonBusy(registerButton, false, 'Create account');
  }
});

logoutButton.addEventListener('click', async () => {
  const session = readSession();
  logoutButton.disabled = true;
  logoutButton.textContent = 'Logging out...';
  clearMessage(sessionMessage);
  clearSession();
  showAuthForms();

  try {
    if (session?.accessToken && session?.refreshToken) {
      await sendApiRequest('/api/auth/logout', {
        method: 'POST',
        accessToken: session.accessToken,
        body: { refreshToken: session.refreshToken }
      });
    }
    showMessage(loginMessage, 'success', 'You have been logged out.');
  } catch (error) {
    showMessage(
      loginMessage,
      error.status === 401 || error.status === 403 ? 'success' : 'error',
      error.status === 401 || error.status === 403
        ? 'You have been logged out. Your server session was already expired.'
        : 'You have been logged out of this browser, but the server could not be reached to revoke the session.'
    );
  } finally {
    logoutButton.disabled = false;
    logoutButton.textContent = 'Log out';
  }
});

async function restoreSession() {
  const session = readSession();
  if (!session?.accessToken) {
    clearSession();
    return;
  }

  try {
    const result = await apiRequest('/api/auth/session', {
      accessToken: session.accessToken
    });
    showSignedIn(result.user);
  } catch (error) {
    if (error.status === 401 && session.refreshToken) {
      try {
        const refreshed = await refreshStoredSession();
        const result = await apiRequest('/api/auth/session', {
          accessToken: refreshed.accessToken
        });
        showSignedIn(result.user);
        return;
      } catch (refreshError) {
        if (refreshError.status === 401 || refreshError.status === 403) {
          endSession(refreshError.status === 403
            ? refreshError.message
            : 'Your session expired. Please sign in again.');
        } else {
          showAuthForms();
          showMessage(loginMessage, 'error', refreshError.message);
        }
        return;
      }
    }

    if (error.status === 401 || error.status === 403) {
      endSession(error.message);
    } else {
      showAuthForms();
      showMessage(loginMessage, 'error', error.message);
    }
  }
}

async function apiRequest(path, options = {}) {
  try {
    return await sendApiRequest(path, options);
  } catch (error) {
    if (error.status !== 401 || !options.accessToken ||
        path === '/api/auth/session' || path === '/api/auth/refresh') {
      throw error;
    }

    const refreshed = await refreshStoredSession();
    const retryOptions = {
      ...options,
      accessToken: refreshed.accessToken
    };
    if (path === '/api/auth/logout' && options.body) {
      retryOptions.body = { ...options.body, refreshToken: refreshed.refreshToken };
    }
    return sendApiRequest(path, retryOptions);
  }
}

async function refreshStoredSession() {
  if (!sessionRefreshPromise) {
    const session = readSession();
    if (!session?.refreshToken) {
      endSession('Your session expired. Please sign in again.');
      const error = new Error('Your session expired. Please sign in again.');
      error.status = 401;
      throw error;
    }

    sessionRefreshPromise = sendApiRequest('/api/auth/refresh', {
      method: 'POST',
      body: { refreshToken: session.refreshToken }
    })
      .then((result) => {
        saveSession(result.session);
        return result.session;
      })
      .catch((error) => {
        if (error.status === 401 || error.status === 403) {
          endSession(error.status === 403
            ? error.message
            : 'Your session expired. Please sign in again.');
        }
        throw error;
      })
      .finally(() => {
        sessionRefreshPromise = null;
      });
  }

  return sessionRefreshPromise;
}

async function sendApiRequest(path, { method = 'GET', body, accessToken } = {}) {
  const headers = { Accept: 'application/json' };
  if (body !== undefined) {
    headers['Content-Type'] = 'application/json';
  }
  if (accessToken) {
    headers.Authorization = `Bearer ${accessToken}`;
  }

  let response;
  try {
    response = await fetch(`${apiBaseUrl}${path}`, {
      method,
      headers,
      body: body === undefined ? undefined : JSON.stringify(body)
    });
  } catch {
    if (isLocalPreview) {
      throw new Error(`Cannot reach the backend at ${apiBaseUrl}. Start it from the Backend folder with "npm start", then open ${apiBaseUrl}.`);
    }
    throw new Error('Cannot reach the server. Please try again later.');
  }

  const contentType = response.headers.get('content-type') || '';
  const responseText = await response.text();
  let result = null;

  if (contentType.includes('application/json') && responseText) {
    try {
      result = JSON.parse(responseText);
    } catch {
      throw new Error(`The server returned an invalid response (HTTP ${response.status}).`);
    }
  }

  if (!response.ok) {
    const error = new Error(result?.message || `Request failed (HTTP ${response.status}).`);
    error.status = response.status;
    throw error;
  }
  if (!result) {
    throw new Error(`The server returned an unexpected response (HTTP ${response.status}).`);
  }

  return result;
}

function showSignedIn(user) {
  authGrid.hidden = true;
  appPanel.hidden = false;
  document.querySelector('.page-shell').classList.add('signed-in');
  currentUser = user;
  document.querySelector('#session-title').textContent = user.fullName || user.email || 'member';
  document.querySelector('#session-email').textContent = user.email || '';
  document.querySelector('#settings-name').textContent = user.fullName || 'Account';
  document.querySelector('#settings-email').textContent = user.email || '';
  document.querySelector('#settings-role').textContent = user.role || 'User';
  document.querySelector('#sidebar-name').textContent = user.fullName || user.email || 'member';
  document.querySelector('#sidebar-role').textContent = user.role || 'User';
  const isAdministrator = ['Admin', 'Superadmin'].includes(user.role);
  document.querySelector('#users-nav-button').hidden = !isAdministrator;
  document.querySelector('#audit-log-nav-button').hidden = user.role !== 'Superadmin';
  document.querySelectorAll('.module-nav').forEach((button) => {
    button.hidden = !hasModuleRight(user, button.dataset.appView, 'view');
  });
  reportRequestId += 1;
  renderReportCards(user);
  clearReportOutput();
  renderModuleTiles(user);
  showAppView('dashboard');
  clearMessage(sessionMessage);
}

function showAuthForms() {
  appPanel.hidden = true;
  authGrid.hidden = false;
  document.querySelector('.page-shell').classList.remove('signed-in');
  currentUser = null;
  users = [];
  auditLogPage = 1;
  auditLogRequestId += 1;
  document.querySelector('#audit-log-table-body').replaceChildren();
  document.querySelector('#audit-log-count').textContent = '';
  document.querySelector('#empty-audit-log').hidden = true;
  document.querySelector('#audit-log-pagination').hidden = true;
  clearMessage(auditLogMessage);
  clearTimeout(customerSearchTimer);
  customers = [];
  customerPage = 1;
  customerViewFilter.value = 'active';
  customerRequestId += 1;
  document.querySelector('#customers-table-body').replaceChildren();
  document.querySelector('#customer-count').textContent = '';
  clearTimeout(productSearchTimer);
  products = [];
  productPage = 1;
  productViewFilter.value = 'active';
  productRequestId += 1;
  document.querySelector('#products-table-body').replaceChildren();
  document.querySelector('#product-count').textContent = '';
  clearTimeout(salesSearchTimer);
  sales = [];
  salesPage = 1;
  salesRequestId += 1;
  document.querySelector('#sales-table-body').replaceChildren();
  document.querySelector('#sales-count').textContent = '';
  closeSaleEditor();
  clearTimeout(departmentSearchTimer);
  departments = [];
  departmentPage = 1;
  departmentRequestId += 1;
  departmentViewFilter.value = 'active';
  document.querySelector('#departments-table-body').replaceChildren();
  document.querySelector('#department-count').textContent = '';
  closeDepartmentEditor();
  clearTimeout(jobSearchTimer);
  jobs = [];
  jobPage = 1;
  jobRequestId += 1;
  jobViewFilter.value = 'active';
  document.querySelector('#jobs-table-body').replaceChildren();
  document.querySelector('#job-count').textContent = '';
  closeJobEditor();
  closeEmployeeEditor();
  if (employeeJobHistoryDialog.open) {
    employeeJobHistoryDialog.close();
  }
  if (employeeProfileDialog.open) {
    employeeProfileDialog.close();
  }
  clearTimeout(employeeSearchTimer);
  employees = [];
  employeePage = 1;
  employeeRequestId += 1;
  employeeStatusFilter.value = 'all';
  employeeViewFilter.value = 'active';
  document.querySelector('#employees-table-body').replaceChildren();
  document.querySelector('#employee-count').textContent = '';
  reportRequestId += 1;
  document.querySelector('#report-cards').replaceChildren();
  clearReportOutput();
  closeUserEditor();
}

function endSession(message) {
  clearSession();
  showAuthForms();
  showMessage(loginMessage, 'error', message);
}

async function setAppView(viewName) {
  const session = readSession();
  if (!session?.accessToken) {
    endSession('Your session expired. Please sign in again.');
    return;
  }
  try {
    await apiRequest(`/api/modules/${encodeURIComponent(viewName)}`, {
      accessToken: session.accessToken
    });
  } catch (error) {
    showMessage(sessionMessage, 'error', error.message);
    return;
  }

  showAppView(viewName);

  if (viewName === 'users') {
    loadUsers();
  }
  if (viewName === 'audit-log') {
    auditLogPage = 1;
    loadAuditLog();
  }
  if (viewName === 'customer') {
    customerPage = 1;
    loadCustomers();
  }
  if (viewName === 'product') {
    productPage = 1;
    loadProducts();
  }
  if (viewName === 'sales') {
    salesPage = 1;
    loadSales();
  }
  if (viewName === 'hr') {
    departmentPage = 1;
    loadDepartments();
    jobPage = 1;
    loadJobs();
    employeePage = 1;
    loadEmployees();
  }
}

function showAppView(viewName) {
  document.querySelectorAll('.app-view').forEach((view) => {
    view.hidden = view.id !== `${viewName}-view`;
  });
  document.querySelectorAll('.app-nav [data-app-view]').forEach((button) => {
    button.classList.toggle('active', button.dataset.appView === viewName);
  });
  clearMessage(sessionMessage);

}

function renderModuleTiles(user) {
  const modules = [
    { id: 'dashboard', title: 'Dashboard', description: 'Community overview and your workspace.' },
    ...moduleDefinitions.filter((module) => hasModuleRight(user, module.id, 'view')),
    ...(['Admin', 'Superadmin'].includes(user.role)
      ? [{ id: 'users', title: 'User Management', description: 'Manage community accounts.' }]
      : []),
    ...(user.role === 'Superadmin'
      ? [{ id: 'audit-log', title: 'Audit Log', description: 'Review administrative and account activity.' }]
      : []),
    { id: 'settings', title: 'Settings', description: 'View your account details.' }
  ];
  const container = document.querySelector('#module-tiles');
  container.replaceChildren();

  modules.forEach((module) => {
    const tile = document.createElement('button');
    tile.type = 'button';
    tile.className = 'module-tile';
    tile.dataset.appView = module.id;
    const title = document.createElement('strong');
    title.textContent = module.title;
    const description = document.createElement('span');
    description.textContent = module.description;
    tile.append(title, description);
    container.append(tile);
  });
}

async function loadUsers() {
  clearMessage(usersMessage);
  document.querySelector('#user-count').textContent = 'Loading...';
  try {
    const result = await apiRequest('/api/admin/users', {
      accessToken: readSession()?.accessToken
    });
    users = result.users;
    renderUsers();
  } catch (error) {
    document.querySelector('#user-count').textContent = '';
    showMessage(usersMessage, 'error', error.message);
  }
}

async function loadAuditLog() {
  const requestId = ++auditLogRequestId;
  clearMessage(auditLogMessage);
  document.querySelector('#audit-log-count').textContent = 'Loading...';
  document.querySelector('#audit-log-table-body').replaceChildren();
  document.querySelector('#empty-audit-log').hidden = true;
  document.querySelector('#audit-log-pagination').hidden = true;

  const params = new URLSearchParams({ page: String(auditLogPage) });
  try {
    const result = await apiRequest(`/api/admin/audit-log?${params}`, {
      accessToken: readSession()?.accessToken
    });
    if (requestId !== auditLogRequestId) {
      return;
    }
    if (!Array.isArray(result.entries) || !Number.isInteger(result.total) ||
        !Number.isInteger(result.page) || !Number.isInteger(result.pageSize)) {
      throw new Error('The server returned an invalid audit log response.');
    }
    renderAuditLog(result);
  } catch (error) {
    if (requestId !== auditLogRequestId) {
      return;
    }
    document.querySelector('#audit-log-count').textContent = '';
    document.querySelector('#audit-log-table-body').replaceChildren();
    document.querySelector('#empty-audit-log').hidden = true;
    showMessage(auditLogMessage, 'error', error.message);
  }
}

function renderAuditLog({ entries, total, page, pageSize }) {
  const tableBody = document.querySelector('#audit-log-table-body');
  tableBody.replaceChildren();

  entries.forEach((entry) => {
    const row = document.createElement('tr');
    const createdAt = new Date(entry.created_at);
    appendTextCell(row, Number.isNaN(createdAt.getTime()) ? entry.created_at : createdAt.toLocaleString());
    appendTextCell(row, entry.actor_email);
    appendTextCell(row, String(entry.event_type || '').replace(/_/g, ' '));
    appendTextCell(row, entry.target_email);

    const statusCell = document.createElement('td');
    const statusBadge = document.createElement('span');
    const status = ['pending', 'succeeded', 'failed'].includes(entry.status) ? entry.status : 'unknown';
    statusBadge.className = `user-status audit-log-status ${status}`;
    statusBadge.textContent = status;
    statusCell.append(statusBadge);
    row.append(statusCell);

    const changesCell = document.createElement('td');
    const details = document.createElement('details');
    details.className = 'audit-log-details';
    const summary = document.createElement('summary');
    summary.textContent = 'View details';
    details.append(summary);

    for (const [label, state] of [
      ['Before', entry.before_state],
      ['After', entry.after_state]
    ]) {
      const stateLabel = document.createElement('strong');
      stateLabel.textContent = label;
      const stateContent = document.createElement('pre');
      stateContent.textContent = JSON.stringify(state, null, 2);
      details.append(stateLabel, stateContent);
    }

    changesCell.append(details);
    row.append(changesCell);
    tableBody.append(row);
  });

  document.querySelector('#audit-log-count').textContent = `${total.toLocaleString()} audit entries`;
  document.querySelector('#empty-audit-log').hidden = entries.length > 0;
  const totalPages = Math.max(1, Math.ceil(total / pageSize));
  const pagination = document.querySelector('#audit-log-pagination');
  pagination.hidden = totalPages <= 1;
  document.querySelector('#audit-log-page-label').textContent = `Page ${page} of ${totalPages}`;
  document.querySelector('#audit-log-previous-button').disabled = page <= 1;
  document.querySelector('#audit-log-next-button').disabled = page >= totalPages;
}

async function loadDepartments() {
  const requestId = ++departmentRequestId;
  clearMessage(departmentsMessage);
  document.querySelector('#department-count').textContent = 'Loading...';
  const params = new URLSearchParams({
    page: String(departmentPage),
    search: document.querySelector('#department-search').value.trim(),
    deleted: String(departmentViewFilter.value === 'deleted')
  });

  try {
    const result = await apiRequest(`/api/departments?${params}`, {
      accessToken: readSession()?.accessToken
    });
    if (requestId !== departmentRequestId) {
      return;
    }
    departments = result.departments;
    renderDepartments(result.total);
  } catch (error) {
    if (requestId !== departmentRequestId) {
      return;
    }
    departments = [];
    renderDepartments(0);
    showMessage(departmentsMessage, 'error', error.message);
  }
}

async function loadJobs() {
  const requestId = ++jobRequestId;
  clearMessage(jobsMessage);
  document.querySelector('#job-count').textContent = 'Loading...';
  const params = new URLSearchParams({
    page: String(jobPage),
    search: document.querySelector('#job-search').value.trim(),
    deleted: String(jobViewFilter.value === 'deleted')
  });

  try {
    const result = await apiRequest(`/api/jobs?${params}`, {
      accessToken: readSession()?.accessToken
    });
    if (requestId !== jobRequestId) {
      return;
    }
    jobs = result.jobs;
    renderJobs(result.total);
  } catch (error) {
    if (requestId !== jobRequestId) {
      return;
    }
    jobs = [];
    renderJobs(0);
    showMessage(jobsMessage, 'error', error.message);
  }
}

async function loadEmployees() {
  const requestId = ++employeeRequestId;
  clearMessage(employeesMessage);
  document.querySelector('#employee-count').textContent = 'Loading...';
  const params = new URLSearchParams({
    page: String(employeePage),
    search: document.querySelector('#employee-search').value.trim(),
    status: employeeStatusFilter.value,
    deleted: String(employeeViewFilter.value === 'deleted')
  });

  try {
    const result = await apiRequest(`/api/employees?${params}`, {
      accessToken: readSession()?.accessToken
    });
    if (requestId !== employeeRequestId) {
      return;
    }
    employees = result.employees;
    renderEmployees(result.total);
  } catch (error) {
    if (requestId !== employeeRequestId) {
      return;
    }
    employees = [];
    renderEmployees(0);
    showMessage(employeesMessage, 'error', error.message);
  }
}

async function loadCustomers() {
  const requestId = ++customerRequestId;
  clearMessage(customersMessage);
  document.querySelector('#customer-count').textContent = 'Loading...';

  const params = new URLSearchParams({
    page: String(customerPage),
    search: document.querySelector('#customer-search').value.trim(),
    status: document.querySelector('#customer-status-filter').value,
    deleted: String(customerViewFilter.value === 'deleted')
  });

  try {
    const result = await apiRequest(`/api/customers?${params}`, {
      accessToken: readSession()?.accessToken
    });
    if (requestId !== customerRequestId) {
      return;
    }
    customers = result.customers;
    renderCustomers(result.total);
  } catch (error) {
    if (requestId !== customerRequestId) {
      return;
    }
    customers = [];
    renderCustomers(0);
    showMessage(customersMessage, 'error', error.message);
  }
}

async function loadProducts() {
  const requestId = ++productRequestId;
  clearMessage(productsMessage);
  document.querySelector('#product-count').textContent = 'Loading...';

  const params = new URLSearchParams({
    page: String(productPage),
    search: document.querySelector('#product-search').value.trim(),
    unit: document.querySelector('#product-unit-filter').value,
    status: document.querySelector('#product-status-filter').value,
    deleted: String(productViewFilter.value === 'deleted')
  });

  try {
    const result = await apiRequest(`/api/products?${params}`, {
      accessToken: readSession()?.accessToken
    });
    if (requestId !== productRequestId) {
      return;
    }
    products = result.products;
    updateProductFilterOptions('#product-unit-filter', result.units, 'All units', (unit) => unit.toUpperCase());
    updateProductFilterOptions('#product-status-filter', result.statuses, 'All statuses');
    renderProducts(result.total);
  } catch (error) {
    if (requestId !== productRequestId) {
      return;
    }
    products = [];
    renderProducts(0);
    showMessage(productsMessage, 'error', error.message);
  }
}

async function loadSales() {
  const requestId = ++salesRequestId;
  clearMessage(salesMessage);
  document.querySelector('#sales-count').textContent = 'Loading...';

  const params = new URLSearchParams({
    page: String(salesPage),
    search: document.querySelector('#sales-search').value.trim(),
    deleted: String(salesViewFilter.value === 'deleted')
  });

  try {
    const result = await apiRequest(`/api/sales?${params}`, {
      accessToken: readSession()?.accessToken
    });
    if (requestId !== salesRequestId) {
      return false;
    }
    sales = result.sales;
    renderSales(result.total);
    return true;
  } catch (error) {
    if (requestId !== salesRequestId) {
      return false;
    }
    sales = [];
    renderSales(0);
    showMessage(salesMessage, 'error', error.message);
    return false;
  }
}

function updateProductFilterOptions(selector, values, allLabel, formatValue = (value) => value) {
  const filter = document.querySelector(selector);
  const selectedValue = filter.value;
  const allOption = document.createElement('option');
  allOption.value = 'all';
  allOption.textContent = allLabel;
  filter.replaceChildren(allOption);

  values.forEach((value) => {
    const option = document.createElement('option');
    option.value = String(value).trim().toLowerCase();
    option.textContent = formatValue(value);
    filter.append(option);
  });

  filter.value = [...filter.options].some((option) => option.value === selectedValue)
    ? selectedValue
    : 'all';
}

function renderProducts(total) {
  const tableBody = document.querySelector('#products-table-body');
  const showingDeleted = productViewFilter.value === 'deleted';
  tableBody.replaceChildren();

  products.forEach((product) => {
    const row = document.createElement('tr');
    appendTextCell(row, product.code || '—');
    appendTextCell(row, product.description || '—');
    appendTextCell(row, product.unit ? product.unit.toUpperCase() : '—');
    const currentPriceCell = document.createElement('td');
    currentPriceCell.className = 'product-current-price';
    currentPriceCell.textContent = formatUnitPrice(product.currentPrice);
    if (product.currentPriceEffectiveDate) {
      currentPriceCell.title = `Effective ${product.currentPriceEffectiveDate}`;
    }
    row.append(currentPriceCell);

    const statusCell = document.createElement('td');
    const status = document.createElement('span');
    const statusText = String(product.status || 'Unknown');
    status.className = `user-status ${statusText.toLowerCase().replace(/[^a-z0-9_-]/g, '')}`;
    status.textContent = statusText;
    statusCell.append(status);
    row.append(statusCell);
    appendStampCell(row, product.stamp);

    const actionsCell = document.createElement('td');
    const actionGroup = document.createElement('div');
    actionGroup.className = 'row-actions';
    if (!showingDeleted) {
      const pricesButton = document.createElement('button');
      pricesButton.type = 'button';
      pricesButton.className = 'row-action';
      pricesButton.dataset.productAction = 'prices';
      pricesButton.dataset.productCode = product.code;
      pricesButton.textContent = 'Price History';
      actionGroup.append(pricesButton);
    }
    if (showingDeleted && canManageProduct('delete')) {
      const restoreButton = document.createElement('button');
      restoreButton.type = 'button';
      restoreButton.className = 'row-action';
      restoreButton.dataset.productAction = 'restore';
      restoreButton.dataset.productCode = product.code;
      restoreButton.textContent = 'Restore';
      actionGroup.append(restoreButton);
    } else if (!showingDeleted && canManageProduct('edit')) {
      const editButton = document.createElement('button');
      editButton.type = 'button';
      editButton.className = 'row-action';
      editButton.dataset.productAction = 'edit';
      editButton.dataset.productCode = product.code;
      editButton.textContent = 'Edit';
      actionGroup.append(editButton);
    }
    if (!showingDeleted && canManageProduct('delete')) {
      const archiveButton = document.createElement('button');
      archiveButton.type = 'button';
      archiveButton.className = 'row-action';
      archiveButton.dataset.productAction = 'archive';
      archiveButton.dataset.productCode = product.code;
      archiveButton.textContent = 'Archive';
      actionGroup.append(archiveButton);
    }
    actionsCell.append(actionGroup);
    row.append(actionsCell);
    tableBody.append(row);
  });

  document.querySelector('#add-product-button').hidden = showingDeleted || !canManageProduct('create');
  productViewFilter.hidden = !canManageProduct('delete');
  document.querySelector('#product-list-heading').textContent =
    showingDeleted ? 'Archived Products' : 'Product List';
  const pageCount = Math.max(1, Math.ceil(total / productPageSize));
  document.querySelector('#product-count').textContent =
    `${total} ${total === 1 ? 'product' : 'products'}`;
  document.querySelector('#empty-products').textContent = showingDeleted
    ? 'No archived products found.'
    : 'No products found. Try changing your search or filters.';
  document.querySelector('#empty-products').hidden = products.length !== 0;
  document.querySelector('#product-pagination').hidden = total <= productPageSize;
  document.querySelector('#product-previous-page').disabled = productPage <= 1;
  document.querySelector('#product-next-page').disabled = productPage >= pageCount;
  document.querySelector('#product-page-label').textContent = `Page ${productPage} of ${pageCount}`;
}

function renderSales(total) {
  const tableBody = document.querySelector('#sales-table-body');
  const showingDeleted = salesViewFilter.value === 'deleted';
  tableBody.replaceChildren();

  sales.forEach((sale) => {
    const row = document.createElement('tr');
    appendTextCell(row, sale.transactionNo);
    appendTextCell(row, sale.saleDate || '—');
    appendTextCell(row, `${sale.customerName} (${sale.customerNo})`);
    appendTextCell(row, `${sale.salespersonName} (${sale.salespersonNo})`);
    appendTextCell(row, showingDeleted ? 'Archived' : 'Active');
    appendTextCell(row, sale.deletedAt ? new Date(sale.deletedAt).toLocaleString() : '—');
    appendStampCell(row, sale.stamp);
    const actionsCell = document.createElement('td');
    const actions = document.createElement('div');
    actions.className = 'row-actions';
    if (showingDeleted) {
      if (canManageSales('delete')) {
        const restoreButton = document.createElement('button');
        restoreButton.type = 'button';
        restoreButton.className = 'row-action';
        restoreButton.dataset.saleAction = 'restore';
        restoreButton.dataset.transactionNo = sale.transactionNo;
        restoreButton.textContent = 'Restore';
        actions.append(restoreButton);
      }
    } else {
      const detailsButton = document.createElement('button');
      detailsButton.type = 'button';
      detailsButton.className = 'row-action';
      detailsButton.dataset.saleAction = 'details';
      detailsButton.dataset.transactionNo = sale.transactionNo;
      detailsButton.textContent = 'Items';
      const paymentsButton = document.createElement('button');
      paymentsButton.type = 'button';
      paymentsButton.className = 'row-action';
      paymentsButton.dataset.saleAction = 'payments';
      paymentsButton.dataset.transactionNo = sale.transactionNo;
      paymentsButton.textContent = 'Payments';
      actions.append(detailsButton);
      actions.append(paymentsButton);
      if (canManageSales('delete')) {
        const archiveButton = document.createElement('button');
        archiveButton.type = 'button';
        archiveButton.className = 'row-action';
        archiveButton.dataset.saleAction = 'archive';
        archiveButton.dataset.transactionNo = sale.transactionNo;
        archiveButton.textContent = 'Archive';
        actions.append(archiveButton);
      }
    }
    actionsCell.append(actions);
    row.append(actionsCell);
    tableBody.append(row);
  });

  document.querySelector('#add-sale-button').hidden =
    showingDeleted || !canManageSales('create');
  salesViewFilter.hidden = !canManageSales('delete');
  document.querySelector('#sales-list-heading').textContent =
    showingDeleted ? 'Archived Sales' : 'Sales List';
  const pageCount = Math.max(1, Math.ceil(total / salesPageSize));
  document.querySelector('#sales-count').textContent =
    `${total} ${total === 1 ? 'sale' : 'sales'}`;
  document.querySelector('#empty-sales').textContent = showingDeleted
    ? 'No archived sales found.'
    : 'No sales found. Try changing your search or filter.';
  document.querySelector('#empty-sales').hidden = sales.length !== 0;
  document.querySelector('#sales-pagination').hidden = total <= salesPageSize;
  document.querySelector('#sales-previous-page').disabled = salesPage <= 1;
  document.querySelector('#sales-next-page').disabled = salesPage >= pageCount;
  document.querySelector('#sales-page-label').textContent = `Page ${salesPage} of ${pageCount}`;
}

async function updateSaleArchiveStatus(sale, action, button) {
  const restoring = action === 'restore';
  if ((!restoring && action !== 'archive') ||
      !window.confirm(`${restoring ? 'Restore' : 'Archive'} sale ${sale.transactionNo}?`)) {
    return;
  }

  if (button) button.disabled = true;
  try {
    await apiRequest(
      `/api/sales/${encodeURIComponent(sale.transactionNo)}${restoring ? '/restore' : ''}`,
      {
        method: restoring ? 'POST' : 'DELETE',
        accessToken: readSession()?.accessToken
      }
    );
    if (await loadSales()) {
      showMessage(
        salesMessage,
        'success',
        `Sale ${sale.transactionNo} ${restoring ? 'restored' : 'archived'}.`
      );
    }
  } catch (error) {
    if (button) button.disabled = false;
    showMessage(salesMessage, 'error', error.message);
  }
}

function localDateInputValue() {
  const today = new Date();
  const offset = today.getTimezoneOffset();
  return new Date(today.getTime() - offset * 60000).toISOString().slice(0, 10);
}

async function openSalePayments(sale) {
  if (salePaymentsDialog.open) {
    return;
  }
  selectedPaymentsSale = sale;
  salePaymentSummary = null;
  clearMessage(salePaymentsMessage);
  closeSalePaymentEditor();
  document.querySelector('#sale-payments-dialog-title').textContent = `Payments - ${sale.transactionNo}`;
  document.querySelector('#sale-payments-sale-label').textContent =
    `Sale date: ${sale.saleDate || 'Unavailable'}`;
  document.querySelector('#sale-payment-total').textContent = '—';
  document.querySelector('#sale-payment-paid').textContent = '—';
  document.querySelector('#sale-payment-balance').textContent = '—';
  document.querySelector('#sale-payments-table-body').replaceChildren();
  document.querySelector('#empty-sale-payments').hidden = true;
  const addPaymentButton = document.querySelector('#add-sale-payment-button');
  addPaymentButton.hidden = !canManageSales('create');
  addPaymentButton.disabled = true;
  addPaymentButton.textContent = 'Loading payments...';
  salePaymentsDialog.showModal();
  await loadSalePayments();
}

async function loadSalePayments(preserveMessage = false) {
  if (!selectedPaymentsSale || !salePaymentsDialog.open) {
    return;
  }
  const requestId = ++salePaymentsRequestId;
  if (!preserveMessage) {
    clearMessage(salePaymentsMessage);
  }
  document.querySelector('#add-sale-payment-button').disabled = true;
  document.querySelector('#sale-payments-sale-label').textContent = 'Loading sale payments...';
  document.querySelector('#sale-payments-table-body').replaceChildren();
  document.querySelector('#empty-sale-payments').hidden = true;
  try {
    const result = await apiRequest(
      `/api/sales/${encodeURIComponent(selectedPaymentsSale.transactionNo)}/payments`,
      { accessToken: readSession()?.accessToken }
    );
    if (requestId !== salePaymentsRequestId || !salePaymentsDialog.open) {
      return;
    }
    salePaymentSummary = result.summary;
    renderSalePayments();
  } catch (error) {
    if (requestId !== salePaymentsRequestId || !salePaymentsDialog.open) {
      return;
    }
    salePaymentSummary = null;
    renderSalePayments();
    showMessage(salePaymentsMessage, 'error', error.message);
  }
}

function renderSalePayments() {
  const summary = salePaymentSummary;
  document.querySelector('#sale-payments-sale-label').textContent =
    `Sale date: ${summary?.saleDate || selectedPaymentsSale?.saleDate || 'Unavailable'}`;
  document.querySelector('#sale-payment-total').textContent =
    summary ? formatCurrency(summary.saleTotal) : '—';
  document.querySelector('#sale-payment-paid').textContent =
    summary ? formatCurrency(summary.totalPaid) : '—';
  document.querySelector('#sale-payment-balance').textContent =
    summary ? formatCurrency(summary.balance) : '—';

  const tableBody = document.querySelector('#sale-payments-table-body');
  tableBody.replaceChildren();
  (summary?.payments || []).forEach((payment) => {
    const row = document.createElement('tr');
    appendTextCell(row, payment.receiptNo);
    appendTextCell(row, payment.paymentDate);
    appendTextCell(row, formatCurrency(payment.amount));
    appendStampCell(row, payment.stamp);
    tableBody.append(row);
  });
  document.querySelector('#empty-sale-payments').hidden = !summary || summary.payments.length !== 0;
  const addPaymentButton = document.querySelector('#add-sale-payment-button');
  addPaymentButton.hidden = !canManageSales('create');
  addPaymentButton.disabled = !summary || summary.saleTotal <= 0 || summary.balance <= 0;
  if (!summary) {
    addPaymentButton.textContent = 'Payments unavailable';
  } else if (summary.saleTotal <= 0) {
    addPaymentButton.textContent = 'No sale items';
  } else if (summary.balance <= 0) {
    addPaymentButton.textContent = summary.overpaid > 0 ? 'Overpaid' : 'Paid in Full';
  } else {
    addPaymentButton.textContent = '+ Record Payment';
  }
}

function openSalePaymentEditor() {
  if (!selectedPaymentsSale || !salePaymentSummary || salePaymentSummary.balance <= 0) {
    return;
  }
  salePaymentForm.reset();
  clearMessage(salePaymentFormMessage);
  document.querySelector('#sale-payment-date').value = localDateInputValue();
  const amountLimit = Math.min(salePaymentSummary.balance, 99999999.99);
  const amountInput = document.querySelector('#sale-payment-amount');
  amountInput.max = amountLimit.toFixed(2);
  amountInput.value = amountLimit.toFixed(2);
  setButtonBusy(saveSalePaymentButton, false, 'Record Payment');
  salePaymentForm.hidden = false;
  salePaymentForm.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
}

function closeSalePaymentEditor() {
  if (!salePaymentForm) {
    return;
  }
  salePaymentForm.hidden = true;
  salePaymentForm.reset();
  clearMessage(salePaymentFormMessage);
}

async function openSaleDetails(sale) {
  if (saleDetailsDialog.open) {
    return;
  }
  selectedSaleDetails = sale;
  saleDetailItems = [];
  saleDetailProducts = [];
  clearMessage(saleDetailsMessage);
  closeSaleItemEditor();
  document.querySelector('#sale-details-dialog-title').textContent = `Sale ${sale.transactionNo}`;
  document.querySelector('#sale-details-sale-label').textContent =
    `Sale date: ${sale.saleDate || 'Unavailable'}`;
  const addItemButton = document.querySelector('#add-sale-item-button');
  addItemButton.hidden = !canManageSales('create');
  addItemButton.disabled = true;
  document.querySelector('#sale-details-table-body').replaceChildren();
  document.querySelector('#empty-sale-details').hidden = true;
  saleDetailsDialog.showModal();
  await loadSaleDetails();
}

async function loadSaleDetails() {
  if (!selectedSaleDetails || !saleDetailsDialog.open) {
    return;
  }
  const requestId = ++saleDetailsRequestId;
  clearMessage(saleDetailsMessage);
  document.querySelector('#add-sale-item-button').disabled = true;
  document.querySelector('#sale-details-sale-label').textContent = 'Loading sale items...';
  document.querySelector('#sale-details-table-body').replaceChildren();
  document.querySelector('#empty-sale-details').hidden = true;
  try {
    const result = await apiRequest(
      `/api/sales/${encodeURIComponent(selectedSaleDetails.transactionNo)}/details`,
      { accessToken: readSession()?.accessToken }
    );
    if (requestId !== saleDetailsRequestId || !saleDetailsDialog.open) {
      return;
    }
    selectedSaleDetails = { ...selectedSaleDetails, saleDate: result.sale.saleDate };
    saleDetailItems = result.items;
    saleDetailProducts = result.products;
    document.querySelector('#sale-details-sale-label').textContent =
      `Sale date: ${result.sale.saleDate || 'Unavailable'}`;
    renderSaleDetails();
  } catch (error) {
    if (requestId !== saleDetailsRequestId || !saleDetailsDialog.open) {
      return;
    }
    saleDetailItems = [];
    saleDetailProducts = [];
    renderSaleDetails();
    document.querySelector('#add-sale-item-button').disabled = true;
    showMessage(saleDetailsMessage, 'error', error.message);
  }
}

function renderSaleDetails() {
  const tableBody = document.querySelector('#sale-details-table-body');
  tableBody.replaceChildren();
  saleDetailItems.forEach((item) => {
    const row = document.createElement('tr');
    appendTextCell(
      row,
      `${item.description} (${item.productCode})${item.unit ? ` - ${item.unit}` : ''}`
    );
    appendTextCell(row, Number(item.quantity).toLocaleString(undefined, { maximumFractionDigits: 2 }));
    appendTextCell(row, formatUnitPrice(item.unitPrice));
    appendTextCell(row, item.lineTotal === null ? 'Not set' : formatUnitPrice(item.lineTotal));
    appendStampCell(row, item.stamp);

    const actionsCell = document.createElement('td');
    const actions = document.createElement('div');
    actions.className = 'row-actions';
    if (canManageSales('edit')) {
      const editButton = document.createElement('button');
      editButton.type = 'button';
      editButton.className = 'row-action';
      editButton.dataset.saleItemAction = 'edit';
      editButton.dataset.productCode = item.productCode;
      editButton.textContent = 'Edit';
      actions.append(editButton);
    }
    if (canManageSales('delete')) {
      const deleteButton = document.createElement('button');
      deleteButton.type = 'button';
      deleteButton.className = 'row-action';
      deleteButton.dataset.saleItemAction = 'delete';
      deleteButton.dataset.productCode = item.productCode;
      deleteButton.textContent = 'Remove';
      actions.append(deleteButton);
    }
    if (!actions.childElementCount) {
      actions.textContent = '—';
    }
    actionsCell.append(actions);
    row.append(actionsCell);
    tableBody.append(row);
  });
  document.querySelector('#empty-sale-details').hidden = saleDetailItems.length !== 0;
  const addItemButton = document.querySelector('#add-sale-item-button');
  addItemButton.hidden = !canManageSales('create');
  addItemButton.disabled = saleDetailProducts.length === 0;
}

function openSaleItemEditor(item = null) {
  if (!selectedSaleDetails) {
    return;
  }
  saleItemForm.reset();
  clearMessage(saleItemFormMessage);
  if (!saleDetailProducts.length) {
    showMessage(saleDetailsMessage, 'error', 'No active products are available for this sale.');
    return;
  }
  const isEditing = Boolean(item);
  const productSelect = document.querySelector('#sale-item-product');
  productSelect.replaceChildren(new Option('Select a product', ''));
  saleDetailProducts.forEach((product) => {
    const isCurrent = item?.productCode === product.productCode;
    const price = isCurrent && item.unitPrice !== null
      ? item.unitPrice
      : product.effectiveUnitPrice;
    const option = new Option(
      `${product.description} (${product.productCode}) - ${formatUnitPrice(price)}`,
      product.productCode
    );
    option.disabled = price === null;
    productSelect.append(option);
  });

  if (item && !saleDetailProducts.some((product) => product.productCode === item.productCode)) {
    const archivedOption = new Option(
      `${item.description} (${item.productCode}) - ${formatUnitPrice(item.unitPrice)}`,
      item.productCode
    );
    archivedOption.disabled = false;
    productSelect.append(archivedOption);
  }

  saleItemForm.dataset.productCode = item?.productCode || '';
  saleItemForm.dataset.originalPrice = item?.unitPrice ?? '';
  document.querySelector('#sale-item-form-title').textContent = isEditing ? 'Edit Sale Item' : 'Add Sale Item';
  document.querySelector('#sale-item-quantity').value = item ? String(item.quantity) : '1';
  productSelect.value = item?.productCode || '';
  updateSaleItemPricePreview();
  if (!isEditing && saleDetailProducts.every((product) => product.effectiveUnitPrice === null)) {
    showMessage(
      saleItemFormMessage,
      'error',
      'No product has a price on or before this sale date, so an item cannot be added.'
    );
  }
  setButtonBusy(saveSaleItemButton, false, isEditing ? 'Save Changes' : 'Add Item');
  saleItemForm.hidden = false;
  saleItemForm.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
}

function updateSaleItemPricePreview() {
  const productCode = document.querySelector('#sale-item-product').value;
  const originalCode = saleItemForm.dataset.productCode;
  const originalPrice = Number(saleItemForm.dataset.originalPrice);
  const product = saleDetailProducts.find((record) => record.productCode === productCode);
  const price = productCode === originalCode && Number.isFinite(originalPrice) && originalPrice > 0
    ? originalPrice
    : product?.effectiveUnitPrice ?? null;
  document.querySelector('#sale-item-unit-price').value =
    price === null ? 'No price available' : formatUnitPrice(price);
}

function closeSaleItemEditor() {
  if (!saleItemForm) {
    return;
  }
  saleItemForm.hidden = true;
  saleItemForm.reset();
  saleItemForm.dataset.productCode = '';
  saleItemForm.dataset.originalPrice = '';
  clearMessage(saleItemFormMessage);
  setButtonBusy(saveSaleItemButton, false, 'Add Item');
}

function renderDepartments(total) {
  const tableBody = document.querySelector('#departments-table-body');
  const showingArchived = departmentViewFilter.value === 'deleted';
  tableBody.replaceChildren();

  departments.forEach((department) => {
    const row = document.createElement('tr');
    appendTextCell(row, department.code);
    appendTextCell(row, department.name);
    appendStampCell(row, department.stamp);
    const actionsCell = document.createElement('td');
    const actionGroup = document.createElement('div');
    actionGroup.className = 'row-actions';
    if (showingArchived && canManageHR('delete')) {
      const restoreButton = document.createElement('button');
      restoreButton.type = 'button';
      restoreButton.className = 'row-action';
      restoreButton.dataset.departmentAction = 'restore';
      restoreButton.dataset.departmentCode = department.code;
      restoreButton.textContent = 'Restore';
      actionGroup.append(restoreButton);
    } else if (!showingArchived && canManageHR('edit')) {
      const editButton = document.createElement('button');
      editButton.type = 'button';
      editButton.className = 'row-action';
      editButton.dataset.departmentAction = 'edit';
      editButton.dataset.departmentCode = department.code;
      editButton.textContent = 'Edit';
      actionGroup.append(editButton);
    }
    if (!showingArchived && canManageHR('delete')) {
      const deleteButton = document.createElement('button');
      deleteButton.type = 'button';
      deleteButton.className = 'row-action';
      deleteButton.dataset.departmentAction = 'delete';
      deleteButton.dataset.departmentCode = department.code;
      deleteButton.textContent = 'Archive';
      actionGroup.append(deleteButton);
    }
    if (!actionGroup.childElementCount) {
      actionGroup.textContent = '—';
    }
    actionsCell.append(actionGroup);
    row.append(actionsCell);
    tableBody.append(row);
  });

  document.querySelector('#add-department-button').hidden =
    showingArchived || !canManageHR('create');
  departmentViewFilter.hidden = !canManageHR('delete');
  document.querySelector('#department-list-heading').textContent =
    showingArchived ? 'Archived Departments' : 'Departments';
  const pageCount = Math.max(1, Math.ceil(total / departmentPageSize));
  document.querySelector('#department-count').textContent =
    `${total} ${total === 1 ? 'department' : 'departments'}`;
  document.querySelector('#empty-departments').textContent = showingArchived
    ? 'No archived departments found.'
    : 'No departments found. Try changing your search.';
  document.querySelector('#empty-departments').hidden = departments.length !== 0;
  document.querySelector('#department-pagination').hidden = total <= departmentPageSize;
  document.querySelector('#department-previous-page').disabled = departmentPage <= 1;
  document.querySelector('#department-next-page').disabled = departmentPage >= pageCount;
  document.querySelector('#department-page-label').textContent = `Page ${departmentPage} of ${pageCount}`;
}

function renderJobs(total) {
  const tableBody = document.querySelector('#jobs-table-body');
  const showingArchived = jobViewFilter.value === 'deleted';
  tableBody.replaceChildren();

  jobs.forEach((job) => {
    const row = document.createElement('tr');
    appendTextCell(row, job.code);
    appendTextCell(row, job.description || '—');
    appendStampCell(row, job.stamp);
    const actionsCell = document.createElement('td');
    const actionGroup = document.createElement('div');
    actionGroup.className = 'row-actions';
    if (showingArchived && canManageHR('delete')) {
      const restoreButton = document.createElement('button');
      restoreButton.type = 'button';
      restoreButton.className = 'row-action';
      restoreButton.dataset.jobAction = 'restore';
      restoreButton.dataset.jobCode = job.code;
      restoreButton.textContent = 'Restore';
      actionGroup.append(restoreButton);
    } else if (!showingArchived && canManageHR('edit')) {
      const editButton = document.createElement('button');
      editButton.type = 'button';
      editButton.className = 'row-action';
      editButton.dataset.jobAction = 'edit';
      editButton.dataset.jobCode = job.code;
      editButton.textContent = 'Edit';
      actionGroup.append(editButton);
    }
    if (!showingArchived && canManageHR('delete')) {
      const archiveButton = document.createElement('button');
      archiveButton.type = 'button';
      archiveButton.className = 'row-action';
      archiveButton.dataset.jobAction = 'archive';
      archiveButton.dataset.jobCode = job.code;
      archiveButton.textContent = 'Archive';
      actionGroup.append(archiveButton);
    }
    if (!actionGroup.childElementCount) {
      actionGroup.textContent = '—';
    }
    actionsCell.append(actionGroup);
    row.append(actionsCell);
    tableBody.append(row);
  });

  document.querySelector('#add-job-button').hidden = showingArchived || !canManageHR('create');
  jobViewFilter.hidden = !canManageHR('delete');
  document.querySelector('#job-list-heading').textContent = showingArchived ? 'Archived Jobs' : 'Jobs';
  const pageCount = Math.max(1, Math.ceil(total / jobPageSize));
  document.querySelector('#job-count').textContent = `${total} ${total === 1 ? 'job' : 'jobs'}`;
  document.querySelector('#empty-jobs').textContent = showingArchived
    ? 'No archived jobs found.'
    : 'No jobs found. Try changing your search.';
  document.querySelector('#empty-jobs').hidden = jobs.length !== 0;
  document.querySelector('#job-pagination').hidden = total <= jobPageSize;
  document.querySelector('#job-previous-page').disabled = jobPage <= 1;
  document.querySelector('#job-next-page').disabled = jobPage >= pageCount;
  document.querySelector('#job-page-label').textContent = `Page ${jobPage} of ${pageCount}`;
}

function renderEmployees(total) {
  const tableBody = document.querySelector('#employees-table-body');
  const showingArchived = employeeViewFilter.value === 'deleted';
  tableBody.replaceChildren();

  employees.forEach((employee) => {
    const row = document.createElement('tr');
    appendTextCell(row, employee.employeeNo);
    appendTextCell(row, employee.fullName || '—');
    appendTextCell(row, employee.hireDate || '—');
    appendTextCell(row, employee.separationDate || '—');

    const statusCell = document.createElement('td');
    const status = document.createElement('span');
    status.className = `user-status ${employee.status === 'Active' ? 'active' : 'inactive'}`;
    status.textContent = employee.status;
    statusCell.append(status);
    row.append(statusCell);
    appendStampCell(row, employee.stamp);

    const actionsCell = document.createElement('td');
    const actionGroup = document.createElement('div');
    actionGroup.className = 'row-actions';
    if (!showingArchived) {
      if (canManageHR('view')) {
        const profileButton = document.createElement('button');
        profileButton.type = 'button';
        profileButton.className = 'row-action';
        profileButton.dataset.employeeAction = 'profile';
        profileButton.dataset.employeeNo = employee.employeeNo;
        profileButton.textContent = 'Profile';
        actionGroup.append(profileButton);
      }
      if (canViewJobHistory()) {
        const historyButton = document.createElement('button');
        historyButton.type = 'button';
        historyButton.className = 'row-action';
        historyButton.dataset.employeeAction = 'history';
        historyButton.dataset.employeeNo = employee.employeeNo;
        historyButton.textContent = 'History';
        actionGroup.append(historyButton);
      }
    }
    if (showingArchived && canManageHR('delete')) {
      const restoreButton = document.createElement('button');
      restoreButton.type = 'button';
      restoreButton.className = 'row-action';
      restoreButton.dataset.employeeAction = 'restore';
      restoreButton.dataset.employeeNo = employee.employeeNo;
      restoreButton.textContent = 'Restore';
      actionGroup.append(restoreButton);
    } else if (!showingArchived && canManageHR('edit')) {
      const editButton = document.createElement('button');
      editButton.type = 'button';
      editButton.className = 'row-action';
      editButton.dataset.employeeAction = 'edit';
      editButton.dataset.employeeNo = employee.employeeNo;
      editButton.textContent = 'Edit';
      actionGroup.append(editButton);
    }
    if (!showingArchived && canManageHR('delete')) {
      const archiveButton = document.createElement('button');
      archiveButton.type = 'button';
      archiveButton.className = 'row-action';
      archiveButton.dataset.employeeAction = 'archive';
      archiveButton.dataset.employeeNo = employee.employeeNo;
      archiveButton.textContent = 'Archive';
      actionGroup.append(archiveButton);
    }
    if (!actionGroup.childElementCount) {
      actionGroup.textContent = '—';
    }
    actionsCell.append(actionGroup);
    row.append(actionsCell);
    tableBody.append(row);
  });

  document.querySelector('#add-employee-button').hidden =
    showingArchived || !canManageHR('create');
  employeeViewFilter.hidden = !canManageHR('delete');
  document.querySelector('#employee-list-heading').textContent =
    showingArchived ? 'Archived Employees' : 'Employee List';
  const pageCount = Math.max(1, Math.ceil(total / employeePageSize));
  document.querySelector('#employee-count').textContent =
    `${total} ${total === 1 ? 'employee' : 'employees'}`;
  document.querySelector('#empty-employees').textContent = showingArchived
    ? 'No archived employees found.'
    : 'No employees found. Try changing your search or filter.';
  document.querySelector('#empty-employees').hidden = employees.length !== 0;
  document.querySelector('#employee-pagination').hidden = total <= employeePageSize;
  document.querySelector('#employee-previous-page').disabled = employeePage <= 1;
  document.querySelector('#employee-next-page').disabled = employeePage >= pageCount;
  document.querySelector('#employee-page-label').textContent = `Page ${employeePage} of ${pageCount}`;
}

function renderCustomers(total) {
  const tableBody = document.querySelector('#customers-table-body');
  const showingDeleted = customerViewFilter.value === 'deleted';
  tableBody.replaceChildren();

  customers.forEach((customer) => {
    const row = document.createElement('tr');
    appendTextCell(row, customer.fullName || '—');
    appendTextCell(row, customer.email || '—');
    appendTextCell(row, customer.phone || '—');

    const statusCell = document.createElement('td');
    const status = document.createElement('span');
    status.className = `user-status ${customer.status}`;
    status.textContent = customer.status;
    statusCell.append(status);
    row.append(statusCell);

    appendStampCell(row, customer.stamp);

    const actionsCell = document.createElement('td');
    const actionGroup = document.createElement('div');
    actionGroup.className = 'row-actions';
    if (showingDeleted && canManageCustomer('delete')) {
      const restoreButton = document.createElement('button');
      restoreButton.type = 'button';
      restoreButton.className = 'row-action';
      restoreButton.dataset.customerAction = 'restore';
      restoreButton.dataset.customerId = customer.id;
      restoreButton.textContent = 'Restore';
      actionGroup.append(restoreButton);
    } else if (!showingDeleted && canManageCustomer('edit')) {
      const editButton = document.createElement('button');
      editButton.type = 'button';
      editButton.className = 'row-action';
      editButton.dataset.customerAction = 'edit';
      editButton.dataset.customerId = customer.id;
      editButton.textContent = 'Edit';
      actionGroup.append(editButton);
    }
    if (!showingDeleted && canManageCustomer('delete')) {
      const archiveButton = document.createElement('button');
      archiveButton.type = 'button';
      archiveButton.className = 'row-action';
      archiveButton.dataset.customerAction = 'archive';
      archiveButton.dataset.customerId = customer.id;
      archiveButton.textContent = 'Archive';
      actionGroup.append(archiveButton);
    }
    actionsCell.append(actionGroup);
    row.append(actionsCell);
    tableBody.append(row);
  });

  document.querySelector('#add-customer-button').hidden = showingDeleted || !canManageCustomer('create');
  customerViewFilter.hidden = !canManageCustomer('delete');
  document.querySelector('#customer-list-heading').textContent =
    showingDeleted ? 'Archived Customers' : 'Customer List';
  document.querySelector('#empty-customers').textContent = showingDeleted
    ? 'No archived customers found.'
    : 'No customers found. Try changing your search or filter.';
  const pageCount = Math.max(1, Math.ceil(total / customerPageSize));
  document.querySelector('#customer-count').textContent =
    `${total} ${total === 1 ? 'customer' : 'customers'}`;
  document.querySelector('#empty-customers').hidden = customers.length !== 0;
  document.querySelector('#customer-pagination').hidden = total <= customerPageSize;
  document.querySelector('#customer-previous-page').disabled = customerPage <= 1;
  document.querySelector('#customer-next-page').disabled = customerPage >= pageCount;
  document.querySelector('#customer-page-label').textContent = `Page ${customerPage} of ${pageCount}`;
}

function renderReportCards(user) {
  const container = document.querySelector('#report-cards');
  container.replaceChildren();
  const availableReports = reportDefinitions.filter((report) =>
    hasModuleRight(user, 'reports', report.permission) &&
    (report.id !== 'employee_job_history' || hasModuleRight(user, 'hr', 'view_job_history'))
  );

  if (!availableReports.length) {
    const empty = document.createElement('p');
    empty.className = 'empty-users';
    empty.textContent = 'No reports are assigned to your account. Ask an administrator to grant report access.';
    container.append(empty);
    return;
  }

  availableReports.forEach((report) => {
    const card = document.createElement('article');
    card.className = 'report-card';
    const title = document.createElement('h2');
    title.textContent = report.title;
    const description = document.createElement('p');
    description.textContent = report.description;
    if (report.requiresFilters) {
      const form = document.createElement('form');
      form.className = 'report-filter-form';
      form.dataset.reportId = report.id;
      [
        { name: 'startDate', label: 'From', type: 'date' },
        { name: 'endDate', label: 'To', type: 'date' },
        { name: 'topN', label: 'Top N (1–100)', type: 'number', min: '1', max: '100', step: '1', value: '10' }
      ].forEach((field) => {
        const wrapper = document.createElement('label');
        wrapper.className = 'report-filter-field';
        wrapper.textContent = field.label;
        const input = document.createElement('input');
        input.type = field.type;
        input.name = field.name;
        input.required = true;
        if (field.min) input.min = field.min;
        if (field.max) input.max = field.max;
        if (field.step) input.step = field.step;
        if (field.value) input.value = field.value;
        wrapper.append(input);
        form.append(wrapper);
      });
      const button = document.createElement('button');
      button.type = 'submit';
      button.className = 'secondary-button';
      button.textContent = 'Generate report';
      form.append(button);
      card.append(title, description, form);
    } else {
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'secondary-button';
      button.dataset.reportId = report.id;
      button.textContent = 'Generate report';
      card.append(title, description, button);
    }
    container.append(card);
  });
}

async function loadReport(reportId, filters = null) {
  const report = reportDefinitions.find((item) => item.id === reportId);
  if (!report || !hasModuleRight(currentUser, 'reports', report.permission) ||
      (reportId === 'employee_job_history' && !hasModuleRight(currentUser, 'hr', 'view_job_history'))) {
    showMessage(reportsMessage, 'error', 'You do not have permission to view this report.');
    return;
  }

  const requestId = ++reportRequestId;
  reportOutput.hidden = true;
  clearMessage(reportsMessage);
  reportsMessage.textContent = `Loading ${report.title}...`;
  reportsMessage.hidden = false;
  document.querySelectorAll('#report-cards button').forEach((button) => {
    button.disabled = true;
  });

  try {
    const query = filters ? `?${new URLSearchParams(filters)}` : '';
    const result = await apiRequest(`/api/reports/${encodeURIComponent(reportId)}${query}`, {
      accessToken: readSession()?.accessToken
    });
    if (requestId !== reportRequestId) return;
    if (!Array.isArray(result.rows) || typeof result.generatedAt !== 'string') {
      throw new Error('The server returned an invalid report.');
    }

    renderReport(report, result.rows, result.generatedAt, result.filters);
    clearMessage(reportsMessage);
  } catch (error) {
    if (requestId === reportRequestId) {
      showMessage(reportsMessage, 'error', error.message);
    }
  } finally {
    if (requestId === reportRequestId) {
      document.querySelectorAll('#report-cards button').forEach((button) => {
        button.disabled = false;
      });
    }
  }
}

function renderReport(report, rows, generatedAt, filters = null) {
  const head = document.querySelector('#report-table-head');
  const body = document.querySelector('#report-table-body');
  const headerRow = document.createElement('tr');
  report.columns.forEach(([label]) => {
    const cell = document.createElement('th');
    cell.scope = 'col';
    cell.textContent = label;
    headerRow.append(cell);
  });
  head.replaceChildren(headerRow);
  body.replaceChildren();

  rows.forEach((reportRow) => {
    const row = document.createElement('tr');
    report.columns.forEach(([, key]) => {
      if (key === 'stamp') {
        appendStampCell(row, reportRow[key]);
        return;
      }
      const cell = document.createElement('td');
      const value = reportRow[key];
      if ([
        'currentPrice',
        'salary',
        'salesTotal',
        'saleTotal',
        'totalPaid',
        'balance',
        'overpaid'
      ].includes(key)) {
        cell.textContent = value === null || value === undefined ? '—' : formatCurrency(value);
      } else {
        cell.textContent = value === null || value === undefined || value === '' ? '—' : String(value);
      }
      row.append(cell);
    });
    body.append(row);
  });

  document.querySelector('#report-output-title').textContent = report.title;
  const generatedDate = new Date(generatedAt);
  document.querySelector('#report-generated-at').textContent =
    `Generated ${Number.isNaN(generatedDate.getTime()) ? generatedAt : generatedDate.toLocaleString()} · ${rows.length} records` +
    (filters ? ` · ${filters.startDate} to ${filters.endDate} · Top ${filters.topN}` : '');
  document.querySelector('#empty-report').hidden = rows.length > 0;
  reportOutput.hidden = false;
}

function clearReportOutput() {
  reportOutput.hidden = true;
  document.querySelector('#report-table-head').replaceChildren();
  document.querySelector('#report-table-body').replaceChildren();
  document.querySelector('#report-output-title').textContent = '';
  document.querySelector('#report-generated-at').textContent = '';
  document.querySelector('#empty-report').hidden = true;
  clearMessage(reportsMessage);
}

function canManageCustomer(action) {
  return currentUser?.role === 'Admin' ||
    currentUser?.role === 'Superadmin' ||
    hasModuleRight(currentUser, 'customer', action);
}

function canManageProduct(action) {
  return currentUser?.role === 'Admin' ||
    currentUser?.role === 'Superadmin' ||
    hasModuleRight(currentUser, 'product', action);
}

function canManageSales(action) {
  return currentUser?.role === 'Admin' ||
    currentUser?.role === 'Superadmin' ||
    hasModuleRight(currentUser, 'sales', action);
}

function canManageHR(action) {
  return currentUser?.role === 'Admin' ||
    currentUser?.role === 'Superadmin' ||
    hasModuleRight(currentUser, 'hr', action);
}

function canViewJobHistory() {
  return currentUser?.role === 'Admin' ||
    currentUser?.role === 'Superadmin' ||
    hasModuleRight(currentUser, 'hr', 'view_job_history');
}

function openEmployeeProfile(employee) {
  employeeProfileRequestId += 1;
  document.querySelector('#employee-profile-employee-label').textContent =
    `${employee.employeeNo} - ${employee.fullName || 'Employee'}`;
  document.querySelector('#employee-profile-number').textContent = employee.employeeNo;
  document.querySelector('#employee-profile-name').textContent = employee.fullName || '—';
  document.querySelector('#employee-profile-hire-date').textContent = employee.hireDate || '—';
  document.querySelector('#employee-profile-separation-date').textContent = employee.separationDate || '—';
  const status = document.querySelector('#employee-profile-status');
  status.className = `user-status ${employee.status === 'Active' ? 'active' : 'inactive'}`;
  status.textContent = employee.status;
  const canViewHistory = canViewJobHistory();
  document.querySelector('#employee-profile-timeline-section').hidden = !canViewHistory;
  document.querySelector('#employee-profile-history-restricted').hidden = canViewHistory;
  document.querySelector('#employee-profile-timeline-count').textContent =
    canViewHistory ? 'Loading...' : '';
  document.querySelector('#employee-profile-job-timeline').replaceChildren();
  document.querySelector('#empty-employee-profile-timeline').hidden = true;
  clearMessage(employeeProfileMessage);
  employeeProfileDialog.showModal();
  if (canViewHistory) {
    void loadEmployeeProfileTimeline(employee, employeeProfileRequestId);
  }
}

async function loadEmployeeProfileTimeline(employee, requestId) {
  try {
    const result = await apiRequest(
      `/api/employees/${encodeURIComponent(employee.employeeNo)}/job-history`,
      { accessToken: readSession()?.accessToken }
    );
    if (requestId !== employeeProfileRequestId) {
      return;
    }
    if (!Array.isArray(result.records) || !Array.isArray(result.jobs) ||
        !Array.isArray(result.departments)) {
      throw new Error('Could not load employee job timeline. Please try again.');
    }
    renderEmployeeProfileTimeline(result.records, result.jobs, result.departments);
    document.querySelector('#employee-profile-timeline-count').textContent =
      `${result.records.length} ${result.records.length === 1 ? 'record' : 'records'}`;
  } catch (error) {
    if (requestId !== employeeProfileRequestId) {
      return;
    }
    document.querySelector('#employee-profile-job-timeline').replaceChildren();
    document.querySelector('#employee-profile-timeline-count').textContent = '0 records';
    showMessage(employeeProfileMessage, 'error', error.message);
  }
}

function renderEmployeeProfileTimeline(records, jobs, departments) {
  const timeline = document.querySelector('#employee-profile-job-timeline');
  timeline.replaceChildren();

  const chronologicalRecords = [...records].sort((first, second) =>
    first.effectiveDate.localeCompare(second.effectiveDate) ||
    first.jobCode.localeCompare(second.jobCode)
  );
  chronologicalRecords.forEach((record) => {
    const item = document.createElement('li');
    item.className = 'employee-job-timeline-item';

    const effectiveDate = document.createElement('time');
    effectiveDate.dateTime = record.effectiveDate;
    effectiveDate.textContent = record.effectiveDate;
    item.append(effectiveDate);

    const job = jobs.find((entry) => entry.code === record.jobCode);
    const position = document.createElement('h3');
    position.textContent = job?.description
      ? `${job.description} (${record.jobCode})`
      : record.jobCode;
    item.append(position);

    const department = departments.find((entry) => entry.code === record.departmentCode);
    const departmentLabel = record.departmentCode
      ? department?.name
        ? `${department.name} (${record.departmentCode})`
        : record.departmentCode
      : 'No department';
    const departmentText = document.createElement('p');
    departmentText.textContent = `Department: ${departmentLabel}`;
    item.append(departmentText);

    const salaryText = document.createElement('p');
    salaryText.textContent = `Salary: ${record.salary === null ? '—' : `PHP ${Number(record.salary).toFixed(2)}`}`;
    item.append(salaryText);
    timeline.append(item);
  });

  document.querySelector('#empty-employee-profile-timeline').hidden = records.length !== 0;
}

function openEmployeeJobHistory(employee) {
  selectedHistoryEmployee = employee;
  employeeJobHistory = [];
  employeeJobHistoryJobs = [];
  employeeJobHistoryDepartments = [];
  document.querySelector('#employee-job-history-employee-label').textContent =
    `${employee.employeeNo} - ${employee.fullName || 'Employee'}`;
  document.querySelector('#employee-job-history-count').textContent = 'Loading...';
  document.querySelector('#add-job-history-button').hidden = !canManageHR('create');
  document.querySelector('#add-job-history-button').disabled = true;
  document.querySelector('#employee-job-history-table-body').replaceChildren();
  document.querySelector('#empty-employee-job-history').hidden = true;
  clearMessage(employeeJobHistoryMessage);
  closeJobHistoryEditor();
  populateJobHistoryReferences();
  employeeJobHistoryDialog.showModal();
  void loadEmployeeJobHistory();
}

function populateJobHistoryReferences() {
  const jobSelect = document.querySelector('#job-history-job-code');
  jobSelect.replaceChildren();
  const jobPlaceholder = document.createElement('option');
  jobPlaceholder.value = '';
  jobPlaceholder.textContent = 'Select a job';
  jobSelect.append(jobPlaceholder);
  employeeJobHistoryJobs.forEach((job) => {
    const option = document.createElement('option');
    option.value = job.code;
    option.textContent = `${job.code} - ${job.description}`;
    jobSelect.append(option);
  });

  const departmentSelect = document.querySelector('#job-history-department-code');
  departmentSelect.replaceChildren();
  const departmentPlaceholder = document.createElement('option');
  departmentPlaceholder.value = '';
  departmentPlaceholder.textContent = 'No department';
  departmentSelect.append(departmentPlaceholder);
  employeeJobHistoryDepartments.forEach((department) => {
    const option = document.createElement('option');
    option.value = department.code;
    option.textContent = `${department.code} - ${department.name}`;
    departmentSelect.append(option);
  });
}

async function loadEmployeeJobHistory() {
  if (!selectedHistoryEmployee) {
    return false;
  }

  const requestId = ++employeeJobHistoryRequestId;
  const employeeNo = selectedHistoryEmployee.employeeNo;
  clearMessage(employeeJobHistoryMessage);
  document.querySelector('#employee-job-history-count').textContent = 'Loading...';
  try {
    const result = await apiRequest(
      `/api/employees/${encodeURIComponent(employeeNo)}/job-history`,
      { accessToken: readSession()?.accessToken }
    );
    if (requestId !== employeeJobHistoryRequestId) {
      return false;
    }
    if (!Array.isArray(result.records) || !Array.isArray(result.jobs) ||
        !Array.isArray(result.departments)) {
      throw new Error('Could not load job history. Please try again.');
    }
    employeeJobHistory = result.records;
    employeeJobHistoryJobs = result.jobs;
    employeeJobHistoryDepartments = result.departments;
    populateJobHistoryReferences();
    renderEmployeeJobHistory();
    document.querySelector('#employee-job-history-count').textContent =
      `${employeeJobHistory.length} ${employeeJobHistory.length === 1 ? 'record' : 'records'}`;
    return true;
  } catch (error) {
    if (requestId !== employeeJobHistoryRequestId) {
      return false;
    }
    employeeJobHistory = [];
    renderEmployeeJobHistory();
    document.querySelector('#employee-job-history-count').textContent = '0 records';
    showMessage(employeeJobHistoryMessage, 'error', error.message);
    return false;
  }
}

function renderEmployeeJobHistory() {
  const tableBody = document.querySelector('#employee-job-history-table-body');
  tableBody.replaceChildren();

  employeeJobHistory.forEach((record) => {
    const row = document.createElement('tr');
    appendTextCell(row, record.effectiveDate);
    const job = employeeJobHistoryJobs.find((item) => item.code === record.jobCode);
    appendTextCell(row, job ? `${job.description} (${record.jobCode})` : record.jobCode);
    const department = employeeJobHistoryDepartments.find((item) => item.code === record.departmentCode);
    appendTextCell(row, record.departmentCode
      ? department ? `${department.name} (${record.departmentCode})` : record.departmentCode
      : '—');
    appendTextCell(row, record.salary === null ? '—' : `PHP ${Number(record.salary).toFixed(2)}`);
    appendStampCell(row, record.stamp);

    const actionsCell = document.createElement('td');
    const actionGroup = document.createElement('div');
    actionGroup.className = 'row-actions';
    if (canManageHR('edit')) {
      const editButton = document.createElement('button');
      editButton.type = 'button';
      editButton.className = 'row-action';
      editButton.dataset.jobHistoryAction = 'edit';
      editButton.dataset.jobCode = record.jobCode;
      editButton.dataset.effectiveDate = record.effectiveDate;
      editButton.textContent = 'Edit';
      actionGroup.append(editButton);
    }
    if (canManageHR('delete')) {
      const deleteButton = document.createElement('button');
      deleteButton.type = 'button';
      deleteButton.className = 'row-action';
      deleteButton.dataset.jobHistoryAction = 'delete';
      deleteButton.dataset.jobCode = record.jobCode;
      deleteButton.dataset.effectiveDate = record.effectiveDate;
      deleteButton.textContent = 'Delete';
      actionGroup.append(deleteButton);
    }
    if (!actionGroup.childElementCount) {
      actionGroup.textContent = '—';
    }
    actionsCell.append(actionGroup);
    row.append(actionsCell);
    tableBody.append(row);
  });

  document.querySelector('#add-job-history-button').hidden = !canManageHR('create');
  document.querySelector('#add-job-history-button').disabled =
    !canManageHR('create') || employeeJobHistoryJobs.length === 0;
  document.querySelector('#empty-employee-job-history').hidden = employeeJobHistory.length !== 0;
}

function openJobHistoryEditor(record = null) {
  populateJobHistoryReferences();
  jobHistoryForm.reset();
  clearMessage(jobHistoryFormMessage);
  const isEditing = Boolean(record);
  jobHistoryForm.dataset.jobCode = record?.jobCode || '';
  jobHistoryForm.dataset.effectiveDate = record?.effectiveDate || '';
  document.querySelector('#job-history-form-title').textContent = isEditing ? 'Edit Record' : 'Add Record';
  document.querySelector('#job-history-form-label').textContent = isEditing
    ? 'UPDATE JOB HISTORY'
    : 'JOB HISTORY DETAILS';
  document.querySelector('#job-history-effective-date').value = record?.effectiveDate || '';
  document.querySelector('#job-history-job-code').value = record?.jobCode || '';
  document.querySelector('#job-history-department-code').value = record?.departmentCode || '';
  document.querySelector('#job-history-salary').value = record?.salary ?? '';
  document.querySelector('#save-job-history-button').querySelector('span').textContent =
    isEditing ? 'Save Changes' : 'Add Record';
  jobHistoryForm.hidden = false;
}

function closeJobHistoryEditor() {
  jobHistoryForm.hidden = true;
  jobHistoryForm.reset();
  delete jobHistoryForm.dataset.jobCode;
  delete jobHistoryForm.dataset.effectiveDate;
}

function openPriceHistory(product) {
  selectedPriceProduct = product;
  priceHistory = [];
  document.querySelector('#price-history-stamp-header').hidden = !canViewPriceHistoryStamp();
  document.querySelector('#price-history-product-label').textContent =
    `${product.code} - ${product.description}`;
  document.querySelector('#price-history-count').textContent = 'Loading...';
  document.querySelector('#add-price-button').hidden = !canManageProduct('create');
  clearMessage(priceHistoryMessage);
  closePriceEditor();
  document.querySelector('#price-history-table-body').replaceChildren();
  document.querySelector('#empty-price-history').hidden = true;
  priceHistoryDialog.showModal();
  void loadPriceHistory();
}

async function loadPriceHistory() {
  if (!selectedPriceProduct) {
    return false;
  }

  const requestId = ++priceHistoryRequestId;
  const productCode = selectedPriceProduct.code;
  clearMessage(priceHistoryMessage);
  document.querySelector('#price-history-count').textContent = 'Loading...';
  try {
    const result = await apiRequest(
      `/api/products/${encodeURIComponent(productCode)}/prices`,
      { accessToken: readSession()?.accessToken }
    );
    if (requestId !== priceHistoryRequestId) {
      return false;
    }
    if (!Array.isArray(result.prices)) {
      throw new Error('Could not load price history. Please try again.');
    }
    priceHistory = result.prices;
    renderPriceHistory();
    document.querySelector('#price-history-count').textContent =
      `${priceHistory.length} ${priceHistory.length === 1 ? 'record' : 'records'}`;
    return true;
  } catch (error) {
    if (requestId !== priceHistoryRequestId) {
      return false;
    }
    priceHistory = [];
    renderPriceHistory();
    document.querySelector('#price-history-count').textContent = '0 records';
    showMessage(priceHistoryMessage, 'error', error.message);
    return false;
  }
}

function renderPriceHistory() {
  const tableBody = document.querySelector('#price-history-table-body');
  tableBody.replaceChildren();

  priceHistory.forEach((price) => {
    const row = document.createElement('tr');
    appendTextCell(row, price.effectiveDate);
    appendTextCell(row, `PHP ${Number(price.unitPrice).toFixed(2)}`);
    if (canViewPriceHistoryStamp()) {
      appendStampCell(row, price.stamp);
    }
    const actionsCell = document.createElement('td');
    const actionGroup = document.createElement('div');
    actionGroup.className = 'row-actions';
    if (canManageProduct('edit')) {
      const editButton = document.createElement('button');
      editButton.type = 'button';
      editButton.className = 'row-action';
      editButton.dataset.priceAction = 'edit';
      editButton.dataset.effectiveDate = price.effectiveDate;
      editButton.textContent = 'Edit';
      actionGroup.append(editButton);
    }
    if (canManageProduct('delete')) {
      const deleteButton = document.createElement('button');
      deleteButton.type = 'button';
      deleteButton.className = 'row-action';
      deleteButton.dataset.priceAction = 'delete';
      deleteButton.dataset.effectiveDate = price.effectiveDate;
      deleteButton.textContent = 'Delete';
      actionGroup.append(deleteButton);
    }
    if (!actionGroup.childElementCount) {
      actionGroup.textContent = '—';
    }
    actionsCell.append(actionGroup);
    row.append(actionsCell);
    tableBody.append(row);
  });

  document.querySelector('#add-price-button').hidden = !canManageProduct('create');
  document.querySelector('#empty-price-history').hidden = priceHistory.length !== 0;
}

function canViewPriceHistoryStamp() {
  return ['Admin', 'Superadmin'].includes(currentUser?.role);
}

function openPriceEditor(price = null) {
  priceEditorForm.reset();
  clearMessage(priceFormMessage);
  const isEditing = Boolean(price);
  priceEditorForm.dataset.effectiveDate = price?.effectiveDate || '';
  document.querySelector('#price-editor-title').textContent = isEditing ? 'Edit Price' : 'Add Price';
  document.querySelector('#price-editor-label').textContent = isEditing ? 'UPDATE PRICE' : 'PRICE DETAILS';
  document.querySelector('#price-effective-date').value = price?.effectiveDate || '';
  document.querySelector('#price-unit-price').value = price ? Number(price.unitPrice).toFixed(2) : '';
  setButtonBusy(savePriceButton, false, isEditing ? 'Save Changes' : 'Add Price');
  priceEditorForm.hidden = false;
  document.querySelector('#price-effective-date').focus();
}

function closePriceEditor() {
  priceEditorForm.reset();
  priceEditorForm.dataset.effectiveDate = '';
  priceEditorForm.hidden = true;
  clearMessage(priceFormMessage);
  setButtonBusy(savePriceButton, false, 'Add Price');
}

function openProductEditor(product = null) {
  productForm.reset();
  clearMessage(productFormMessage);
  const isEditing = Boolean(product);
  productForm.dataset.productCode = product?.code || '';
  document.querySelector('#product-dialog-title').textContent = isEditing ? 'Edit Product' : 'Add Product';
  document.querySelector('#product-form-label').textContent = isEditing ? 'UPDATE PRODUCT' : 'PRODUCT DETAILS';
  const codeInput = document.querySelector('#product-form-code');
  codeInput.value = product?.code || '';
  codeInput.readOnly = isEditing;
  document.querySelector('#product-form-description').value = product?.description || '';
  document.querySelector('#product-form-unit').value = product?.unit || 'pc';
  document.querySelector('#product-form-status').value = product?.status || 'Active';
  setButtonBusy(saveProductButton, false, isEditing ? 'Save Changes' : 'Add Product');
  productDialog.showModal();
  document.querySelector(isEditing ? '#product-form-description' : '#product-form-code').focus();
}

function closeProductEditor() {
  productDialog.close();
  productForm.reset();
  productForm.dataset.productCode = '';
  document.querySelector('#product-form-code').readOnly = false;
  clearMessage(productFormMessage);
}

productForm.addEventListener('submit', async (event) => {
  event.preventDefault();
  clearMessage(productFormMessage);
  const productCode = productForm.dataset.productCode;
  const isEditing = Boolean(productCode);
  const formData = new FormData(productForm);
  const body = {
    code: formData.get('code').trim().toUpperCase(),
    description: formData.get('description').trim(),
    unit: formData.get('unit'),
    status: formData.get('status')
  };
  setButtonBusy(saveProductButton, true, isEditing ? 'Saving changes...' : 'Adding product...');

  try {
    await apiRequest(
      isEditing ? `/api/products/${encodeURIComponent(productCode)}` : '/api/products',
      {
        method: isEditing ? 'PATCH' : 'POST',
        accessToken: readSession()?.accessToken,
        body
      }
    );

    closeProductEditor();
    productPage = 1;
    await loadProducts();
    if (!productsMessage.classList.contains('error')) {
      showMessage(productsMessage, 'success', isEditing ? 'Product updated.' : 'Product added.');
    }
  } catch (error) {
    showMessage(productFormMessage, 'error', error.message);
  } finally {
    setButtonBusy(saveProductButton, false, isEditing ? 'Save Changes' : 'Add Product');
  }
});

function openCustomerEditor(customer = null) {
  customerForm.reset();
  clearMessage(customerFormMessage);
  const isEditing = Boolean(customer);
  customerForm.dataset.customerId = customer?.id || '';
  document.querySelector('#customer-dialog-title').textContent = isEditing ? 'Edit Customer' : 'Add Customer';
  document.querySelector('#customer-form-label').textContent = isEditing ? 'UPDATE CUSTOMER' : 'CUSTOMER DETAILS';
  document.querySelector('#customer-full-name').value = customer?.fullName || '';
  document.querySelector('#customer-email').value = customer?.email || '';
  document.querySelector('#customer-phone').value = customer?.phone || '';
  document.querySelector('#customer-form-status').value = customer?.status || 'active';
  setButtonBusy(saveCustomerButton, false, isEditing ? 'Save Changes' : 'Add Customer');
  customerDialog.showModal();
  document.querySelector('#customer-full-name').focus();
}

function closeCustomerEditor() {
  customerDialog.close();
  customerForm.reset();
  customerForm.dataset.customerId = '';
  clearMessage(customerFormMessage);
}

async function openSaleEditor() {
  if (saleDialog.open) {
    return;
  }

  const requestId = ++saleOptionsRequestId;
  saleForm.reset();
  clearMessage(saleFormMessage);
  const date = new Date();
  document.querySelector('#sale-form-date').value =
    `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
  const customerSelect = document.querySelector('#sale-form-customer');
  const salespersonSelect = document.querySelector('#sale-form-salesperson');
  customerSelect.replaceChildren(new Option('Select a customer', ''));
  salespersonSelect.replaceChildren(new Option('Select a salesperson', ''));
  saleDialog.showModal();
  setButtonBusy(saveSaleButton, true, 'Loading options...');

  try {
    const result = await apiRequest('/api/sales/options', {
      accessToken: readSession()?.accessToken
    });
    if (requestId !== saleOptionsRequestId || !saleDialog.open) {
      return;
    }

    result.customers.forEach((customer) => {
      const option = new Option(`${customer.name} (${customer.customerNo})`, customer.customerNo);
      customerSelect.append(option);
    });
    result.salespeople.forEach((salesperson) => {
      const option = new Option(
        `${salesperson.name} (${salesperson.employeeNo})`,
        salesperson.employeeNo
      );
      salespersonSelect.append(option);
    });
    if (!result.customers.length || !result.salespeople.length) {
      showMessage(
        saleFormMessage,
        'error',
        'An active customer and salesperson are required before you can create a sale.'
      );
    }
  } catch (error) {
    if (requestId === saleOptionsRequestId && saleDialog.open) {
      showMessage(saleFormMessage, 'error', error.message);
    }
  } finally {
    if (requestId === saleOptionsRequestId) {
      setButtonBusy(saveSaleButton, false, 'Create Sale');
    }
  }
}

function closeSaleEditor() {
  if (saleDialog.open) {
    saleDialog.close();
  }
  saleForm.reset();
  clearMessage(saleFormMessage);
  setButtonBusy(saveSaleButton, false, 'Create Sale');
}

saleForm.addEventListener('submit', async (event) => {
  event.preventDefault();
  clearMessage(saleFormMessage);
  const formData = new FormData(saleForm);
  const body = {
    saleDate: formData.get('saleDate'),
    customerNo: formData.get('customerNo'),
    salespersonNo: formData.get('salespersonNo')
  };
  setButtonBusy(saveSaleButton, true, 'Creating sale...');

  try {
    const result = await apiRequest('/api/sales', {
      method: 'POST',
      accessToken: readSession()?.accessToken,
      body
    });
    closeSaleEditor();
    salesPage = 1;
    await loadSales();
    if (!salesMessage.classList.contains('error')) {
      showMessage(salesMessage, 'success', `Sale ${result.sale.transactionNo} created.`);
    }
  } catch (error) {
    showMessage(saleFormMessage, 'error', error.message);
  } finally {
    setButtonBusy(saveSaleButton, false, 'Create Sale');
  }
});

function openDepartmentEditor(department = null) {
  departmentForm.reset();
  clearMessage(departmentFormMessage);
  const isEditing = Boolean(department);
  departmentForm.dataset.departmentCode = department?.code || '';
  document.querySelector('#department-dialog-title').textContent =
    isEditing ? 'Edit Department' : 'Add Department';
  document.querySelector('#department-form-label').textContent =
    isEditing ? 'UPDATE DEPARTMENT' : 'DEPARTMENT DETAILS';
  const codeInput = document.querySelector('#department-form-code');
  codeInput.value = department?.code || '';
  codeInput.readOnly = isEditing;
  document.querySelector('#department-form-name').value = department?.name || '';
  setButtonBusy(saveDepartmentButton, false, isEditing ? 'Save Changes' : 'Add Department');
  departmentDialog.showModal();
  document.querySelector(isEditing ? '#department-form-name' : '#department-form-code').focus();
}

function closeDepartmentEditor() {
  if (departmentDialog.open) {
    departmentDialog.close();
  }
  departmentForm.reset();
  departmentForm.dataset.departmentCode = '';
  document.querySelector('#department-form-code').readOnly = false;
  clearMessage(departmentFormMessage);
  setButtonBusy(saveDepartmentButton, false, 'Add Department');
}

function openJobEditor(job = null) {
  jobForm.reset();
  clearMessage(jobFormMessage);
  const isEditing = Boolean(job);
  jobForm.dataset.jobCode = job?.code || '';
  document.querySelector('#job-dialog-title').textContent = isEditing ? 'Edit Job' : 'Add Job';
  document.querySelector('#job-form-label').textContent = isEditing ? 'UPDATE JOB' : 'JOB DETAILS';
  const codeInput = document.querySelector('#job-form-code');
  codeInput.value = job?.code || '';
  codeInput.readOnly = isEditing;
  document.querySelector('#job-form-description').value = job?.description || '';
  setButtonBusy(saveJobButton, false, isEditing ? 'Save Changes' : 'Add Job');
  jobDialog.showModal();
  document.querySelector(isEditing ? '#job-form-description' : '#job-form-code').focus();
}

function closeJobEditor() {
  if (jobDialog.open) {
    jobDialog.close();
  }
  jobForm.reset();
  jobForm.dataset.jobCode = '';
  document.querySelector('#job-form-code').readOnly = false;
  clearMessage(jobFormMessage);
  setButtonBusy(saveJobButton, false, 'Add Job');
}

function openEmployeeEditor(employee = null) {
  employeeForm.reset();
  clearMessage(employeeFormMessage);
  const isEditing = Boolean(employee);
  employeeForm.dataset.employeeNo = employee?.employeeNo || '';
  document.querySelector('#employee-dialog-title').textContent =
    isEditing ? 'Edit Employee' : 'Add Employee';
  document.querySelector('#employee-form-label').textContent =
    isEditing ? 'UPDATE EMPLOYEE' : 'EMPLOYEE DETAILS';

  const employeeNoInput = document.querySelector('#employee-form-number');
  employeeNoInput.value = employee?.employeeNo || '';
  employeeNoInput.readOnly = isEditing;
  document.querySelector('#employee-form-first-name').value = employee?.firstName || '';
  document.querySelector('#employee-form-last-name').value = employee?.lastName || '';
  document.querySelector('#employee-form-gender').value = employee?.gender || '';
  document.querySelector('#employee-form-birth-date').value = employee?.birthDate || '';
  document.querySelector('#employee-form-hire-date').value = employee?.hireDate || '';
  document.querySelector('#employee-form-separation-date').value = employee?.separationDate || '';
  setButtonBusy(saveEmployeeButton, false, isEditing ? 'Save Changes' : 'Add Employee');
  employeeDialog.showModal();
  document.querySelector(isEditing ? '#employee-form-first-name' : '#employee-form-number').focus();
}

function closeEmployeeEditor() {
  if (employeeDialog.open) {
    employeeDialog.close();
  }
  employeeForm.reset();
  employeeForm.dataset.employeeNo = '';
  document.querySelector('#employee-form-number').readOnly = false;
  clearMessage(employeeFormMessage);
  setButtonBusy(saveEmployeeButton, false, 'Add Employee');
}

customerForm.addEventListener('submit', async (event) => {
  event.preventDefault();
  clearMessage(customerFormMessage);
  const customerId = customerForm.dataset.customerId;
  const formData = new FormData(customerForm);
  const body = {
    fullName: formData.get('fullName').trim(),
    email: formData.get('email').trim(),
    phone: formData.get('phone').trim(),
    status: formData.get('status')
  };
  setButtonBusy(saveCustomerButton, true, customerId ? 'Saving changes...' : 'Adding customer...');

  try {
    await apiRequest(
      customerId ? `/api/customers/${encodeURIComponent(customerId)}` : '/api/customers',
      {
        method: customerId ? 'PATCH' : 'POST',
        accessToken: readSession()?.accessToken,
        body
      }
    );

    closeCustomerEditor();
    customerPage = 1;
    await loadCustomers();
    if (!customersMessage.classList.contains('error')) {
      showMessage(customersMessage, 'success', customerId ? 'Customer updated.' : 'Customer added.');
    }
  } catch (error) {
    showMessage(customerFormMessage, 'error', error.message);
  } finally {
    setButtonBusy(saveCustomerButton, false, customerId ? 'Save Changes' : 'Add Customer');
  }
});

function renderUsers() {
  const query = document.querySelector('#user-search').value.trim().toLowerCase();
  const filteredUsers = users.filter((user) =>
    [user.fullName, user.email, user.role, user.status]
      .some((value) => String(value || '').toLowerCase().includes(query))
  );
  const tableBody = document.querySelector('#users-table-body');
  tableBody.replaceChildren();

  filteredUsers.forEach((user) => {
    const row = document.createElement('tr');
    appendTextCell(row, user.fullName || '—');
    appendTextCell(row, user.email || '—');
    appendTextCell(row, user.role || 'User');

    const statusCell = document.createElement('td');
    const status = document.createElement('span');
    status.className = `user-status ${user.status || 'pending'}`;
    status.textContent = user.status || 'pending';
    statusCell.append(status);
    row.append(statusCell);
    appendStampCell(row, user.stamp);

    const actions = document.createElement('td');
    const actionGroup = document.createElement('div');
    actionGroup.className = 'row-actions';
    if (user.status === 'pending' && currentUser?.role === 'Superadmin') {
      actionGroup.append(createUserAction('Approve', 'approve', user));
    }
    actionGroup.append(
      ...(canManageUser(user) ? [createUserAction('Edit', 'edit', user)] : []),
      ...(canAssignRights(user) ? [createUserAction('Rights', 'rights', user)] : []),
      ...(canBlockUser(user)
        ? [createUserAction(user.status === 'blocked' ? 'Unblock' : 'Block', 'block', user, user.id === currentUser?.id)]
        : [])
    );
    actions.append(actionGroup);
    row.append(actions);
    tableBody.append(row);
  });

  document.querySelector('#user-count').textContent =
    `${filteredUsers.length} ${filteredUsers.length === 1 ? 'user' : 'users'}`;
  document.querySelector('#empty-users').hidden = filteredUsers.length !== 0;
}

function canManageUser(user) {
  if (user.role === 'Superadmin') {
    return false;
  }
  return currentUser?.role === 'Superadmin' || (currentUser?.role === 'Admin' && user.role === 'User');
}

function canBlockUser(user) {
  return user.role === 'Superadmin'
    ? currentUser?.role === 'Superadmin' && user.id !== currentUser?.id
    : currentUser?.role === 'Superadmin' || (currentUser?.role === 'Admin' && user.role === 'User');
}

function canAssignRights(user) {
  if (user.role === 'Superadmin' || user.id === currentUser?.id) {
    return false;
  }
  return currentUser?.role === 'Superadmin' || (currentUser?.role === 'Admin' && user.role === 'User');
}

function createEmptyPermissions() {
  return Object.fromEntries(moduleDefinitions.map(({ id }) => [
    id,
    Object.fromEntries(permissionActionsFor(id).map((action) => [action, false]))
  ]));
}

function createModulePermissions(enabled = {}) {
  const permissions = createEmptyPermissions();
  Object.entries(enabled).forEach(([moduleId, actions]) => {
    if (permissions[moduleId]) {
      actions.forEach((action) => {
        if (permissionActionsFor(moduleId).includes(action)) {
          permissions[moduleId][action] = true;
        }
      });
    }
  });
  return permissions;
}

function normalizePermissions(value) {
  if (Array.isArray(value)) {
    return createModulePermissions(Object.fromEntries(value.map((moduleId) => [moduleId, ['view']])));
  }
  const normalized = createEmptyPermissions();
  if (!value || typeof value !== 'object') {
    return normalized;
  }
  moduleDefinitions.forEach(({ id }) => {
    permissionActionsFor(id).forEach((action) => {
      normalized[id][action] = value[id]?.[action] === true;
    });
  });
  return normalized;
}

function hasModuleRight(user, moduleId, action) {
  if (['Admin', 'Superadmin'].includes(user?.role)) {
    return true;
  }
  const permissions = normalizePermissions(user?.permissions);
  if (permissions[moduleId]?.[action] === true) {
    return true;
  }
  return moduleId === 'reports' && action === 'view' &&
    reportPermissionActions.some((reportAction) =>
      permissions.reports[reportAction] === true &&
      (reportAction !== 'view_employee_job_history' || permissions.hr.view_job_history === true)
    );
}

function permissionActionsFor(moduleId) {
  if (moduleId === 'hr') return hrPermissionActions;
  if (moduleId === 'reports') return [...permissionActions, ...reportPermissionActions];
  return permissionActions;
}

function buildRightsMatrix() {
  const body = document.querySelector('#rights-table-body');
  body.replaceChildren();
  moduleDefinitions.forEach(({ id, title }) => {
    const row = document.createElement('tr');
    const moduleCell = document.createElement('th');
    moduleCell.scope = 'row';
    const label = document.createElement('label');
    label.className = 'rights-module-label';
    const moduleToggle = document.createElement('input');
    moduleToggle.type = 'checkbox';
    moduleToggle.dataset.moduleToggle = id;
    moduleToggle.setAttribute('aria-label', `${title} module access`);
    label.append(moduleToggle, document.createTextNode(title));
    moduleCell.append(label);
    row.append(moduleCell);
    permissionActionColumns.forEach((action) => {
      const cell = document.createElement('td');
      if (!permissionActionsFor(id).includes(action)) {
        cell.textContent = '—';
        row.append(cell);
        return;
      }
      const checkbox = document.createElement('input');
      checkbox.type = 'checkbox';
      checkbox.dataset.module = id;
      checkbox.dataset.moduleAction = action;
      const actionLabel = {
        view_job_history: 'View Job History',
        view_product_master_list: 'Product Master List',
        view_active_employees: 'Active Employees',
        view_all_employees: 'All Employees',
        view_employee_job_history: 'Employee Job History',
        view_top_customers: 'Top Customers',
        view_top_products: 'Top Products',
        view_top_sales: 'Top Sales',
        view_balance_per_transaction: 'Balance per Transaction',
        view_balance_per_customer: 'Balance per Customer'
      }[action] || action;
      checkbox.setAttribute('aria-label', `${title}: ${actionLabel}`);
      cell.append(checkbox);
      row.append(cell);
    });
    body.append(row);
  });
}

function setAllRights(checked) {
  document.querySelectorAll('#rights-table-body input').forEach((input) => {
    input.checked = checked;
    input.indeterminate = false;
  });
}

function readRightsMatrix() {
  const permissions = createEmptyPermissions();
  moduleDefinitions.forEach(({ id }) => {
    permissionActionsFor(id).forEach((action) => {
      permissions[id][action] = document.querySelector(
        `#rights-table-body [data-module="${id}"][data-module-action="${action}"]`
      ).checked;
    });
  });
  return permissions;
}

function hasAccessibleReportRight(permissions) {
  return reportPermissionActions.some((action) =>
    permissions.reports[action] === true &&
    (action !== 'view_employee_job_history' || permissions.hr.view_job_history === true)
  );
}

function syncReportsModuleView() {
  const permissions = readRightsMatrix();
  document.querySelector('[data-module="reports"][data-module-action="view"]').checked =
    hasAccessibleReportRight(permissions);
}

function updateModuleToggle(moduleId) {
  const moduleToggle = document.querySelector(`[data-module-toggle="${moduleId}"]`);
  const moduleActions = [...document.querySelectorAll(`[data-module="${moduleId}"]`)];
  moduleToggle.checked = moduleActions.some((action) => action.checked);
  moduleToggle.indeterminate = moduleActions.some((action) => action.checked) &&
    moduleActions.some((action) => !action.checked);
}

function openRightsDialog(user) {
  clearMessage(rightsMessage);
  rightsForm.dataset.userId = user.id;
  document.querySelector('#rights-user-label').textContent =
    `${user.fullName || user.email} · ${user.role}`;
  const permissions = normalizePermissions(user.permissions);
  if (hasAccessibleReportRight(permissions)) {
    permissions.reports.view = true;
  }
  moduleDefinitions.forEach(({ id }) => {
    permissionActionsFor(id).forEach((action) => {
      document.querySelector(
        `#rights-table-body [data-module="${id}"][data-module-action="${action}"]`
      ).checked = permissions[id][action];
    });
    const moduleToggle = document.querySelector(`[data-module-toggle="${id}"]`);
    const actions = permissionActionsFor(id).map((action) => permissions[id][action]);
    moduleToggle.checked = actions.every(Boolean);
    moduleToggle.indeterminate = actions.some(Boolean) && actions.some((enabled) => !enabled);
  });
  rightsDialog.showModal();
}

function appendTextCell(row, value) {
  const cell = document.createElement('td');
  cell.textContent = value;
  row.append(cell);
}

function appendStampCell(row, value) {
  const cell = document.createElement('td');
  const stamp = document.createElement('span');
  stamp.className = 'activity-stamp';

  if (typeof value === 'string') {
    stamp.textContent = value.trim() || '—';
  } else if (value && typeof value === 'object' &&
    typeof value.action === 'string' &&
    typeof value.actor === 'string' &&
    typeof value.at === 'string') {
    const stampAt = new Date(value.at);
    const dateParts = Number.isFinite(stampAt.getTime())
      ? new Intl.DateTimeFormat('en-US', {
          timeZone: 'Asia/Manila',
          year: 'numeric',
          month: '2-digit',
          day: '2-digit',
          hour: 'numeric',
          minute: '2-digit',
          hour12: true
        }).formatToParts(stampAt).reduce((parts, part) => {
          parts[part.type] = part.value;
          return parts;
        }, {})
      : null;
    const formattedStampDate = dateParts?.dayPeriod
      ? `${dateParts.year}-${dateParts.month}-${dateParts.day} ${dateParts.hour}:${dateParts.minute} ${dateParts.dayPeriod}`
      : '';
    stamp.textContent = formattedStampDate
      ? `${value.action} ${value.actor} ${formattedStampDate}`
      : '—';
  } else {
    stamp.textContent = '—';
  }

  stamp.title = stamp.textContent;
  cell.append(stamp);
  row.append(cell);
}

function formatUnitPrice(value) {
  const price = Number(value);
  return Number.isFinite(price) && price > 0 ? `PHP ${price.toFixed(2)}` : 'Not set';
}

function formatCurrency(value) {
  const amount = Number(value);
  return Number.isFinite(amount) ? `PHP ${amount.toFixed(2)}` : '—';
}

function createUserAction(label, action, user, disabled = false) {
  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'row-action';
  button.dataset.userAction = action;
  button.dataset.userId = user.id;
  button.textContent = label;
  button.disabled = disabled;
  if (disabled) {
    button.title = 'You cannot block your own administrator account.';
  }
  return button;
}

function openUserEditor(user = null) {
  userForm.reset();
  clearMessage(userFormMessage);
  userForm.dataset.userId = user?.id || '';
  const isEditing = Boolean(user);
  document.querySelector('#user-form-title').textContent = isEditing ? 'Edit User' : 'Add User';
  document.querySelector('#user-form-label').textContent = isEditing ? 'UPDATE ACCOUNT' : 'NEW ACCOUNT';
  document.querySelector('#user-full-name').value = user?.fullName || '';
  document.querySelector('#user-email').value = user?.email || '';
  document.querySelector('#user-role').value = user?.role === 'Admin' ? 'Admin' : 'User';
  userForm.dataset.originalRole = user?.role || 'User';
  const canChangeRole = currentUser?.role === 'Superadmin' && user?.id !== currentUser?.id;
  document.querySelector('#user-role-field').hidden = !canChangeRole;
  document.querySelector('#user-password-field').hidden = isEditing;
  document.querySelector('#user-password').required = !isEditing;
  document.querySelector('#user-form-note').textContent = isEditing
    ? user?.id === currentUser?.id
      ? 'Your own administrator role cannot be changed here.'
      : currentUser?.role === 'Admin'
        ? 'Admins can edit User accounts. Use Rights to manage their module access.'
        : 'Superadmins can manage User and Admin accounts.'
    : 'This account is active immediately. Share its temporary password securely.';
  setButtonBusy(saveUserButton, false, isEditing ? 'Save Changes' : 'Add User');
  userForm.hidden = false;
  document.querySelector('#user-full-name').focus();
  userForm.scrollIntoView({ behavior: 'smooth', block: 'center' });
}

function closeUserEditor() {
  if (!userForm) {
    return;
  }
  userForm.hidden = true;
  userForm.reset();
  userForm.dataset.userId = '';
  clearMessage(userFormMessage);
}

function showResetPanel() {
  resetCard.hidden = false;
  authGrid.classList.remove('single-mode');
  authGrid.classList.add('reset-mode');
}

function startOtpCooldown(seconds) {
  clearOtpCooldown();
  let remaining = Math.max(1, Number(seconds) || 60);
  resendOtpButton.disabled = true;

  const updateCountdown = () => {
    resendOtpButton.textContent = `Resend OTP (${remaining}s)`;
    if (remaining <= 0) {
      clearOtpCooldown();
      return;
    }
    remaining -= 1;
  };

  updateCountdown();
  otpResendTimer = setInterval(updateCountdown, 1000);
}

function clearOtpCooldown() {
  if (otpResendTimer) clearInterval(otpResendTimer);
  otpResendTimer = null;
  resendOtpButton.disabled = false;
  resendOtpButton.textContent = 'Resend OTP';
}

function showLoginPanel() {
  clearOtpCooldown();
  pendingResetEmail = '';
  authGrid.classList.remove('reset-mode');
  authGrid.classList.add('single-mode');
  loginCard.hidden = false;
  registerCard.hidden = true;
  resetCard.hidden = true;
  resetRequestForm.hidden = false;
  resetPasswordForm.hidden = true;
  clearMessage(resetRequestMessage);
  clearMessage(resetPasswordMessage);
}

function saveSession(session) {
  sessionStorage.setItem(storageKey, JSON.stringify(session));
}

function readSession() {
  try {
    const session = JSON.parse(sessionStorage.getItem(storageKey) || 'null');
    return session && typeof session.accessToken === 'string' ? session : null;
  } catch {
    return null;
  }
}

function clearSession() {
  sessionStorage.removeItem(storageKey);
}

function resetPasswordToggles(form) {
  form.querySelectorAll('[data-password-toggle]').forEach((button) => {
    button.textContent = 'Show';
    button.setAttribute('aria-pressed', 'false');
    button.setAttribute(
      'aria-label',
      button.dataset.passwordToggle.includes('confirm') ? 'Show confirmation password' : 'Show password'
    );
  });
}

function setButtonBusy(button, busy, label) {
  button.disabled = busy;
  button.querySelector('span').textContent = label;
}

function showMessage(element, type, message) {
  element.textContent = message;
  element.className = `form-message ${type}`;
  element.hidden = false;
}

function clearMessage(element) {
  element.textContent = '';
  element.className = 'form-message';
  element.hidden = true;
}

restoreSession();
