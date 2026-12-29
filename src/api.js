import axios from 'axios';
import { safeLocalStorage } from './utils/safeStorage';

const http = axios.create({
  timeout: 25000,
  baseURL: '/api',
  withCredentials: true,
  headers: { 'Content-Type': 'application/json', 'X-ChefNavi': '1' },
});

// Retire script-readable access tokens from older versions.
safeLocalStorage.removeItem('chefnavi_token');

let inFlightSession = null;

async function request(method, url, data, params, headers, extraConfig = {}) {
  const maxRetries = method === 'GET' && extraConfig.retry ? 1 : 0;
  let lastErr;
  for (let attempt = 0; attempt <= maxRetries; attempt += 1) {
    try {
      const res = await http.request({
        method,
        url,
        data,
        params,
        headers,
        timeout: extraConfig.timeout || 25000,
      });
      return res.data;
    } catch (err) {
      lastErr = err;
      const status = err.response?.status;
      const isTransient = !status || status >= 502 || err.code === 'ECONNABORTED';
      if (attempt < maxRetries && isTransient) {
        await new Promise((r) => setTimeout(r, 600));
        continue;
      }
      if (status === 401 && !url.startsWith('/auth/') && !url.includes('login') && !url.includes('payment')) {
        window.dispatchEvent(new Event('session-expired'));
      }
      const msg = err.response?.data?.message || err.message || 'Request failed';
      throw Object.assign(new Error(msg), {
        code: err.response?.data?.code,
        status,
        isNetworkError: !err.response,
        isTimeout: err.code === 'ECONNABORTED',
      });
    }
  }
  throw lastErr;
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
  getDishes: (params = {}) => request('GET', '/dishes', undefined, params, undefined, { retry: true }),
  login: (payload) => request('POST', '/auth/login', payload),
  register: (payload) => request('POST', '/auth/register', payload),
  googleLogin: (credential) => request('POST', '/auth/google', { credential }),
  truecallerLogin: (payload) => request('POST', '/auth/truecaller', payload),
  session: () => {
    if (!inFlightSession) {
      inFlightSession = request('GET', '/auth/session', undefined, undefined, undefined, {
        retry: true,
        timeout: 8000,
      }).finally(() => {
        inFlightSession = null;
      });
    }
    return inFlightSession;
  },
  sessions: () => request('GET', '/auth/sessions'),
  logout: all => request('POST', all ? '/auth/logout-all' : '/auth/logout'),
  syncRefund: id => request('POST', '/admin/orders/' + id + '/refund'),
  me: () => request('GET', '/auth/me'),

  // Email OTP Auth
  sendEmailOtp: (email, role = 'customer') => request('POST', '/otp/email/send', { email, role }),
  verifyEmailOtp: (payload) => request('POST', '/otp/email/verify', payload),

  // Customer Orders, Addresses & Reviews
  quote: (payload) => request('POST', '/orders/quote', payload),
  createRazorpayOrder: (payload) => request('POST', '/create-order', payload),
  verifyRazorpayPayment: (payload) => request('POST', '/verify-payment', payload),
  placeOrder: payload => request('POST', '/orders', payload),
  getMyOrders: () => request('GET', '/orders/my'),
  locationRequests: () => request('GET', '/orders/location-requests'),
  clearMyOrders: () => request('DELETE', '/customer/orders'),
  trackOrder: number => request('GET', '/orders/track/' + encodeURIComponent(number), undefined, undefined, guestHeaders(number)),
  confirmDestination: (order, deliveryLocation) => request('PATCH', '/orders/' + order._id + '/destination',
    { deliveryLocation }, undefined, guestHeaders(order.orderNumber)),
  newDeliveryCode: order => request('POST', '/orders/' + order._id + '/otp', {}, undefined, guestHeaders(order.orderNumber)),
  lookup: params => request('POST', '/maps/search', params),
  nearbyPois: bbox => request('POST', '/maps/pois', bbox),
  calculateRoute: (params, orderNumber) => request('POST', '/maps/route', { ...params, orderNumber },
    undefined, orderNumber ? guestHeaders(orderNumber) : {}),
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
  restaurantResubmit: (payload) => request('PUT', '/restaurants/me/resubmit', payload),
  restaurantUploadImage: (file, assetType = 'dish', onProgress) => {
    const form = new FormData();
    form.append('assetType', assetType);
    form.append('image', file);
    return http.post('/restaurants/me/upload', form, {
      headers: { 'Content-Type': 'multipart/form-data' },
      onUploadProgress: (e) => {
        if (e.total && typeof onProgress === 'function') {
          onProgress(Math.round((e.loaded / e.total) * 100));
        }
      },
    }).then((r) => r.data);
  },
  restaurantDeleteImage: (publicId) => request('DELETE', '/restaurants/me/upload', { publicId }),
  restaurantDishes: () => request('GET', '/restaurants/me/dishes'),
  restaurantAddDish: (payload) => request('POST', '/restaurants/me/dishes', payload),
  restaurantUpdateDish: (id, payload) => request('PUT', `/restaurants/me/dishes/${id}`, payload),
  restaurantDeleteDish: (id) => request('DELETE', `/restaurants/me/dishes/${id}`),
  restaurantOrders: () => request('GET', '/restaurants/me/orders'),
  restaurantUpdateOrder: (id, status) => request('PATCH', `/restaurants/me/orders/${id}`, { status }),
  restaurantRefreshPickupOtp: (id) => request('POST', `/restaurants/me/orders/${id}/pickup-otp/refresh`),

  // Delivery Partner Role
  registerDelivery: (payload) => request('POST', '/delivery/register', payload),
  riderLogin: payload => request('POST', '/delivery/login', payload),
  riderStatus: (online, fix = {}) => request('PATCH', '/delivery/me/status', { ...fix, online }),
  riderFix: fix => request('PATCH', '/delivery/me/location', fix),
  decline: id => request('POST', '/delivery/me/orders/' + id + '/decline', {}),
  reportIssue: (id, reason) => request('POST', '/delivery/me/orders/' + id + '/issues', { reason }),
  dispatch: () => request('GET', '/admin/dispatch'),
  configure: data => request('PUT', '/admin/dispatch', data),
  nearbyRiders: id => request('GET', '/admin/orders/' + id + '/nearby'),
  resolve: (id, resolution) => request('POST', '/admin/orders/' + id + '/resolve', { resolution }),
  adjust: (id, amount, reason) => request('POST', '/admin/delivery-partners/' + id + '/adjust', { amount, reason }),
  deliveryDashboard: () => request('GET', '/delivery/me/dashboard'),
  deliveryUpdateProfile: (payload) => request('PUT', '/delivery/me/profile', payload),
  deliveryAcceptOrder: (id) => request('POST', `/delivery/me/orders/${id}/accept`),
  requestDestination: id => request('POST', '/delivery/me/orders/' + id + '/request-destination', {}),
  deliveryRejectOrder: (id, reason) => request('POST', `/delivery/me/orders/${id}/reject`, { reason }),
  deliveryUpdateOrder: (id, deliveryStatus, details = {}) =>
    request('PATCH', `/delivery/me/orders/${id}`, { ...details, deliveryStatus }),

  // Admin Role
  adminDashboard: () => request('GET', '/admin/dashboard'),
  adminPendingPartners: () => request('GET', '/admin/pending-partners'),
  adminApprovePartner: (userId) => request('PATCH', `/admin/partners/${userId}/approve`),
  adminRejectPartner: (userId, reason) => request('DELETE', `/admin/partners/${userId}/reject`, reason ? { reason } : undefined),
  adminDishes: () => request('GET', '/admin/dishes'),
  createDish: (payload) => request('POST', '/dishes', payload),
  updateDish: (id, payload) => request('PUT', `/dishes/${id}`, payload),
  deleteDish: (id) => request('DELETE', `/dishes/${id}`),
  adminOrders: (params = {}) => request('GET', '/admin/orders', undefined, params),
  adminUpdateOrder: (id, payload) => request('PATCH', `/admin/orders/${id}`, payload),
  exportOrdersExcel: () => downloadFile('/admin/orders/export/excel', 'chefnavi-orders.csv'),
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

function guestHeaders(number) {
  const token = safeLocalStorage.getItem('order-' + number.toUpperCase());
  return token ? { 'X-Order-Token': token } : {};
}
