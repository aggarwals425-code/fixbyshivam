import 'dotenv/config';
import mongoose from 'mongoose';
import { connectDB } from '../config/db.js';
import Counter, { getNextCode } from '../models/Counter.js';
import User from '../models/User.js';
import Settings from '../models/Settings.js';
import Customer from '../models/Customer.js';
import Product from '../models/Product.js';
import Sale from '../models/Sale.js';
import Repair from '../models/Repair.js';
import Invoice from '../models/Invoice.js';
import Payment from '../models/Payment.js';
import { computeTotals, computePaymentState } from '../utils/billing.js';

const daysAgo = (n, hour = 11) => {
  const d = new Date();
  d.setDate(d.getDate() - n);
  d.setHours(hour, 15, 0, 0);
  return d;
};

const daysAhead = (n) => {
  const d = new Date();
  d.setDate(d.getDate() + n);
  d.setHours(18, 0, 0, 0);
  return d;
};

export async function runSeed() {
  if (process.env.NODE_ENV === 'production') {
    throw new Error('Refusing to seed sample data into the PRODUCTION database!');
  }

  await connectDB();

  await Promise.all([
    Counter.deleteMany({}),
    User.deleteMany({}),
    Settings.deleteMany({}),
    Customer.deleteMany({}),
    Product.deleteMany({}),
    Sale.deleteMany({}),
    Repair.deleteMany({}),
    Invoice.deleteMany({}),
    Payment.deleteMany({}),
  ]);

  const passwordHash = await User.hashPassword('Admin@123');
  await User.create({
    name: 'Shivam Sharma',
    email: 'owner@shivammobile.in',
    passwordHash,
    role: 'owner',
  });

  await Settings.create({
    key: 'shop_settings',
    shopName: 'Shivam Mobile & Repair Hub',
    tagline: 'Genuine Mobile Accessories & Certified Chip-Level Repair Studio',
    phone: '+91 98230 45120',
    email: 'billing@shivammobile.in',
    address: 'Shop 14, Ground Floor, Tech Plaza, FC Road, Pune - 411004',
    gstin: '27AABCS1429B1Z5',
    defaultGstRate: 18,
    lowStockThreshold: 5,
    currencySymbol: '₹',
  });

  const customerInputs = [
    { name: 'Aarav Kulkarni', phone: '9822011401', email: 'aarav.k@gmail.com', address: 'Kothrud, Pune', dateAdded: daysAgo(28) },
    { name: 'Priya Deshmukh', phone: '9765422310', email: 'priya.deshmukh@yahoo.com', address: 'Viman Nagar, Pune', dateAdded: daysAgo(22) },
    { name: 'Rohan Joshi', phone: '9890133422', email: 'rohan.j@outlook.com', address: 'Baner, Pune', dateAdded: daysAgo(18) },
    { name: 'Sneha Patil', phone: '9921044533', email: 'sneha.patil@gmail.com', address: 'Shivajinagar, Pune', dateAdded: daysAgo(14) },
    { name: 'Vikram Mehta', phone: '9850055644', email: '', address: 'Aundh, Pune', dateAdded: daysAgo(10) },
    { name: 'Neha Verma', phone: '9766166755', email: 'neha.v@gmail.com', address: 'Wakad, Pune', dateAdded: daysAgo(6) },
    { name: 'Siddharth Rao', phone: '9823477866', email: '', address: 'Hadapsar, Pune', dateAdded: daysAgo(3) },
    { name: 'Ananya Nair', phone: '9970588977', email: 'ananya.nair@gmail.com', address: 'Kalyani Nagar, Pune', dateAdded: daysAgo(1) },
  ];

  const customers = [];
  for (const c of customerInputs) {
    const customerId = await getNextCode('customer', 'CUST', { startAt: 1000, pad: 4 });
    customers.push(await Customer.create({ ...c, customerId }));
  }

  const productInputs = [
    {
      name: 'Apple 20W USB-C Power Adapter',
      category: 'Chargers & Cables',
      brand: 'Apple',
      model: 'MHJA3HN/A',
      purchasePrice: 1250,
      sellingPrice: 1799,
      stockQuantity: 18,
      lowStockThreshold: 5,
      description: 'Original Apple 20W fast PD wall charger',
    },
    {
      name: 'Samsung 45W Super Fast Charger 2.0',
      category: 'Chargers & Cables',
      brand: 'Samsung',
      model: 'EP-T4510',
      purchasePrice: 1650,
      sellingPrice: 2499,
      stockQuantity: 4,
      lowStockThreshold: 5,
      description: 'Includes 5A USB-C to USB-C cable',
    },
    {
      name: 'Spigen Ultra Hybrid MagFit Case',
      category: 'Cases & Covers',
      brand: 'Spigen',
      model: 'iPhone 15 Pro',
      purchasePrice: 850,
      sellingPrice: 1499,
      stockQuantity: 14,
      lowStockThreshold: 5,
      description: 'Crystal clear anti-yellowing MagSafe case',
    },
    {
      name: 'OnePlus Bullets Wireless Z2 ANC',
      category: 'Earphones & Audio',
      brand: 'OnePlus',
      model: 'E508A',
      purchasePrice: 1400,
      sellingPrice: 2199,
      stockQuantity: 11,
      lowStockThreshold: 4,
      description: '45dB Hybrid ANC neckband earphones',
    },
    {
      name: 'boAt Airdopes 141 TWS Earbuds',
      category: 'Earphones & Audio',
      brand: 'boAt',
      model: 'Airdopes 141',
      purchasePrice: 780,
      sellingPrice: 1299,
      stockQuantity: 22,
      lowStockThreshold: 6,
      description: '42H playback with ASAP charge',
    },
    {
      name: 'ESR Armorite Tempered Glass (2-Pack)',
      category: 'Screen Protectors',
      brand: 'ESR',
      model: 'iPhone 15 / 15 Pro',
      purchasePrice: 420,
      sellingPrice: 899,
      stockQuantity: 3,
      lowStockThreshold: 5,
      description: '9H hardness edge-to-edge alignment frame',
    },
    {
      name: 'Anker PowerCore 10000mAh PD',
      category: 'Power Banks',
      brand: 'Anker',
      model: 'A1263',
      purchasePrice: 1550,
      sellingPrice: 2399,
      stockQuantity: 9,
      lowStockThreshold: 4,
      description: 'Compact 22.5W two-way USB-C power bank',
    },
    {
      name: 'Belkin Braided USB-C to Lightning 1.2m',
      category: 'Chargers & Cables',
      brand: 'Belkin',
      model: 'CAA004',
      purchasePrice: 680,
      sellingPrice: 1199,
      stockQuantity: 16,
      lowStockThreshold: 5,
      description: 'MFi certified double-braided nylon cable',
    },
    {
      name: 'Noise ColorFit Pro 5 Smartwatch',
      category: 'Smartwatches & Wearables',
      brand: 'Noise',
      model: 'ColorFit Pro 5',
      purchasePrice: 2450,
      sellingPrice: 3499,
      stockQuantity: 6,
      lowStockThreshold: 3,
      description: '1.85" AMOLED Bluetooth calling smartwatch',
    },
    {
      name: 'SanDisk Ultra Dual Drive Luxe 128GB',
      category: 'Storage & Adapters',
      brand: 'SanDisk',
      model: 'SDDDC4-128G',
      purchasePrice: 720,
      sellingPrice: 1149,
      stockQuantity: 2,
      lowStockThreshold: 5,
      description: 'All-metal USB Type-C and Type-A flash drive',
    },
    {
      name: 'iPhone 13 Original Grade Battery Pack',
      category: 'Batteries & Spare Parts',
      brand: 'Apple OEM',
      model: 'A2655',
      purchasePrice: 1850,
      sellingPrice: 3100,
      stockQuantity: 7,
      lowStockThreshold: 3,
      description: 'Zero-cycle high-capacity replacement battery',
    },
    {
      name: 'Ringke Onyx Matte Armor Case',
      category: 'Cases & Covers',
      brand: 'Ringke',
      model: 'Galaxy S24 Ultra',
      purchasePrice: 620,
      sellingPrice: 1099,
      stockQuantity: 15,
      lowStockThreshold: 5,
      description: 'Shockproof anti-fingerprint grip case',
    },
  ];

  const products = [];
  for (const p of productInputs) {
    const productId = await getNextCode('product', 'PROD', { startAt: 1000, pad: 4 });
    products.push(await Product.create({ ...p, productId }));
  }

  const year = new Date().getFullYear();

  const seedSalesConfig = [
    {
      customer: customers[0],
      saleDate: daysAgo(18, 12),
      lines: [
        { product: products[0], quantity: 1, warranty: true, warrantyDuration: '1 Year Brand Warranty' },
        { product: products[2], quantity: 1, warranty: false, warrantyDuration: '' },
      ],
      discount: 100,
      gstRate: 18,
      paidMode: 'full',
      paymentMethod: 'UPI',
    },
    {
      customer: customers[1],
      saleDate: daysAgo(11, 15),
      lines: [
        { product: products[3], quantity: 1, warranty: true, warrantyDuration: '1 Year Warranty' },
        { product: products[5], quantity: 2, warranty: false, warrantyDuration: '' },
      ],
      discount: 150,
      gstRate: 18,
      paidMode: 'full',
      paymentMethod: 'Card',
    },
    {
      customer: customers[2],
      saleDate: daysAgo(5, 17),
      lines: [
        { product: products[8], quantity: 1, warranty: true, warrantyDuration: '1 Year Brand Warranty' },
        { product: products[7], quantity: 1, warranty: true, warrantyDuration: '6 Months Warranty' },
      ],
      discount: 200,
      gstRate: 18,
      paidMode: 'partial',
      partialAmount: 3000,
      paymentMethod: 'UPI',
    },
    {
      customer: customers[4],
      saleDate: daysAgo(2, 13),
      lines: [
        { product: products[6], quantity: 2, warranty: true, warrantyDuration: '18 Months Warranty' },
      ],
      discount: 0,
      gstRate: 18,
      paidMode: 'unpaid',
      paymentMethod: 'Cash',
    },
    {
      customer: customers[6],
      saleDate: daysAgo(0, 10),
      lines: [
        { product: products[4], quantity: 2, warranty: true, warrantyDuration: '1 Year Warranty' },
        { product: products[9], quantity: 1, warranty: true, warrantyDuration: '5 Years Warranty' },
      ],
      discount: 100,
      gstRate: 18,
      paidMode: 'full',
      paymentMethod: 'Cash',
    },
    {
      customer: customers[7],
      saleDate: daysAgo(0, 14),
      lines: [
        { product: products[1], quantity: 1, warranty: true, warrantyDuration: '6 Months Warranty' },
        { product: products[11], quantity: 1, warranty: false, warrantyDuration: '' },
      ],
      discount: 0,
      gstRate: 18,
      paidMode: 'partial',
      partialAmount: 2500,
      paymentMethod: 'UPI',
    },
  ];

  for (const cfg of seedSalesConfig) {
    const saleId = await getNextCode('sale', 'SALE', { startAt: 1000, pad: 4 });
    const invoiceNumber = await getNextCode('invoice', `INV-${year}`, { startAt: 0, pad: 4 });

    const items = cfg.lines.map((l) => ({
      product: l.product._id,
      productId: l.product.productId,
      productName: l.product.name,
      quantity: l.quantity,
      unitPrice: l.product.sellingPrice,
      purchasePrice: l.product.purchasePrice,
      totalPrice: l.product.sellingPrice * l.quantity,
      warranty: l.warranty,
      warrantyDuration: l.warrantyDuration,
    }));

    const subtotal = items.reduce((sum, i) => sum + i.totalPrice, 0);
    const totals = computeTotals({ subtotal, discount: cfg.discount, gstRate: cfg.gstRate });
    const rawPaid =
      cfg.paidMode === 'full' ? totals.totalAmount : cfg.paidMode === 'partial' ? cfg.partialAmount : 0;
    const payState = computePaymentState(totals.totalAmount, rawPaid);

    const sale = await Sale.create({
      saleId,
      customer: cfg.customer._id,
      customerCode: cfg.customer.customerId,
      customerName: cfg.customer.name,
      customerPhone: cfg.customer.phone,
      saleDate: cfg.saleDate,
      items,
      subtotal: totals.subtotal,
      discount: totals.discount,
      gstRate: totals.gstRate,
      gstAmount: totals.gstAmount,
      totalAmount: totals.totalAmount,
      paidAmount: payState.paidAmount,
      remainingAmount: payState.remainingAmount,
      paymentStatus: payState.paymentStatus,
      paymentMethod: cfg.paymentMethod,
      invoiceNumber,
    });

    const invoice = await Invoice.create({
      invoiceNumber,
      invoiceType: 'Product Sale',
      referenceModel: 'Sale',
      referenceId: sale._id,
      referenceCode: saleId,
      invoiceDate: cfg.saleDate,
      customer: cfg.customer._id,
      customerCode: cfg.customer.customerId,
      customerName: cfg.customer.name,
      customerPhone: cfg.customer.phone,
      customerEmail: cfg.customer.email,
      customerAddress: cfg.customer.address,
      items: items.map((i) => ({
        title: i.productName,
        description: i.productId,
        quantity: i.quantity,
        unitPrice: i.unitPrice,
        totalPrice: i.totalPrice,
        warranty: i.warranty,
        warrantyDuration: i.warrantyDuration,
      })),
      subtotal: totals.subtotal,
      discount: totals.discount,
      gstRate: totals.gstRate,
      gstAmount: totals.gstAmount,
      grandTotal: totals.totalAmount,
      paidAmount: payState.paidAmount,
      remainingBalance: payState.remainingAmount,
      paymentStatus: payState.paymentStatus,
    });

    sale.invoice = invoice._id;
    await sale.save();

    if (payState.paidAmount > 0) {
      const paymentId = await getNextCode('payment', 'PAY', { startAt: 1000, pad: 4 });
      await Payment.create({
        paymentId,
        invoice: invoice._id,
        invoiceNumber,
        invoiceType: 'Product Sale',
        referenceCode: saleId,
        customer: cfg.customer._id,
        customerName: cfg.customer.name,
        customerPhone: cfg.customer.phone,
        amount: payState.paidAmount,
        paymentMethod: cfg.paymentMethod,
        paymentDate: cfg.saleDate,
        referenceNo: cfg.paymentMethod === 'UPI' ? `UPI${Math.floor(100000 + Math.random() * 899999)}` : '',
        notes: 'Initial sale payment',
      });
    }
  }

  const seedRepairsConfig = [
    {
      customer: customers[0],
      repairDate: daysAgo(15, 11),
      mobileBrand: 'Apple',
      mobileModel: 'iPhone 14 Pro',
      imeiNumber: '356789123456789',
      problemDescription: 'Cracked OLED display and True Tone calibration needed',
      serviceDetails: 'Replaced original OLED assembly & transferred True Tone IC',
      partsUsed: 'iPhone 14 Pro OLED Display Module',
      repairCharges: 1500,
      partsCost: 11500,
      discount: 500,
      gstRate: 18,
      advancePayment: 5000,
      extraPayment: 9750,
      paymentMethod: 'UPI',
      expectedDeliveryDate: daysAgo(13),
      status: 'Delivered',
      warranty: true,
      warrantyDuration: '90 Days Display Warranty',
    },
    {
      customer: customers[3],
      repairDate: daysAgo(7, 14),
      mobileBrand: 'Samsung',
      mobileModel: 'Galaxy S23',
      imeiNumber: '359012345678901',
      problemDescription: 'Charging port loose and fast charging not detecting',
      serviceDetails: 'Sub-board USB-C port replacement and ultrasonic cleaning',
      partsUsed: 'Galaxy S23 Original Charging Sub-board',
      repairCharges: 800,
      partsCost: 1400,
      discount: 0,
      gstRate: 18,
      advancePayment: 1000,
      extraPayment: 0,
      paymentMethod: 'Cash',
      expectedDeliveryDate: daysAgo(5),
      status: 'Completed',
      warranty: true,
      warrantyDuration: '60 Days Service Warranty',
    },
    {
      customer: customers[5],
      repairDate: daysAgo(3, 16),
      mobileBrand: 'OnePlus',
      mobileModel: 'OnePlus 11R',
      imeiNumber: '864201928374655',
      problemDescription: 'Battery draining rapidly and swelling back panel',
      serviceDetails: 'Battery replacement and back adhesive reseal',
      partsUsed: 'BLP963 5000mAh Dual-Cell Battery',
      repairCharges: 700,
      partsCost: 1900,
      discount: 100,
      gstRate: 18,
      advancePayment: 1000,
      extraPayment: 0,
      paymentMethod: 'UPI',
      expectedDeliveryDate: daysAhead(1),
      status: 'In Progress',
      warranty: true,
      warrantyDuration: '6 Months Battery Warranty',
    },
    {
      customer: customers[2],
      repairDate: daysAgo(2, 11),
      mobileBrand: 'Xiaomi',
      mobileModel: 'Redmi Note 13 Pro+',
      imeiNumber: '',
      problemDescription: 'Dead motherboard after water spill',
      serviceDetails: 'Board-level PMIC inspection and liquid damage treatment',
      partsUsed: 'Pending PMIC Chip Order',
      repairCharges: 1800,
      partsCost: 1200,
      discount: 0,
      gstRate: 18,
      advancePayment: 500,
      extraPayment: 0,
      paymentMethod: 'Cash',
      expectedDeliveryDate: daysAhead(3),
      status: 'Waiting for Parts',
      warranty: false,
      warrantyDuration: '',
    },
    {
      customer: customers[6],
      repairDate: daysAgo(1, 13),
      mobileBrand: 'Vivo',
      mobileModel: 'V29 Pro',
      imeiNumber: '861122334455667',
      problemDescription: 'Rear main camera lens glass shattered & OIS blurry',
      serviceDetails: 'Diagnostic check on camera module focus motor',
      partsUsed: '',
      repairCharges: 600,
      partsCost: 900,
      discount: 0,
      gstRate: 18,
      advancePayment: 0,
      extraPayment: 0,
      paymentMethod: 'Card',
      expectedDeliveryDate: daysAhead(2),
      status: 'Diagnosing',
      warranty: false,
      warrantyDuration: '',
    },
    {
      customer: customers[7],
      repairDate: daysAgo(0, 12),
      mobileBrand: 'Google',
      mobileModel: 'Pixel 7a',
      imeiNumber: '358472910293847',
      problemDescription: 'Speaker crackling during calls',
      serviceDetails: 'Ear speaker mesh replacement queued',
      partsUsed: 'Pixel 7a Earpiece Speaker',
      repairCharges: 650,
      partsCost: 550,
      discount: 0,
      gstRate: 18,
      advancePayment: 500,
      extraPayment: 0,
      paymentMethod: 'UPI',
      expectedDeliveryDate: daysAhead(1),
      status: 'Received',
      warranty: true,
      warrantyDuration: '30 Days Warranty',
    },
  ];

  for (const cfg of seedRepairsConfig) {
    const repairId = await getNextCode('repair', 'REP', { startAt: 1000, pad: 4 });
    const invoiceNumber = await getNextCode('invoice', `INV-${year}`, { startAt: 0, pad: 4 });

    const subtotal = cfg.repairCharges + cfg.partsCost;
    const totals = computeTotals({ subtotal, discount: cfg.discount, gstRate: cfg.gstRate });
    const totalPaid = Math.min(totals.totalAmount, cfg.advancePayment + cfg.extraPayment);
    const payState = computePaymentState(totals.totalAmount, totalPaid);

    const repair = await Repair.create({
      repairId,
      customer: cfg.customer._id,
      customerCode: cfg.customer.customerId,
      customerName: cfg.customer.name,
      customerPhone: cfg.customer.phone,
      repairDate: cfg.repairDate,
      mobileBrand: cfg.mobileBrand,
      mobileModel: cfg.mobileModel,
      imeiNumber: cfg.imeiNumber,
      problemDescription: cfg.problemDescription,
      serviceDetails: cfg.serviceDetails,
      partsUsed: cfg.partsUsed,
      repairCharges: cfg.repairCharges,
      partsCost: cfg.partsCost,
      subtotal: totals.subtotal,
      discount: totals.discount,
      gstRate: totals.gstRate,
      gstAmount: totals.gstAmount,
      totalAmount: totals.totalAmount,
      advancePayment: cfg.advancePayment,
      paidAmount: payState.paidAmount,
      remainingPayment: payState.remainingAmount,
      paymentStatus: payState.paymentStatus,
      paymentMethod: cfg.paymentMethod,
      expectedDeliveryDate: cfg.expectedDeliveryDate,
      status: cfg.status,
      warranty: cfg.warranty,
      warrantyDuration: cfg.warrantyDuration,
      invoiceNumber,
    });

    const items = [
      {
        title: `${cfg.mobileBrand} ${cfg.mobileModel} — Repair Service`,
        description: cfg.serviceDetails || cfg.problemDescription,
        quantity: 1,
        unitPrice: cfg.repairCharges,
        totalPrice: cfg.repairCharges,
        warranty: cfg.warranty,
        warrantyDuration: cfg.warrantyDuration,
      },
    ];
    if (cfg.partsCost > 0) {
      items.push({
        title: cfg.partsUsed ? `Parts: ${cfg.partsUsed}` : 'Replacement Parts',
        description: cfg.imeiNumber ? `IMEI: ${cfg.imeiNumber}` : 'Genuine Spare Component',
        quantity: 1,
        unitPrice: cfg.partsCost,
        totalPrice: cfg.partsCost,
        warranty: cfg.warranty,
        warrantyDuration: cfg.warrantyDuration,
      });
    }

    const invoice = await Invoice.create({
      invoiceNumber,
      invoiceType: 'Mobile Repair',
      referenceModel: 'Repair',
      referenceId: repair._id,
      referenceCode: repairId,
      invoiceDate: cfg.repairDate,
      customer: cfg.customer._id,
      customerCode: cfg.customer.customerId,
      customerName: cfg.customer.name,
      customerPhone: cfg.customer.phone,
      customerEmail: cfg.customer.email,
      customerAddress: cfg.customer.address,
      items,
      subtotal: totals.subtotal,
      discount: totals.discount,
      gstRate: totals.gstRate,
      gstAmount: totals.gstAmount,
      grandTotal: totals.totalAmount,
      paidAmount: payState.paidAmount,
      remainingBalance: payState.remainingAmount,
      paymentStatus: payState.paymentStatus,
      notes: `Device: ${cfg.mobileBrand} ${cfg.mobileModel}${cfg.imeiNumber ? ` (IMEI: ${cfg.imeiNumber})` : ''}`,
    });

    repair.invoice = invoice._id;
    await repair.save();

    if (cfg.advancePayment > 0) {
      const paymentId = await getNextCode('payment', 'PAY', { startAt: 1000, pad: 4 });
      await Payment.create({
        paymentId,
        invoice: invoice._id,
        invoiceNumber,
        invoiceType: 'Mobile Repair',
        referenceCode: repairId,
        customer: cfg.customer._id,
        customerName: cfg.customer.name,
        customerPhone: cfg.customer.phone,
        amount: cfg.advancePayment,
        paymentMethod: cfg.paymentMethod,
        paymentDate: cfg.repairDate,
        notes: 'Repair advance payment',
      });
    }

    if (cfg.extraPayment > 0) {
      const paymentId = await getNextCode('payment', 'PAY', { startAt: 1000, pad: 4 });
      await Payment.create({
        paymentId,
        invoice: invoice._id,
        invoiceNumber,
        invoiceType: 'Mobile Repair',
        referenceCode: repairId,
        customer: cfg.customer._id,
        customerName: cfg.customer.name,
        customerPhone: cfg.customer.phone,
        amount: cfg.extraPayment,
        paymentMethod: 'UPI',
        paymentDate: daysAgo(13, 17),
        notes: 'Final delivery settlement',
      });
    }
  }

  console.log('Development seed completed successfully!');
  console.log('Owner Login -> Email: owner@shivammobile.in | Password: Admin@123');
}

const isDirectRun = process.argv[1]?.endsWith('seedData.js');
if (isDirectRun) {
  runSeed()
    .then(async () => {
      await mongoose.disconnect();
      process.exit(0);
    })
    .catch(async (err) => {
      console.error('Seed failed:', err);
      await mongoose.disconnect();
      process.exit(1);
    });
}
