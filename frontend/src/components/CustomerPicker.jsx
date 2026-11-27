import { useState } from 'react';
import { UserPlus, Users } from 'lucide-react';

export default function CustomerPicker({
  customers,
  mode,
  setMode,
  selectedCustomerId,
  setSelectedCustomerId,
  newCustomer,
  setNewCustomer,
}) {
  const [filter, setFilter] = useState('');

  const filtered = customers.filter((c) => {
    const q = filter.trim().toLowerCase();
    if (!q) return true;
    return (
      c.name.toLowerCase().includes(q) ||
      c.phone.toLowerCase().includes(q) ||
      c.customerId.toLowerCase().includes(q)
    );
  });

  return (
    <div
      style={{
        border: '1px solid var(--border)',
        borderRadius: 10,
        padding: 14,
        background: 'var(--surface-subtle)',
      }}
    >
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 12, flexWrap: 'wrap', gap: 8 }}>
        <span style={{ fontSize: 13, fontWeight: 700, color: 'var(--text)' }}>Customer Details</span>
        <div style={{ display: 'flex', gap: 6 }}>
          <button
            type="button"
            className={`btn btn-sm ${mode === 'existing' ? 'btn-primary' : 'btn-secondary'}`}
            onClick={() => setMode('existing')}
          >
            <Users size={14} /> Existing Customer
          </button>
          <button
            type="button"
            className={`btn btn-sm ${mode === 'new' ? 'btn-primary' : 'btn-secondary'}`}
            onClick={() => setMode('new')}
          >
            <UserPlus size={14} /> New Customer
          </button>
        </div>
      </div>

      {mode === 'existing' ? (
        <div className="form-grid">
          <div className="form-group">
            <label className="form-label">Filter Customers</label>
            <input
              type="text"
              className="form-control"
              placeholder="Search name, phone, or CUST ID..."
              value={filter}
              onChange={(e) => setFilter(e.target.value)}
            />
          </div>
          <div className="form-group">
            <label className="form-label">Select Customer *</label>
            <select
              className="form-control"
              value={selectedCustomerId}
              onChange={(e) => setSelectedCustomerId(e.target.value)}
              required
            >
              <option value="">-- Choose customer --</option>
              {filtered.map((c) => (
                <option key={c._id} value={c._id}>
                  {c.name} ({c.phone}) — {c.customerId}
                </option>
              ))}
            </select>
          </div>
        </div>
      ) : (
        <div className="form-grid">
          <div className="form-group">
            <label className="form-label">Customer Name *</label>
            <input
              type="text"
              className="form-control"
              placeholder="Full name"
              value={newCustomer.name}
              onChange={(e) => setNewCustomer({ ...newCustomer, name: e.target.value })}
              required
            />
          </div>
          <div className="form-group">
            <label className="form-label">Mobile Number *</label>
            <input
              type="tel"
              className="form-control"
              placeholder="10-digit phone number"
              value={newCustomer.phone}
              onChange={(e) => setNewCustomer({ ...newCustomer, phone: e.target.value })}
              required
            />
          </div>
          <div className="form-group">
            <label className="form-label">Email (optional)</label>
            <input
              type="email"
              className="form-control"
              placeholder="customer@email.com"
              value={newCustomer.email}
              onChange={(e) => setNewCustomer({ ...newCustomer, email: e.target.value })}
            />
          </div>
          <div className="form-group">
            <label className="form-label">Address (optional)</label>
            <input
              type="text"
              className="form-control"
              placeholder="Area / City"
              value={newCustomer.address}
              onChange={(e) => setNewCustomer({ ...newCustomer, address: e.target.value })}
            />
          </div>
        </div>
      )}
    </div>
  );
}
