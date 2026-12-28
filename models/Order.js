const mongoose = require('mongoose');
const { pointSchema } = require('./GeoPoint');

const orderItemSchema = new mongoose.Schema(
  {
    dish: { type: mongoose.Schema.Types.ObjectId, ref: 'Dish', required: true },
    name: { type: String, required: true },
    price: { type: Number, required: true },
    quantity: { type: Number, required: true, min: 1 },
    image: { type: String, default: '' },
  },
  { _id: false }
);

const orderSchema = new mongoose.Schema(
  {
    orderNumber: { type: String, required: true, unique: true },
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    customerInfo: {
      name: { type: String, required: true, trim: true },
      phone: { type: String, required: true, trim: true },
      address: { type: String, required: true, trim: true },
      city: { type: String, default: '', trim: true },
      notes: { type: String, default: '' },
    },
    items: { type: [orderItemSchema], required: true },
    promoCode: { type: String, default: '' },
    discount: { type: Number, default: 0 },
    subtotal: { type: Number, required: true },
    deliveryFee: { type: Number, required: true },
    tax: { type: Number, required: true },
    total: { type: Number, required: true },
    paymentMethod: {
      type: String,
      enum: ['COD', 'Card', 'UPI'],
      default: 'UPI',
    },
    paymentStatus: {
      type: String,
      enum: ['Paid', 'Pending', 'Refund Pending', 'Refund Failed', 'Refunded'],
      default: 'Pending',
    },
    deliveryPartner: {
      partnerId: { type: mongoose.Schema.Types.ObjectId, ref: 'DeliveryPartner', default: null },
      name: { type: String, default: '' },
      phone: { type: String, default: '' },
    },
    riderLocation: {
      heading: Number, speedKmh: Number, accuracy: Number,
      lat: { type: Number, default: null },
      lng: { type: Number, default: null },
      updatedAt: { type: Date, default: null },
    },
    restaurant: { type: mongoose.Schema.Types.ObjectId, ref: 'Restaurant', default: null },
    pickupLocation: pointSchema({ formattedAddress: String }),
    deliveryLocation: pointSchema({
      latitude: Number,
      longitude: Number,
      formattedAddress: String,
      houseNumber: String,
      floorNumber: String,
      districtState: String,
      street: String,
      village: String,
      taluk: String,
      district: String,
      state: String,
      area: String,
      landmark: String,
      city: String,
      postalCode: String,
      deliveryInstructions: String,
      selectionMethod: String,
      confirmedAt: Date,
      source: String,
    }),
    locationRequestedAt: Date,
    guestHash: { type: String, select: false },
    paymentId: { type: String, select: false },
    checkoutKey: { type: String, select: false, unique: true, sparse: true },
    checkoutDigest: { type: String, select: false },
    gatewayOrder: { type: String, select: false, unique: true, sparse: true },
    refundId: { type: String, select: false },
    refundRequestedAt: Date,
    historyHidden: Boolean,
    dispatchRound: { type: Number, default: 0 },
    activeRider: mongoose.Schema.Types.ObjectId,
    payout: Number,
    travelledMeters: { type: Number, default: 0 },
    completedAt: Date,
    timeline: [{ _id: false, stage: String, at: Date }],
    issues: [{ reason: String, at: Date, resolvedAt: Date, resolution: String }],
    otpNonce: { type: String, select: false },
    otpExpiresAt: Date,
    otpAttempts: { type: Number, default: 0 },
    pickupAttempts: { type: Number, default: 0 },
    otpVerifiedAt: Date,
    customerLocation: {
      lat: { type: Number, default: null },
      lng: { type: Number, default: null },
    },
    deliveryStatus: {
      type: String,
      enum: [
        'Pending Assignment',
        'Order Accepted',
        'Going to Restaurant',
        'Reached Restaurant',
        'Order Picked Up',
        'On the Way',
        'Arrived at Customer',
        'OTP Verified',
        'Delivered',
        'Rejected',
      ],
      default: 'Pending Assignment',
    },
    status: {
      type: String,
      enum: ['Placed', 'Preparing', 'Out for Delivery', 'Delivered', 'Cancelled'],
      default: 'Placed',
    },
    deliveryOtp: {
      type: String,
      select: false,
      default: '',
    },
    pickupOtp: {
      type: String,
      default: '',
    },
  },
  { timestamps: true }
);

orderSchema.index({ pickupLocation: '2dsphere', status: 1, 'deliveryPartner.partnerId': 1 });
orderSchema.index({ deliveryLocation: '2dsphere' });
orderSchema.index({ activeRider: 1 }, { unique: true, partialFilterExpression: { activeRider: { $type: 'objectId' } } });
orderSchema.index({ paymentId: 1 }, { unique: true, sparse: true });
orderSchema.index({ 'deliveryPartner.partnerId': 1, status: 1, completedAt: -1 });
module.exports = mongoose.model('Order', orderSchema);
