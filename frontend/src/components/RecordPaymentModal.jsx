import { useEffect, useState } from 'react';
import Modal from './Modal';
import api from '../api/client';
import { useToast } from '../context/ToastContext';
import { formatCurrency, getErrorMessage, toInputDate } from '../utils/format';

export default function RecordPaymentModal({ open, onClose, invoice, onSuccess }) {
  const toast = useToast();
  const [amount, setAmount] = useState('');
  const [paymentMethod, setPaymentMethod] = useState('UPI');
  const [paymentDate, setPaymentDate] = useState(toInputDate());
  const [referenceNo, setReferenceNo] = useState('');
  const [notes, setNotes] = useState('');
  const [idempotencyKey, setIdempotencyKey] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (open && invoice) {
      setAmount(String(invoice.remainingBalance || ''));
      setPaymentMethod('UPI');
      setPaymentDate(toInputDate());
      setReferenceNo('');
      setNotes('');
      setIdempotencyKey(`pay-${invoice._id}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`);
    }
  }, [open, invoice]);

  if (!invoice) return null;

  const handleSubmit = async (e) => {
    e.preventDefault();
    const numAmount = Number(amount);
    if (!numAmount || numAmount <= 0) {
      toast.error('Please enter a valid payment amount greater than 0');
      return;
    }
    if (numAmount > invoice.remainingBalance + 0.01) {
      toast.error(`Amount cannot exceed remaining balance (${formatCurrency(invoice.remainingBalance)})`);
      return;
    }

    setSubmitting(true);
    try {
      await api.post('/payments', {
        invoiceId: invoice._id,
        amount: numAmount,
        paymentMethod,
        paymentDate,
        referenceNo,
        notes,
        idempotencyKey,
      });
      toast.success(`Recorded ${formatCurrency(numAmount)} against ${invoice.invoiceNumber}`);
      onSuccess?.();
      onClose();
    } catch (err) {
      toast.error(getErrorMessage(err, 'Failed to record payment'));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal open={open} onClose={onClose} title={`Record Payment — ${invoice.invoiceNumber}`}>
      <form onSubmit={handleSubmit}>
        <div
          style={{
            background: 'var(--surface-muted)',
            border: '1px solid var(--border)',
            borderRadius: 10,
            padding: 12,
            marginBottom: 16,
            display: 'grid',
            gridTemplateColumns: 'repeat(3, 1fr)',
            gap: 10,
          }}
        >
          <div>
            <div style={{ fontSize: 11, color: 'var(--text-muted)', fontWeight: 600 }}>GRAND TOTAL</div>
            <div className="tabular" style={{ fontWeight: 700, fontSize: 15 }}>
              {formatCurrency(invoice.grandTotal)}
            </div>
          </div>
          <div>
            <div style={{ fontSize: 11, color: 'var(--text-muted)', fontWeight: 600 }}>PAID SO FAR</div>
            <div className="tabular" style={{ fontWeight: 700, fontSize: 15, color: 'var(--success)' }}>
              {formatCurrency(invoice.paidAmount)}
            </div>
          </div>
          <div>
            <div style={{ fontSize: 11, color: 'var(--text-muted)', fontWeight: 600 }}>REMAINING</div>
            <div className="tabular" style={{ fontWeight: 700, fontSize: 15, color: 'var(--danger)' }}>
              {formatCurrency(invoice.remainingBalance)}
            </div>
          </div>
        </div>

        <div className="form-grid">
          <div className="form-group">
            <label className="form-label">Payment Amount (₹) *</label>
            <input
              type="number"
              step="0.01"
              min="0.01"
              max={invoice.remainingBalance}
              className="form-control"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              required
            />
          </div>
          <div className="form-group">
            <label className="form-label">Payment Method *</label>
            <select
              className="form-control"
              value={paymentMethod}
              onChange={(e) => setPaymentMethod(e.target.value)}
            >
              <option value="Cash">Cash</option>
              <option value="UPI">UPI</option>
              <option value="Card">Card</option>
            </select>
          </div>
          <div className="form-group">
            <label className="form-label">Payment Date</label>
            <input
              type="date"
              className="form-control"
              value={paymentDate}
              onChange={(e) => setPaymentDate(e.target.value)}
              required
            />
          </div>
          <div className="form-group">
            <label className="form-label">UPI / Card Ref No. (optional)</label>
            <input
              type="text"
              className="form-control"
              placeholder="Transaction reference"
              value={referenceNo}
              onChange={(e) => setReferenceNo(e.target.value)}
            />
          </div>
          <div className="form-group full">
            <label className="form-label">Notes (optional)</label>
            <input
              type="text"
              className="form-control"
              placeholder="Partial settlement, cash received, etc."
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
            />
          </div>
        </div>

        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10, marginTop: 18 }}>
          <button type="button" className="btn btn-secondary" onClick={onClose}>
            Cancel
          </button>
          <button type="submit" className="btn btn-success" disabled={submitting}>
            {submitting ? 'Saving...' : 'Confirm Payment'}
          </button>
        </div>
      </form>
    </Modal>
  );
}
