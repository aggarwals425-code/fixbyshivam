import { useEffect, useState, useCallback, useMemo } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { Search, Plus, Trash2, FileText, CreditCard, ShoppingBag } from 'lucide-react';
import api from '../api/client';
import Modal from '../components/Modal';
import CustomerPicker from '../components/CustomerPicker';
import RecordPaymentModal from '../components/RecordPaymentModal';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { formatCurrency, formatDate, getErrorMessage, paymentBadgeClass, toInputDate } from '../utils/format';

const newLineItem = () => ({
  productId: '',
  quantity: 1,
  unitPrice: 0,
  warranty: false,
  warrantyDuration: '',
});

export default function ProductSalesPage() {
  const { settings } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const symbol = settings?.currencySymbol || '₹';

  const [sales, setSales] = useState([]);
  const [customers, setCustomers] = useState([]);
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('All');

  // Sale Creation Modal
  const [modalOpen, setModalOpen] = useState(searchParams.get('new') === '1');
  const [customerMode, setCustomerMode] = useState('existing');
  const [selectedCustomerId, setSelectedCustomerId] = useState('');
  const [newCustomer, setNewCustomer] = useState({ name: '', phone: '', email: '', address: '' });
  const [saleDate, setSaleDate] = useState(toInputDate());
  const [items, setItems] = useState([newLineItem()]);
  const [discount, setDiscount] = useState('0');
  const [gstRate, setGstRate] = useState(String(settings?.defaultGstRate ?? 18));
  const [paymentStatus, setPaymentStatus] = useState('Paid');
  const [paidAmount, setPaidAmount] = useState('');
  const [paymentMethod, setPaymentMethod] = useState('UPI');
  const [referenceNo, setReferenceNo] = useState('');
  const [notes, setNotes] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const [paymentModalInvoice, setPaymentModalInvoice] = useState(null);

  const loadAll = useCallback(async () => {
    setLoading(true);
    try {
      const [salesRes, custRes, prodRes] = await Promise.all([
        api.get('/sales', { params: { search, paymentStatus: statusFilter } }),
        api.get('/customers'),
        api.get('/products'),
      ]);
      setSales(salesRes.data);
      setCustomers(custRes.data);
      setProducts(prodRes.data);
    } catch (err) {
      toast.error(getErrorMessage(err, 'Failed to load sales'));
    } finally {
      setLoading(false);
    }
  }, [search, statusFilter, toast]);

  useEffect(() => {
    const t = setTimeout(loadAll, 200);
    return () => clearTimeout(t);
  }, [loadAll]);

  useEffect(() => {
    if (searchParams.get('new') === '1') {
      setModalOpen(true);
      setSearchParams({});
    }
  }, [searchParams, setSearchParams]);

  const productMap = useMemo(() => new Map(products.map((p) => [p._id, p])), [products]);

  const totals = useMemo(() => {
    const subtotal = items.reduce((sum, line) => sum + Number(line.unitPrice || 0) * Number(line.quantity || 0), 0);
    const disc = Math.max(0, Number(discount || 0));
    const taxable = Math.max(0, subtotal - disc);
    const gst = (taxable * Math.max(0, Number(gstRate || 0))) / 100;
    const grandTotal = Math.round((taxable + gst) * 100) / 100;

    let effectivePaid = 0;
    if (paymentStatus === 'Paid') effectivePaid = grandTotal;
    else if (paymentStatus === 'Partial') effectivePaid = Math.min(grandTotal, Math.max(0, Number(paidAmount || 0)));

    return {
      subtotal,
      disc,
      gst,
      grandTotal,
      effectivePaid,
      remaining: Math.max(0, grandTotal - effectivePaid),
    };
  }, [items, discount, gstRate, paymentStatus, paidAmount]);

  const resetForm = () => {
    setCustomerMode('existing');
    setSelectedCustomerId('');
    setNewCustomer({ name: '', phone: '', email: '', address: '' });
    setSaleDate(toInputDate());
    setItems([newLineItem()]);
    setDiscount('0');
    setGstRate(String(settings?.defaultGstRate ?? 18));
    setPaymentStatus('Paid');
    setPaidAmount('');
    setPaymentMethod('UPI');
    setReferenceNo('');
    setNotes('');
  };

  const updateItem = (idx, patch) => {
    setItems((prev) =>
      prev.map((row, i) => {
        if (i !== idx) return row;
        const next = { ...row, ...patch };
        if (patch.productId !== undefined) {
          const prod = productMap.get(patch.productId);
          next.unitPrice = prod ? prod.sellingPrice : 0;
        }
        return next;
      })
    );
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (customerMode === 'existing' && !selectedCustomerId) {
      toast.error('Please select a customer');
      return;
    }
    if (items.some((i) => !i.productId || Number(i.quantity) < 1)) {
      toast.error('Every item row must have a product and quantity >= 1');
      return;
    }

    // Client-side stock precheck
    const qtyTotals = new Map();
    for (const line of items) {
      qtyTotals.set(line.productId, (qtyTotals.get(line.productId) || 0) + Number(line.quantity));
    }
    for (const [pid, qty] of qtyTotals.entries()) {
      const prod = productMap.get(pid);
      if (prod && qty > prod.stockQuantity) {
        toast.error(`Insufficient stock for ${prod.name} (Available: ${prod.stockQuantity})`);
        return;
      }
    }

    if (totals.disc > totals.subtotal) {
      toast.error('Discount cannot exceed subtotal');
      return;
    }
    if (paymentStatus === 'Partial' && (totals.effectivePaid <= 0 || totals.effectivePaid >= totals.grandTotal)) {
      toast.error('Partial payment must be greater than 0 and less than total amount');
      return;
    }

    setSubmitting(true);
    try {
      const { data } = await api.post('/sales', {
        customerId: customerMode === 'existing' ? selectedCustomerId : undefined,
        newCustomer: customerMode === 'new' ? newCustomer : undefined,
        saleDate,
        items: items.map((l) => ({
          productId: l.productId,
          quantity: Number(l.quantity),
          unitPrice: Number(l.unitPrice),
          warranty: l.warranty,
          warrantyDuration: l.warrantyDuration,
        })),
        discount: Number(discount || 0),
        gstRate: Number(gstRate || 0),
        paymentStatus,
        paidAmount: totals.effectivePaid,
        paymentMethod,
        referenceNo,
        notes,
      });
      toast.success(`Sale ${data.sale.saleId} & Invoice ${data.invoice.invoiceNumber} created!`);
      setModalOpen(false);
      resetForm();
      loadAll();
    } catch (err) {
      toast.error(getErrorMessage(err, 'Failed to record sale'));
    } finally {
      setSubmitting(false);
    }
  };

  const openPaymentModalForSale = async (sale) => {
    try {
      const { data } = await api.get(`/invoices/${sale.invoice}`);
      setPaymentModalInvoice(data.invoice);
    } catch (err) {
      toast.error(getErrorMessage(err, 'Failed to open invoice payment'));
    }
  };

  return (
    <div>
      <div className="toolbar">
        <div className="toolbar-filters">
          <div className="search-box">
            <Search size={16} />
            <input
              type="text"
              className="form-control"
              placeholder="Search Sale ID, invoice, customer, phone, or product..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
          <select className="form-control" style={{ width: 'auto' }} value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
            <option value="All">All Payment Statuses</option>
            <option value="Paid">Paid</option>
            <option value="Partial">Partial</option>
            <option value="Unpaid">Unpaid</option>
          </select>
        </div>
        <button
          className="btn btn-primary"
          onClick={() => {
            resetForm();
            setModalOpen(true);
          }}
        >
          <Plus size={16} /> Record Product Sale
        </button>
      </div>

      <div className="card">
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Sale ID</th>
                <th>Date</th>
                <th>Customer</th>
                <th>Products Sold</th>
                <th>Total</th>
                <th>Paid / Balance</th>
                <th>Status</th>
                <th style={{ textAlign: 'right' }}>Actions</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={8} style={{ padding: 40, textAlign: 'center' }}>
                    <div className="spinner" />
                  </td>
                </tr>
              ) : sales.length === 0 ? (
                <tr>
                  <td colSpan={8}>
                    <div className="empty-state">
                      <ShoppingBag size={32} />
                      <h4>No product sales yet</h4>
                      <p>Create a multi-product sale to automatically update stock and generate an invoice.</p>
                    </div>
                  </td>
                </tr>
              ) : (
                sales.map((s) => (
                  <tr key={s._id}>
                    <td>
                      <div style={{ fontWeight: 700, color: 'var(--primary)' }}>{s.saleId}</div>
                      <div style={{ fontSize: 11.5, color: 'var(--text-muted)' }}>{s.invoiceNumber}</div>
                    </td>
                    <td>{formatDate(s.saleDate)}</td>
                    <td>
                      <div style={{ fontWeight: 600 }}>{s.customerName}</div>
                      <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>{s.customerPhone}</div>
                    </td>
                    <td>
                      {s.items.map((item, idx) => (
                        <div key={idx} style={{ fontSize: 13 }}>
                          <strong>{item.productName}</strong> × {item.quantity}
                          {item.warranty && (
                            <span className="badge badge-primary" style={{ marginLeft: 6, fontSize: 10 }}>
                              {item.warrantyDuration || 'Warranty'}
                            </span>
                          )}
                        </div>
                      ))}
                    </td>
                    <td className="tabular" style={{ fontWeight: 700 }}>{formatCurrency(s.totalAmount, symbol)}</td>
                    <td className="tabular">
                      <div style={{ color: 'var(--success)', fontSize: 12.5 }}>Paid: {formatCurrency(s.paidAmount, symbol)}</div>
                      {s.remainingAmount > 0 && (
                        <div style={{ color: 'var(--danger)', fontSize: 12.5, fontWeight: 600 }}>
                          Due: {formatCurrency(s.remainingAmount, symbol)}
                        </div>
                      )}
                    </td>
                    <td>
                      <span className={paymentBadgeClass(s.paymentStatus)}>{s.paymentStatus}</span>
                      <div style={{ fontSize: 11, color: 'var(--text-muted)', marginTop: 3 }}>{s.paymentMethod}</div>
                    </td>
                    <td>
                      <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 6 }}>
                        {s.remainingAmount > 0 && (
                          <button className="btn btn-success btn-sm" onClick={() => openPaymentModalForSale(s)}>
                            <CreditCard size={13} /> Pay
                          </button>
                        )}
                        {s.invoice && (
                          <Link to={`/invoices/${s.invoice}`} className="btn btn-secondary btn-sm">
                            <FileText size={13} /> Invoice
                          </Link>
                        )}
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* New Multi-Product Sale Modal */}
      <Modal open={modalOpen} onClose={() => setModalOpen(false)} wide title="Create Product Sale & Invoice">
        <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          <CustomerPicker
            customers={customers}
            mode={customerMode}
            setMode={setCustomerMode}
            selectedCustomerId={selectedCustomerId}
            setSelectedCustomerId={setSelectedCustomerId}
            newCustomer={newCustomer}
            setNewCustomer={setNewCustomer}
          />

          <div className="form-grid">
            <div className="form-group">
              <label className="form-label">Sale Date *</label>
              <input type="date" className="form-control" value={saleDate} onChange={(e) => setSaleDate(e.target.value)} required />
            </div>
            <div className="form-group">
              <label className="form-label">Notes (optional)</label>
              <input type="text" className="form-control" placeholder="Order remarks" value={notes} onChange={(e) => setNotes(e.target.value)} />
            </div>
          </div>

          <div>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 8 }}>
              <strong style={{ fontSize: 13.5 }}>Products ({items.length})</strong>
              <button type="button" className="btn btn-secondary btn-sm" onClick={() => setItems([...items, newLineItem()])}>
                <Plus size={14} /> Add Product Row
              </button>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              {items.map((line, idx) => {
                const selectedProd = productMap.get(line.productId);
                const lineTotal = Number(line.unitPrice || 0) * Number(line.quantity || 0);
                return (
                  <div
                    key={idx}
                    style={{
                      border: '1px solid var(--border)',
                      borderRadius: 10,
                      padding: 12,
                      background: '#fff',
                    }}
                  >
                    <div className="form-grid" style={{ gridTemplateColumns: '2fr 0.8fr 1fr 1fr auto', gap: 10, alignItems: 'end' }}>
                      <div className="form-group">
                        <label className="form-label">Product *</label>
                        <select
                          className="form-control"
                          value={line.productId}
                          onChange={(e) => updateItem(idx, { productId: e.target.value })}
                          required
                        >
                          <option value="">-- Select product --</option>
                          {products.map((p) => (
                            <option key={p._id} value={p._id} disabled={p.stockQuantity === 0}>
                              {p.name} ({p.brand}) — Stock: {p.stockQuantity} — {formatCurrency(p.sellingPrice, symbol)}
                            </option>
                          ))}
                        </select>
                      </div>
                      <div className="form-group">
                        <label className="form-label">Qty *</label>
                        <input
                          type="number"
                          min="1"
                          max={selectedProd ? selectedProd.stockQuantity : undefined}
                          className="form-control"
                          value={line.quantity}
                          onChange={(e) => updateItem(idx, { quantity: e.target.value })}
                          required
                        />
                      </div>
                      <div className="form-group">
                        <label className="form-label">Unit Price</label>
                        <input
                          type="number"
                          step="0.01"
                          min="0"
                          className="form-control"
                          value={line.unitPrice}
                          onChange={(e) => updateItem(idx, { unitPrice: e.target.value })}
                          required
                        />
                      </div>
                      <div className="form-group">
                        <label className="form-label">Line Total</label>
                        <input type="text" className="form-control tabular" value={formatCurrency(lineTotal, symbol)} readOnly />
                      </div>
                      <button
                        type="button"
                        className="btn btn-ghost"
                        style={{ color: 'var(--danger)' }}
                        disabled={items.length === 1}
                        onClick={() => setItems(items.filter((_, i) => i !== idx))}
                      >
                        <Trash2 size={16} />
                      </button>
                    </div>

                    <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginTop: 10, flexWrap: 'wrap' }}>
                      <label style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: 12.5, cursor: 'pointer' }}>
                        <input
                          type="checkbox"
                          checked={line.warranty}
                          onChange={(e) => updateItem(idx, { warranty: e.target.checked })}
                        />
                        Include Warranty / Guarantee
                      </label>
                      {line.warranty && (
                        <input
                          type="text"
                          className="form-control"
                          style={{ maxWidth: 240, padding: '6px 10px', fontSize: 12.5 }}
                          placeholder="Duration (e.g. 6 Months, 1 Year)"
                          value={line.warrantyDuration}
                          onChange={(e) => updateItem(idx, { warrantyDuration: e.target.value })}
                        />
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="form-grid" style={{ gridTemplateColumns: 'repeat(4, 1fr)' }}>
            <div className="form-group">
              <label className="form-label">Discount ({symbol})</label>
              <input type="number" step="0.01" min="0" className="form-control" value={discount} onChange={(e) => setDiscount(e.target.value)} />
            </div>
            <div className="form-group">
              <label className="form-label">GST (%)</label>
              <input type="number" step="0.01" min="0" max="28" className="form-control" value={gstRate} onChange={(e) => setGstRate(e.target.value)} />
            </div>
            <div className="form-group">
              <label className="form-label">Payment Status</label>
              <select className="form-control" value={paymentStatus} onChange={(e) => setPaymentStatus(e.target.value)}>
                <option value="Paid">Paid (Full)</option>
                <option value="Partial">Partial</option>
                <option value="Unpaid">Unpaid</option>
              </select>
            </div>
            <div className="form-group">
              <label className="form-label">Payment Method</label>
              <select className="form-control" value={paymentMethod} onChange={(e) => setPaymentMethod(e.target.value)}>
                <option value="UPI">UPI</option>
                <option value="Cash">Cash</option>
                <option value="Card">Card</option>
              </select>
            </div>
          </div>

          {paymentStatus === 'Partial' && (
            <div className="form-grid">
              <div className="form-group">
                <label className="form-label">Paid Amount Now ({symbol}) *</label>
                <input
                  type="number"
                  step="0.01"
                  min="1"
                  max={totals.grandTotal}
                  className="form-control"
                  value={paidAmount}
                  onChange={(e) => setPaidAmount(e.target.value)}
                  required
                />
              </div>
              <div className="form-group">
                <label className="form-label">Transaction Ref (optional)</label>
                <input type="text" className="form-control" value={referenceNo} onChange={(e) => setReferenceNo(e.target.value)} />
              </div>
            </div>
          )}

          <div
            style={{
              background: '#f8fafc',
              border: '1px solid var(--border)',
              borderRadius: 10,
              padding: 14,
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              flexWrap: 'wrap',
              gap: 12,
            }}
          >
            <div style={{ fontSize: 13, color: 'var(--text-muted)' }}>
              Subtotal: <strong>{formatCurrency(totals.subtotal, symbol)}</strong> • Discount:{' '}
              <strong>{formatCurrency(totals.disc, symbol)}</strong> • GST:{' '}
              <strong>{formatCurrency(totals.gst, symbol)}</strong>
            </div>
            <div style={{ textAlign: 'right' }}>
              <div style={{ fontSize: 12, color: 'var(--text-muted)', fontWeight: 600 }}>GRAND TOTAL</div>
              <div className="tabular" style={{ fontSize: 20, fontWeight: 800, color: 'var(--primary)' }}>
                {formatCurrency(totals.grandTotal, symbol)}
              </div>
              <div className="tabular" style={{ fontSize: 12, color: totals.remaining > 0 ? 'var(--danger)' : 'var(--success)' }}>
                Paid: {formatCurrency(totals.effectivePaid, symbol)} | Remaining: {formatCurrency(totals.remaining, symbol)}
              </div>
            </div>
          </div>

          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10 }}>
            <button type="button" className="btn btn-secondary" onClick={() => setModalOpen(false)}>
              Cancel
            </button>
            <button type="submit" className="btn btn-primary" disabled={submitting}>
              {submitting ? 'Confirming Sale...' : 'Confirm Sale & Generate Invoice'}
            </button>
          </div>
        </form>
      </Modal>

      <RecordPaymentModal
        open={Boolean(paymentModalInvoice)}
        onClose={() => setPaymentModalInvoice(null)}
        invoice={paymentModalInvoice}
        onSuccess={loadAll}
      />
    </div>
  );
}
