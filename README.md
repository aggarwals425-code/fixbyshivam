# Smart Billing & Customer Management System

A full-stack **React + Node.js/Express + MongoDB** billing, inventory, repair-tracking, and customer management platform designed for mobile shops and smartphone repair centers.

## Architecture & Key Modules

### Backend (`backend/`)
- **Database Separation (`src/config/db.js`)**: Uses `shivam_billing_dev` (`SMART_BILLING_MONGO_URI_DEV`) in development and `shivam_billing_prod` (`SMART_BILLING_MONGO_URI_PROD`) when `NODE_ENV=production`. The seed script explicitly refuses to run in production.
- **Unique Atomic Sequences (`src/models/Counter.js`)**: Auto-generates unique codes for Customers (`CUST-XXXX`), Products (`PROD-XXXX`), Sales (`SALE-XXXX`), Repairs (`REP-XXXX`), Invoices (`INV-YYYY-XXXX`), and Payments (`PAY-XXXX`).
- **Business Logic**:
  - Multi-item product sales with atomic stock decrement and rollback protection so stock never goes negative.
  - Separate Mobile Repair workflow sharing the same Customer database (`Received` → `Diagnosing` → `In Progress` → `Waiting for Parts` → `Completed` → `Delivered`).
  - Automatic totals, optional GST, optional discounts, optional warranties, and live `Paid` / `Partial` / `Unpaid` status updates.
  - Permanent payment history with `idempotencyKey` protection against duplicate submissions.
  - JWT owner authentication (`src/middleware/auth.js`).

### Frontend (`frontend/`)
- **Dashboard**: Total Customers, Products Sold, Repair Orders, Revenue, Pending Payments, Low-Stock alerts, Recent Transactions, and Recent Repairs.
- **Customers**: Add/Edit/Delete with confirmation dialogs, search/sort, and full Purchase + Repair history modal.
- **Products**: Inventory CRUD, margins, category filters, and low-stock alerts.
- **Product Sales**: Multi-product billing form with existing/inline-new customer picker, per-item optional warranty, GST/discount, and partial/full payment capture.
- **Mobile Repairs**: Complete repair intake, IMEI & parts tracking, advance payment, live status switcher, and repair warranty.
- **Billing / Invoices**: Search by invoice number or customer phone, print layout (`@media print`), PDF export (`jspdf`), and WhatsApp / Web Share / clipboard sharing.
- **Payment History & Reports**: Full/partial payment ledger, Daily/Weekly/Monthly sales, Repair vs Product revenue, Best-selling products, and Profit analysis.
- **Settings**: Shop branding, logo upload, GST defaults, invoice terms, owner profile, and password management.

## Running Locally

1. **Start MongoDB** (using the local `data/db` directory):
   ```powershell
   mongod --dbpath .\data\db --bind_ip 127.0.0.1 --port 27017
   ```
2. **Seed Development Sample Data** (optional — already seeded for dev):
   ```powershell
   npm run seed
   ```
3. **Start Backend & Frontend** (in two terminals):
   ```powershell
   npm run dev:backend
   npm run dev:frontend
   ```
4. **Open**: `http://localhost:5173`
   - **Dev Demo Owner Login**: `owner@shivammobile.in` / `Admin@123`
