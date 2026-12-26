function normalizeIndianPhone(raw) {
  if (typeof raw !== 'string' && typeof raw !== 'number') return null;
  const digits = String(raw).replace(/[\s\-().+]/g, '');
  let ten = null;
  if (/^[6-9]\d{9}$/.test(digits)) ten = digits;
  else if (/^91[6-9]\d{9}$/.test(digits)) ten = digits.slice(2);
  else if (/^0[6-9]\d{9}$/.test(digits)) ten = digits.slice(1);
  return ten ? `+91${ten}` : null;
}

function validateTamilNaduPinCode(raw) {
  if (typeof raw !== 'string' && typeof raw !== 'number') return null;
  const pin = String(raw).trim();
  return /^6\d{5}$/.test(pin) ? pin : null;
}

function isWithinTamilNadu(loc) {
  if (!loc || typeof loc.lat !== 'number' || typeof loc.lng !== 'number') return false;
  return loc.lat >= 8.0 && loc.lat <= 13.65 && loc.lng >= 76.2 && loc.lng <= 80.4;
}

module.exports = { normalizeIndianPhone, validateTamilNaduPinCode, isWithinTamilNadu };
