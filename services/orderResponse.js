const { safeOrder } = require('./delivery');
const { guestProof, identify } = require('./payments');
const { cookieOptions } = require('../middleware/auth');

module.exports = function orderResponse(req, res, order) {
  let guestToken;
  if (!order.user) {
    const proof = guestProof(identify(req).key);
    if (req.get('X-ChefNavi') || req.get('Origin')) {
      res.cookie('cn_guest_' + order.orderNumber, proof, { ...cookieOptions(req), path: '/api', maxAge: 7 * 86400000 });
    } else guestToken = proof;
  }
  res.status(201).json({ order: safeOrder(order, true), guestToken });
};
