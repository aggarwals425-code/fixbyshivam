import { useEffect, useState, useCallback } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Search, Plus, Edit2, Trash2, AlertTriangle, Package } from 'lucide-react';
import api from '../api/client';
import Modal from '../components/Modal';
import ConfirmDialog from '../components/ConfirmDialog';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { formatCurrency, getErrorMessage } from '../utils/format';

const CATEGORIES = [
  'Cases & Covers',
  'Chargers & Cables',
  'Earphones & Audio',
  'Screen Protectors',
  'Power Banks',
  'Batteries & Spare Parts',
  'Smartwatches & Wearables',
  'Storage & Adapters',
  'Other',
];

const emptyForm = {
  productId: '',
  name: '',
  category: 'Cases & Covers',
  brand: '',
  model: '',
  purchasePrice: '',
  sellingPrice: '',
  stockQuantity: '',
  lowStockThreshold: '5',
  description: '',
};

export default function ProductsPage() {
  const { settings } = useAuth();
  const toast = useToast();
  const [searchParams, setSearchParams] = useSearchParams();
  const symbol = settings?.currencySymbol || '₹';

  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('All');
  const [lowStockOnly, setLowStockOnly] = useState(searchParams.get('lowStock') === 'true');
  const [sortBy, setSortBy] = useState('createdAt');

  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState(emptyForm);
  const [saving, setSaving] = useState(false);

  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const loadProducts = useCallback(async () => {
    setLoading(true);
    try {
      const { data } = await api.get('/products', {
        params: {
          search,
          category,
          lowStock: lowStockOnly ? 'true' : '',
          sortBy,
          order: sortBy === 'stockQuantity' || sortBy === 'name' ? 'asc' : 'desc',
        },
      });
      setProducts(data);
    } catch (err) {
      toast.error(getErrorMessage(err, 'Failed to load products'));
    } finally {
      setLoading(false);
    }
  }, [search, category, lowStockOnly, sortBy, toast]);

  useEffect(() => {
    const t = setTimeout(loadProducts, 200);
    return () => clearTimeout(t);
  }, [loadProducts]);

  const toggleLowStock = () => {
    const next = !lowStockOnly;
    setLowStockOnly(next);
    if (next) setSearchParams({ lowStock: 'true' });
    else setSearchParams({});
  };

  const openCreate = () => {
    setEditing(null);
    setForm({ ...emptyForm, lowStockThreshold: String(settings?.lowStockThreshold ?? 5) });
    setFormOpen(true);
  };

  const openEdit = (p) => {
    setEditing(p);
    setForm({
      productId: p.productId,
      name: p.name,
      category: p.category,
      brand: p.brand,
      model: p.model || '',
      purchasePrice: String(p.purchasePrice),
      sellingPrice: String(p.sellingPrice),
      stockQuantity: String(p.stockQuantity),
      lowStockThreshold: String(p.lowStockThreshold ?? 5),
      description: p.description || '',
    });
    setFormOpen(true);
  };

  const handleSave = async (e) => {
    e.preventDefault();
    if (Number(form.purchasePrice) < 0 || Number(form.sellingPrice) < 0 || Number(form.stockQuantity) < 0) {
      toast.error('Prices and stock quantity cannot be negative');
      return;
    }

    setSaving(true);
    try {
      const payload = {
        ...form,
        purchasePrice: Number(form.purchasePrice),
        sellingPrice: Number(form.sellingPrice),
        stockQuantity: Math.floor(Number(form.stockQuantity)),
        lowStockThreshold: Math.floor(Number(form.lowStockThreshold || 5)),
      };
      if (editing) {
        await api.put(`/products/${editing._id}`, payload);
        toast.success('Product updated');
      } else {
        await api.post('/products', payload);
        toast.success('Product added to inventory');
      }
      setFormOpen(false);
      loadProducts();
    } catch (err) {
      toast.error(getErrorMessage(err, 'Failed to save product'));
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await api.delete(`/products/${deleteTarget._id}`);
      toast.success('Product deleted');
      setDeleteTarget(null);
      loadProducts();
    } catch (err) {
      toast.error(getErrorMessage(err, 'Failed to delete product'));
    } finally {
      setDeleting(false);
    }
  };

  const lowStockCount = products.filter((p) => p.stockQuantity <= (p.lowStockThreshold ?? 5)).length;

  return (
    <div>
      <div className="toolbar">
        <div className="toolbar-filters">
          <div className="search-box">
            <Search size={16} />
            <input
              type="text"
              className="form-control"
              placeholder="Search product name, phone model (e.g. iPhone 15), brand, or ID..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
          <select className="form-control" style={{ width: 'auto' }} value={category} onChange={(e) => setCategory(e.target.value)}>
            <option value="All">All Categories</option>
            {CATEGORIES.map((cat) => (
              <option key={cat} value={cat}>
                {cat}
              </option>
            ))}
          </select>
          <select className="form-control" style={{ width: 'auto' }} value={sortBy} onChange={(e) => setSortBy(e.target.value)}>
            <option value="createdAt">Sort: Latest</option>
            <option value="name">Sort: Name</option>
            <option value="stockQuantity">Sort: Lowest Stock</option>
            <option value="sellingPrice">Sort: Price</option>
          </select>
          <button
            type="button"
            className={`btn ${lowStockOnly ? 'btn-danger' : 'btn-secondary'}`}
            onClick={toggleLowStock}
          >
            <AlertTriangle size={15} />
            Low Stock {lowStockCount > 0 ? `(${lowStockCount})` : ''}
          </button>
        </div>

        <button className="btn btn-primary" onClick={openCreate}>
          <Plus size={16} /> Add Product
        </button>
      </div>

      <div className="card">
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Product ID</th>
                <th>Product & Brand</th>
                <th>Category</th>
                <th>Purchase</th>
                <th>Selling</th>
                <th>Margin</th>
                <th>Stock</th>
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
              ) : products.length === 0 ? (
                <tr>
                  <td colSpan={8}>
                    <div className="empty-state">
                      <Package size={32} />
                      <h4>No products found</h4>
                      <p>Add inventory items or clear your filters.</p>
                    </div>
                  </td>
                </tr>
              ) : (
                products.map((p) => {
                  const isLow = p.stockQuantity <= (p.lowStockThreshold ?? 5);
                  const margin = p.sellingPrice - p.purchasePrice;
                  return (
                    <tr key={p._id}>
                      <td style={{ fontWeight: 700, color: 'var(--primary)' }}>{p.productId}</td>
                      <td>
                        <div style={{ fontWeight: 600 }}>{p.name}</div>
                        <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>
                          {p.brand} {p.model ? `• ${p.model}` : ''}
                        </div>
                      </td>
                      <td>
                        <span className="badge badge-neutral">{p.category}</span>
                      </td>
                      <td className="tabular">{formatCurrency(p.purchasePrice, symbol)}</td>
                      <td className="tabular" style={{ fontWeight: 600 }}>{formatCurrency(p.sellingPrice, symbol)}</td>
                      <td className="tabular" style={{ color: margin >= 0 ? 'var(--success)' : 'var(--danger)', fontWeight: 600 }}>
                        {formatCurrency(margin, symbol)}
                      </td>
                      <td>
                        <span className={p.stockQuantity === 0 ? 'badge badge-danger' : isLow ? 'badge badge-warning' : 'badge badge-success'}>
                          {p.stockQuantity === 0 ? 'Out of Stock' : isLow ? `Low: ${p.stockQuantity}` : `${p.stockQuantity} in stock`}
                        </span>
                      </td>
                      <td>
                        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 6 }}>
                          <button className="btn btn-ghost btn-sm" onClick={() => openEdit(p)} title="Edit">
                            <Edit2 size={15} />
                          </button>
                          <button className="btn btn-ghost btn-sm" style={{ color: 'var(--danger)' }} onClick={() => setDeleteTarget(p)} title="Delete">
                            <Trash2 size={15} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      <Modal open={formOpen} onClose={() => setFormOpen(false)} wide title={editing ? `Edit Product (${editing.productId})` : 'Add New Product'}>
        <form onSubmit={handleSave}>
          <div className="form-grid">
            <div className="form-group">
              <label className="form-label">Product ID (leave blank to auto-generate)</label>
              <input
                type="text"
                className="form-control"
                placeholder="Auto e.g. PROD-1013"
                value={form.productId}
                onChange={(e) => setForm({ ...form, productId: e.target.value })}
                disabled={Boolean(editing)}
              />
            </div>
            <div className="form-group">
              <label className="form-label">Product Name *</label>
              <input
                type="text"
                className="form-control"
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                required
              />
            </div>
            <div className="form-group">
              <label className="form-label">Category *</label>
              <select className="form-control" value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })}>
                {CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>
            <div className="form-group">
              <label className="form-label">Brand *</label>
              <input
                type="text"
                className="form-control"
                placeholder="Apple, Samsung, Spigen..."
                value={form.brand}
                onChange={(e) => setForm({ ...form, brand: e.target.value })}
                required
              />
            </div>
            <div className="form-group">
              <label className="form-label">Model / Compatibility</label>
              <input
                type="text"
                className="form-control"
                placeholder="iPhone 15 Pro, Universal USB-C..."
                value={form.model}
                onChange={(e) => setForm({ ...form, model: e.target.value })}
              />
            </div>
            <div className="form-group">
              <label className="form-label">Purchase Price ({symbol}) *</label>
              <input
                type="number"
                step="0.01"
                min="0"
                className="form-control"
                value={form.purchasePrice}
                onChange={(e) => setForm({ ...form, purchasePrice: e.target.value })}
                required
              />
            </div>
            <div className="form-group">
              <label className="form-label">Selling Price ({symbol}) *</label>
              <input
                type="number"
                step="0.01"
                min="0"
                className="form-control"
                value={form.sellingPrice}
                onChange={(e) => setForm({ ...form, sellingPrice: e.target.value })}
                required
              />
            </div>
            <div className="form-group">
              <label className="form-label">Stock Quantity *</label>
              <input
                type="number"
                min="0"
                step="1"
                className="form-control"
                value={form.stockQuantity}
                onChange={(e) => setForm({ ...form, stockQuantity: e.target.value })}
                required
              />
            </div>
            <div className="form-group">
              <label className="form-label">Low Stock Alert Threshold</label>
              <input
                type="number"
                min="0"
                step="1"
                className="form-control"
                value={form.lowStockThreshold}
                onChange={(e) => setForm({ ...form, lowStockThreshold: e.target.value })}
              />
            </div>
            <div className="form-group full">
              <label className="form-label">Description (optional)</label>
              <textarea
                rows={2}
                className="form-control"
                value={form.description}
                onChange={(e) => setForm({ ...form, description: e.target.value })}
              />
            </div>
          </div>

          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10, marginTop: 18 }}>
            <button type="button" className="btn btn-secondary" onClick={() => setFormOpen(false)}>
              Cancel
            </button>
            <button type="submit" className="btn btn-primary" disabled={saving}>
              {saving ? 'Saving...' : editing ? 'Update Product' : 'Add Product'}
            </button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleDelete}
        loading={deleting}
        title="Delete Product"
        message={`Are you sure you want to delete "${deleteTarget?.name}" (${deleteTarget?.productId}) from inventory?`}
      />
    </div>
  );
}
