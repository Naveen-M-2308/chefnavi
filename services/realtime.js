const { Server } = require('socket.io');
const { authenticate, readCookie } = require('../middleware/auth');
const { settings, Offer } = require('../models/Dispatch');
const { nearbyRiders } = require('./dispatch');

let io;
function attach(server, origins) {
  io = new Server(server, { cors: { origin: origins, credentials: true },
    // The private rehearsal server enforces its dynamic origin and ride cookie in io.engine.use.
    allowRequest: (req, cb) => cb(null, !req.headers.origin || origins === true || origins.some(origin =>
      typeof origin === 'string' ? origin === req.headers.origin : origin.test(req.headers.origin))), maxHttpBufferSize: 16384 });
  io.use(async (socket, next) => {
    try {
      const token = socket.handshake.auth.token || readCookie(socket.handshake.headers, 'cn_session');
      const user = await authenticate(token);
      socket.data.claims = require('jsonwebtoken').decode(token);
      if (!user) return next(new Error('Unauthorized'));
      socket.data.user = user;
      next();
    } catch { next(new Error('Unauthorized')); }
  });
  io.on('connection', socket => {
    const user = socket.data.user;
    socket.join('user:' + user.id);
    if (user.role === 'restaurant' && user.restaurantId) socket.join('restaurant:' + user.restaurantId);
    if (user.role === 'delivery' && user.deliveryPartnerId) socket.join('rider:' + user.deliveryPartnerId);
    if (user.role === 'admin') socket.join('admins');
    const expires = socket.data.claims.exp;
    if (socket.data.claims.sid) socket.join('session:' + socket.data.claims.sid);
    const timer = setTimeout(() => socket.disconnect(true), Math.max(0, expires * 1000 - Date.now()));
    socket.once('disconnect', () => clearTimeout(timer));
  });
  return io;
}

// Invalidation only. Clients retrieve private data through the authorized API.
function changed(order, kind = 'order', previousRider) {
  if (!io) return;
  const rooms = ['admins'];
  if (order?.user) rooms.push('user:' + order.user);
  if (order?.restaurant && (kind !== 'gps' || ['Order Accepted', 'Going to Restaurant', 'Reached Restaurant'].includes(order.deliveryStatus))) rooms.push('restaurant:' + (order.restaurant._id || order.restaurant));
  const rider = previousRider || order?.deliveryPartner?.partnerId;
  if (rider && kind !== 'gps') rooms.push('rider:' + rider);
  io.to(rooms).emit('delivery', { kind });
  if (order?.deliveryStatus === 'Order Accepted' && rider && kind === 'order') {
    // Refresh only the other riders who could still be viewing this offer.
    Offer.distinct('rider', { order: order._id, round: order.dispatchRound || 0,
      rider: { $ne: rider }, expiresAt: { $gt: new Date() } })
      .then(ids => ids.forEach(refreshRider))
      .catch(() => console.warn('Offer withdrawal deferred to polling.'));
  }
  if (order?.status === 'Out for Delivery' && !order.deliveryPartner?.partnerId && kind !== 'gps') {
    settings().then(config => nearbyRiders(order, config)).then(riders => {
      for (const r of riders) io?.to('rider:' + r._id).emit('delivery', { kind: 'offer' });
    }).catch(() => console.warn('Nearby refresh deferred to polling.'));
  }
}
function refreshRider(id) { io?.to('rider:' + id).emit('delivery', { kind: 'refresh' }); }
module.exports = { connectionCount: () => io?.engine.clientsCount || 0, disconnect: room => io?.in(room).disconnectSockets(true), attach, changed, refreshRider };
