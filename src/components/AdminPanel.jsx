import { useEffect, useState } from 'react';
import { api } from '../api';
import DispatchPanel from './DispatchPanel';
import PickupEntrance, { profileFields } from './PickupEntrance';
import { useDeliveryEvents } from '../useDeliveryEvents';

const TABS = [
  { id: 'dashboard', label: 'Dashboard', icon: '📊' },
  { id: 'dishes', label: 'Food Menu', icon: '🍲' },
  { id: 'orders', label: 'Orders & Status', icon: '📦' },
  { id: 'payments', label: 'Payments Details', icon: '💳' },
  { id: 'categories', label: 'Food Categories', icon: '🏷️' },
  { id: 'restaurants', label: 'Restaurants', icon: '🏪' },
  { id: 'customers', label: 'Customers', icon: '👥' },
  { id: 'delivery', label: 'Delivery Riders', icon: '🛵' },
  { id: 'coupons', label: 'Offers & Coupons', icon: '🎟️' },
];

const ORDER_STATUSES = ['Placed', 'Preparing', 'Out for Delivery', 'Delivered', 'Cancelled'];

const EMPTY_DISH = {
  name: '',
  slug: '',
  description: '',
  category: 'Signature Bowls',
  price: 299,
  originalPrice: 349,
  prepTime: '20-25 min',
  calories: 480,
  isVeg: true,
  isSpicy: false,
  isFeatured: false,
  inStock: true,
  image: 'https://images.unsplash.com/photo-1546069901-ba9599a7e63c?auto=format&fit=crop&w=900&q=80',
};

