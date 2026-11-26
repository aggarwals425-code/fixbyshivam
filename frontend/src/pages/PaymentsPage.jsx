import { useEffect, useState, useCallback } from 'react';
import { Link } from 'react-router-dom';
import { Search, CreditCard, Plus } from 'lucide-react';
import api from '../api/client';
import Modal from '../components/Modal';
import RecordPaymentModal from '../components/RecordPaymentModal';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { formatCurrency, formatDate, getErrorMessage, paymentBadgeClass } from '../utils/format';

export default function PaymentsPage() {
  const { settings } = useAuth();
  const toast = useToast();
  const symbol = settings?.currencySymbol || '₹';

  const [payments, setPayments] = useState([]);
  const [pendingInvoices, setPendingInvoices] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [paymentMethod, setPaymentMethod] = useState('All');

  const [pickerOpen, setPickerOpen] = useState(false);
  const [selectedInvoice, setSelectedInvoice] = useState(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [payRes, invRes] = await Promise.all([
        api.get('/payments', { params: { search, paymentMethod } }),
        api.get('/invoices'),
      ]);
      setPayments(payRes.data);
      setPendingInvoices(invRes.data.filter((inv) => inv.remainingBalance > 0));
    } catch (err) {
      toast.error(getErrorMessage(err, 'Failed to load payment history'));
    } finally {
      setLoading(false);
    }
  }, [search, paymentMethod, toast]);

  useEffect(() => {
    const t = setTimeout(loadData, 200);
    return () => clearTimeout(t);
  }, [loadData]);

  const totalCollected = payments.reduce((sum, p) => sum + p.amount, 0);
  const totalPending = pendingInvoices.reduce((sum, inv) => sum + inv.remainingBalance, 0);

  return (
    <div>
      <div className="kpi-grid" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(230px, 1fr))' }}>
        <div className="kpi-card">
          <div>
            <div className="kpi-label">Filtered Payments Total</div>
            <div className="kpi-value tabular" style={{ color: 'var(--success)' }}>
              {formatCurrency(totalCollected, symbol)}
            </div>
            <div className="kpi-sub">{payments.length} recorded transactions</div>
          </div>
        </div>
        <div className="kpi-card">
          <div>
            <div className="kpi-label">Outstanding Balances</div>
            <div className="kpi-value tabular" style={{ color: totalPending > 0 ? 'var(--danger)' : 'var(--success)' }}>
              {formatCurrency(totalPending, symbol)}
            </div>
            <div className="kpi-sub">{pendingInvoices.length} invoices awaiting payment</div>
          </div>
        </div>
      </div>

      <div className="toolbar">
        <div className="toolbar-filters">
          <div className="search-box">
            <Search size={16} />
            <input
              type="text"
              className="form-control"
              placeholder="Search Payment ID, invoice, customer, phone, ref..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
          <select className="form-control" style={{ width: 'auto' }} value={paymentMethod} onChange={(e) => setPaymentMethod(e.target.value)}>
            <option value="All">All Methods</option>
            <option value="Cash">Cash</option>
            <option value="UPI">UPI</option>
            <option value="Card">Card</option>
          </select>
        </div>

        <button className="btn btn-primary" onClick={() => setPickerOpen(true)} disabled={pendingInvoices.length === 0}>
          <Plus size={16} /> Record Payment ({pendingInvoices.length} Pending)
        </button>
      </div>

      <div className="card">
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Payment ID</th>
                <th>Date</th>
                <th>Invoice / Ref</th>
                <th>Type</th>
                <th>Customer</th>
                <th>Method</th>
                <th style={{ textAlign: 'right' }}>Amount</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={7} style={{ padding: 40, textAlign: 'center' }}>
                    <div className="spinner" />
                  </td>
                </tr>
              ) : payments.length === 0 ? (
                <tr>
                  <td colSpan={7}>
                    <div className="empty-state">
                      <CreditCard size={32} />
                      <h4>No payments recorded</h4>
                    </div>
                  </td>
                </tr>
              ) : (
                payments.map((p) => (
                  <tr key={p._id}>
                    <td style={{ fontWeight: 700, color: 'var(--primary)' }}>{p.paymentId}</td>
                    <td>{formatDate(p.paymentDate)}</td>
                    <td>
                      <Link to={`/invoices/${p.invoice}`} style={{ fontWeight: 600, color: 'var(--primary)', textDecoration: 'none' }}>
                        {p.invoiceNumber}
                      </Link>
                      <div style={{ fontSize: 11.5, color: 'var(--text-muted)' }}>{p.referenceCode}</div>
                    </td>
                    <td>
                      <span className="badge badge-neutral">{p.invoiceType}</span>
                    </td>
                    <td>
                      <div style={{ fontWeight: 600 }}>{p.customerName}</div>
                      <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>{p.customerPhone}</div>
                    </td>
                    <td>
                      <span className="badge badge-info">{p.paymentMethod}</span>
                      {p.referenceNo && <div style={{ fontSize: 11, color: 'var(--text-muted)', marginTop: 2 }}>Ref: {p.referenceNo}</div>}
                    </td>
                    <td className="tabular" style={{ textAlign: 'right', fontWeight: 700, color: 'var(--success)' }}>
                      {formatCurrency(p.amount, symbol)}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Pending Invoice Picker Modal */}
      <Modal open={pickerOpen} onClose={() => setPickerOpen(false)} wide title="Select Pending Invoice to Record Payment">
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Invoice</th>
                <th>Customer</th>
                <th>Total</th>
                <th>Balance Due</th>
                <th>Status</th>
                <th style={{ textAlign: 'right' }}>Action</th>
              </tr>
            </thead>
            <tbody>
              {pendingInvoices.map((inv) => (
                <tr key={inv._id}>
                  <td>
                    <strong>{inv.invoiceNumber}</strong>
                    <div style={{ fontSize: 11.5, color: 'var(--text-muted)' }}>{inv.invoiceType}</div>
                  </td>
                  <td>
                    {inv.customerName}
                    <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>{inv.customerPhone}</div>
                  </td>
                  <td className="tabular">{formatCurrency(inv.grandTotal, symbol)}</td>
                  <td className="tabular" style={{ fontWeight: 700, color: 'var(--danger)' }}>
                    {formatCurrency(inv.remainingBalance, symbol)}
                  </td>
                  <td>
                    <span className={paymentBadgeClass(inv.paymentStatus)}>{inv.paymentStatus}</span>
                  </td>
                  <td style={{ textAlign: 'right' }}>
                    <button
                      className="btn btn-success btn-sm"
                      onClick={() => {
                        setPickerOpen(false);
                        setSelectedInvoice(inv);
                      }}
                    >
                      Receive Payment
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Modal>

      <RecordPaymentModal
        open={Boolean(selectedInvoice)}
        onClose={() => setSelectedInvoice(null)}
        invoice={selectedInvoice}
        onSuccess={loadData}
      />
    </div>
  );
}
