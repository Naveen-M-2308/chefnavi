const API_BASE = '/api';

function getAuthHeaders() {
  const token = localStorage.getItem('chefnavi_token');
  return token ? { Authorization: `Bearer ${token}` } : {};
}

async function request(path, options = {}) {
  const res = await fetch(`${API_BASE}${path}`, {
    headers: {
      'Content-Type': 'application/json',
      ...getAuthHeaders(),
      ...(options.headers || {}),
    },
    ...options,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.message || `Request failed (${res.status})`);
  }
  return data;
}

async function downloadFile(path, filename) {
  const res = await fetch(`${API_BASE}${path}`, {
    headers: { ...getAuthHeaders() },
  });
  if (!res.ok) {
    throw new Error(`Export failed (${res.status})`);
  }
  const blob = await res.blob();
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

export const api = {
  getDishes: (params = {}) => {
    const qs = new URLSearchParams();
    Object.entries(params).forEach(([k, v]) => {
      if (v !== undefined && v !== null && v !== '' && v !== false) {
        qs.set(k, String(v));
      }
    });
    const query = qs.toString();
    return request(`/dishes${query ? `?${query}` : ''}`);
  },
  login: (payload) => request('/auth/login', { method: 'POST', body: JSON.stringify(payload) }),
  register: (payload) => request('/auth/register', { method: 'POST', body: JSON.stringify(payload) }),
  googleLogin: (credential) =>
    request('/auth/google', { method: 'POST', body: JSON.stringify({ credential }) }),
  me: () => request('/auth/me'),
  placeOrder: (payload) => request('/orders', { method: 'POST', body: JSON.stringify(payload) }),
  getMyOrders: () => request('/orders/my'),
  trackOrder: (orderNumber) => request(`/orders/track/${encodeURIComponent(orderNumber)}`),

  // Admin APIs
  adminDashboard: () => request('/admin/dashboard'),
  adminDishes: () => request('/admin/dishes'),
  createDish: (payload) => request('/dishes', { method: 'POST', body: JSON.stringify(payload) }),
  updateDish: (id, payload) => request(`/dishes/${id}`, { method: 'PUT', body: JSON.stringify(payload) }),
  deleteDish: (id) => request(`/dishes/${id}`, { method: 'DELETE' }),

  adminOrders: (params = {}) => {
    const qs = new URLSearchParams(params).toString();
    return request(`/admin/orders${qs ? `?${qs}` : ''}`);
  },
  adminUpdateOrder: (id, payload) =>
    request(`/admin/orders/${id}`, { method: 'PATCH', body: JSON.stringify(payload) }),
  exportOrdersExcel: () => downloadFile('/admin/orders/export/excel', 'chefnavi-orders.xlsx'),
  exportOrdersPdf: () => downloadFile('/admin/orders/export/pdf', 'chefnavi-orders-report.pdf'),

  adminPayments: () => request('/admin/payments'),
  adminCustomers: () => request('/admin/customers'),
  adminToggleCustomer: (id, isActive) =>
    request(`/admin/customers/${id}`, { method: 'PATCH', body: JSON.stringify({ isActive }) }),

  adminRestaurants: () => request('/admin/restaurants'),
  createRestaurant: (p) => request('/admin/restaurants', { method: 'POST', body: JSON.stringify(p) }),
  updateRestaurant: (id, p) => request(`/admin/restaurants/${id}`, { method: 'PUT', body: JSON.stringify(p) }),
  deleteRestaurant: (id) => request(`/admin/restaurants/${id}`, { method: 'DELETE' }),

  adminCategories: () => request('/admin/categories'),
  createCategory: (p) => request('/admin/categories', { method: 'POST', body: JSON.stringify(p) }),
  updateCategory: (id, p) => request(`/admin/categories/${id}`, { method: 'PUT', body: JSON.stringify(p) }),
  deleteCategory: (id) => request(`/admin/categories/${id}`, { method: 'DELETE' }),

  adminRiders: () => request('/admin/delivery-partners'),
  createRider: (p) => request('/admin/delivery-partners', { method: 'POST', body: JSON.stringify(p) }),
  updateRider: (id, p) => request(`/admin/delivery-partners/${id}`, { method: 'PUT', body: JSON.stringify(p) }),
  deleteRider: (id) => request(`/admin/delivery-partners/${id}`, { method: 'DELETE' }),

  adminCoupons: () => request('/admin/coupons'),
  createCoupon: (p) => request('/admin/coupons', { method: 'POST', body: JSON.stringify(p) }),
  updateCoupon: (id, p) => request(`/admin/coupons/${id}`, { method: 'PUT', body: JSON.stringify(p) }),
  deleteCoupon: (id) => request(`/admin/coupons/${id}`, { method: 'DELETE' }),
};
