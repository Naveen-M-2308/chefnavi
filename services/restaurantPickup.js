const { point, latLng } = require('../models/GeoPoint');
const { isWithinTamilNadu } = require('./restaurantValidation');
const Order = require('../models/Order');

// Keep the indexed point and the legacy profile fields interchangeable.
function pickupPoint(input) {
  const geo = point(input);
  return geo && isWithinTamilNadu(latLng(geo)) ? geo : null;
}

function pickupFor(restaurant) {
  const geo = pickupPoint(restaurant?.geo) || pickupPoint(restaurant?.pickupLocation);
  if (!geo) return null;
  const formattedAddress = restaurant.pickupLocation?.formattedAddress ||
    [restaurant.address, restaurant.city].filter(Boolean).join(', ');
  return { ...geo, formattedAddress };
}

function openForDelivery(restaurant) {
  return !!restaurant?.isOpen && restaurant.isApproved !== false &&
    (!restaurant.applicationStatus || restaurant.applicationStatus === 'approved');
}

function deliveryAvailable(restaurant) {
  return openForDelivery(restaurant) && !!pickupFor(restaurant);
}

function restaurantView(restaurant) {
  if (!restaurant) return null;
  const pickup = pickupFor(restaurant);
  return {
    ...restaurant.toObject(),
    pickupLocation: pickup ? { ...latLng(pickup), formattedAddress: pickup.formattedAddress } : null,
    deliveryAvailable: openForDelivery(restaurant) && !!pickup,
  };
}

// Query updates do not run the Restaurant document's pre-validation hook.
// Always write both representations together and reject conflicting input.
function pickupChanges(body) {
  const hasPin = Object.hasOwn(body, 'pickupLocation');
  const hasGeo = Object.hasOwn(body, 'geo');
  if (!hasPin && !hasGeo) return {};
  const pin = hasPin ? body.pickupLocation : body.geo;
  if (pin === null && body.geo == null) return { pickupLocation: null, geo: null };
  const geo = pickupPoint(pin);
  const indexed = hasGeo && pickupPoint(body.geo);
  if (!geo || (hasGeo && (!indexed || indexed.coordinates.some((v, i) => v !== geo.coordinates[i])))) {
    throw Object.assign(new Error('Choose a valid pickup entrance within Tamil Nadu.'), { status: 400 });
  }
  const address = pin.formattedAddress ?? '';
  if (typeof address !== 'string' || address.length > 500) {
    throw Object.assign(new Error('Check the pickup address (up to 500 characters).'), { status: 400 });
  }
  return { geo, pickupLocation: { ...latLng(geo), formattedAddress: address.trim() } };
}

async function fillMissingPickups(restaurant) {
  const pickup = pickupFor(restaurant);
  if (!pickup) return;
  await Order.updateMany({
    restaurant: restaurant._id, status: { $in: ['Placed', 'Preparing', 'Out for Delivery'] },
    pickupLocation: null,
  }, { $set: { pickupLocation: pickup } });
}

module.exports = { pickupPoint, pickupFor, openForDelivery, deliveryAvailable, restaurantView, pickupChanges, fillMissingPickups };
