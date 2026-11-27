import assert from 'node:assert/strict';

const BASE = 'http://127.0.0.1:5000/api';

async function req(path, { method = 'GET', body, token } = {}) {
  const res = await fetch(`${BASE}${path}`, {
    method,
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    ...(body ? { body: JSON.stringify(body) } : {}),
  });
  const data = await res.json().catch(() => ({}));
  return { status: res.status, data };
}

async function run() {
  // 1. Health check
  const health = await req('/health');
  assert.equal(health.status, 200);
  assert.equal(health.data.environment, 'development');

  // 2. Unauthenticated request blocked
  const unauth = await req('/customers');
  assert.equal(unauth.status, 401);

  // 3. Login as seeded owner (both /api/auth/login and /auth/login)
  const loginNoPrefix = await fetch('http://127.0.0.1:5000/auth/login', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: 'owner@shivammobile.in', password: 'Admin@123' }),
  });
  assert.equal(loginNoPrefix.status, 200);

  const login = await req('/auth/login', {
    method: 'POST',
    body: { email: 'owner@shivammobile.in', password: 'Admin@123' },
  });
  assert.equal(login.status, 200);
  assert.ok(login.data.token);
  const token = login.data.token;

  // 4. Dashboard KPIs
  const dash = await req('/reports/dashboard', { token });
  assert.equal(dash.status, 200);
  assert.equal(dash.data.kpis.totalCustomers, 8);
  assert.equal(dash.data.kpis.totalRepairOrders, 6);
  assert.ok(dash.data.lowStockProducts.length >= 3);

  // 5. Customer CRUD + History
  const createdCust = await req('/customers', {
    method: 'POST',
    token,
    body: { name: 'Test Buyer', phone: '9811122233', email: 'test@buyer.in', address: 'Pune' },
  });
  assert.equal(createdCust.status, 201);
  assert.match(createdCust.data.customerId, /^CUST-/);

  // 6. Product CRUD + Stock Check
  const createdProd = await req('/products', {
    method: 'POST',
    token,
    body: {
      name: 'Test MagSafe Stand',
      category: 'Cases & Covers',
      brand: 'Spigen',
      model: 'Universal',
      purchasePrice: 500,
      sellingPrice: 1000,
      stockQuantity: 5,
      lowStockThreshold: 2,
    },
  });
  assert.equal(createdProd.status, 201);
  const prodId = createdProd.data._id;

  // 7. Reject negative stock sale
  const oversell = await req('/sales', {
    method: 'POST',
    token,
    body: {
      customerId: createdCust.data._id,
      items: [{ productId: prodId, quantity: 6, unitPrice: 1000 }],
      discount: 0,
      gstRate: 0,
      paymentStatus: 'Paid',
      paymentMethod: 'Cash',
    },
  });
  assert.equal(oversell.status, 400);

  // 8. Multi-item / partial sale decrements stock automatically
  const saleRes = await req('/sales', {
    method: 'POST',
    token,
    body: {
      customerId: createdCust.data._id,
      items: [
        { productId: prodId, quantity: 2, unitPrice: 1000, warranty: true, warrantyDuration: '6 Months' },
      ],
      discount: 200,
      gstRate: 10,
      paymentStatus: 'Partial',
      paidAmount: 1000,
      paymentMethod: 'UPI',
    },
  });
  assert.equal(saleRes.status, 201);
  // Subtotal = 2000, discount = 200 -> taxable 1800, 10% GST = 180 -> total 1980, paid 1000, remaining 980
  assert.equal(saleRes.data.sale.totalAmount, 1980);
  assert.equal(saleRes.data.sale.remainingAmount, 980);
  assert.equal(saleRes.data.sale.paymentStatus, 'Partial');

  const prodAfter = await req(`/products?search=${createdProd.data.productId}`, { token });
  assert.equal(prodAfter.data[0].stockQuantity, 3);

  // 9. Prevent duplicate payment via idempotencyKey + complete balance payment
  const idemKey = `test-idem-${Date.now()}`;
  const pay1 = await req('/payments', {
    method: 'POST',
    token,
    body: {
      invoiceId: saleRes.data.invoice._id,
      amount: 980,
      paymentMethod: 'Cash',
      idempotencyKey: idemKey,
    },
  });
  assert.equal(pay1.status, 201);
  assert.equal(pay1.data.invoice.paymentStatus, 'Paid');
  assert.equal(pay1.data.invoice.remainingBalance, 0);

  const dupPay = await req('/payments', {
    method: 'POST',
    token,
    body: {
      invoiceId: saleRes.data.invoice._id,
      amount: 100,
      paymentMethod: 'Cash',
      idempotencyKey: idemKey,
    },
  });
  assert.equal(dupPay.status, 409);

  // 10. Mobile Repair Order (single total repairAmount) + Status Update
  const repRes = await req('/repairs', {
    method: 'POST',
    token,
    body: {
      customerId: createdCust.data._id,
      mobileBrand: 'Samsung',
      mobileModel: 'Galaxy A55',
      imeiNumber: '351234567890123',
      problemDescription: 'Screen replacement',
      partsUsed: 'Original AMOLED Display',
      repairAmount: 4000,
      discount: 0,
      gstRate: 0,
      advancePayment: 1500,
      paymentMethod: 'UPI',
      warranty: true,
      warrantyDuration: '90 Days',
    },
  });
  assert.equal(repRes.status, 201);
  assert.equal(repRes.data.repair.totalAmount, 4000);
  assert.equal(repRes.data.repair.remainingPayment, 2500);
  assert.equal(repRes.data.repair.paymentStatus, 'Partial');
  assert.equal(repRes.data.invoice.items.length, 1);
  assert.equal(repRes.data.invoice.items[0].totalPrice, 4000);

  const statusPatch = await req(`/repairs/${repRes.data.repair._id}/status`, {
    method: 'PATCH',
    token,
    body: { status: 'In Progress' },
  });
  assert.equal(statusPatch.status, 200);
  assert.equal(statusPatch.data.status, 'In Progress');

  // 11. Customer history includes both sale & repair
  const custHist = await req(`/customers/${createdCust.data._id}`, { token });
  assert.equal(custHist.status, 200);
  assert.equal(custHist.data.sales.length, 1);
  assert.equal(custHist.data.repairs.length, 1);

  // 12. Reports analytics endpoint
  const analytics = await req('/reports/analytics', { token });
  assert.equal(analytics.status, 200);
  assert.ok(analytics.data.profitSummary.combinedEstimatedProfit > 0);
  assert.ok(analytics.data.bestSellingProducts.length > 0);

  // 13. Custom/manual product sale without pre-added inventory + search by phone model & product name
  const customSale = await req('/sales', {
    method: 'POST',
    token,
    body: {
      customerId: createdCust.data._id,
      items: [
        {
          isCustom: true,
          productName: 'Matte Privacy Glass',
          brand: 'ESR',
          model: 'iPhone 15 Pro Max',
          quantity: 1,
          unitPrice: 799,
          warranty: true,
          warrantyDuration: '30 Days',
        },
      ],
      discount: 0,
      gstRate: 0,
      paymentStatus: 'Paid',
      paymentMethod: 'Cash',
    },
  });
  assert.equal(customSale.status, 201);
  assert.equal(customSale.data.sale.items[0].isCustom, true);
  assert.equal(customSale.data.sale.items[0].model, 'iPhone 15 Pro Max');

  const searchSaleByModel = await req('/sales?search=iPhone%2015%20Privacy', { token });
  assert.equal(searchSaleByModel.status, 200);
  assert.ok(searchSaleByModel.data.some((s) => s._id === customSale.data.sale._id));

  const searchProdByToken = await req('/products?search=Spigen%20iPhone%2015', { token });
  assert.equal(searchProdByToken.status, 200);
  assert.ok(searchProdByToken.data.length >= 1);

  const searchInvByModel = await req('/invoices?search=Galaxy%20A55', { token });
  assert.equal(searchInvByModel.status, 200);
  assert.ok(searchInvByModel.data.length >= 1);

  console.log('ALL 13 E2E API & BUSINESS LOGIC CHECKS PASSED!');
}

run().catch((err) => {
  console.error('E2E Verification Failed:', err);
  process.exit(1);
});
