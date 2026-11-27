import { useEffect, useState } from 'react';
import { Save, Upload, ShieldCheck } from 'lucide-react';
import api from '../api/client';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { getErrorMessage } from '../utils/format';

export default function SettingsPage() {
  const { user, setUser, settings, setSettings } = useAuth();
  const toast = useToast();

  const [shopForm, setShopForm] = useState({
    shopName: '',
    tagline: '',
    phone: '',
    email: '',
    address: '',
    gstin: '',
    defaultGstRate: '18',
    lowStockThreshold: '5',
    currencySymbol: '₹',
    logoDataUrl: '',
    invoiceTerms: '',
  });
  const [savingShop, setSavingShop] = useState(false);

  const [profile, setProfile] = useState({ name: user?.name || '', email: user?.email || '' });
  const [savingProfile, setSavingProfile] = useState(false);

  const [passwords, setPasswords] = useState({ currentPassword: '', newPassword: '' });
  const [savingPassword, setSavingPassword] = useState(false);

  useEffect(() => {
    if (settings) {
      setShopForm({
        shopName: settings.shopName || '',
        tagline: settings.tagline || '',
        phone: settings.phone || '',
        email: settings.email || '',
        address: settings.address || '',
        gstin: settings.gstin || '',
        defaultGstRate: String(settings.defaultGstRate ?? 18),
        lowStockThreshold: String(settings.lowStockThreshold ?? 5),
        currencySymbol: settings.currencySymbol || '₹',
        logoDataUrl: settings.logoDataUrl || '',
        invoiceTerms: settings.invoiceTerms || '',
      });
    }
  }, [settings]);

  const handleLogoUpload = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 500 * 1024) {
      toast.error('Please upload a logo smaller than 500 KB');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => setShopForm((prev) => ({ ...prev, logoDataUrl: reader.result }));
    reader.readAsDataURL(file);
  };

  const saveShop = async (e) => {
    e.preventDefault();
    setSavingShop(true);
    try {
      const { data } = await api.put('/settings', {
        ...shopForm,
        defaultGstRate: Number(shopForm.defaultGstRate || 0),
        lowStockThreshold: Number(shopForm.lowStockThreshold || 5),
      });
      setSettings(data);
      toast.success('Shop & invoice settings updated');
    } catch (err) {
      toast.error(getErrorMessage(err, 'Failed to save settings'));
    } finally {
      setSavingShop(false);
    }
  };

  const saveProfile = async (e) => {
    e.preventDefault();
    setSavingProfile(true);
    try {
      const { data } = await api.put('/auth/profile', profile);
      setUser(data.user);
      localStorage.setItem('sb_user', JSON.stringify(data.user));
      toast.success('Owner profile updated');
    } catch (err) {
      toast.error(getErrorMessage(err, 'Failed to update profile'));
    } finally {
      setSavingProfile(false);
    }
  };

  const savePassword = async (e) => {
    e.preventDefault();
    setSavingPassword(true);
    try {
      await api.put('/auth/password', passwords);
      setPasswords({ currentPassword: '', newPassword: '' });
      toast.success('Password updated successfully');
    } catch (err) {
      toast.error(getErrorMessage(err, 'Failed to change password'));
    } finally {
      setSavingPassword(false);
    }
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
      <div className="card">
        <div className="card-header">
          <h3 className="card-title">Live Invoice Header Preview</h3>
        </div>
        <div className="card-body" style={{ display: 'flex', alignItems: 'center', gap: 14, flexWrap: 'wrap' }}>
          <div
            style={{
              width: 56,
              height: 56,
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
              src={shopForm.logoDataUrl || '/logo.jpg'}
              alt="Shop Logo"
              style={{ width: '100%', height: '100%', objectFit: 'cover' }}
            />
          </div>
          <div>
            <div style={{ fontSize: 18, fontWeight: 800 }}>{shopForm.shopName || 'Your Shop Name'}</div>
            {shopForm.tagline && <div style={{ fontSize: 12.5, color: 'var(--text-secondary)' }}>{shopForm.tagline}</div>}
            <div style={{ fontSize: 12, color: 'var(--text-muted)', marginTop: 3 }}>
              {[shopForm.phone || 'Phone not set', shopForm.email].filter(Boolean).join(' • ')}
            </div>
            <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>
              {shopForm.address || 'Shop address not set yet — enter it below and click Save'}
            </div>
            {shopForm.gstin && <div style={{ fontSize: 12, fontWeight: 600 }}>GSTIN: {shopForm.gstin}</div>}
          </div>
        </div>
      </div>

      <div className="card">
        <div className="card-header">
          <h3 className="card-title">Shop Branding & Invoice Configuration</h3>
        </div>
        <div className="card-body">
          <form onSubmit={saveShop} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            <div className="form-grid">
              <div className="form-group">
                <label className="form-label">Shop Name *</label>
                <input
                  type="text"
                  className="form-control"
                  value={shopForm.shopName}
                  onChange={(e) => setShopForm({ ...shopForm, shopName: e.target.value })}
                  required
                />
              </div>
              <div className="form-group">
                <label className="form-label">Tagline</label>
                <input
                  type="text"
                  className="form-control"
                  value={shopForm.tagline}
                  onChange={(e) => setShopForm({ ...shopForm, tagline: e.target.value })}
                />
              </div>
              <div className="form-group">
                <label className="form-label">Shop Phone</label>
                <input
                  type="text"
                  className="form-control"
                  value={shopForm.phone}
                  onChange={(e) => setShopForm({ ...shopForm, phone: e.target.value })}
                />
              </div>
              <div className="form-group">
                <label className="form-label">Shop Email</label>
                <input
                  type="email"
                  className="form-control"
                  value={shopForm.email}
                  onChange={(e) => setShopForm({ ...shopForm, email: e.target.value })}
                />
              </div>
              <div className="form-group full">
                <label className="form-label">Shop Address</label>
                <input
                  type="text"
                  className="form-control"
                  value={shopForm.address}
                  onChange={(e) => setShopForm({ ...shopForm, address: e.target.value })}
                />
              </div>
              <div className="form-group">
                <label className="form-label">GSTIN (optional)</label>
                <input
                  type="text"
                  className="form-control"
                  value={shopForm.gstin}
                  onChange={(e) => setShopForm({ ...shopForm, gstin: e.target.value })}
                />
              </div>
              <div className="form-group">
                <label className="form-label">Default GST Rate (%)</label>
                <input
                  type="number"
                  min="0"
                  max="28"
                  step="0.5"
                  className="form-control"
                  value={shopForm.defaultGstRate}
                  onChange={(e) => setShopForm({ ...shopForm, defaultGstRate: e.target.value })}
                />
              </div>
              <div className="form-group">
                <label className="form-label">Default Low Stock Threshold</label>
                <input
                  type="number"
                  min="1"
                  className="form-control"
                  value={shopForm.lowStockThreshold}
                  onChange={(e) => setShopForm({ ...shopForm, lowStockThreshold: e.target.value })}
                />
              </div>
              <div className="form-group">
                <label className="form-label">Shop Logo (shown on sidebar & invoices)</label>
                <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                  <label className="btn btn-secondary btn-sm" style={{ cursor: 'pointer' }}>
                    <Upload size={14} /> Upload Image
                    <input type="file" accept="image/*" hidden onChange={handleLogoUpload} />
                  </label>
                  {shopForm.logoDataUrl && (
                    <button
                      type="button"
                      className="btn btn-ghost btn-sm"
                      onClick={() => setShopForm({ ...shopForm, logoDataUrl: '' })}
                    >
                      Remove Logo
                    </button>
                  )}
                </div>
              </div>
              <div className="form-group full">
                <label className="form-label">Invoice Terms & Warranty Footer</label>
                <textarea
                  rows={3}
                  className="form-control"
                  value={shopForm.invoiceTerms}
                  onChange={(e) => setShopForm({ ...shopForm, invoiceTerms: e.target.value })}
                />
              </div>
            </div>

            <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
              <button type="submit" className="btn btn-primary" disabled={savingShop}>
                <Save size={15} /> {savingShop ? 'Saving...' : 'Save Shop Settings'}
              </button>
            </div>
          </form>
        </div>
      </div>

      <div className="grid-2">
        <div className="card">
          <div className="card-header">
            <h3 className="card-title">Owner Profile</h3>
          </div>
          <div className="card-body">
            <form onSubmit={saveProfile} style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              <div className="form-group">
                <label className="form-label">Owner Name</label>
                <input
                  type="text"
                  className="form-control"
                  value={profile.name}
                  onChange={(e) => setProfile({ ...profile, name: e.target.value })}
                  required
                />
              </div>
              <div className="form-group">
                <label className="form-label">Login Email</label>
                <input
                  type="email"
                  className="form-control"
                  value={profile.email}
                  onChange={(e) => setProfile({ ...profile, email: e.target.value })}
                  required
                />
              </div>
              <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: 4 }}>
                <button type="submit" className="btn btn-primary" disabled={savingProfile}>
                  {savingProfile ? 'Updating...' : 'Update Profile'}
                </button>
              </div>
            </form>
          </div>
        </div>

        <div className="card">
          <div className="card-header">
            <h3 className="card-title" style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <ShieldCheck size={17} /> Change Owner Password
            </h3>
          </div>
          <div className="card-body">
            <form onSubmit={savePassword} style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              <div className="form-group">
                <label className="form-label">Current Password</label>
                <input
                  type="password"
                  className="form-control"
                  value={passwords.currentPassword}
                  onChange={(e) => setPasswords({ ...passwords, currentPassword: e.target.value })}
                  required
                />
              </div>
              <div className="form-group">
                <label className="form-label">New Password (min 6 chars)</label>
                <input
                  type="password"
                  minLength={6}
                  className="form-control"
                  value={passwords.newPassword}
                  onChange={(e) => setPasswords({ ...passwords, newPassword: e.target.value })}
                  required
                />
              </div>
              <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: 4 }}>
                <button type="submit" className="btn btn-secondary" disabled={savingPassword}>
                  {savingPassword ? 'Updating...' : 'Change Password'}
                </button>
              </div>
            </form>
          </div>
        </div>
      </div>
    </div>
  );
}
