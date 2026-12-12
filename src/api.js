import axios from 'axios';

const http = axios.create({
  baseURL: '/api',
  headers: { 'Content-Type': 'application/json' },
});

http.interceptors.request.use((config) => {
  const token = localStorage.getItem('chefnavi_token');
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

async function request(method, url, data, params) {
  try {
    const res = await http.request({ method, url, data, params });
    return res.data;
  } catch (err) {
    const msg = err.response?.data?.message || err.message || 'Request failed';
    throw new Error(msg);
  }
}

async function downloadFile(path, filename) {
  const res = await http.get(path, { responseType: 'blob' });
  const url = URL.createObjectURL(res.data);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

export const api = {
  // Public & Auth
  getDishes: (params = {}) => request('GET', '/dishes', undefined, params),
  login: (payload) => request('POST', '/auth/login', payload),
  register: (payload) => request('POST', '/auth/register', payload),
  googleLogin: (credential) => request('POST', '/auth/google', { credential }),
  truecallerLogin: (payload) => request('POST', '/auth/truecaller', payload),
  me: () => request('GET', '/auth/me'),

  // Email OTP Auth
  sendEmailOtp: (email, role = 'customer') => request('POST', '/otp/email/send', { email, role }),
  verifyEmailOtp: (payload) => request('POST', '/otp/email/verify', payload),

  // Customer Orders, Addresses & Reviews
  createRazorpayOrder: (payload) => request('POST', '/create-order', payload),
  verifyRazorpayPayment: (payload) => request('POST', '/verify-payment', payload),
  placeOrder: (payload) => request('POST', '/orders', payload),
  getMyOrders: () => request('GET', '/orders/my'),
  clearMyOrders: () => request('DELETE', '/customer/orders'),
  trackOrder: (orderNumber) => request('GET', `/orders/track/${encodeURIComponent(orderNumber)}`),
  cancelMyOrder: (id) => request('PATCH', `/customer/orders/${id}/cancel`),
  updateProfile: (payload) => request('PUT', '/customer/profile', payload),
  getAddresses: () => request('GET', '/customer/addresses'),
  addAddress: (payload) => request('POST', '/customer/addresses', payload),
  deleteAddress: (id) => request('DELETE', `/customer/addresses/${id}`),
  submitReview: (payload) => request('POST', '/customer/reviews', payload),

  // Public Restaurants
  getRestaurants: () => request('GET', '/restaurants'),
  getRestaurantById: (id) => request('GET', `/restaurants/${id}`),

  // Restaurant Role
  registerRestaurant: (payload) => request('POST', '/restaurants/register', payload),
  restaurantDashboard: () => request('GET', '/restaurants/me/dashboard'),
  restaurantUpdateProfile: (payload) => request('PUT', '/restaurants/me/profile', payload),
  restaurantDishes: () => request('GET', '/restaurants/me/dishes'),
  restaurantAddDish: (payload) => request('POST', '/restaurants/me/dishes', payload),
  restaurantUpdateDish: (id, payload) => request('PUT', `/restaurants/me/dishes/${id}`, payload),
  restaurantDeleteDish: (id) => request('DELETE', `/restaurants/me/dishes/${id}`),
  restaurantOrders: () => request('GET', '/restaurants/me/orders'),
  restaurantUpdateOrder: (id, status) => request('PATCH', `/restaurants/me/orders/${id}`, { status }),

  // Delivery Partner Role
  registerDelivery: (payload) => request('POST', '/delivery/register', payload),
  deliveryDashboard: () => request('GET', '/delivery/me/dashboard'),
  deliveryUpdateProfile: (payload) => request('PUT', '/delivery/me/profile', payload),
  deliveryAcceptOrder: (id) => request('POST', `/delivery/me/orders/${id}/accept`),
  deliveryRejectOrder: (id, reason) => request('POST', `/delivery/me/orders/${id}/reject`, { reason }),
  deliveryUpdateLocation: (id, lat, lng) =>
    request('PATCH', `/delivery/me/orders/${id}/location`, { lat, lng }),
  deliveryUpdateOrder: (id, deliveryStatus, deliveryOtp) =>
    request('PATCH', `/delivery/me/orders/${id}`, { deliveryStatus, deliveryOtp }),

  // Admin Role
  adminDashboard: () => request('GET', '/admin/dashboard'),
  adminDishes: () => request('GET', '/admin/dishes'),
  createDish: (payload) => request('POST', '/dishes', payload),
  updateDish: (id, payload) => request('PUT', `/dishes/${id}`, payload),
  deleteDish: (id) => request('DELETE', `/dishes/${id}`),
  adminOrders: (params = {}) => request('GET', '/admin/orders', undefined, params),
  adminUpdateOrder: (id, payload) => request('PATCH', `/admin/orders/${id}`, payload),
  exportOrdersExcel: () => downloadFile('/admin/orders/export/excel', 'chefnavi-orders.xlsx'),
  exportOrdersPdf: () => downloadFile('/admin/orders/export/pdf', 'chefnavi-orders-report.pdf'),
  adminPayments: () => request('GET', '/admin/payments'),
  adminCustomers: () => request('GET', '/admin/customers'),
  adminToggleCustomer: (id, isActive) => request('PATCH', `/admin/customers/${id}`, { isActive }),
  adminRestaurants: () => request('GET', '/admin/restaurants'),
  createRestaurant: (p) => request('POST', '/admin/restaurants', p),
  updateRestaurant: (id, p) => request('PUT', `/admin/restaurants/${id}`, p),
  deleteRestaurant: (id) => request('DELETE', `/admin/restaurants/${id}`),
  adminCategories: () => request('GET', '/admin/categories'),
  createCategory: (p) => request('POST', '/admin/categories', p),
  updateCategory: (id, p) => request('PUT', `/admin/categories/${id}`, p),
  deleteCategory: (id) => request('DELETE', `/admin/categories/${id}`),
  adminRiders: () => request('GET', '/admin/delivery-partners'),
  createRider: (p) => request('POST', '/admin/delivery-partners', p),
  updateRider: (id, p) => request('PUT', `/admin/delivery-partners/${id}`, p),
  deleteRider: (id) => request('DELETE', `/admin/delivery-partners/${id}`),
  adminCoupons: () => request('GET', '/admin/coupons'),
  createCoupon: (p) => request('POST', '/admin/coupons', p),
  updateCoupon: (id, p) => request('PUT', `/admin/coupons/${id}`, p),
  deleteCoupon: (id) => request('DELETE', `/admin/coupons/${id}`),
};
