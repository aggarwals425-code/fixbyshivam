import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Users,
  ShoppingBag,
  Wrench,
  IndianRupee,
  Clock,
  AlertTriangle,
  ArrowRight,
} from 'lucide-react';
import api from '../api/client';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import {
  formatCurrency,
  formatDate,
  paymentBadgeClass,
  repairBadgeClass,
  getErrorMessage,
} from '../utils/format';

export default function DashboardPage() {
  const { settings } = useAuth();
  const toast = useToast();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const symbol = settings?.currencySymbol || '₹';

  useEffect(() => {
    api
      .get('/reports/dashboard')
      .then((res) => setData(res.data))
      .catch((err) => toast.error(getErrorMessage(err, 'Failed to load dashboard')))
      .finally(() => setLoading(false));
  }, [toast]);

  if (loading) {
    return (
      <div className="card" style={{ padding: 60, textAlign: 'center' }}>
        <div className="spinner" />
        <p style={{ marginTop: 12, color: 'var(--text-muted)' }}>Loading shop overview...</p>
      </div>
    );
  }

  const kpis = data?.kpis || {};

  return (
    <div>
      <div className="kpi-grid">
        <div className="kpi-card">
          <div>
            <div className="kpi-label">Total Customers</div>
            <div className="kpi-value tabular">{kpis.totalCustomers || 0}</div>
            <div className="kpi-sub">Registered shop customers</div>
          </div>
          <div className="kpi-icon" style={{ background: '#eef2ff', color: '#4f46e5' }}>
            <Users size={21} />
          </div>
        </div>

        <div className="kpi-card">
          <div>
            <div className="kpi-label">Total Products Sold</div>
            <div className="kpi-value tabular">{kpis.totalProductsSold || 0}</div>
            <div className="kpi-sub">Units sold across invoices</div>
          </div>
          <div className="kpi-icon" style={{ background: '#e0f2fe', color: '#0284c7' }}>
            <ShoppingBag size={21} />
          </div>
        </div>

        <div className="kpi-card">
          <div>
            <div className="kpi-label">Total Repair Orders</div>
            <div className="kpi-value tabular">{kpis.totalRepairOrders || 0}</div>
            <div className="kpi-sub">Active & completed services</div>
          </div>
          <div className="kpi-icon" style={{ background: '#f3e8ff', color: '#7c3aed' }}>
            <Wrench size={21} />
          </div>
        </div>

        <div className="kpi-card">
          <div>
            <div className="kpi-label">Total Revenue</div>
            <div className="kpi-value tabular">{formatCurrency(kpis.totalRevenue, symbol)}</div>
            <div className="kpi-sub">
              Sales {formatCurrency(kpis.productRevenue, symbol)} + Repairs {formatCurrency(kpis.repairRevenue, symbol)}
            </div>
          </div>
          <div className="kpi-icon" style={{ background: '#d1fae5', color: '#059669' }}>
            <IndianRupee size={21} />
          </div>
        </div>

        <div className="kpi-card">
          <div>
            <div className="kpi-label">Pending Payments</div>
            <div className="kpi-value tabular" style={{ color: kpis.pendingPayments > 0 ? '#dc2626' : '#059669' }}>
              {formatCurrency(kpis.pendingPayments, symbol)}
            </div>
            <div className="kpi-sub">{kpis.pendingInvoicesCount || 0} unpaid / partial invoices</div>
          </div>
          <div className="kpi-icon" style={{ background: '#fee2e2', color: '#dc2626' }}>
            <Clock size={21} />
          </div>
        </div>
      </div>

      {(!settings?.address || !settings?.phone) && (
        <div
          className="card"
          style={{
            marginBottom: 20,
            borderColor: 'var(--primary)',
            background: 'var(--primary-soft)',
          }}
        >
          <div className="card-body" style={{ padding: '14px 18px', display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 12 }}>
            <div>
              <strong style={{ fontSize: 14, color: 'var(--primary-text)' }}>
                Complete Your Shop Name, Phone & Address
              </strong>
              <div style={{ fontSize: 12.5, color: 'var(--text-secondary)', marginTop: 2 }}>
                Add your shop contact details in Settings so every printed & PDF invoice displays your exact address.
              </div>
            </div>
            <Link to="/settings" className="btn btn-primary btn-sm">
              Update Shop Settings <ArrowRight size={14} />
            </Link>
          </div>
        </div>
      )}

      {data?.lowStockProducts?.length > 0 && (
        <div
          className="card"
          style={{
            marginBottom: 20,
            borderColor: 'var(--alert-border)',
            background: 'var(--alert-bg)',
          }}
        >
          <div className="card-body" style={{ padding: '14px 18px', display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 12 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
              <AlertTriangle size={20} color="var(--warning)" />
              <div>
                <strong style={{ fontSize: 14, color: 'var(--alert-title)' }}>
                  Low Stock Alert ({data.lowStockProducts.length} products)
                </strong>
                <div style={{ fontSize: 12.5, color: 'var(--alert-text)', marginTop: 2 }}>
                  {data.lowStockProducts.map((p) => `${p.name} (${p.stockQuantity} left)`).join('  •  ')}
                </div>
              </div>
            </div>
            <Link to="/products?lowStock=true" className="btn btn-secondary btn-sm">
              Manage Stock <ArrowRight size={14} />
            </Link>
          </div>
        </div>
      )}

      <div className="grid-2">
        <div className="card">
          <div className="card-header">
            <h3 className="card-title">Recent Transactions</h3>
            <Link to="/invoices" className="btn btn-ghost btn-sm">
              View All <ArrowRight size={14} />
            </Link>
          </div>
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Invoice</th>
                  <th>Customer</th>
                  <th>Type</th>
                  <th>Amount</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                {data?.recentTransactions?.length === 0 ? (
                  <tr>
                    <td colSpan={5} style={{ textAlign: 'center', color: 'var(--text-muted)', padding: 28 }}>
                      No transactions recorded yet
                    </td>
                  </tr>
                ) : (
                  data?.recentTransactions?.map((inv) => (
                    <tr key={inv._id}>
                      <td>
                        <Link to={`/invoices/${inv._id}`} style={{ fontWeight: 600, color: 'var(--primary)', textDecoration: 'none' }}>
                          {inv.invoiceNumber}
                        </Link>
                        <div style={{ fontSize: 11.5, color: 'var(--text-muted)' }}>{formatDate(inv.invoiceDate)}</div>
                      </td>
                      <td>
                        <div style={{ fontWeight: 500 }}>{inv.customerName}</div>
                        <div style={{ fontSize: 11.5, color: 'var(--text-muted)' }}>{inv.customerPhone}</div>
                      </td>
                      <td>
                        <span className="badge badge-neutral">{inv.invoiceType}</span>
                      </td>
                      <td className="tabular" style={{ fontWeight: 600 }}>
                        {formatCurrency(inv.grandTotal, symbol)}
                      </td>
                      <td>
                        <span className={paymentBadgeClass(inv.paymentStatus)}>{inv.paymentStatus}</span>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>

        <div className="card">
          <div className="card-header">
            <h3 className="card-title">Recent Repair Orders</h3>
            <Link to="/repairs" className="btn btn-ghost btn-sm">
              View All <ArrowRight size={14} />
            </Link>
          </div>
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Repair ID</th>
                  <th>Device & Customer</th>
                  <th>Total</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                {data?.recentRepairs?.length === 0 ? (
                  <tr>
                    <td colSpan={4} style={{ textAlign: 'center', color: 'var(--text-muted)', padding: 28 }}>
                      No repair orders yet
                    </td>
                  </tr>
                ) : (
                  data?.recentRepairs?.map((rep) => (
                    <tr key={rep._id}>
                      <td>
                        <div style={{ fontWeight: 700 }}>{rep.repairId}</div>
                        <div style={{ fontSize: 11.5, color: 'var(--text-muted)' }}>{formatDate(rep.repairDate)}</div>
                      </td>
                      <td>
                        <div style={{ fontWeight: 600 }}>
                          {rep.mobileBrand} {rep.mobileModel}
                        </div>
                        <div style={{ fontSize: 11.5, color: 'var(--text-muted)' }}>
                          {rep.customerName} • {rep.customerPhone}
                        </div>
                      </td>
                      <td className="tabular" style={{ fontWeight: 600 }}>
                        {formatCurrency(rep.totalAmount, symbol)}
                      </td>
                      <td>
                        <span className={repairBadgeClass(rep.status)}>{rep.status}</span>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
}
