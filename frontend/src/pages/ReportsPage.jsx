import { useEffect, useState } from 'react';
import { TrendingUp, Wrench, ShoppingBag, IndianRupee, Award } from 'lucide-react';
import api from '../api/client';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { formatCurrency, getErrorMessage } from '../utils/format';

export default function ReportsPage() {
  const { settings } = useAuth();
  const toast = useToast();
  const symbol = settings?.currencySymbol || '₹';

  const [report, setReport] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api
      .get('/reports/analytics')
      .then((res) => setReport(res.data))
      .catch((err) => toast.error(getErrorMessage(err, 'Failed to load reports')))
      .finally(() => setLoading(false));
  }, [toast]);

  if (loading) {
    return (
      <div className="card" style={{ padding: 60, textAlign: 'center' }}>
        <div className="spinner" />
      </div>
    );
  }

  const { periods, revenueSplit, profitSummary, bestSellingProducts, dailyTrend, methodBreakdown } = report;
  const maxTrend = Math.max(1, ...dailyTrend.map((d) => d.total));

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
      {/* Sales Period Cards */}
      <div className="kpi-grid">
        <div className="kpi-card">
          <div>
            <div className="kpi-label">Daily Sales (Today)</div>
            <div className="kpi-value tabular">{formatCurrency(periods.dailySales, symbol)}</div>
            <div className="kpi-sub">Products + Repairs billed today</div>
          </div>
          <div className="kpi-icon" style={{ background: '#eef2ff', color: '#4f46e5' }}>
            <TrendingUp size={20} />
          </div>
        </div>
        <div className="kpi-card">
          <div>
            <div className="kpi-label">Weekly Sales (7 Days)</div>
            <div className="kpi-value tabular">{formatCurrency(periods.weeklySales, symbol)}</div>
            <div className="kpi-sub">Last 7 days combined</div>
          </div>
          <div className="kpi-icon" style={{ background: '#e0f2fe', color: '#0284c7' }}>
            <ShoppingBag size={20} />
          </div>
        </div>
        <div className="kpi-card">
          <div>
            <div className="kpi-label">Monthly Sales (This Month)</div>
            <div className="kpi-value tabular">{formatCurrency(periods.monthlySales, symbol)}</div>
            <div className="kpi-sub">Current calendar month</div>
          </div>
          <div className="kpi-icon" style={{ background: '#d1fae5', color: '#059669' }}>
            <IndianRupee size={20} />
          </div>
        </div>
        <div className="kpi-card">
          <div>
            <div className="kpi-label">Total Outstanding</div>
            <div className="kpi-value tabular" style={{ color: revenueSplit.totalOutstanding > 0 ? 'var(--danger)' : 'var(--success)' }}>
              {formatCurrency(revenueSplit.totalOutstanding, symbol)}
            </div>
            <div className="kpi-sub">Pending customer balances</div>
          </div>
          <div className="kpi-icon" style={{ background: '#fee2e2', color: '#dc2626' }}>
            <Wrench size={20} />
          </div>
        </div>
      </div>

      {/* Revenue Split & Profit */}
      <div className="grid-2">
        <div className="card">
          <div className="card-header">
            <h3 className="card-title">Revenue Breakdown (7-Day Daily Trend)</h3>
          </div>
          <div className="card-body">
            <div style={{ display: 'flex', gap: 20, marginBottom: 18, flexWrap: 'wrap' }}>
              <div>
                <div style={{ fontSize: 11.5, color: 'var(--text-muted)', fontWeight: 600 }}>PRODUCT SALES REVENUE</div>
                <div className="tabular" style={{ fontSize: 18, fontWeight: 800, color: 'var(--primary)' }}>
                  {formatCurrency(revenueSplit.productSalesRevenue, symbol)}
                </div>
              </div>
              <div>
                <div style={{ fontSize: 11.5, color: 'var(--text-muted)', fontWeight: 600 }}>REPAIR REVENUE</div>
                <div className="tabular" style={{ fontSize: 18, fontWeight: 800, color: '#059669' }}>
                  {formatCurrency(revenueSplit.repairRevenue, symbol)}
                </div>
              </div>
              <div>
                <div style={{ fontSize: 11.5, color: 'var(--text-muted)', fontWeight: 600 }}>COLLECTED CASH/UPI/CARD</div>
                <div className="tabular" style={{ fontSize: 18, fontWeight: 800 }}>
                  {formatCurrency(revenueSplit.totalCollected, symbol)}
                </div>
              </div>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(7, 1fr)', gap: 8, alignItems: 'end', height: 170, paddingTop: 20 }}>
              {dailyTrend.map((d) => {
                const salesH = Math.round((d.sales / maxTrend) * 120);
                const repairH = Math.round((d.repairs / maxTrend) * 120);
                return (
                  <div key={d.label} style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 6 }}>
                    <div
                      title={`${d.label}: Sales ${formatCurrency(d.sales, symbol)} + Repairs ${formatCurrency(d.repairs, symbol)}`}
                      style={{
                        width: '100%',
                        maxWidth: 34,
                        display: 'flex',
                        flexDirection: 'column',
                        justifyContent: 'flex-end',
                        height: 124,
                        background: 'var(--surface-track)',
                        borderRadius: 6,
                        overflow: 'hidden',
                      }}
                    >
                      <div style={{ height: repairH, background: '#10b981' }} />
                      <div style={{ height: salesH, background: 'var(--primary)' }} />
                    </div>
                    <span style={{ fontSize: 11, color: 'var(--text-muted)', fontWeight: 600 }}>{d.label}</span>
                  </div>
                );
              })}
            </div>
            <div style={{ display: 'flex', gap: 16, marginTop: 12, fontSize: 12, color: 'var(--text-muted)' }}>
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                <span style={{ width: 10, height: 10, borderRadius: 2, background: 'var(--primary)', display: 'inline-block' }} /> Product Sales
              </span>
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                <span style={{ width: 10, height: 10, borderRadius: 2, background: '#10b981', display: 'inline-block' }} /> Mobile Repairs
              </span>
            </div>
          </div>
        </div>

        <div className="card">
          <div className="card-header">
            <h3 className="card-title">Profit Report & Payment Methods</h3>
          </div>
          <div className="card-body" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            <div style={{ border: '1px solid var(--border)', borderRadius: 10, padding: 14, background: 'var(--surface-muted)' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', padding: '4px 0', fontSize: 13.5 }}>
                <span>Product Selling Value (Pre-tax)</span>
                <strong className="tabular">{formatCurrency(profitSummary.totalProductPreTaxRevenue, symbol)}</strong>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between', padding: '4px 0', fontSize: 13.5 }}>
                <span>Product Purchase Cost (COGS)</span>
                <strong className="tabular" style={{ color: 'var(--danger)' }}>
                  - {formatCurrency(profitSummary.totalProductCost, symbol)}
                </strong>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between', padding: '6px 0', borderTop: '1px solid var(--border)', marginTop: 4 }}>
                <span style={{ fontWeight: 700 }}>Product Gross Profit</span>
                <strong className="tabular" style={{ color: 'var(--success)' }}>
                  {formatCurrency(profitSummary.productGrossProfit, symbol)}
                </strong>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between', padding: '4px 0', fontSize: 13.5, marginTop: 6 }}>
                <span>Mobile Repair Revenue (Pre-tax)</span>
                <strong className="tabular" style={{ color: 'var(--success)' }}>
                  {formatCurrency(profitSummary.repairNetProfit, symbol)}
                </strong>
              </div>
              <div
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  padding: '8px 0 0',
                  borderTop: '1px solid var(--border)',
                  marginTop: 6,
                  fontSize: 15.5,
                  fontWeight: 800,
                }}
              >
                <span>Combined Estimated Profit</span>
                <span className="tabular" style={{ color: 'var(--primary)' }}>
                  {formatCurrency(profitSummary.combinedEstimatedProfit, symbol)}
                </span>
              </div>
            </div>

            <div>
              <div style={{ fontSize: 12.5, fontWeight: 700, color: 'var(--text-muted)', marginBottom: 8 }}>
                COLLECTIONS BY PAYMENT METHOD
              </div>
              <div className="grid-3">
                {methodBreakdown.map((m) => (
                  <div key={m.method} style={{ border: '1px solid var(--border)', borderRadius: 8, padding: 10 }}>
                    <div style={{ fontSize: 12, color: 'var(--text-muted)', fontWeight: 600 }}>{m.method}</div>
                    <div className="tabular" style={{ fontSize: 15, fontWeight: 800, marginTop: 3 }}>
                      {formatCurrency(m.amount, symbol)}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Best-Selling Products */}
      <div className="card">
        <div className="card-header">
          <h3 className="card-title" style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <Award size={18} color="#4f46e5" /> Best-Selling Products & Product-Wise Profit
          </h3>
        </div>
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Product ID</th>
                <th>Product Name</th>
                <th style={{ textAlign: 'center' }}>Units Sold</th>
                <th style={{ textAlign: 'right' }}>Revenue</th>
                <th style={{ textAlign: 'right' }}>Purchase Cost</th>
                <th style={{ textAlign: 'right' }}>Gross Profit</th>
              </tr>
            </thead>
            <tbody>
              {bestSellingProducts.length === 0 ? (
                <tr>
                  <td colSpan={6} style={{ textAlign: 'center', padding: 30, color: 'var(--text-muted)' }}>
                    No sales data available yet
                  </td>
                </tr>
              ) : (
                bestSellingProducts.map((p) => (
                  <tr key={p.productId}>
                    <td style={{ fontWeight: 700, color: 'var(--primary)' }}>{p.productId}</td>
                    <td style={{ fontWeight: 600 }}>{p.productName}</td>
                    <td style={{ textAlign: 'center', fontWeight: 700 }}>{p.unitsSold}</td>
                    <td className="tabular" style={{ textAlign: 'right' }}>{formatCurrency(p.revenue, symbol)}</td>
                    <td className="tabular" style={{ textAlign: 'right', color: 'var(--text-muted)' }}>{formatCurrency(p.cost, symbol)}</td>
                    <td className="tabular" style={{ textAlign: 'right', fontWeight: 700, color: p.profit >= 0 ? 'var(--success)' : 'var(--danger)' }}>
                      {formatCurrency(p.profit, symbol)}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
