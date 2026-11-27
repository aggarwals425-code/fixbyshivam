import { useEffect, useState, useCallback } from 'react';
import { Link } from 'react-router-dom';
import { Search, FileText, CreditCard, Download } from 'lucide-react';
import api from '../api/client';
import RecordPaymentModal from '../components/RecordPaymentModal';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { formatCurrency, formatDate, getErrorMessage, paymentBadgeClass } from '../utils/format';
import { downloadInvoicePdf } from '../utils/invoicePdf';

export default function InvoicesPage() {
  const { settings } = useAuth();
  const toast = useToast();
  const symbol = settings?.currencySymbol || '₹';

  const [invoices, setInvoices] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [invoiceType, setInvoiceType] = useState('All');
  const [paymentStatus, setPaymentStatus] = useState('All');
  const [paymentInvoice, setPaymentInvoice] = useState(null);

  const loadInvoices = useCallback(async () => {
    setLoading(true);
    try {
      const { data } = await api.get('/invoices', {
        params: { search, invoiceType, paymentStatus },
      });
      setInvoices(data);
    } catch (err) {
      toast.error(getErrorMessage(err, 'Failed to fetch invoices'));
    } finally {
      setLoading(false);
    }
  }, [search, invoiceType, paymentStatus, toast]);

  useEffect(() => {
    const t = setTimeout(loadInvoices, 200);
    return () => clearTimeout(t);
  }, [loadInvoices]);

  const handleQuickPdf = async (inv) => {
    try {
      const { data } = await api.get(`/invoices/${inv._id}`);
      downloadInvoicePdf(data.invoice, data.settings || settings, data.payments);
    } catch (err) {
      toast.error(getErrorMessage(err, 'Failed to generate PDF'));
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
              placeholder="Search invoice #, customer phone, product name, or phone model..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
          <select className="form-control" style={{ width: 'auto' }} value={invoiceType} onChange={(e) => setInvoiceType(e.target.value)}>
            <option value="All">All Invoice Types</option>
            <option value="Product Sale">Product Sale</option>
            <option value="Mobile Repair">Mobile Repair</option>
          </select>
          <select className="form-control" style={{ width: 'auto' }} value={paymentStatus} onChange={(e) => setPaymentStatus(e.target.value)}>
            <option value="All">All Statuses</option>
            <option value="Paid">Paid</option>
            <option value="Partial">Partial</option>
            <option value="Unpaid">Unpaid</option>
          </select>
        </div>
      </div>

      <div className="card">
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Invoice #</th>
                <th>Date</th>
                <th>Type</th>
                <th>Customer</th>
                <th>Grand Total</th>
                <th>Paid</th>
                <th>Balance</th>
                <th>Status</th>
                <th style={{ textAlign: 'right' }}>Actions</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={9} style={{ padding: 40, textAlign: 'center' }}>
                    <div className="spinner" />
                  </td>
                </tr>
              ) : invoices.length === 0 ? (
                <tr>
                  <td colSpan={9}>
                    <div className="empty-state">
                      <FileText size={32} />
                      <h4>No invoices found</h4>
                      <p>Try a different invoice number or phone number.</p>
                    </div>
                  </td>
                </tr>
              ) : (
                invoices.map((inv) => (
                  <tr key={inv._id}>
                    <td>
                      <Link to={`/invoices/${inv._id}`} style={{ fontWeight: 700, color: 'var(--primary)', textDecoration: 'none' }}>
                        {inv.invoiceNumber}
                      </Link>
                      <div style={{ fontSize: 11.5, color: 'var(--text-muted)' }}>{inv.referenceCode}</div>
                    </td>
                    <td>{formatDate(inv.invoiceDate)}</td>
                    <td>
                      <span className="badge badge-neutral">{inv.invoiceType}</span>
                    </td>
                    <td>
                      <div style={{ fontWeight: 600 }}>{inv.customerName}</div>
                      <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>{inv.customerPhone}</div>
                    </td>
                    <td className="tabular" style={{ fontWeight: 700 }}>{formatCurrency(inv.grandTotal, symbol)}</td>
                    <td className="tabular" style={{ color: 'var(--success)' }}>{formatCurrency(inv.paidAmount, symbol)}</td>
                    <td className="tabular" style={{ color: inv.remainingBalance > 0 ? 'var(--danger)' : 'var(--text-muted)', fontWeight: 600 }}>
                      {formatCurrency(inv.remainingBalance, symbol)}
                    </td>
                    <td>
                      <span className={paymentBadgeClass(inv.paymentStatus)}>{inv.paymentStatus}</span>
                    </td>
                    <td>
                      <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 6 }}>
                        {inv.remainingBalance > 0 && (
                          <button className="btn btn-success btn-sm" onClick={() => setPaymentInvoice(inv)}>
                            <CreditCard size={13} /> Pay
                          </button>
                        )}
                        <button className="btn btn-secondary btn-sm" onClick={() => handleQuickPdf(inv)} title="Download PDF">
                          <Download size={13} />
                        </button>
                        <Link to={`/invoices/${inv._id}`} className="btn btn-primary btn-sm">
                          View
                        </Link>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      <RecordPaymentModal
        open={Boolean(paymentInvoice)}
        onClose={() => setPaymentInvoice(null)}
        invoice={paymentInvoice}
        onSuccess={loadInvoices}
      />
    </div>
  );
}