export default function AdminPanel({ onClose, onDataChanged }) {
  const [tab, setTab] = useState('dashboard');
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [expandedOrderId, setExpandedOrderId] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [toast, setToast] = useState('');

  // Data states
  const [dash, setDash] = useState(null);
  const [pendingPartners, setPendingPartners] = useState([]);
  const [rejectModal, setRejectModal] = useState(null);
  const [dishes, setDishes] = useState([]);
  const [orders, setOrders] = useState([]);
  const [orderStatusFilter, setOrderStatusFilter] = useState('All');
  const [payments, setPayments] = useState({ payments: [], summary: null });
  const [categories, setCategories] = useState([]);
  const [restaurants, setRestaurants] = useState([]);
  const [customers, setCustomers] = useState([]);
  const [riders, setRiders] = useState([]);
  const [coupons, setCoupons] = useState([]);

  // Forms
  const [dishForm, setDishForm] = useState(EMPTY_DISH);
  const [editingDishId, setEditingDishId] = useState(null);

  const [catForm, setCatForm] = useState({ name: '', icon: '🍽️', description: '', isActive: true });
  const [editingCatId, setEditingCatId] = useState(null);

  const [restForm, setRestForm] = useState({
    name: '',
    branchCode: '',
    address: '',
    city: 'Bengaluru',
    phone: '',
    openHours: '10:00 AM – 11:30 PM',
    cuisineType: 'Multi-Cuisine Gourmet',
    isOpen: true,
  });
  const [editingRestId, setEditingRestId] = useState(null);

  const [riderForm, setRiderForm] = useState({
    name: '',
    phone: '',
    vehicleType: 'EV',
    vehicleNumber: '',
    zone: 'Indiranagar',
    status: 'Available',
  });
  const [editingRiderId, setEditingRiderId] = useState(null);

  const [couponForm, setCouponForm] = useState({
    code: '',
    description: '',
    discountPercent: 10,
    minOrderAmount: 199,
    maxDiscount: 300,
    isActive: true,
  });
  const [editingCouponId, setEditingCouponId] = useState(null);

  function notify(msg) {
    setToast(msg);
    setTimeout(() => setToast(''), 3000);
  }

  useDeliveryEvents(event => {
    if (event.kind !== 'gps' && ['orders','dashboard','delivery','restaurants','payments'].includes(tab)) loadTab(tab);
  });
  async function loadTab(currentTab = tab) {
    setLoading(true);
    setError('');
    try {
      if (currentTab === 'dashboard') {
        const [res, pRes] = await Promise.all([api.adminDashboard(), api.adminPendingPartners()]);
        setDash(res);
        setPendingPartners(pRes.pendingPartners || []);
      } else if (currentTab === 'dishes') {
        const [dRes, cRes] = await Promise.all([api.adminDishes(), api.adminCategories()]);
        setDishes(dRes.dishes || []);
        setCategories(cRes.items || []);
      } else if (currentTab === 'orders') {
        const [oRes, rRes] = await Promise.all([
          api.adminOrders({ status: orderStatusFilter }),
          api.adminRiders(),
        ]);
        setOrders(oRes.orders || []);
        setRiders(rRes.items || []);
      } else if (currentTab === 'payments') {
        const res = await api.adminPayments();
        setPayments(res);
      } else if (currentTab === 'categories') {
        const res = await api.adminCategories();
        setCategories(res.items || []);
      } else if (currentTab === 'restaurants') {
        const [res, pRes] = await Promise.all([api.adminRestaurants(), api.adminPendingPartners()]);
        setRestaurants(res.items || []);
        setPendingPartners(pRes.pendingPartners || []);
      } else if (currentTab === 'customers') {
        const res = await api.adminCustomers();
        setCustomers(res.customers || []);
      } else if (currentTab === 'delivery') {
        const [res, pRes] = await Promise.all([api.adminRiders(), api.adminPendingPartners()]);
        setRiders(res.items || []);
        setPendingPartners(pRes.pendingPartners || []);
      } else if (currentTab === 'coupons') {
        const res = await api.adminCoupons();
        setCoupons(res.items || []);
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadTab(tab);
  }, [tab, orderStatusFilter]);

  // --- Handlers ---
  async function handleSaveDish(e) {
    e.preventDefault();
    setError('');
    try {
      const slug =
        dishForm.slug?.trim() ||
        dishForm.name
          .toLowerCase()
          .replace(/[^a-z0-9]+/g, '-')
          .replace(/(^-|-$)/g, '');
      const payload = {
        ...dishForm,
        slug,
        price: Number(dishForm.price),
        originalPrice: dishForm.originalPrice ? Number(dishForm.originalPrice) : undefined,
        calories: Number(dishForm.calories) || 450,
      };
      if (editingDishId) {
        await api.updateDish(editingDishId, payload);
        notify('Dish updated successfully.');
      } else {
        await api.createDish(payload);
        notify('New dish added to menu.');
      }
      setDishForm(EMPTY_DISH);
      setEditingDishId(null);
      loadTab('dishes');
      onDataChanged?.();
    } catch (err) {
      setError(err.message);
    }
  }

  async function handleDeleteDish(id) {
    if (!window.confirm('Delete this dish from CHEFNAVI menu?')) return;
    try {
      await api.deleteDish(id);
      notify('Dish deleted.');
      loadTab('dishes');
      onDataChanged?.();
    } catch (err) {
      setError(err.message);
    }
  }

  async function handleOrderUpdate(orderId, patch) {
    try {
      await api.adminUpdateOrder(orderId, patch);
      notify('Order updated.');
      loadTab('orders');
    } catch (err) {
      setError(err.message);
    }
  }

  async function handleSaveCategory(e) {
    e.preventDefault();
    try {
      const slug = catForm.name.toLowerCase().replace(/[^a-z0-9]+/g, '-');
      if (editingCatId) {
        await api.updateCategory(editingCatId, { ...catForm, slug });
        notify('Category updated.');
      } else {
        await api.createCategory({ ...catForm, slug });
        notify('Category created.');
      }
      setCatForm({ name: '', icon: '🍽️', description: '', isActive: true });
      setEditingCatId(null);
      loadTab('categories');
    } catch (err) {
      setError(err.message);
    }
  }

  async function handleSaveRestaurant(e) {
    e.preventDefault();
    try {
      if (editingRestId) {
        await api.updateRestaurant(editingRestId, profileFields(restForm));
        notify('Restaurant updated.');
      } else {
        await api.createRestaurant(restForm);
        notify('Restaurant added.');
      }
      setRestForm({
        name: '',
        branchCode: '',
        address: '',
        city: 'Bengaluru',
        phone: '',
        openHours: '10:00 AM – 11:30 PM',
        cuisineType: 'Multi-Cuisine Gourmet',
        isOpen: true,
      });
      setEditingRestId(null);
      loadTab('restaurants');
    } catch (err) {
      setError(err.message);
    }
  }

  async function handleSaveRider(e) {
    e.preventDefault();
    try {
      if (editingRiderId) {
        await api.updateRider(editingRiderId, riderForm);
        notify('Delivery partner updated.');
      } else {
        await api.createRider(riderForm);
        notify('Delivery partner added.');
      }
      setRiderForm({
        name: '',
        phone: '',
        vehicleType: 'EV',
        vehicleNumber: '',
        zone: 'Indiranagar',
        status: 'Available',
      });
      setEditingRiderId(null);
      loadTab('delivery');
    } catch (err) {
      setError(err.message);
    }
  }

  async function handleSaveCoupon(e) {
    e.preventDefault();
    try {
      const payload = {
        ...couponForm,
        code: couponForm.code.trim().toUpperCase(),
        discountPercent: Number(couponForm.discountPercent),
        minOrderAmount: Number(couponForm.minOrderAmount),
        maxDiscount: Number(couponForm.maxDiscount),
      };
      if (editingCouponId) {
        await api.updateCoupon(editingCouponId, payload);
        notify('Coupon updated.');
      } else {
        await api.createCoupon(payload);
        notify('Coupon created.');
      }
      setCouponForm({
        code: '',
        description: '',
        discountPercent: 10,
        minOrderAmount: 199,
        maxDiscount: 300,
        isActive: true,
      });
      setEditingCouponId(null);
      loadTab('coupons');
    } catch (err) {
      setError(err.message);
    }
  }

  return (
    <div className="admin-shell">
      <aside className="admin-sidebar">
        <div className="admin-brand">
          <div className="admin-brand-info">
            <div className="brand-mark">C</div>
            <div>
              <div style={{ fontWeight: 700, fontSize: 16 }}>CHEFNAVI Admin</div>
              <div style={{ fontSize: 11, color: 'rgba(255,255,255,0.6)' }}>Operations Console</div>
            </div>
          </div>
          <button
            type="button"
            className="admin-menu-toggle"
            aria-label="Toggle navigation"
            aria-expanded={mobileNavOpen}
            onClick={() => setMobileNavOpen((prev) => !prev)}
          >
            {mobileNavOpen ? '✕' : '☰'}
          </button>
        </div>

        <div className={`admin-sidebar-body ${mobileNavOpen ? 'open' : ''}`}>
          <nav className="admin-nav">
            {TABS.map((t) => (
              <button
                key={t.id}
                className={`admin-nav-btn ${tab === t.id ? 'active' : ''}`}
                onClick={() => {
                  setTab(t.id);
                  setMobileNavOpen(false);
                }}
              >
                <span>{t.icon}</span>
                <span>{t.label}</span>
              </button>
            ))}
          </nav>

          <button className="btn btn-ghost admin-exit-btn" onClick={onClose}>
            ← Back to Storefront
          </button>
        </div>
      </aside>

      <main className="admin-main">
        <div className="admin-topbar">
          <h2 style={{ margin: 0 }}>{TABS.find((t) => t.id === tab)?.label}</h2>
          <div style={{ display: 'flex', gap: 10, alignItems: 'center' }}>
            {toast && <span className="admin-toast">{toast}</span>}
            <button className="btn btn-ghost" onClick={() => loadTab(tab)}>
              ↻ Refresh
            </button>
          </div>
        </div>

        {error && <div className="error-banner">{error}</div>}
        {loading && <div style={{ padding: 20, color: 'var(--ink-muted)' }}>Loading data...</div>}

        {/* 1. DASHBOARD */}
        {tab === 'dashboard' && dash && (
          <div>
            {dash.stats.refundReview > 0 && <div className="error-banner" role="status">
              {dash.stats.refundReview} refunds need confirmation.{' '}
              <button type="button" className="btn btn-ghost btn-sm" onClick={() => setTab('payments')}>Review payments</button>
            </div>}
            {dash.stats.securityEvents > 0 && <small>
              {dash.stats.securityEvents} rejected administrator or payment requests in the last 24 hours.
            </small>}
            {pendingPartners.length > 0 && (
              <div className="admin-table-card" style={{ marginBottom: 18 }}>
                <h4 style={{ margin: '0 0 10px' }}>Pending Partner Approvals ({pendingPartners.length})</h4>
                <table className="admin-table">
                  <thead>
                    <tr>
                      <th>Name</th>
                      <th>Role</th>
                      <th>Email</th>
                      <th>Phone</th>
                      <th>Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {pendingPartners.map((p) => (
                      <tr key={p._id}>
                        <td>{p.name}</td>
                        <td>{p.role === 'delivery' ? '🛵 Delivery' : '🏪 Restaurant'}</td>
                        <td>{p.email}</td>
                        <td>{p.phone}</td>
                        <td style={{ display: 'flex', gap: 8 }}>
                          <button
                            type="button"
                            className="btn btn-primary btn-sm"
                            style={{ background: 'var(--veg)' }}
                            onClick={async () => {
                              await api.adminApprovePartner(p._id);
                              setPendingPartners((prev) => prev.filter((x) => x._id !== p._id));
                            }}
                          >
                            Approve
                          </button>
                          <button
                            type="button"
                            className="btn btn-ghost btn-sm"
                            onClick={async () => {
                              if (p.role === 'restaurant') {
                                setRejectModal({ userId: p._id, name: p.restaurantId?.name || p.name, reason: '' });
                                return;
                              }
                              await api.adminRejectPartner(p._id);
                              setPendingPartners((prev) => prev.filter((x) => x._id !== p._id));
                            }}
                          >
                            Reject
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
            <div className="kpi-grid">
              <div className="kpi-card">
                <span>Total Revenue</span>
                <strong>₹{dash.stats.totalRevenue}</strong>
              </div>
              <div className="kpi-card">
                <span>Total Orders</span>
                <strong>{dash.stats.totalOrders}</strong>
              </div>
              <div className="kpi-card">
                <span>Customers</span>
                <strong>{dash.stats.customersCount}</strong>
              </div>
              <div className="kpi-card">
                <span>Menu Dishes</span>
                <strong>{dash.stats.dishesCount}</strong>
              </div>
              <div className="kpi-card">
                <span>Restaurants</span>
                <strong>{dash.stats.restaurantsCount}</strong>
              </div>
              <div className="kpi-card">
                <span>Delivery Riders</span>
                <strong>{dash.stats.ridersCount}</strong>
              </div>
            </div>

            <div className="admin-two-col">
              <div className="admin-card">
                <h4>Order Status Breakdown</h4>
                {Object.entries(dash.statusCounts).map(([k, v]) => (
                  <div className="summary-line" key={k}>
                    <span>{k}</span>
                    <strong>{v}</strong>
                  </div>
                ))}
              </div>
              <div className="admin-card">
                <h4>Payments by Method</h4>
                {Object.entries(dash.paymentBreakdown).map(([k, v]) => (
                  <div className="summary-line" key={k}>
                    <span>{k}</span>
                    <strong>₹{v}</strong>
                  </div>
                ))}
              </div>
            </div>

            <div className="admin-card" style={{ marginTop: 18 }}>
              <h4>Recent Orders</h4>
              <div className="table-wrap">
                <table className="admin-table">
                  <thead>
                    <tr>
                      <th>Order #</th>
                      <th>Customer</th>
                      <th>Total</th>
                      <th>Payment</th>
                      <th>Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {dash.recentOrders.map((o) => {
                      const isExpanded = expandedOrderId === `dash-${o._id}`;
                      return (
                        <tr key={o._id} className={`order-row ${isExpanded ? 'is-expanded' : ''}`}>
                          <td className="order-id-cell" data-label="Order #">
                            <button
                              type="button"
                              className="order-id-toggle"
                              aria-expanded={isExpanded}
                              onClick={() => setExpandedOrderId(isExpanded ? null : `dash-${o._id}`)}
                            >
                              <span>#{o.orderNumber}</span>
                              <span className="order-id-chevron">{isExpanded ? '▾' : '▸'}</span>
                            </button>
                          </td>
                          <td className="order-detail-cell" data-label="Customer">{o.customerInfo?.name}</td>
                          <td className="order-detail-cell" data-label="Total">₹{o.total}</td>
                          <td className="order-detail-cell" data-label="Payment">{o.paymentMethod} ({o.paymentStatus || 'Paid'})</td>
                          <td className="order-detail-cell" data-label="Status"><span className="status-pill">{o.status}</span></td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}

        {/* 2. FOOD MENU (Add / Edit / Delete) */}
        {tab === 'dishes' && (
          <div>
            <form className="admin-card admin-form-grid" onSubmit={handleSaveDish}>
              <h4 style={{ gridColumn: '1 / -1', margin: 0 }}>
                {editingDishId ? 'Edit Food Item' : 'Add Custom Food Item'}
              </h4>
              <input
                required
                placeholder="Dish Name"
                value={dishForm.name}
                onChange={(e) => setDishForm({ ...dishForm, name: e.target.value })}
              />
              <select
                value={dishForm.category}
                onChange={(e) => setDishForm({ ...dishForm, category: e.target.value })}
              >
                {(categories.length
                  ? categories.map((c) => c.name)
                  : ['Signature Bowls', 'Wood-Fired Pizza', 'Artisan Burgers', 'Asian Fusion', 'Healthy Salads', 'Desserts', 'Beverages']
                ).map((catName) => (
                  <option key={catName} value={catName}>
                    {catName}
                  </option>
                ))}
              </select>
              <input
                type="number"
                required
                placeholder="Price (₹)"
                value={dishForm.price}
                onChange={(e) => setDishForm({ ...dishForm, price: e.target.value })}
              />
              <input
                type="number"
                placeholder="Original Price (₹)"
                value={dishForm.originalPrice}
                onChange={(e) => setDishForm({ ...dishForm, originalPrice: e.target.value })}
              />
              <input
                placeholder="Prep Time (e.g. 20 min)"
                value={dishForm.prepTime}
                onChange={(e) => setDishForm({ ...dishForm, prepTime: e.target.value })}
              />
              <input
                type="number"
                placeholder="Calories"
                value={dishForm.calories}
                onChange={(e) => setDishForm({ ...dishForm, calories: e.target.value })}
              />
              <input
                style={{ gridColumn: '1 / -1' }}
                required
                placeholder="Image URL"
                value={dishForm.image}
                onChange={(e) => setDishForm({ ...dishForm, image: e.target.value })}
              />
              <textarea
                style={{ gridColumn: '1 / -1' }}
                required
                rows={2}
                placeholder="Dish Description"
                value={dishForm.description}
                onChange={(e) => setDishForm({ ...dishForm, description: e.target.value })}
              />
              <div style={{ gridColumn: '1 / -1', display: 'flex', gap: 18, flexWrap: 'wrap', alignItems: 'center' }}>
                <label><input type="checkbox" checked={dishForm.isVeg} onChange={(e) => setDishForm({ ...dishForm, isVeg: e.target.checked })} /> Veg</label>
                <label><input type="checkbox" checked={dishForm.isSpicy} onChange={(e) => setDishForm({ ...dishForm, isSpicy: e.target.checked })} /> Spicy</label>
                <label><input type="checkbox" checked={dishForm.isFeatured} onChange={(e) => setDishForm({ ...dishForm, isFeatured: e.target.checked })} /> Featured</label>
                <label><input type="checkbox" checked={dishForm.inStock} onChange={(e) => setDishForm({ ...dishForm, inStock: e.target.checked })} /> In Stock</label>
                <button type="submit" className="btn btn-primary">
                  {editingDishId ? 'Update Dish' : '+ Add Dish'}
                </button>
                {editingDishId && (
                  <button
                    type="button"
                    className="btn btn-ghost"
                    onClick={() => {
                      setEditingDishId(null);
                      setDishForm(EMPTY_DISH);
                    }}
                  >
                    Cancel
                  </button>
                )}
              </div>
            </form>

            <div className="admin-card table-wrap" style={{ marginTop: 18 }}>
              <table className="admin-table">
                <thead>
                  <tr>
                    <th>Dish</th>
                    <th>Category</th>
                    <th>Price</th>
                    <th>Type</th>
                    <th>Stock</th>
                    <th>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {dishes.map((d) => (
                    <tr key={d._id}>
                      <td data-label="Dish"><strong>{d.name}</strong></td>
                      <td data-label="Category">{d.category}</td>
                      <td data-label="Price">₹{d.price}</td>
                      <td data-label="Type">{d.isVeg ? '🌿 Veg' : '🍖 Non-Veg'}</td>
                      <td data-label="Stock">{d.inStock ? 'In Stock' : 'Out of Stock'}</td>
                      <td data-label="Actions" style={{ display: 'flex', gap: 6 }}>
                        <button
                          className="btn btn-ghost btn-sm"
                          onClick={() => {
                            setEditingDishId(d._id);
                            setDishForm({
                              name: d.name,
                              slug: d.slug,
                              description: d.description,
                              category: d.category,
                              price: d.price,
                              originalPrice: d.originalPrice || '',
                              prepTime: d.prepTime,
                              calories: d.calories,
                              isVeg: d.isVeg,
                              isSpicy: d.isSpicy,
                              isFeatured: d.isFeatured,
                              inStock: d.inStock,
                              image: d.image,
                            });
                            window.scrollTo({ top: 0, behavior: 'smooth' });
                          }}
                        >
                          Edit
                        </button>
                        <button
                          className="btn btn-ghost btn-sm"
                          style={{ color: 'var(--nonveg)' }}
                          onClick={() => handleDeleteDish(d._id)}
                        >
                          Delete
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* 3. ORDERS & STATUS + EXCEL/PDF EXPORT */}
        {tab === 'orders' && (
          <div>
            <div className="admin-card" style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: 12, alignItems: 'center' }}>
              <div style={{ display: 'flex', gap: 10, alignItems: 'center' }}>
                <label style={{ fontWeight: 600, fontSize: 13 }}>Filter Status:</label>
                <select
                  className="sort-select"
                  value={orderStatusFilter}
                  onChange={(e) => setOrderStatusFilter(e.target.value)}
                >
                  <option value="All">All Orders</option>
                  {ORDER_STATUSES.map((s) => (
                    <option key={s} value={s}>{s}</option>
                  ))}
                </select>
              </div>

              <div style={{ display: 'flex', gap: 10 }}>
                <button
                  className="btn btn-ghost"
                  onClick={() => api.exportOrdersExcel().catch((e) => setError(e.message))}
                >
                  📥 Export Excel (.xlsx)
                </button>
                <button
                  className="btn btn-primary"
                  onClick={() => api.exportOrdersPdf().catch((e) => setError(e.message))}
                >
                  📄 Export PDF (.pdf)
                </button>
              </div>
            </div>

            <div className="admin-card table-wrap" style={{ marginTop: 18 }}>
              <table className="admin-table">
                <thead>
                  <tr>
                    <th>Order #</th>
                    <th>Customer</th>
                    <th>Items</th>
                    <th>Total</th>
                    <th>Order Status</th>
                    <th>Assign Rider</th>
                  </tr>
                </thead>
                <tbody>
                  {orders.map((o) => {
                    const isExpanded = expandedOrderId === `ord-${o._id}`;
                    return (
                      <tr key={o._id} className={`order-row ${isExpanded ? 'is-expanded' : ''}`}>
                        <td className="order-id-cell" data-label="Order #">
                          <button
                            type="button"
                            className="order-id-toggle"
                            aria-expanded={isExpanded}
                            onClick={() => setExpandedOrderId(isExpanded ? null : `ord-${o._id}`)}
                          >
                            <span>#{o.orderNumber}</span>
                            <span className="order-id-chevron">{isExpanded ? '▾' : '▸'}</span>
                          </button>
                        </td>
                        <td className="order-detail-cell" data-label="Customer">
                          <div>{o.customerInfo?.name}</div>
                          <small style={{ color: 'var(--ink-muted)' }}>{o.customerInfo?.phone}</small>
                        </td>
                        <td className="order-detail-cell" data-label="Items" style={{ maxWidth: 220, fontSize: 12 }}>
                          {o.items.map((i) => `${i.quantity}× ${i.name}`).join(', ')}
                        </td>
                        <td className="order-detail-cell" data-label="Total"><strong>₹{o.total}</strong></td>
                        <td className="order-detail-cell" data-label="Status">
                          <select
                            value={o.status}
                            onChange={(e) => handleOrderUpdate(o._id, { status: e.target.value })}
                          >
                            {ORDER_STATUSES.map((s) => (
                              <option key={s} value={s}>{s}</option>
                            ))}
                          </select>
                        </td>
                        <td className="order-detail-cell" data-label="Assign Rider">
                          <select
                            value={o.deliveryPartner?.partnerId || riders.find(r =>
                              r.name === o.deliveryPartner?.name && r.phone === o.deliveryPartner?.phone
                            )?._id || ''}
                            onChange={(e) => {
                              const rider = riders.find((r) => r._id === e.target.value);
                              handleOrderUpdate(o._id, {
                                deliveryPartner: rider ? { partnerId: rider._id, name: rider.name, phone: rider.phone }
                                  : { partnerId: null, name: '', phone: '' },
                              });
                            }}
                          >
                            <option value="">Unassigned</option>
                            {riders.map((r) => (
                              <option key={r._id} value={r._id}>
                                {r.name} ({r.status}) · {r.phone}
                              </option>
                            ))}
                          </select>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* 4. PAYMENTS DETAILS */}
        {tab === 'payments' && (
          <div>
            {payments.summary && (
              <div className="kpi-grid">
                <div className="kpi-card">
                  <span>Total Paid</span>
                  <strong>₹{payments.summary.totalPaid}</strong>
                </div>
                <div className="kpi-card">
                  <span>Pending (COD)</span>
                  <strong>₹{payments.summary.totalPending}</strong>
                </div>
                <div className="kpi-card">
                  <span>UPI Revenue</span>
                  <strong>₹{payments.summary.byMethod.UPI}</strong>
                </div>
                <div className="kpi-card">
                  <span>Refunds to review</span>
                  <strong>₹{payments.summary.refundReview}</strong>
                </div>
                <div className="kpi-card">
                  <span>Confirmed refunds</span>
                  <strong>₹{payments.summary.totalRefunded}</strong>
                </div>
                <div className="kpi-card">
                  <span>Card Revenue</span>
                  <strong>₹{payments.summary.byMethod.Card}</strong>
                </div>
              </div>
            )}

            <div className="admin-card table-wrap">
              <table className="admin-table">
                <thead>
                  <tr>
                    <th>Order #</th>
                    <th>Customer</th>
                    <th>Method</th>
                    <th>Amount</th>
                    <th>Tax</th>
                    <th>Payment Status</th>
                    <th>Date</th>
                  </tr>
                </thead>
                <tbody>
                  {payments.payments.map((p) => {
                    const isExpanded = expandedOrderId === `pay-${p._id}`;
                    return (
                      <tr key={p._id} className={`order-row ${isExpanded ? 'is-expanded' : ''}`}>
                        <td className="order-id-cell" data-label="Order #">
                          <button
                            type="button"
                            className="order-id-toggle"
                            aria-expanded={isExpanded}
                            onClick={() => setExpandedOrderId(isExpanded ? null : `pay-${p._id}`)}
                          >
                            <span>#{p.orderNumber}</span>
                            <span className="order-id-chevron">{isExpanded ? '▾' : '▸'}</span>
                          </button>
                        </td>
                        <td className="order-detail-cell" data-label="Customer">{p.customerName}</td>
                        <td className="order-detail-cell" data-label="Method">{p.method}</td>
                        <td className="order-detail-cell" data-label="Amount"><strong>₹{p.amount}</strong></td>
                        <td className="order-detail-cell" data-label="Tax">₹{p.tax}</td>
                        <td className="order-detail-cell" data-label="Status">
                          {p.paymentStatus}
                          {['Refund Pending','Refund Failed'].includes(p.paymentStatus) &&
                            <button className="btn btn-ghost btn-sm" onClick={() =>
                              api.syncRefund(p._id).then(() => loadTab('payments')).catch(err => setError(err.message))}>
                              Check refund
                            </button>}
                        </td>
                        <td className="order-detail-cell" data-label="Date">{new Date(p.createdAt).toLocaleDateString()}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* 5. FOOD CATEGORY MANAGEMENT */}
        {tab === 'categories' && (
          <div>
            <form className="admin-card admin-form-grid" onSubmit={handleSaveCategory}>
              <h4 style={{ gridColumn: '1 / -1', margin: 0 }}>
                {editingCatId ? 'Edit Category' : 'Add Food Category'}
              </h4>
              <input
                required
                placeholder="Category Name"
                value={catForm.name}
                onChange={(e) => setCatForm({ ...catForm, name: e.target.value })}
              />
              <input
                placeholder="Emoji Icon (e.g. 🍕)"
                value={catForm.icon}
                onChange={(e) => setCatForm({ ...catForm, icon: e.target.value })}
              />
              <input
                style={{ gridColumn: '1 / -1' }}
                placeholder="Description"
                value={catForm.description}
                onChange={(e) => setCatForm({ ...catForm, description: e.target.value })}
              />
              <div style={{ display: 'flex', gap: 10 }}>
                <button type="submit" className="btn btn-primary">
                  {editingCatId ? 'Update Category' : '+ Add Category'}
                </button>
                {editingCatId && (
                  <button
                    type="button"
                    className="btn btn-ghost"
                    onClick={() => {
                      setEditingCatId(null);
                      setCatForm({ name: '', icon: '🍽️', description: '', isActive: true });
                    }}
                  >
                    Cancel
                  </button>
                )}
              </div>
            </form>

            <div className="admin-card table-wrap" style={{ marginTop: 18 }}>
              <table className="admin-table">
                <thead>
                  <tr>
                    <th>Icon</th>
                    <th>Name</th>
                    <th>Description</th>
                    <th>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {categories.map((c) => (
                    <tr key={c._id}>
                      <td data-label="Icon">{c.icon}</td>
                      <td data-label="Name"><strong>{c.name}</strong></td>
                      <td data-label="Description">{c.description}</td>
                      <td data-label="Actions" style={{ display: 'flex', gap: 6 }}>
                        <button
                          className="btn btn-ghost btn-sm"
                          onClick={() => {
                            setEditingCatId(c._id);
                            setCatForm({ name: c.name, icon: c.icon, description: c.description, isActive: c.isActive });
                          }}
                        >
                          Edit
                        </button>
                        <button
                          className="btn btn-ghost btn-sm"
                          style={{ color: 'var(--nonveg)' }}
                          onClick={() => api.deleteCategory(c._id).then(() => loadTab('categories'))}
                        >
                          Delete
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* 6. RESTAURANT MANAGEMENT */}
        {tab === 'restaurants' && (
          <div>
            {pendingPartners.filter((p) => p.role === 'restaurant').length > 0 && (
              <div className="admin-table-card" style={{ marginBottom: 18 }}>
                <h4 style={{ margin: '0 0 10px' }}>
                  Pending Restaurant Registrations ({pendingPartners.filter((p) => p.role === 'restaurant').length})
                </h4>
                <table className="admin-table">
                  <thead>
                    <tr><th>Name</th><th>Email</th><th>Phone</th><th>Actions</th></tr>
                  </thead>
                  <tbody>
                    {pendingPartners.filter((p) => p.role === 'restaurant').map((p) => (
                      <tr key={p._id}>
                        <td>{p.name}</td>
                        <td>{p.email}</td>
                        <td>{p.phone}</td>
                        <td style={{ display: 'flex', gap: 8 }}>
                          <button type="button" className="btn btn-primary btn-sm" style={{ background: 'var(--veg)' }} onClick={async () => { await api.adminApprovePartner(p._id); setPendingPartners((prev) => prev.filter((x) => x._id !== p._id)); }}>Approve</button>
                          <button type="button" className="btn btn-ghost btn-sm" onClick={() => setRejectModal({ userId: p._id, name: p.restaurantId?.name || p.name, reason: '' })}>Reject</button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
            {editingRestId && <PickupEntrance key={editingRestId} admin restaurant={restForm} onSaved={saved => {
              setRestForm(old => ({ ...old, geo: saved.geo, pickupLocation: saved.pickupLocation, deliveryAvailable: saved.deliveryAvailable }));
              setRestaurants(old => old.map(r => r._id === saved._id ? saved : r));
              onDataChanged?.();
              notify('Pickup entrance saved.');
            }} />}
            <form className="admin-card admin-form-grid" onSubmit={handleSaveRestaurant}>
              <h4 style={{ gridColumn: '1 / -1', margin: 0 }}>
                {editingRestId ? 'Edit Restaurant' : 'Add Restaurant / Kitchen Branch'}
              </h4>
              <input required placeholder="Restaurant Name" value={restForm.name} onChange={(e) => setRestForm({ ...restForm, name: e.target.value })} />
              <input required placeholder="Branch Code (e.g. CN-BLR-03)" value={restForm.branchCode} onChange={(e) => setRestForm({ ...restForm, branchCode: e.target.value })} />
              <input required placeholder="Address" value={restForm.address} onChange={(e) => setRestForm({ ...restForm, address: e.target.value })} />
              <input required placeholder="Phone" value={restForm.phone} onChange={(e) => setRestForm({ ...restForm, phone: e.target.value })} />
              <input placeholder="Open Hours" value={restForm.openHours} onChange={(e) => setRestForm({ ...restForm, openHours: e.target.value })} />
              <input placeholder="Cuisine Type" value={restForm.cuisineType} onChange={(e) => setRestForm({ ...restForm, cuisineType: e.target.value })} />
              <div style={{ gridColumn: '1 / -1', display: 'flex', gap: 12, alignItems: 'center' }}>
                <label><input type="checkbox" checked={restForm.isOpen} onChange={(e) => setRestForm({ ...restForm, isOpen: e.target.checked })} /> Open Now</label>
                <button type="submit" className="btn btn-primary">{editingRestId ? 'Update Restaurant' : '+ Add Restaurant'}</button>
              </div>
            </form>

            <div className="admin-card table-wrap" style={{ marginTop: 18 }}>
              <table className="admin-table">
                <thead>
                  <tr>
                    <th>Branch</th>
                    <th>Name</th>
                    <th>Address</th>
                    <th>Hours</th>
                    <th>Status</th>
                    <th>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {restaurants.map((r) => (
                    <tr key={r._id}>
                      <td data-label="Branch"><strong>{r.branchCode}</strong></td>
                      <td data-label="Name">{r.name}</td>
                      <td data-label="Address">{r.address}, {r.city}</td>
                      <td data-label="Hours">{r.openHours}</td>
                      <td data-label="Status">{!r.pickupLocation ? 'Pickup pin required' : r.isOpen ? '🟢 Open' : '🔴 Closed'}</td>
                      <td data-label="Actions" style={{ display: 'flex', gap: 6 }}>
                        <button className="btn btn-ghost btn-sm" onClick={() => { setEditingRestId(r._id); setRestForm(r); }}>Edit</button>
                        <button className="btn btn-ghost btn-sm" style={{ color: 'var(--nonveg)' }} onClick={() => api.deleteRestaurant(r._id).then(() => loadTab('restaurants'))}>Delete</button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* 7. CUSTOMER MANAGEMENT */}
        {tab === 'customers' && (
          <div className="admin-card table-wrap">
            <table className="admin-table">
              <thead>
                <tr>
                  <th>Name</th>
                  <th>Email</th>
                  <th>Phone</th>
                  <th>Orders</th>
                  <th>Total Spent</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                {customers.map((c) => (
                  <tr key={c.id}>
                    <td data-label="Name"><strong>{c.name}</strong></td>
                    <td data-label="Email">{c.email}</td>
                    <td data-label="Phone">{c.phone || '—'}</td>
                    <td data-label="Orders">{c.ordersCount}</td>
                    <td data-label="Total Spent"><strong>₹{c.totalSpent}</strong></td>
                    <td data-label="Status">
                      <button
                        className="btn btn-ghost btn-sm"
                        onClick={() =>
                          api.adminToggleCustomer(c.id, !c.isActive).then(() => loadTab('customers'))
                        }
                      >
                        {c.isActive !== false ? '🟢 Active' : '🔴 Blocked'}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {/* 8. DELIVERY MANAGEMENT */}
        {tab === 'delivery' && (
          <div>
            <DispatchPanel refresh={() => loadTab('delivery')} />
            {pendingPartners.filter((p) => p.role === 'delivery').length > 0 && (
              <div className="admin-table-card" style={{ marginBottom: 18 }}>
                <h4 style={{ margin: '0 0 10px' }}>
                  Pending Delivery Rider Registrations ({pendingPartners.filter((p) => p.role === 'delivery').length})
                </h4>
                <table className="admin-table">
                  <thead>
                    <tr><th>Name</th><th>Email</th><th>Phone</th><th>Actions</th></tr>
                  </thead>
                  <tbody>
                    {pendingPartners.filter((p) => p.role === 'delivery').map((p) => (
                      <tr key={p._id}>
                        <td>{p.name}
                          {p.deliveryPartnerId?.profileImage && <img width={60} src={p.deliveryPartnerId.profileImage} alt="Rider" />}
                          <small>{p.deliveryPartnerId?.vehicleNumber} · {p.deliveryPartnerId?.drivingLicence}</small>
                        </td>
                        <td>{p.email}</td>
                        <td>{p.phone}</td>
                        <td style={{ display: 'flex', gap: 8 }}>
                          <button type="button" className="btn btn-primary btn-sm" style={{ background: 'var(--veg)' }} onClick={async () => { await api.adminApprovePartner(p._id); setPendingPartners((prev) => prev.filter((x) => x._id !== p._id)); }}>Approve</button>
                          <button type="button" className="btn btn-ghost btn-sm" onClick={() => setRejectModal({ userId: p._id, name: p.restaurantId?.name || p.name, reason: '' })}>Reject</button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
            <form className="admin-card admin-form-grid" onSubmit={handleSaveRider}>
              <h4 style={{ gridColumn: '1 / -1', margin: 0 }}>
                {editingRiderId ? 'Edit Delivery Rider' : 'Add Delivery Partner'}
              </h4>
              <input required placeholder="Rider Name" value={riderForm.name} onChange={(e) => setRiderForm({ ...riderForm, name: e.target.value })} />
              <input required placeholder="Phone" value={riderForm.phone} onChange={(e) => setRiderForm({ ...riderForm, phone: e.target.value })} />
              <select value={riderForm.vehicleType} onChange={(e) => setRiderForm({ ...riderForm, vehicleType: e.target.value })}>
                <option value="EV">EV</option>
                <option value="Scooter">Scooter</option>
                <option value="Bike">Bike</option>
                <option value="Cycle">Cycle</option>
              </select>
              <input placeholder="Vehicle Number" value={riderForm.vehicleNumber} onChange={(e) => setRiderForm({ ...riderForm, vehicleNumber: e.target.value })} />
              <input placeholder="Zone" value={riderForm.zone} onChange={(e) => setRiderForm({ ...riderForm, zone: e.target.value })} />
              <select value={riderForm.status} onChange={(e) => setRiderForm({ ...riderForm, status: e.target.value })}>
                <option value="Available">Available</option>
                <option value="On Delivery">On Delivery</option>
                <option value="Offline">Offline</option>
              </select>
              <button type="submit" className="btn btn-primary">{editingRiderId ? 'Update Rider' : '+ Add Rider'}</button>
            </form>

            <div className="admin-card table-wrap" style={{ marginTop: 18 }}>
              <table className="admin-table">
                <thead>
                  <tr>
                    <th>Name</th>
                    <th>Phone</th>
                    <th>Vehicle</th>
                    <th>Zone</th>
                    <th>Status</th>
                    <th>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {riders.map((r) => (
                    <tr key={r._id}>
                      <td data-label="Name"><strong>{r.name}</strong></td>
                      <td data-label="Phone">{r.phone}</td>
                      <td data-label="Vehicle">{r.vehicleType} · {r.vehicleNumber}</td>
                      <td data-label="Zone">{r.zone}</td>
                      <td data-label="Status"><span className="status-pill">{r.status}</span></td>
                      <td data-label="Actions" style={{ display: 'flex', gap: 6 }}>
                        <button className="btn btn-ghost btn-sm" onClick={() => { setEditingRiderId(r._id); setRiderForm(r); }}>Edit</button>
                        <button className="btn btn-ghost btn-sm" style={{ color: 'var(--nonveg)' }} onClick={() => api.deleteRider(r._id).then(() => loadTab('delivery'))}>Delete</button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* 9. OFFERS & COUPONS MANAGEMENT */}
        {tab === 'coupons' && (
          <div>
            <form className="admin-card admin-form-grid" onSubmit={handleSaveCoupon}>
              <h4 style={{ gridColumn: '1 / -1', margin: 0 }}>
                {editingCouponId ? 'Edit Coupon' : 'Create Offer / Coupon'}
              </h4>
              <input required placeholder="Code (e.g. FEAST20)" value={couponForm.code} onChange={(e) => setCouponForm({ ...couponForm, code: e.target.value })} />
              <input type="number" required placeholder="Discount %" value={couponForm.discountPercent} onChange={(e) => setCouponForm({ ...couponForm, discountPercent: e.target.value })} />
              <input type="number" placeholder="Min Order (₹)" value={couponForm.minOrderAmount} onChange={(e) => setCouponForm({ ...couponForm, minOrderAmount: e.target.value })} />
              <input type="number" placeholder="Max Discount (₹)" value={couponForm.maxDiscount} onChange={(e) => setCouponForm({ ...couponForm, maxDiscount: e.target.value })} />
              <input style={{ gridColumn: '1 / -1' }} placeholder="Description" value={couponForm.description} onChange={(e) => setCouponForm({ ...couponForm, description: e.target.value })} />
              <div style={{ display: 'flex', gap: 12, alignItems: 'center' }}>
                <label><input type="checkbox" checked={couponForm.isActive} onChange={(e) => setCouponForm({ ...couponForm, isActive: e.target.checked })} /> Active</label>
                <button type="submit" className="btn btn-primary">{editingCouponId ? 'Update Coupon' : '+ Create Coupon'}</button>
              </div>
            </form>

            <div className="admin-card table-wrap" style={{ marginTop: 18 }}>
              <table className="admin-table">
                <thead>
                  <tr>
                    <th>Code</th>
                    <th>Discount</th>
                    <th>Min Order</th>
                    <th>Description</th>
                    <th>Status</th>
                    <th>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {coupons.map((c) => (
                    <tr key={c._id}>
                      <td data-label="Code"><strong>{c.code}</strong></td>
                      <td data-label="Discount">{c.discountPercent}% (max ₹{c.maxDiscount})</td>
                      <td data-label="Min Order">₹{c.minOrderAmount}</td>
                      <td data-label="Description">{c.description}</td>
                      <td data-label="Status">{c.isActive ? '🟢 Active' : '⚪ Inactive'}</td>
                      <td data-label="Actions" style={{ display: 'flex', gap: 6 }}>
                        <button className="btn btn-ghost btn-sm" onClick={() => { setEditingCouponId(c._id); setCouponForm(c); }}>Edit</button>
                        <button className="btn btn-ghost btn-sm" style={{ color: 'var(--nonveg)' }} onClick={() => api.deleteCoupon(c._id).then(() => loadTab('coupons'))}>Delete</button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </main>
      {rejectModal && (
        <div className="overlay center" onClick={() => setRejectModal(null)}>
          <div className="modal" role="dialog" aria-modal="true" aria-labelledby="reject-modal-title" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h3 id="reject-modal-title" style={{ margin: 0 }}>Reject Restaurant Application</h3>
              <button type="button" className="close-btn" aria-label="Close" onClick={() => setRejectModal(null)}>×</button>
            </div>
            <p style={{ fontSize: 13, color: 'var(--text-muted)' }}>
              Provide a clear rejection reason for <strong>{rejectModal.name}</strong> (minimum 5 characters). The owner will see this reason to correct and resubmit.
            </p>
            <form onSubmit={async (e) => {
              e.preventDefault();
              if (rejectModal.reason.trim().length < 5) return;
              await api.adminRejectPartner(rejectModal.userId, rejectModal.reason.trim());
              setPendingPartners((prev) => prev.filter((x) => x._id !== rejectModal.userId));
              setRejectModal(null);
              notify('Restaurant application rejected with reason.');
            }}>
              <label className="form-group">
                Rejection Reason
                <textarea
                  required
                  minLength={5}
                  rows={3}
                  placeholder="e.g. Incomplete Tamil Nadu pickup address or invalid FSSAI format"
                  value={rejectModal.reason}
                  onChange={(e) => setRejectModal({ ...rejectModal, reason: e.target.value })}
                />
              </label>
              <div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end', marginTop: 12 }}>
                <button type="button" className="btn btn-ghost" onClick={() => setRejectModal(null)}>Cancel</button>
                <button type="submit" className="btn btn-primary" style={{ background: 'var(--nonveg)' }} disabled={rejectModal.reason.trim().length < 5}>
                  Confirm Rejection
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
