import { useEffect, useState, useCallback } from 'react';
import { Link } from 'react-router-dom';
import { Search, Plus, Edit2, Trash2, History, Phone, Mail, MapPin } from 'lucide-react';
import api from '../api/client';
import Modal from '../components/Modal';
import ConfirmDialog from '../components/ConfirmDialog';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { formatCurrency, formatDate, getErrorMessage, paymentBadgeClass, repairBadgeClass } from '../utils/format';

const emptyForm = { name: '', phone: '', email: '', address: '' };

export default function CustomersPage() {
  const { settings } = useAuth();
  const toast = useToast();
  const symbol = settings?.currencySymbol || '₹';

  const [customers, setCustomers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [sortBy, setSortBy] = useState('dateAdded');

  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState(emptyForm);
  const [saving, setSaving] = useState(false);

  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const [historyOpen, setHistoryOpen] = useState(false);
  const [historyData, setHistoryData] = useState(null);
  const [historyLoading, setHistoryLoading] = useState(false);

  const loadCustomers = useCallback(async () => {
    setLoading(true);
    try {
      const { data } = await api.get('/customers', {
        params: { search, sortBy, order: sortBy === 'name' ? 'asc' : 'desc' },
      });
      setCustomers(data);
    } catch (err) {
      toast.error(getErrorMessage(err, 'Failed to fetch customers'));
    } finally {
      setLoading(false);
    }
  }, [search, sortBy, toast]);

  useEffect(() => {
    const timer = setTimeout(loadCustomers, 200);
    return () => clearTimeout(timer);
  }, [loadCustomers]);

  const openCreate = () => {
    setEditing(null);
    setForm(emptyForm);
    setFormOpen(true);
  };

  const openEdit = (c) => {
    setEditing(c);
    setForm({ name: c.name, phone: c.phone, email: c.email || '', address: c.address || '' });
    setFormOpen(true);
  };

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      if (editing) {
        await api.put(`/customers/${editing._id}`, form);
        toast.success('Customer updated successfully');
      } else {
        await api.post('/customers', form);
        toast.success('Customer added successfully');
      }
      setFormOpen(false);
      loadCustomers();
    } catch (err) {
      toast.error(getErrorMessage(err, 'Failed to save customer'));
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await api.delete(`/customers/${deleteTarget._id}`);
      toast.success('Customer deleted');
      setDeleteTarget(null);
      loadCustomers();
    } catch (err) {
      toast.error(getErrorMessage(err, 'Delete failed'));
    } finally {
      setDeleting(false);
    }
  };

  const openHistory = async (customer) => {
    setHistoryOpen(true);
    setHistoryLoading(true);
    setHistoryData(null);
    try {
      const { data } = await api.get(`/customers/${customer._id}`);
      setHistoryData(data);
    } catch (err) {
      toast.error(getErrorMessage(err, 'Failed to load customer history'));
      setHistoryOpen(false);
    } finally {
      setHistoryLoading(false);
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
              placeholder="Search by customer name, phone, or ID..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
          <select className="form-control" style={{ width: 'auto' }} value={sortBy} onChange={(e) => setSortBy(e.target.value)}>
            <option value="dateAdded">Sort: Date Added</option>
            <option value="name">Sort: Name (A-Z)</option>
            <option value="customerId">Sort: Customer ID</option>
          </select>
        </div>
        <button className="btn btn-primary" onClick={openCreate}>
          <Plus size={16} /> Add Customer
        </button>
      </div>

      <div className="card">
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Customer ID</th>
                <th>Name & Contact</th>
                <th>Address</th>
                <th>Date Added</th>
                <th>Total Billed</th>
                <th>Pending</th>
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
              ) : customers.length === 0 ? (
                <tr>
                  <td colSpan={7}>
                    <div className="empty-state">
                      <h4>No customers found</h4>
                      <p>Add your first customer or adjust your search filter.</p>
                    </div>
                  </td>
                </tr>
              ) : (
                customers.map((c) => (
                  <tr key={c._id}>
                    <td style={{ fontWeight: 700, color: 'var(--primary)' }}>{c.customerId}</td>
                    <td>
                      <div style={{ fontWeight: 600 }}>{c.name}</div>
                      <div style={{ fontSize: 12, color: 'var(--text-muted)', display: 'flex', gap: 10, flexWrap: 'wrap', marginTop: 2 }}>
                        <span>{c.phone}</span>
                        {c.email && <span>{c.email}</span>}
                      </div>
                    </td>
                    <td style={{ color: 'var(--text-muted)', maxWidth: 200 }}>{c.address || '—'}</td>
                    <td>{formatDate(c.dateAdded)}</td>
                    <td className="tabular" style={{ fontWeight: 600 }}>{formatCurrency(c.totalSpent, symbol)}</td>
                    <td className="tabular">
                      <span className={c.pendingBalance > 0 ? 'badge badge-danger' : 'badge badge-success'}>
                        {formatCurrency(c.pendingBalance, symbol)}
                      </span>
                    </td>
                    <td>
                      <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 6 }}>
                        <button className="btn btn-secondary btn-sm" onClick={() => openHistory(c)} title="Purchase & Repair History">
                          <History size={14} /> History
                        </button>
                        <button className="btn btn-ghost btn-sm" onClick={() => openEdit(c)} title="Edit">
                          <Edit2 size={15} />
                        </button>
                        <button className="btn btn-ghost btn-sm" style={{ color: 'var(--danger)' }} onClick={() => setDeleteTarget(c)} title="Delete">
                          <Trash2 size={15} />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Add/Edit Modal */}
      <Modal open={formOpen} onClose={() => setFormOpen(false)} title={editing ? `Edit Customer (${editing.customerId})` : 'Add New Customer'}>
        <form onSubmit={handleSave}>
          <div className="form-grid">
            <div className="form-group">
              <label className="form-label">Customer Name *</label>
              <input
                type="text"
                className="form-control"
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                required
              />
            </div>
            <div className="form-group">
              <label className="form-label">Mobile Number *</label>
              <input
                type="tel"
                className="form-control"
                placeholder="10-digit mobile number"
                value={form.phone}
                onChange={(e) => setForm({ ...form, phone: e.target.value })}
                required
              />
            </div>
            <div className="form-group">
              <label className="form-label">Email (optional)</label>
              <input
                type="email"
                className="form-control"
                value={form.email}
                onChange={(e) => setForm({ ...form, email: e.target.value })}
              />
            </div>
            <div className="form-group">
              <label className="form-label">Address (optional)</label>
              <input
                type="text"
                className="form-control"
                value={form.address}
                onChange={(e) => setForm({ ...form, address: e.target.value })}
              />
            </div>
          </div>
          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10, marginTop: 18 }}>
            <button type="button" className="btn btn-secondary" onClick={() => setFormOpen(false)}>
              Cancel
            </button>
            <button type="submit" className="btn btn-primary" disabled={saving}>
              {saving ? 'Saving...' : editing ? 'Update Customer' : 'Create Customer'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Customer Purchase & Repair History Modal */}
      <Modal
        open={historyOpen}
        onClose={() => setHistoryOpen(false)}
        wide
        title={historyData ? `Customer Profile — ${historyData.customer.name} (${historyData.customer.customerId})` : 'Customer History'}
      >
        {historyLoading ? (
          <div style={{ padding: 40, textAlign: 'center' }}>
            <div className="spinner" />
          </div>
        ) : historyData ? (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
            <div
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                flexWrap: 'wrap',
                gap: 12,
                padding: 14,
                borderRadius: 10,
                background: 'var(--surface-muted)',
                border: '1px solid var(--border)',
              }}
            >
              <div style={{ display: 'flex', flexDirection: 'column', gap: 4, fontSize: 13 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                  <Phone size={14} /> {historyData.customer.phone}
                </div>
                {historyData.customer.email && (
                  <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                    <Mail size={14} /> {historyData.customer.email}
                  </div>
                )}
                {historyData.customer.address && (
                  <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                    <MapPin size={14} /> {historyData.customer.address}
                  </div>
                )}
              </div>
              <div style={{ display: 'flex', gap: 18, flexWrap: 'wrap' }}>
                <div>
                  <div style={{ fontSize: 11, color: 'var(--text-muted)', fontWeight: 700 }}>TOTAL BILLED</div>
                  <div className="tabular" style={{ fontSize: 16, fontWeight: 800 }}>
                    {formatCurrency(historyData.summary.totalBilled, symbol)}
                  </div>
                </div>
                <div>
                  <div style={{ fontSize: 11, color: 'var(--text-muted)', fontWeight: 700 }}>PAID</div>
                  <div className="tabular" style={{ fontSize: 16, fontWeight: 800, color: 'var(--success)' }}>
                    {formatCurrency(historyData.summary.totalPaid, symbol)}
                  </div>
                </div>
                <div>
                  <div style={{ fontSize: 11, color: 'var(--text-muted)', fontWeight: 700 }}>BALANCE</div>
                  <div className="tabular" style={{ fontSize: 16, fontWeight: 800, color: historyData.summary.pendingBalance > 0 ? 'var(--danger)' : 'var(--success)' }}>
                    {formatCurrency(historyData.summary.pendingBalance, symbol)}
                  </div>
                </div>
              </div>
            </div>

            <div>
              <h4 style={{ margin: '0 0 8px', fontSize: 14 }}>Product Purchases ({historyData.sales.length})</h4>
              <div className="table-wrap" style={{ border: '1px solid var(--border)', borderRadius: 8 }}>
                <table>
                  <thead>
                    <tr>
                      <th>Sale ID</th>
                      <th>Date</th>
                      <th>Items</th>
                      <th>Total</th>
                      <th>Status</th>
                      <th>Invoice</th>
                    </tr>
                  </thead>
                  <tbody>
                    {historyData.sales.length === 0 ? (
                      <tr>
                        <td colSpan={6} style={{ textAlign: 'center', color: 'var(--text-muted)' }}>No product purchases</td>
                      </tr>
                    ) : (
                      historyData.sales.map((s) => (
                        <tr key={s._id}>
                          <td style={{ fontWeight: 600 }}>{s.saleId}</td>
                          <td>{formatDate(s.saleDate)}</td>
                          <td>{s.items.map((i) => `${i.productName} ×${i.quantity}`).join(', ')}</td>
                          <td className="tabular">{formatCurrency(s.totalAmount, symbol)}</td>
                          <td><span className={paymentBadgeClass(s.paymentStatus)}>{s.paymentStatus}</span></td>
                          <td>
                            {s.invoice && (
                              <Link to={`/invoices/${s.invoice}`} onClick={() => setHistoryOpen(false)} style={{ color: 'var(--primary)', fontWeight: 600 }}>
                                {s.invoiceNumber}
                              </Link>
                            )}
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>

            <div>
              <h4 style={{ margin: '0 0 8px', fontSize: 14 }}>Mobile Repairs ({historyData.repairs.length})</h4>
              <div className="table-wrap" style={{ border: '1px solid var(--border)', borderRadius: 8 }}>
                <table>
                  <thead>
                    <tr>
                      <th>Repair ID</th>
                      <th>Date</th>
                      <th>Device & Issue</th>
                      <th>Total</th>
                      <th>Repair Status</th>
                      <th>Invoice</th>
                    </tr>
                  </thead>
                  <tbody>
                    {historyData.repairs.length === 0 ? (
                      <tr>
                        <td colSpan={6} style={{ textAlign: 'center', color: 'var(--text-muted)' }}>No repair orders</td>
                      </tr>
                    ) : (
                      historyData.repairs.map((r) => (
                        <tr key={r._id}>
                          <td style={{ fontWeight: 600 }}>{r.repairId}</td>
                          <td>{formatDate(r.repairDate)}</td>
                          <td>
                            <strong>{r.mobileBrand} {r.mobileModel}</strong>
                            <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>{r.problemDescription}</div>
                          </td>
                          <td className="tabular">{formatCurrency(r.totalAmount, symbol)}</td>
                          <td><span className={repairBadgeClass(r.status)}>{r.status}</span></td>
                          <td>
                            {r.invoice && (
                              <Link to={`/invoices/${r.invoice}`} onClick={() => setHistoryOpen(false)} style={{ color: 'var(--primary)', fontWeight: 600 }}>
                                {r.invoiceNumber}
                              </Link>
                            )}
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        ) : null}
      </Modal>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleDelete}
        loading={deleting}
        title="Delete Customer"
        message={`Are you sure you want to delete "${deleteTarget?.name}" (${deleteTarget?.customerId})? Existing invoices and transaction history will be preserved permanently.`}
      />
    </div>
  );
}
