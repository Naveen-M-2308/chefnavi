const Order = require('../models/Order');
const Partner = require('../models/DeliveryPartner');
const User = require('../models/User');
const { point, distance, destinationPoint } = require('../models/GeoPoint');
const { pickupPoint } = require('./restaurantPickup');
const { Offer, settings } = require('../models/Dispatch');
const { check, stamp, active } = require('./delivery');

const freshness = 90000;
const manualFreshness = 15 * 60 * 1000;
const recentPosition = rider => !!point(rider.geo) && rider.lastFix >
  new Date(Date.now() - (rider.locationSource === 'manual' ? manualFreshness : freshness));
const ready = {
  status: 'Out for Delivery', deliveryStatus: 'Pending Assignment',
  'deliveryPartner.partnerId': null, 'deliveryPartner.name': { $in: ['', null] },
  'deliveryLocation.type': 'Point', 'pickupLocation.type': 'Point',
  restaurant: { $ne: null }, paymentStatus: { $ne: 'Refunded' },
  $or: [{ paymentMethod: 'COD' }, { paymentStatus: 'Paid' }],
};
const fresh = rider => rider.status === 'Available' && recentPosition(rider);
const metres = config => config.radiusKm * 1000;
const queryGeo = (key, center, config, query) => ({
  $geoNear: {
    key,
    near: { type: 'Point', coordinates: [...center.coordinates] },
    spherical: true,
    distanceField: 'pickupMeters',
    ...(config?.radiusKm > 0 ? { maxDistance: metres(config) } : {}),
    query,
  },
});

async function nearbyRiders(order, config) {
  if (!pickupPoint(order.pickupLocation) || !destinationPoint(order)) return [];
  const candidates = await Partner.aggregate([
    queryGeo('geo', order.pickupLocation, config, {
      status: 'Available', $or: [
        { lastFix: { $gt: new Date(Date.now() - freshness) } },
        { locationSource: 'manual', lastFix: { $gt: new Date(Date.now() - manualFreshness) } },
      ],
    }),
    { $project: { name: 1, user: 1, pickupMeters: 1 } },
  ]);
  const ids = candidates.map(r => r._id);
  const [users, busy] = await Promise.all([
    User.find({ deliveryPartnerId: { $in: ids }, role: 'delivery', isActive: true, partnerApproved: { $ne: false } }).distinct('deliveryPartnerId'),
    Order.find({ 'deliveryPartner.partnerId': { $in: ids }, status: active }).distinct('deliveryPartner.partnerId'),
  ]);
  return candidates.filter(r => users.some(id => id.equals(r._id)) && !busy.some(id => id.equals(r._id)));
}

async function nearbyOrders(partner, config) {
  if (!fresh(partner)) return [];
  const orders = await Order.aggregate([
    queryGeo('pickupLocation', partner.geo, config, ready),
    { $project: { restaurant: 1, orderNumber: 1, paymentMethod: 1, createdAt: 1, dispatchRound: 1,
      pickupMeters: 1, pickupLocation: 1, deliveryLocation: 1 } },
  ]);
  await Order.populate(orders, { path: 'restaurant', select: 'name address city' });
  if (!orders.length) return [];
  const previous = await Offer.find({ rider: partner._id, order: { $in: orders.map(o => o._id) } }).lean();
  const byRound = new Map(previous.map(o => [o.order + ':' + o.round, o]));
  const now = Date.now();
  const result = [];
  for (const order of orders) {
    const destination = destinationPoint(order);
    if (!order.restaurant || !pickupPoint(order.pickupLocation) || !destination) continue;
    const key = { order: order._id, rider: partner._id, round: order.dispatchRound || 0 };
    let offer = byRound.get(order._id + ':' + key.round);
    try {
      if (!offer) offer = await Offer.findOneAndUpdate(key, { $setOnInsert: {
        expiresAt: new Date(now + config.countdown * 1000), payout: config.payout, state: 'sent',
      } }, { upsert: true, returnDocument: 'after', timestamps: false });
    } catch (err) {
      if (err.code !== 11000) throw err;
      offer = await Offer.findOne(key);
    }
    if (!offer || offer.state !== 'sent' || +offer.expiresAt <= now) continue;
    const deliveryMeters = distance(order.pickupLocation, destination);
    const totalMeters = order.pickupMeters + deliveryMeters;
    const { deliveryLocation, ...summary } = order;
    result.push({ ...summary, customerInfo: { city: [deliveryLocation.area, deliveryLocation.city].filter(Boolean).join(', ') },
      deliveryMeters, totalMeters, estimatedMinutes: Math.ceil(totalMeters / 1000 / 22 * 60) + 5,
      payout: offer.payout, expiresAt: offer.expiresAt, offerId: offer._id });
  }
  return result;
}

