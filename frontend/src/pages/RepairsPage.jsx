import { useEffect, useState, useCallback, useMemo } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Search, Plus, Edit2, FileText, CreditCard, Wrench } from 'lucide-react';
import api from '../api/client';
import Modal from '../components/Modal';
import CustomerPicker from '../components/CustomerPicker';
import RecordPaymentModal from '../components/RecordPaymentModal';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import {
  formatCurrency,
  formatDate,
  getErrorMessage,
  paymentBadgeClass,
  repairBadgeClass,
  toInputDate,
} from '../utils/format';

const REPAIR_STATUSES = [
  'Received',
  'Diagnosing',
  'In Progress',
  'Waiting for Parts',
  'Completed',
  'Delivered',
];

const emptyRepairForm = {
  repairDate: toInputDate(),
  mobileBrand: '',
  mobileModel: '',
  imeiNumber: '',
  problemDescription: '',
  serviceDetails: '',
  partsUsed: '',
  repairCharges: '0',
  partsCost: '0',
  discount: '0',
  gstRate: '18',
  advancePayment: '0',
  paymentMethod: 'Cash',
  expectedDeliveryDate: '',
  status: 'Received',
  warranty: false,
  warrantyDuration: '',
};

export default function RepairsPage() {
  const { settings } = useAuth();
  const toast = useToast();
  const [searchParams, setSearchParams] = useSearchParams();
  const symbol = settings?.currencySymbol || '₹';

  const [repairs, setRepairs] = useState([]);
  const [customers, setCustomers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('All');

  const [modalOpen, setModalOpen] = useState(searchParams.get('new') === '1');
  const [editing, setEditing] = useState(null);
  const [customerMode, setCustomerMode] = useState('existing');
  const [selectedCustomerId, setSelectedCustomerId] = useState('');
  const [newCustomer, setNewCustomer] = useState({ name: '', phone: '', email: '', address: '' });
  const [form, setForm] = useState(emptyRepairForm);
  const [saving, setSaving] = useState(false);

  const [paymentModalInvoice, setPaymentModalInvoice] = useState(null);

  const loadAll = useCallback(async () => {
    setLoading(true);
    try {
      const [repRes, custRes] = await Promise.all([
        api.get('/repairs', { params: { search, status: statusFilter } }),
        api.get('/customers'),
      ]);
      setRepairs(repRes.data);
      setCustomers(custRes.data);
    } catch (err) {
      toast.error(getErrorMessage(err, 'Failed to load repair orders'));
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
      openCreate();
      setSearchParams({});
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchParams]);

  const calc = useMemo(() => {
    const charges = Math.max(0, Number(form.repairCharges || 0));
    const parts = Math.max(0, Number(form.partsCost || 0));
    const subtotal = charges + parts;
    const disc = Math.max(0, Number(form.discount || 0));
    const taxable = Math.max(0, subtotal - disc);
    const gst = (taxable * Math.max(0, Number(form.gstRate || 0))) / 100;
    const total = Math.round((taxable + gst) * 100) / 100;
    const paid = editing ? editing.paidAmount : Math.max(0, Number(form.advancePayment || 0));
    const remaining = Math.max(0, Math.round((total - paid) * 100) / 100);
    return { subtotal, disc, gst, total, paid, remaining };
  }, [form, editing]);

  function openCreate() {
    setEditing(null);
    setCustomerMode('existing');
    setSelectedCustomerId('');
    setNewCustomer({ name: '', phone: '', email: '', address: '' });
    setForm({
      ...emptyRepairForm,
      gstRate: String(settings?.defaultGstRate ?? 18),
      repairDate: toInputDate(),
    });
    setModalOpen(true);
  }

  function openEdit(r) {
    setEditing(r);
    setForm({
      repairDate: toInputDate(r.repairDate),
      mobileBrand: r.mobileBrand,
      mobileModel: r.mobileModel,
      imeiNumber: r.imeiNumber || '',
      problemDescription: r.problemDescription,
      serviceDetails: r.serviceDetails || '',
      partsUsed: r.partsUsed || '',
      repairCharges: String(r.repairCharges),
      partsCost: String(r.partsCost),
      discount: String(r.discount || 0),
      gstRate: String(r.gstRate || 0),
      advancePayment: String(r.advancePayment || 0),
      paymentMethod: r.paymentMethod || 'Cash',
      expectedDeliveryDate: r.expectedDeliveryDate ? toInputDate(r.expectedDeliveryDate) : '',
      status: r.status,
      warranty: Boolean(r.warranty),
      warrantyDuration: r.warrantyDuration || '',
    });
    setModalOpen(true);
  }

  const handleSave = async (e) => {
    e.preventDefault();
    if (!editing && customerMode === 'existing' && !selectedCustomerId) {
      toast.error('Please select a customer');
      return;
    }
    if (calc.disc > calc.subtotal) {
      toast.error('Discount cannot exceed total charges + parts cost');
      return;
    }
    if (!editing && calc.paid > calc.total) {
      toast.error('Advance payment cannot exceed total amount');
      return;
    }

    setSaving(true);
    try {
      if (editing) {
        await api.put(`/repairs/${editing._id}`, {
          mobileBrand: form.mobileBrand,
          mobileModel: form.mobileModel,
          imeiNumber: form.imeiNumber,
          problemDescription: form.problemDescription,
          serviceDetails: form.serviceDetails,
          partsUsed: form.partsUsed,
          repairCharges: Number(form.repairCharges || 0),
          partsCost: Number(form.partsCost || 0),
          discount: Number(form.discount || 0),
          gstRate: Number(form.gstRate || 0),
          expectedDeliveryDate: form.expectedDeliveryDate || null,
          status: form.status,
          warranty: form.warranty,
          warrantyDuration: form.warrantyDuration,
        });
        toast.success(`Repair ${editing.repairId} updated`);
      } else {
        const { data } = await api.post('/repairs', {
          customerId: customerMode === 'existing' ? selectedCustomerId : undefined,
          newCustomer: customerMode === 'new' ? newCustomer : undefined,
          ...form,
          repairCharges: Number(form.repairCharges || 0),
          partsCost: Number(form.partsCost || 0),
          discount: Number(form.discount || 0),
          gstRate: Number(form.gstRate || 0),
          advancePayment: Number(form.advancePayment || 0),
        });
        toast.success(`Repair ${data.repair.repairId} & Invoice ${data.invoice.invoiceNumber} created`);
      }
      setModalOpen(false);
      loadAll();
    } catch (err) {
      toast.error(getErrorMessage(err, 'Failed to save repair order'));
    } finally {
      setSaving(false);
    }
  };

  const handleStatusChange = async (repairId, newStatus) => {
    try {
      await api.patch(`/repairs/${repairId}/status`, { status: newStatus });
      toast.success(`Status updated to ${newStatus}`);
      setRepairs((prev) => prev.map((r) => (r._id === repairId ? { ...r, status: newStatus } : r)));
    } catch (err) {
      toast.error(getErrorMessage(err, 'Failed to update status'));
    }
  };

  const openPaymentModalForRepair = async (repair) => {
    try {
      const { data } = await api.get(`/invoices/${repair.invoice}`);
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
              placeholder="Search Repair ID, customer, phone, brand, model, IMEI..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
          <select className="form-control" style={{ width: 'auto' }} value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
            <option value="All">All Repair Statuses</option>
            {REPAIR_STATUSES.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>
        </div>

        <button className="btn btn-primary" onClick={openCreate}>
          <Plus size={16} /> New Repair Order
        </button>
      </div>

      <div className="card">
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Repair ID</th>
                <th>Customer</th>
                <th>Device & Problem</th>
                <th>Total / Paid / Due</th>
                <th>Repair Status</th>
                <th>Payment</th>
                <th style={{ textAlign: 'right' }}>Actions</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={7} style={{ padding: 40, textAlign: 'center' }}>
                    <div className="spinner" />
                  </td>
                </tr>
              ) : repairs.length === 0 ? (
                <tr>
                  <td colSpan={7}>
                    <div className="empty-state">
                      <Wrench size={32} />
                      <h4>No repair orders found</h4>
                      <p>Log a new mobile repair ticket to track diagnostics, parts, and payments.</p>
                    </div>
                  </td>
                </tr>
              ) : (
                repairs.map((r) => (
                  <tr key={r._id}>
                    <td>
                      <div style={{ fontWeight: 700, color: 'var(--primary)' }}>{r.repairId}</div>
                      <div style={{ fontSize: 11.5, color: 'var(--text-muted)' }}>{formatDate(r.repairDate)}</div>
                      {r.expectedDeliveryDate && (
                        <div style={{ fontSize: 11, color: '#64748b' }}>ETA: {formatDate(r.expectedDeliveryDate)}</div>
                      )}
                    </td>
                    <td>
                      <div style={{ fontWeight: 600 }}>{r.customerName}</div>
                      <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>{r.customerPhone}</div>
                    </td>
                    <td style={{ maxWidth: 270 }}>
                      <div style={{ fontWeight: 600 }}>
                        {r.mobileBrand} {r.mobileModel}
                      </div>
                      <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>{r.problemDescription}</div>
                      {r.warranty && (
                        <span className="badge badge-primary" style={{ marginTop: 4, fontSize: 10.5 }}>
                          Warranty: {r.warrantyDuration || 'Yes'}
                        </span>
                      )}
                    </td>
                    <td className="tabular">
                      <div style={{ fontWeight: 700 }}>{formatCurrency(r.totalAmount, symbol)}</div>
                      <div style={{ fontSize: 12, color: 'var(--success)' }}>Paid: {formatCurrency(r.paidAmount, symbol)}</div>
                      {r.remainingPayment > 0 && (
                        <div style={{ fontSize: 12, color: 'var(--danger)', fontWeight: 600 }}>
                          Due: {formatCurrency(r.remainingPayment, symbol)}
                        </div>
                      )}
                    </td>
                    <td>
                      <select
                        className="form-control"
                        style={{ padding: '5px 8px', fontSize: 12, width: 'auto' }}
                        value={r.status}
                        onChange={(e) => handleStatusChange(r._id, e.target.value)}
                      >
                        {REPAIR_STATUSES.map((s) => (
                          <option key={s} value={s}>
                            {s}
                          </option>
                        ))}
                      </select>
                      <div style={{ marginTop: 4 }}>
                        <span className={repairBadgeClass(r.status)}>{r.status}</span>
                      </div>
                    </td>
                    <td>
                      <span className={paymentBadgeClass(r.paymentStatus)}>{r.paymentStatus}</span>
                    </td>
                    <td>
                      <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 6 }}>
                        {r.remainingPayment > 0 && (
                          <button className="btn btn-success btn-sm" onClick={() => openPaymentModalForRepair(r)}>
                            <CreditCard size={13} /> Pay
                          </button>
                        )}
                        <button className="btn btn-ghost btn-sm" onClick={() => openEdit(r)} title="Edit Repair">
                          <Edit2 size={15} />
                        </button>
                        {r.invoice && (
                          <Link to={`/invoices/${r.invoice}`} className="btn btn-secondary btn-sm">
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

      {/* Create / Edit Repair Modal */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        wide
        title={editing ? `Edit Repair Order — ${editing.repairId}` : 'New Mobile Repair Order'}
      >
        <form onSubmit={handleSave} style={{ display: 'flex', flexDirection: 'column', gap: 15 }}>
          {!editing && (
            <CustomerPicker
              customers={customers}
              mode={customerMode}
              setMode={setCustomerMode}
              selectedCustomerId={selectedCustomerId}
              setSelectedCustomerId={setSelectedCustomerId}
              newCustomer={newCustomer}
              setNewCustomer={setNewCustomer}
            />
          )}

          <div className="form-grid">
            <div className="form-group">
              <label className="form-label">Mobile Brand *</label>
              <input
                type="text"
                className="form-control"
                placeholder="Apple, Samsung, OnePlus..."
                value={form.mobileBrand}
                onChange={(e) => setForm({ ...form, mobileBrand: e.target.value })}
                required
              />
            </div>
            <div className="form-group">
              <label className="form-label">Mobile Model *</label>
              <input
                type="text"
                className="form-control"
                placeholder="iPhone 14 Pro, Galaxy S23..."
                value={form.mobileModel}
                onChange={(e) => setForm({ ...form, mobileModel: e.target.value })}
                required
              />
            </div>
            <div className="form-group">
              <label className="form-label">IMEI Number (optional)</label>
              <input
                type="text"
                className="form-control"
                placeholder="15-digit IMEI"
                value={form.imeiNumber}
                onChange={(e) => setForm({ ...form, imeiNumber: e.target.value })}
              />
            </div>
            <div className="form-group">
              <label className="form-label">Repair Date</label>
              <input
                type="date"
                className="form-control"
                value={form.repairDate}
                onChange={(e) => setForm({ ...form, repairDate: e.target.value })}
                disabled={Boolean(editing)}
              />
            </div>
            <div className="form-group full">
              <label className="form-label">Problem Description *</label>
              <textarea
                rows={2}
                className="form-control"
                placeholder="Describe customer complaint (e.g. broken screen, battery drain, no power)"
                value={form.problemDescription}
                onChange={(e) => setForm({ ...form, problemDescription: e.target.value })}
                required
              />
            </div>
            <div className="form-group">
              <label className="form-label">Repair / Service Details</label>
              <input
                type="text"
                className="form-control"
                placeholder="Work performed / diagnostic notes"
                value={form.serviceDetails}
                onChange={(e) => setForm({ ...form, serviceDetails: e.target.value })}
              />
            </div>
            <div className="form-group">
              <label className="form-label">Parts Used (optional)</label>
              <input
                type="text"
                className="form-control"
                placeholder="OLED screen, USB-C sub-board..."
                value={form.partsUsed}
                onChange={(e) => setForm({ ...form, partsUsed: e.target.value })}
              />
            </div>
            <div className="form-group">
              <label className="form-label">Repair Charges ({symbol}) *</label>
              <input
                type="number"
                step="0.01"
                min="0"
                className="form-control"
                value={form.repairCharges}
                onChange={(e) => setForm({ ...form, repairCharges: e.target.value })}
                required
              />
            </div>
            <div className="form-group">
              <label className="form-label">Parts Cost ({symbol}) *</label>
              <input
                type="number"
                step="0.01"
                min="0"
                className="form-control"
                value={form.partsCost}
                onChange={(e) => setForm({ ...form, partsCost: e.target.value })}
                required
              />
            </div>
            <div className="form-group">
              <label className="form-label">Discount ({symbol})</label>
              <input
                type="number"
                step="0.01"
                min="0"
                className="form-control"
                value={form.discount}
                onChange={(e) => setForm({ ...form, discount: e.target.value })}
              />
            </div>
            <div className="form-group">
              <label className="form-label">GST (%)</label>
              <input
                type="number"
                step="0.01"
                min="0"
                max="28"
                className="form-control"
                value={form.gstRate}
                onChange={(e) => setForm({ ...form, gstRate: e.target.value })}
              />
            </div>

            {!editing && (
              <>
                <div className="form-group">
                  <label className="form-label">Advance Payment ({symbol})</label>
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    className="form-control"
                    value={form.advancePayment}
                    onChange={(e) => setForm({ ...form, advancePayment: e.target.value })}
                  />
                </div>
                <div className="form-group">
                  <label className="form-label">Advance Payment Method</label>
                  <select
                    className="form-control"
                    value={form.paymentMethod}
                    onChange={(e) => setForm({ ...form, paymentMethod: e.target.value })}
                  >
                    <option value="Cash">Cash</option>
                    <option value="UPI">UPI</option>
                    <option value="Card">Card</option>
                  </select>
                </div>
              </>
            )}

            <div className="form-group">
              <label className="form-label">Expected Delivery Date</label>
              <input
                type="date"
                className="form-control"
                value={form.expectedDeliveryDate}
                onChange={(e) => setForm({ ...form, expectedDeliveryDate: e.target.value })}
              />
            </div>
            <div className="form-group">
              <label className="form-label">Repair Status</label>
              <select className="form-control" value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value })}>
                {REPAIR_STATUSES.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
            <label style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: 13, fontWeight: 600, cursor: 'pointer' }}>
              <input
                type="checkbox"
                checked={form.warranty}
                onChange={(e) => setForm({ ...form, warranty: e.target.checked })}
              />
              Add Repair Warranty
            </label>
            {form.warranty && (
              <input
                type="text"
                className="form-control"
                style={{ maxWidth: 260 }}
                placeholder="e.g. 90 Days Display Warranty"
                value={form.warrantyDuration}
                onChange={(e) => setForm({ ...form, warrantyDuration: e.target.value })}
              />
            )}
          </div>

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
              gap: 10,
            }}
          >
            <div style={{ fontSize: 13, color: 'var(--text-muted)' }}>
              Charges + Parts: <strong>{formatCurrency(calc.subtotal, symbol)}</strong> • GST:{' '}
              <strong>{formatCurrency(calc.gst, symbol)}</strong>
            </div>
            <div style={{ textAlign: 'right' }}>
              <div className="tabular" style={{ fontSize: 19, fontWeight: 800, color: 'var(--primary)' }}>
                Total: {formatCurrency(calc.total, symbol)}
              </div>
              <div className="tabular" style={{ fontSize: 12.5, color: calc.remaining > 0 ? 'var(--danger)' : 'var(--success)' }}>
                Paid: {formatCurrency(calc.paid, symbol)} | Remaining Payment: {formatCurrency(calc.remaining, symbol)}
              </div>
            </div>
          </div>

          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10 }}>
            <button type="button" className="btn btn-secondary" onClick={() => setModalOpen(false)}>
              Cancel
            </button>
            <button type="submit" className="btn btn-primary" disabled={saving}>
              {saving ? 'Saving...' : editing ? 'Update Repair Order' : 'Create Repair & Invoice'}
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
