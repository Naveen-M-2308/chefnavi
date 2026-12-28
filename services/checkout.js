const Dish = require('../models/Dish');
const Coupon = require('../models/Coupon');
const Restaurant = require('../models/Restaurant');
const { distance } = require('../models/GeoPoint');
const { pickupFor, openForDelivery } = require('./restaurantPickup');
const { check, addressSnapshot } = require('./delivery');

// The cart, payment request and final order must agree on the same total.
async function checkout(payload, quote = false) {
  const deliveryLocation = quote && !payload.deliveryLocation ? null : addressSnapshot(payload.deliveryLocation);
  const { items, customerInfo, paymentMethod, promoCode } = payload;
  check(Array.isArray(items) && items.length && items.length <= 100 && items.every(i => i && Number.isSafeInteger(i.quantity) && i.quantity > 0 && i.quantity <= 100), 'Check cart quantities.');
  if (!quote) check(typeof customerInfo?.name === 'string' && typeof customerInfo.phone === 'string' && customerInfo.name.trim() && customerInfo.phone.trim(), 'Name and phone required.');
  const dishIds = items.map((i) => i.dishId || i.dish);
  check(dishIds.every(id => typeof id === 'string' && /^[a-f0-9]{24}$/i.test(id)), 'Invalid dish.');
  const dbDishes = await Dish.find({ _id: { $in: dishIds } });
  const dishMap = new Map(dbDishes.map((d) => [String(d._id), d]));
  if (dishMap.size !== new Set(dishIds.map(String)).size) {
    check(false, 'An item in your cart is no longer available. Please clear your cart and add items again.');
  }

  const orderItems = [];
  let subtotal = 0;
  const restaurantIds = new Set(
    dbDishes.map((dish) => dish.restaurant).filter(Boolean).map((id) => String(id))
  );
  if (restaurantIds.size !== 1 || dbDishes.some(d => !d.restaurant)) {
    check(false, 'Please place separate orders for different restaurants.');
  }

  for (const item of items) {
    const id = String(item.dishId || item.dish);
    const dish = dishMap.get(id);
    if (!dish || !dish.inStock) {
      check(false, 'An item in your cart is no longer available.');
    }
    const qty = Math.max(1, Number(item.quantity) || 1);
    subtotal += dish.price * qty;
    orderItems.push({
      dish: dish._id,
      name: dish.name,
      price: dish.price,
      quantity: qty,
      image: dish.image,
    });
  }

  const normalizedPromo = String(promoCode || '').trim().toUpperCase();
  let discountRate = 0;
  let maxDiscount = 500;
  if (normalizedPromo) {
    const coupon = await Coupon.findOne({ code: normalizedPromo, isActive: true });
    if (coupon && (!coupon.expiresAt || coupon.expiresAt > new Date()) && subtotal >= (coupon.minOrderAmount || 0)) {
      discountRate = coupon.discountPercent / 100;
      maxDiscount = coupon.maxDiscount || 500;
    }
  }
  check(!normalizedPromo || discountRate > 0, 'This promo code is not valid for the current cart.');
  const discount = Math.min(maxDiscount, Math.round(subtotal * discountRate));
  const discountedSubtotal = Math.max(0, subtotal - discount);
  const deliveryFee = discountedSubtotal >= 499 ? 0 : 40;
  const tax = Math.round(discountedSubtotal * 0.05);
  const total = discountedSubtotal + deliveryFee + tax;
  if (!quote) check(['COD','Card','UPI'].includes(paymentMethod), 'Invalid payment method.');
  const resolvedMethod = ['COD', 'Card', 'UPI'].includes(paymentMethod) ? paymentMethod : 'UPI';

  const [restaurantId] = restaurantIds;
  const restaurant = await Restaurant.findById(restaurantId);
  check(openForDelivery(restaurant), 'Restaurant unavailable.', 409);
  const pickupLocation = pickupFor(restaurant);
  if (!pickupLocation) {
    throw Object.assign(new Error(`${restaurant.name} is unavailable for delivery until the kitchen confirms its pickup entrance.`),
      { status: 409, code: 'PICKUP_UNAVAILABLE' });
  }
  const deliveryMeters = deliveryLocation ? Math.round(distance(pickupLocation, deliveryLocation)) : null;
  return { deliveryLocation, customerInfo, orderItems, subtotal, normalizedPromo, discount,
    deliveryFee, tax, total, resolvedMethod, pickupLocation, deliveryMeters, restaurantId };
}

module.exports = checkout;
