import { useEffect, useState } from 'react';
import { api } from '../api';
import { useDeliveryEvents } from '../useDeliveryEvents';
import LocationPicker from './LocationPicker';

const TABS = [
  { id: 'dashboard', label: 'Dashboard', icon: '📊' },
  { id: 'orders', label: 'Incoming Orders', icon: '🧾' },
  { id: 'dishes', label: 'Menu & Food Items', icon: '🍲' },
  { id: 'profile', label: 'Restaurant Profile', icon: '🏪' },
];

export default function RestaurantDashboard({ onClose, onLogout }) {
  const [tab, setTab] = useState('dashboard');
  const [dash, setDash] = useState(null);
  const [dishes, setDishes] = useState([]);
  const [orders, setOrders] = useState([]);
  const [profile, setProfile] = useState(null);
  const [showLocationPicker, setShowLocationPicker] = useState(false);
  const [locDetails, setLocDetails] = useState({});
  const [dishForm, setDishForm] = useState({
    name: '',
    category: 'Signature Bowls',
    price: 299,
    description: '',
    image: 'https://images.unsplash.com/photo-1546069901-ba9599a7e63c?auto=format&fit=crop&w=900&q=80',
    isVeg: true,
    inStock: true,
  });
  const [editingId, setEditingId] = useState(null);
  const [toast, setToast] = useState('');
  const [error, setError] = useState('');
  const [uploadState, setUploadState] = useState({});

  async function handleImageUpload(key, assetType, file, onSuccess) {
    if (!file) return;
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
      setError('Upload a JPEG, PNG, or WebP image.');
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      setError('Image must be 5 MB or smaller.');
      return;
    }
    setError('');
    setUploadState((prev) => ({ ...prev, [key]: { uploading: true, progress: 0 } }));
    try {
      const res = await api.restaurantUploadImage(file, assetType, (progress) => {
        setUploadState((prev) => ({ ...prev, [key]: { uploading: true, progress } }));
      });
      onSuccess(res);
      notify('Image uploaded.');
    } catch (err) {
      setError(err.message);
    } finally {
      setUploadState((prev) => ({ ...prev, [key]: { uploading: false, progress: 0 } }));
    }
  }

  function notify(msg) {
    setToast(msg);
    setTimeout(() => setToast(''), 3000);
  }

  async function loadTab(t = tab) {
    setError('');
    try {
      if (t === 'dashboard' || t === 'profile') {
        const res = await api.restaurantDashboard();
        setDash(res);
        setProfile(res.restaurant);
      } else if (t === 'dishes') {
        const res = await api.restaurantDishes();
        setDishes(res.dishes || []);
      } else if (t === 'orders') {
        const res = await api.restaurantOrders();
        setOrders(res.orders || []);
      }
    } catch (err) {
      setError(err.message);
    }
  }

  useEffect(() => {
    loadTab(tab);
  }, [tab]);

  useDeliveryEvents(() => {
    if (tab === 'orders' || tab === 'dashboard') loadTab(tab);
  });

  async function handleSaveDish(e) {
    e.preventDefault();
    try {
      if (editingId) {
        await api.restaurantUpdateDish(editingId, { ...dishForm, price: Number(dishForm.price) });
        notify('Dish updated.');
      } else {
        await api.restaurantAddDish({ ...dishForm, price: Number(dishForm.price) });
        notify('Dish added to menu.');
      }
      setEditingId(null);
      setDishForm({
        name: '',
        category: 'Signature Bowls',
        price: 299,
        description: '',
        image: 'https://images.unsplash.com/photo-1546069901-ba9599a7e63c?auto=format&fit=crop&w=900&q=80',
        isVeg: true,
        inStock: true,
      });
      loadTab('dishes');
    } catch (err) {
      setError(err.message);
    }
  }

  async function handleSaveProfile(e) {
    e.preventDefault();
    try {
      await api.restaurantUpdateProfile(profile);
      notify('Restaurant profile updated.');
    } catch (err) {
      setError(err.message);
    }
  }

  return (
    <div className="admin-shell">
      <aside className="admin-sidebar">
        <div className="admin-brand">
          <div className="brand-mark">R</div>
          <div>
            <div style={{ fontWeight: 700, fontSize: 16 }}>Restaurant Panel</div>
            <div style={{ fontSize: 11, color: 'rgba(255,255,255,0.6)' }}>
              {dash?.restaurant?.name || 'CHEFNAVI Partner'}
            </div>
          </div>
        </div>

        <nav className="admin-nav">
          {TABS.map((t) => (
            <button
              key={t.id}
              className={`admin-nav-btn ${tab === t.id ? 'active' : ''}`}
              onClick={() => setTab(t.id)}
            >
              <span>{t.icon}</span>
              <span>{t.label}</span>
            </button>
          ))}
        </nav>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
          <button className="btn btn-ghost admin-exit-btn" onClick={onClose}>
            ← Storefront
          </button>
          <button className="btn btn-ghost admin-exit-btn" onClick={onLogout}>
            Sign Out
          </button>
        </div>
      </aside>

      <main className="admin-main">
        <div className="admin-topbar">
          <h2 style={{ margin: 0 }}>{TABS.find((t) => t.id === tab)?.label}</h2>
          <div style={{ display: 'flex', gap: 10, alignItems: 'center' }}>
            {profile?.applicationStatus && (
              <span className="status-pill" style={{ textTransform: 'capitalize' }}>
                Status: {profile.applicationStatus}
              </span>
            )}
            {toast && <span className="admin-toast">{toast}</span>}
          </div>
        </div>
        {error && <div className="error-banner">{error}</div>}
        {profile?.applicationStatus === 'rejected' && (
          <div className="error-banner" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
            <div>
              <strong>Application Rejected:</strong> {profile.rejectionReason || 'Please review your restaurant details and resubmit.'}
            </div>
            <button
              type="button"
              className="btn btn-primary btn-sm"
              onClick={async () => {
                try {
                  const res = await api.restaurantResubmit({
                    name: profile.name,
                    address: profile.address,
                    city: profile.city,
                    pinCode: profile.pinCode,
                    phone: profile.phone,
                    openHours: profile.openHours,
                  });
                  setProfile(res.restaurant);
                  notify(res.message || 'Application resubmitted.');
                } catch (err) { setError(err.message); }
              }}
            >
              Resubmit for Review
            </button>
          </div>
        )}

        {tab === 'dashboard' && dash && (
          <div>
            <div className="kpi-grid">
              <div className="kpi-card"><span>Total Revenue</span><strong>₹{dash.stats.revenue}</strong></div>
              <div className="kpi-card"><span>Total Orders</span><strong>{dash.stats.totalOrders}</strong></div>
              <div className="kpi-card"><span>Pending Orders</span><strong>{dash.stats.pendingOrders}</strong></div>
              <div className="kpi-card"><span>Menu Items</span><strong>{dash.stats.totalDishes}</strong></div>
            </div>
            <div className="admin-card table-wrap">
              <h4>Recent Customer Orders</h4>
              <table className="admin-table">
                <thead>
                  <tr><th>Order #</th><th>Customer</th><th>Total</th><th>Status</th></tr>
                </thead>
                <tbody>
                  {dash.recentOrders.map((o) => (
                    <tr key={o._id}>
                      <td>#{o.orderNumber}</td>
                      <td>{o.customerInfo?.name}</td>
                      <td>₹{o.total}</td>
                      <td><span className="status-pill">{o.status}</span></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {tab === 'orders' && (
          <div className="admin-card table-wrap">
            <table className="admin-table">
              <thead>
                <tr><th>Order #</th><th>Customer</th><th>Items</th><th>Total</th><th>Status</th><th>Action</th></tr>
              </thead>
              <tbody>
                {orders.map((o) => (
                  <tr key={o._id}>
                    <td><strong>#{o.orderNumber}</strong></td>
                    <td>{o.customerInfo?.name}<br /><small>{o.customerInfo?.address}</small></td>
                    <td style={{ fontSize: 12 }}>{o.items.map((i) => `${i.quantity}× ${i.name}`).join(', ')}</td>
                    <td><strong>₹{o.total}</strong></td>
                    <td>
                      <span className="status-pill">{o.status === 'Out for Delivery' ? o.deliveryStatus === 'Pending Assignment' ? 'Ready for Pickup' : o.deliveryStatus : o.status}</span>
                      {o.status === 'Out for Delivery' && ['Pending Assignment', 'Order Accepted', 'Going to Restaurant', 'Reached Restaurant'].includes(o.deliveryStatus) && (
                        <div style={{ marginTop: 6, fontSize: 12 }}>
                          {o.pickupOtp && <>Pickup OTP: <strong>{o.pickupOtp}</strong><br />Share with the rider at handoff.</>}
                          <button
                            type="button"
                            className="btn btn-ghost btn-sm"
                            style={{ display: 'block', marginTop: 6 }}
                            onClick={async () => {
                              try {
                                await api.restaurantRefreshPickupOtp(o._id);
                                notify('New pickup OTP created. Share the refreshed code with the rider.');
                                loadTab('orders');
                              } catch (err) { setError(err.message); }
                            }}
                          >
                            {o.pickupOtp ? 'Refresh Pickup OTP' : 'Create Pickup OTP'}
                          </button>
                        </div>
                      )}
                    </td>
                    <td style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                      {o.status === 'Placed' && (
                        <>
                          <button className="btn btn-primary btn-sm" onClick={() => api.restaurantUpdateOrder(o._id, 'Preparing').then(() => { notify('Order accepted'); loadTab('orders'); })}>Accept & Prepare</button>
                          <button className="btn btn-ghost btn-sm" style={{ color: 'var(--nonveg)' }} onClick={() => api.restaurantUpdateOrder(o._id, 'Cancelled').then(() => { notify('Order rejected'); loadTab('orders'); })}>Reject</button>
                        </>
                      )}
                      {o.status === 'Preparing' && (
                        <button className="btn btn-primary btn-sm" onClick={() => api.restaurantUpdateOrder(o._id, 'Out for Delivery').then(() => { notify('Ready for pickup'); loadTab('orders'); }).catch(e => setError(e.message))}>Ready for Pickup</button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {tab === 'dishes' && (
          <div>
            <form className="admin-card admin-form-grid" onSubmit={handleSaveDish}>
              <h4 style={{ gridColumn: '1 / -1', margin: 0 }}>{editingId ? 'Edit Dish' : 'Add Food Item'}</h4>
              <input required placeholder="Food Name" value={dishForm.name} onChange={(e) => setDishForm({ ...dishForm, name: e.target.value })} />
              <input placeholder="Category" value={dishForm.category} onChange={(e) => setDishForm({ ...dishForm, category: e.target.value })} />
              <input type="number" required placeholder="Price" value={dishForm.price} onChange={(e) => setDishForm({ ...dishForm, price: e.target.value })} />
              <input required placeholder="Image URL" value={dishForm.image} onChange={(e) => setDishForm({ ...dishForm, image: e.target.value })} />
              <div style={{ gridColumn: '1 / -1', display: 'flex', gap: 12, alignItems: 'center', flexWrap: 'wrap' }}>
                <label className="btn btn-ghost btn-sm" style={{ cursor: 'pointer' }}>
                  {uploadState.dish?.uploading ? `Uploading ${uploadState.dish.progress}%` : 'Upload Dish Photo (JPG/PNG/WebP, max 5MB)'}
                  <input
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    hidden
                    onChange={(e) => handleImageUpload('dish', 'dish', e.target.files?.[0], (res) => {
                      setDishForm((f) => ({ ...f, image: res.url, imagePublicId: res.publicId }));
                    })}
                  />
                </label>
                {dishForm.image && <img src={dishForm.image} alt="Dish preview" style={{ width: 48, height: 48, objectFit: 'cover', borderRadius: 8 }} />}
                {dishForm.imagePublicId && (
                  <button
                    type="button"
                    className="btn btn-ghost btn-sm"
                    onClick={async () => {
                      await api.restaurantDeleteImage(dishForm.imagePublicId).catch(() => {});
                      setDishForm((f) => ({ ...f, image: '', imagePublicId: '' }));
                    }}
                  >
                    Remove Uploaded Photo
                  </button>
                )}
              </div>
              <textarea style={{ gridColumn: '1 / -1' }} required placeholder="Description" value={dishForm.description} onChange={(e) => setDishForm({ ...dishForm, description: e.target.value })} />
              <div style={{ display: 'flex', gap: 14, alignItems: 'center' }}>
                <label><input type="checkbox" checked={dishForm.isVeg} onChange={(e) => setDishForm({ ...dishForm, isVeg: e.target.checked })} /> Veg</label>
                <label><input type="checkbox" checked={dishForm.inStock} onChange={(e) => setDishForm({ ...dishForm, inStock: e.target.checked })} /> Available</label>
                <button type="submit" className="btn btn-primary">{editingId ? 'Update' : '+ Add Food'}</button>
              </div>
            </form>

            <div className="admin-card table-wrap" style={{ marginTop: 18 }}>
              <table className="admin-table">
                <thead><tr><th>Name</th><th>Category</th><th>Price</th><th>Available</th><th>Actions</th></tr></thead>
                <tbody>
                  {dishes.map((d) => (
                    <tr key={d._id}>
                      <td><strong>{d.name}</strong></td>
                      <td>{d.category}</td>
                      <td>₹{d.price}</td>
                      <td>{d.inStock ? '🟢 Yes' : '🔴 Out'}</td>
                      <td style={{ display: 'flex', gap: 6 }}>
                        <button className="btn btn-ghost btn-sm" onClick={() => { setEditingId(d._id); setDishForm(d); }}>Edit</button>
                        <button className="btn btn-ghost btn-sm" style={{ color: 'var(--nonveg)' }} onClick={() => api.restaurantDeleteDish(d._id).then(() => loadTab('dishes'))}>Delete</button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {tab === 'profile' && profile && (
          <form className="admin-card admin-form-grid" onSubmit={handleSaveProfile}>
            <h4 style={{ gridColumn: '1 / -1', margin: 0 }}>Restaurant Profile</h4>
            <input required placeholder="Restaurant Name" value={profile.name || ''} onChange={(e) => setProfile({ ...profile, name: e.target.value })} />
            <input required placeholder="Phone" value={profile.phone || ''} onChange={(e) => setProfile({ ...profile, phone: e.target.value })} />
            <input required placeholder="Address" value={profile.address || ''} onChange={(e) => setProfile({ ...profile, address: e.target.value })} />
            <input required maxLength={6} inputMode="numeric" placeholder="PIN Code (6 digits)" value={profile.pinCode || ''} onChange={(e) => setProfile({ ...profile, pinCode: e.target.value.replace(/\D/g, '').slice(0, 6) })} />
            <input placeholder="Open Hours" value={profile.openHours || ''} onChange={(e) => setProfile({ ...profile, openHours: e.target.value })} />
            <div style={{ gridColumn: '1 / -1', display: 'flex', gap: 16, flexWrap: 'wrap', alignItems: 'center' }}>
              <label className="btn btn-ghost btn-sm" style={{ cursor: 'pointer' }}>
                {uploadState.logo?.uploading ? `Uploading Logo ${uploadState.logo.progress}%` : 'Upload Logo (max 5MB)'}
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  hidden
                  onChange={(e) => handleImageUpload('logo', 'logo', e.target.files?.[0], (res) => {
                    setProfile((p) => ({ ...p, logoUrl: res.url, logoPublicId: res.publicId }));
                  })}
                />
              </label>
              {profile.logoUrl && <img src={profile.logoUrl} alt="Logo preview" style={{ width: 48, height: 48, objectFit: 'cover', borderRadius: 8 }} />}
              {profile.logoPublicId && (
                <button
                  type="button"
                  className="btn btn-ghost btn-sm"
                  onClick={async () => {
                    await api.restaurantDeleteImage(profile.logoPublicId).catch(() => {});
                    setProfile((p) => ({ ...p, logoUrl: '', logoPublicId: '' }));
                  }}
                >
                  Remove Logo
                </button>
              )}
              <label className="btn btn-ghost btn-sm" style={{ cursor: 'pointer' }}>
                {uploadState.cover?.uploading ? `Uploading Cover ${uploadState.cover.progress}%` : 'Upload Cover (max 5MB)'}
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  hidden
                  onChange={(e) => handleImageUpload('cover', 'cover', e.target.files?.[0], (res) => {
                    setProfile((p) => ({ ...p, coverImage: res.url, coverPublicId: res.publicId, image: res.url }));
                  })}
                />
              </label>
              {(profile.coverImage || profile.image) && <img src={profile.coverImage || profile.image} alt="Cover preview" style={{ width: 72, height: 48, objectFit: 'cover', borderRadius: 8 }} />}
              {profile.coverPublicId && (
                <button
                  type="button"
                  className="btn btn-ghost btn-sm"
                  onClick={async () => {
                    await api.restaurantDeleteImage(profile.coverPublicId).catch(() => {});
                    setProfile((p) => ({ ...p, coverImage: '', coverPublicId: '' }));
                  }}
                >
                  Remove Cover
                </button>
              )}
            </div>
            <label style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <input type="checkbox" checked={profile.isOpen} onChange={(e) => setProfile({ ...profile, isOpen: e.target.checked })} />
              Accepting Orders (Open)
            </label>
            <div style={{ gridColumn: '1 / -1', display: 'grid', gap: 8 }}>
              <strong>Pickup entrance</strong>
              <small>Set the exact entrance for rider navigation, then save this profile.</small>
              {Number.isFinite(profile.pickupLocation?.lat) && Number.isFinite(profile.pickupLocation?.lng) && (
                <span>
                  {profile.pickupLocation.lat.toFixed(6)}, {profile.pickupLocation.lng.toFixed(6)}
                  <button type="button" className="btn btn-ghost btn-sm" onClick={() => setProfile({
                    ...profile, pickupLocation: { lat: null, lng: null },
                  })}>Clear pin</button>
                </span>
              )}
              <button type="button" className="btn btn-ghost" onClick={() => setShowLocationPicker((v) => !v)}>
                📍 {showLocationPicker ? 'Hide Restaurant Location Picker' : 'Pin Restaurant Location'}
              </button>
              {showLocationPicker && (
                <LocationPicker
                  value={{
                    ...locDetails,
                    street: locDetails.street ?? profile.address ?? '',
                    city: locDetails.city ?? profile.city ?? '',
                    lat: locDetails.lat ?? profile.pickupLocation?.lat,
                    lng: locDetails.lng ?? profile.pickupLocation?.lng,
                  }}
                  onChange={(loc) => {
                    setLocDetails(loc);
                    const addr = loc.formattedAddress || [loc.houseNumber, loc.street, loc.village, loc.city, loc.district, loc.state, loc.postalCode].filter(Boolean).join(', ');
                    setProfile((old) => ({
                      ...old,
                      address: addr || old.address,
                      city: loc.city || old.city,
                      pickupLocation: Number.isFinite(loc.lat) && Number.isFinite(loc.lng) ? { lat: loc.lat, lng: loc.lng } : old.pickupLocation,
                    }));
                  }}
                />
              )}
            </div>
            <button type="submit" className="btn btn-primary">Save Profile</button>
          </form>
        )}
      </main>
    </div>
  );
}