async function assign(orderId, riderId, manual = false) {
  const [rider, config] = await Promise.all([Partner.findById(riderId), settings()]);
  check(rider && fresh(rider), 'Go online with a fresh GPS reading or confirm your current pin.', 409);
  const owner = await User.exists({ _id: rider.user, role: 'delivery', deliveryPartnerId: rider._id, isActive: true, partnerApproved: { $ne: false } });
  check(owner, 'An approved rider account is required.', 403);
  const [candidate] = await Order.aggregate([queryGeo('pickupLocation', rider.geo, config, {
    ...ready, _id: Order.schema.path('_id').cast(orderId),
  })]);
  check(candidate && pickupPoint(candidate.pickupLocation) && destinationPoint(candidate), 'Order unavailable or outside your pickup radius.', 409);
  const busy = await Order.exists({ 'deliveryPartner.partnerId': riderId, status: active });
  check(!busy, 'Finish the current delivery first.', 409);
  const round = candidate.dispatchRound || 0;
  const offerFilter = { rider: riderId, order: orderId, round, state: 'sent', expiresAt: { $gt: new Date() } };
  const offer = manual ? null : await Offer.findOneAndUpdate(offerFilter, { state: 'accepted' }, { returnDocument: 'after' });
  check(manual || offer, 'Offer expired or declined. Refresh to see current orders.', 409);
  let order;
  try {
    order = await Order.findOneAndUpdate({
      ...ready, _id: orderId, dispatchRound: round ? round : { $in: [0, null] },
      'pickupLocation.coordinates': candidate.pickupLocation.coordinates,
    }, { $set: {
      deliveryPartner: { partnerId: rider._id, name: rider.name, phone: rider.phone },
      activeRider: rider._id, deliveryStatus: 'Order Accepted', payout: offer?.payout ?? config.payout,
    }, $push: { timeline: stamp('RIDER_ASSIGNED') } }, { returnDocument: 'after' });
  } finally {
    if (!order && offer) await Offer.updateOne({ _id: offer._id }, { state: 'expired' });
  }
  check(order, 'Another rider accepted this order.', 409);
  await Partner.updateOne({ _id: rider._id }, { status: 'On Delivery' });
  return order;
}

async function release(id, riderId) {
  const order = await Order.findOneAndUpdate({ _id: id, 'deliveryPartner.partnerId': riderId, status: active,
    deliveryStatus: { $in: ['Pending Assignment', 'Order Accepted', 'Going to Restaurant', 'Reached Restaurant'] } },
  { $set: { deliveryStatus: 'Pending Assignment', deliveryPartner: { partnerId: null, name: '', phone: '' }, travelledMeters: 0 },
    $unset: { activeRider: 1, riderLocation: 1 }, $inc: { dispatchRound: 1 }, $push: { timeline: stamp('RELEASED') } }, { returnDocument: 'after' });
  check(order, 'Cannot release this delivery after pickup.', 409);
  await Partner.updateOne({ _id: riderId }, { status: 'Available' });
  await Offer.updateOne({ rider: riderId, order: id, round: order.dispatchRound },
    { $setOnInsert: { expiresAt: new Date(), state: 'declined' } }, { upsert: true });
  return order;
}

async function stats(partner, orders) {
  const today = new Date(Date.now() + 19800000).toISOString().slice(0, 10);
  const completed = orders.filter(o => o.status === 'Delivered');
  const daily = completed.filter(o => new Date(+(o.completedAt || o.updatedAt) + 19800000).toISOString().startsWith(today));
  const offered = await Offer.countDocuments({ rider: partner._id });
  const accepted = await Offer.countDocuments({ rider: partner._id, state: 'accepted' });
  return {
    assignedCount: orders.filter(o => !['Delivered', 'Cancelled'].includes(o.status)).length,
    completedCount: partner.completedDeliveries || completed.length, todayCount: daily.length,
    earnings: partner.earnings, todayEarnings: daily.reduce((sum, o) => sum + (o.payout || 0), 0),
    distanceKm: completed.reduce((sum, o) => sum + o.travelledMeters, 0) / 1000,
    acceptanceRate: offered ? Math.round(100 * accepted / offered) : null,
  };
}
module.exports = { nearbyOrders, nearbyRiders, assign, release, stats, freshness, recentPosition, fresh, ready };
