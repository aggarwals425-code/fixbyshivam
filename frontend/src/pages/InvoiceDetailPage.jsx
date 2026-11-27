import { useEffect, useState, useCallback } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import {
  ArrowLeft,
  Printer,
  Download,
  Share2,
  CreditCard,
  Copy,
  MessageCircle,
  Settings as SettingsIcon,
} from 'lucide-react';
import api from '../api/client';
import Modal from '../components/Modal';
import RecordPaymentModal from '../components/RecordPaymentModal';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { formatCurrency, formatDate, getErrorMessage, paymentBadgeClass } from '../utils/format';
import { downloadInvoicePdf } from '../utils/invoicePdf';

export default function InvoiceDetailPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { settings: authSettings } = useAuth();
  const toast = useToast();

  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [payOpen, setPayOpen] = useState(false);
  const [shareOpen, setShareOpen] = useState(false);

  const loadInvoice = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.get(`/invoices/${id}`);
      setData(res.data);
    } catch (err) {
      toast.error(getErrorMessage(err, 'Failed to load invoice'));
    } finally {
      setLoading(false);
    }
  }, [id, toast]);

  useEffect(() => {
    loadInvoice();
  }, [loadInvoice]);

  if (loading) {
    return (
      <div className="card" style={{ padding: 60, textAlign: 'center' }}>
        <div className="spinner" />
      </div>
    );
  }

  if (!data?.invoice) {
    return (
      <div className="card empty-state">
        <h4>Invoice not found</h4>
        <button className="btn btn-secondary" onClick={() => navigate('/invoices')}>
          Back to Invoices
        </button>
      </div>
    );
  }

  const { invoice, payments = [] } = data;
  const settings = data.settings || authSettings || {};
  const symbol = settings.currencySymbol || '₹';

  const shareMessage = [
    `*${settings.shopName || 'Shivam Mobile & Repair Hub'}*`,
    `Invoice: ${invoice.invoiceNumber} (${invoice.invoiceType})`,
    `Date: ${formatDate(invoice.invoiceDate)}`,
    `Customer: ${invoice.customerName} (${invoice.customerPhone})`,
    `Total: ${formatCurrency(invoice.grandTotal, symbol)}`,
    `Paid: ${formatCurrency(invoice.paidAmount, symbol)}`,
    `Remaining Balance: ${formatCurrency(invoice.remainingBalance, symbol)}`,
    `Status: ${invoice.paymentStatus}`,
  ].join('\n');

  const handleShare = async () => {
    if (navigator.share) {
      try {
        await navigator.share({
          title: `Invoice ${invoice.invoiceNumber}`,
          text: shareMessage,
        });
        return;
      } catch {
        // Fallback to modal if cancelled or unsupported
      }
    }
    setShareOpen(true);
  };

  const copySummary = async () => {
    await navigator.clipboard.writeText(shareMessage);
    toast.success('Invoice summary copied to clipboard');
  };

  const whatsappUrl = `https://wa.me/${invoice.customerPhone.replace(/[^0-9]/g, '')}?text=${encodeURIComponent(shareMessage)}`;

  return (
    <div>
      <div className="toolbar no-print">
        <button className="btn btn-secondary" onClick={() => navigate('/invoices')}>
          <ArrowLeft size={16} /> Back to Invoices
        </button>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          {invoice.remainingBalance > 0 && (
            <button className="btn btn-success" onClick={() => setPayOpen(true)}>
              <CreditCard size={15} /> Record Payment
            </button>
          )}
          <button className="btn btn-secondary" onClick={() => window.print()}>
            <Printer size={15} /> Print Invoice
          </button>
          <button className="btn btn-primary" onClick={() => downloadInvoicePdf(invoice, settings, payments)}>
            <Download size={15} /> Download PDF
          </button>
          <button className="btn btn-secondary" onClick={() => navigate('/settings')}>
            <SettingsIcon size={15} /> Edit Shop Info
          </button>
          <button className="btn btn-secondary" onClick={handleShare}>
            <Share2 size={15} /> Share
          </button>
        </div>
      </div>

      <div className="invoice-sheet">
        {/* Header */}
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'flex-start',
            borderBottom: '2px solid var(--text)',
            paddingBottom: 20,
            marginBottom: 20,
            gap: 16,
            flexWrap: 'wrap',
          }}
        >
          <div style={{ display: 'flex', gap: 14, alignItems: 'center' }}>
            <div
              style={{
                width: 60,
                height: 60,
                borderRadius: 12,
                background: '#000000',
                border: '1px solid var(--border)',
                color: '#fff',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                overflow: 'hidden',
                flexShrink: 0,
              }}
            >
              <img
                src={settings.logoDataUrl || '/logo.jpg'}
                alt="Shop Logo"
                style={{ width: '100%', height: '100%', objectFit: 'cover' }}
              />
            </div>
            <div>
              <h2 style={{ margin: 0, fontSize: 21, fontWeight: 800, color: 'var(--text)' }}>
                {settings.shopName || 'Shivam Mobile Solutions'}
              </h2>
              {settings.tagline && <div style={{ fontSize: 12.5, color: 'var(--text-secondary)', marginTop: 2 }}>{settings.tagline}</div>}
              <div style={{ fontSize: 12, color: 'var(--text-muted)', marginTop: 4 }}>
                {[settings.phone, settings.email].filter(Boolean).join(' • ')}
              </div>
              {settings.address && <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>{settings.address}</div>}
              {settings.gstin && <div style={{ fontSize: 12, fontWeight: 600, color: 'var(--text-secondary)', marginTop: 2 }}>GSTIN: {settings.gstin}</div>}
            </div>
          </div>

          <div style={{ textAlign: 'right' }}>
            <div style={{ fontSize: 12, fontWeight: 700, letterSpacing: '0.08em', color: 'var(--primary)' }}>TAX INVOICE</div>
            <div style={{ fontSize: 20, fontWeight: 800, marginTop: 2 }}>{invoice.invoiceNumber}</div>
            <div style={{ fontSize: 13, color: 'var(--text-secondary)', marginTop: 4 }}>Date: {formatDate(invoice.invoiceDate)}</div>
            <div style={{ marginTop: 6 }}>
              <span className={paymentBadgeClass(invoice.paymentStatus)}>{invoice.paymentStatus}</span>
            </div>
          </div>
        </div>

        {/* Customer & Invoice Info */}
        <div className="grid-2" style={{ marginBottom: 24 }}>
          <div style={{ padding: 14, borderRadius: 10, background: 'var(--surface-muted)', border: '1px solid var(--border)' }}>
            <div style={{ fontSize: 11, fontWeight: 700, color: 'var(--text-muted)', textTransform: 'uppercase', marginBottom: 6 }}>
              Billed To
            </div>
            <div style={{ fontWeight: 700, fontSize: 15 }}>
              {invoice.customerName} <span style={{ fontWeight: 500, color: 'var(--text-muted)', fontSize: 12.5 }}>({invoice.customerCode})</span>
            </div>
            <div style={{ fontSize: 13, marginTop: 4 }}>Phone: {invoice.customerPhone}</div>
            {invoice.customerEmail && <div style={{ fontSize: 13 }}>Email: {invoice.customerEmail}</div>}
            {invoice.customerAddress && <div style={{ fontSize: 13 }}>Address: {invoice.customerAddress}</div>}
          </div>

          <div style={{ padding: 14, borderRadius: 10, background: 'var(--surface-muted)', border: '1px solid var(--border)' }}>
            <div style={{ fontSize: 11, fontWeight: 700, color: 'var(--text-muted)', textTransform: 'uppercase', marginBottom: 6 }}>
              Order Information
            </div>
            <div style={{ fontSize: 13 }}>
              <strong>Service Type:</strong> {invoice.invoiceType}
            </div>
            <div style={{ fontSize: 13, marginTop: 4 }}>
              <strong>Reference ID:</strong> {invoice.referenceCode}
            </div>
            {invoice.notes && (
              <div style={{ fontSize: 13, marginTop: 4 }}>
                <strong>Details:</strong> {invoice.notes}
              </div>
            )}
          </div>
        </div>

        {/* Items Table */}
        <div className="table-wrap" style={{ border: '1px solid var(--border)', borderRadius: 10, marginBottom: 22 }}>
          <table>
            <thead>
              <tr>
                <th>#</th>
                <th>Item / Service</th>
                <th>Warranty</th>
                <th style={{ textAlign: 'center' }}>Qty</th>
                <th style={{ textAlign: 'right' }}>Unit Price</th>
                <th style={{ textAlign: 'right' }}>Total</th>
              </tr>
            </thead>
            <tbody>
              {invoice.items.map((item, idx) => (
                <tr key={idx}>
                  <td>{idx + 1}</td>
                  <td>
                    <div style={{ fontWeight: 600 }}>{item.title}</div>
                    {item.description && <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>{item.description}</div>}
                  </td>
                  <td>
                    {item.warranty ? (
                      <span className="badge badge-primary">{item.warrantyDuration || 'Covered'}</span>
                    ) : (
                      <span style={{ color: 'var(--text-muted)', fontSize: 12 }}>—</span>
                    )}
                  </td>
                  <td style={{ textAlign: 'center' }}>{item.quantity}</td>
                  <td className="tabular" style={{ textAlign: 'right' }}>{formatCurrency(item.unitPrice, symbol)}</td>
                  <td className="tabular" style={{ textAlign: 'right', fontWeight: 600 }}>{formatCurrency(item.totalPrice, symbol)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {/* Totals */}
        <div style={{ display: 'flex', justifyContent: 'flex-end', marginBottom: 24 }}>
          <div style={{ width: '100%', maxWidth: 320, border: '1px solid var(--border)', borderRadius: 10, padding: 14 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', padding: '5px 0', fontSize: 13.5 }}>
              <span style={{ color: 'var(--text-muted)' }}>Subtotal</span>
              <span className="tabular">{formatCurrency(invoice.subtotal, symbol)}</span>
            </div>
            <div style={{ display: 'flex', justifyContent: 'space-between', padding: '5px 0', fontSize: 13.5 }}>
              <span style={{ color: 'var(--text-muted)' }}>Discount</span>
              <span className="tabular">- {formatCurrency(invoice.discount, symbol)}</span>
            </div>
            <div style={{ display: 'flex', justifyContent: 'space-between', padding: '5px 0', fontSize: 13.5 }}>
              <span style={{ color: 'var(--text-muted)' }}>GST ({invoice.gstRate}%)</span>
              <span className="tabular">{formatCurrency(invoice.gstAmount, symbol)}</span>
            </div>
            <div
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                padding: '10px 0 6px',
                marginTop: 6,
                borderTop: '1px solid var(--border)',
                fontSize: 16,
                fontWeight: 800,
              }}
            >
              <span>Grand Total</span>
              <span className="tabular" style={{ color: 'var(--primary)' }}>{formatCurrency(invoice.grandTotal, symbol)}</span>
            </div>
            <div style={{ display: 'flex', justifyContent: 'space-between', padding: '4px 0', fontSize: 13.5, color: 'var(--success)', fontWeight: 600 }}>
              <span>Paid Amount</span>
              <span className="tabular">{formatCurrency(invoice.paidAmount, symbol)}</span>
            </div>
            <div
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                padding: '6px 0 0',
                fontSize: 14.5,
                fontWeight: 700,
                color: invoice.remainingBalance > 0 ? 'var(--danger)' : 'var(--success)',
              }}
            >
              <span>Remaining Balance</span>
              <span className="tabular">{formatCurrency(invoice.remainingBalance, symbol)}</span>
            </div>
          </div>
        </div>

        {/* Payments */}
        {payments.length > 0 && (
          <div style={{ marginBottom: 22 }}>
            <h4 style={{ margin: '0 0 8px', fontSize: 13.5 }}>Payment History ({payments.length})</h4>
            <div className="table-wrap" style={{ border: '1px solid var(--border)', borderRadius: 8 }}>
              <table>
                <thead>
                  <tr>
                    <th>Payment ID</th>
                    <th>Date</th>
                    <th>Method</th>
                    <th>Ref No.</th>
                    <th style={{ textAlign: 'right' }}>Amount</th>
                  </tr>
                </thead>
                <tbody>
                  {payments.map((p) => (
                    <tr key={p._id}>
                      <td style={{ fontWeight: 600 }}>{p.paymentId}</td>
                      <td>{formatDate(p.paymentDate)}</td>
                      <td>{p.paymentMethod}</td>
                      <td>{p.referenceNo || '—'}</td>
                      <td className="tabular" style={{ textAlign: 'right', fontWeight: 600 }}>{formatCurrency(p.amount, symbol)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* Terms */}
        {settings.invoiceTerms && (
          <div style={{ borderTop: '1px dashed var(--border)', paddingTop: 14, fontSize: 12, color: 'var(--text-muted)', whiteSpace: 'pre-line' }}>
            <strong style={{ color: 'var(--text-secondary)', display: 'block', marginBottom: 4 }}>Terms & Conditions:</strong>
            {settings.invoiceTerms}
          </div>
        )}
      </div>

      <RecordPaymentModal open={payOpen} onClose={() => setPayOpen(false)} invoice={invoice} onSuccess={loadInvoice} />

      <Modal open={shareOpen} onClose={() => setShareOpen(false)} title={`Share Invoice ${invoice.invoiceNumber}`}>
        <pre
          style={{
            background: 'var(--surface-muted)',
            border: '1px solid var(--border)',
            borderRadius: 8,
            padding: 14,
            fontSize: 13,
            whiteSpace: 'pre-wrap',
            fontFamily: 'inherit',
          }}
        >
          {shareMessage}
        </pre>
        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10, marginTop: 14 }}>
          <button className="btn btn-secondary" onClick={copySummary}>
            <Copy size={15} /> Copy Summary
          </button>
          <a className="btn btn-success" href={whatsappUrl} target="_blank" rel="noreferrer">
            <MessageCircle size={15} /> Share on WhatsApp
          </a>
        </div>
      </Modal>
    </div>
  );
}
