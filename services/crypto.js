const crypto = require('crypto');
const bcrypt = require('bcryptjs');

const BCRYPT_ROUNDS = 12;
const MAX_BCRYPT_BYTES = 72;
const ENC_PREFIX = 'enc:v';

// Ephemeral fallback ONLY for local/test environments when env vars are not provided.
// Production must configure DATA_ENCRYPTION_KEY and DATA_LOOKUP_HMAC_KEY.
const EPHEMERAL_KEY = crypto.randomBytes(32);
const EPHEMERAL_HMAC = crypto.randomBytes(32);

function parseKey(raw, fallback) {
  if (!raw) return fallback;
  const trimmed = String(raw).trim();
  if (/^[0-9a-fA-F]{64}$/.test(trimmed)) return Buffer.from(trimmed, 'hex');
  const b64 = Buffer.from(trimmed, 'base64');
  if (b64.length === 32) return b64;
  return crypto.createHash('sha256').update(trimmed).digest();
}

function getKeyVersion() {
  const v = Number.parseInt(process.env.DATA_ENCRYPTION_KEY_VERSION || '1', 10);
  return Number.isFinite(v) && v > 0 ? v : 1;
}

function getEncryptionKey() {
  return parseKey(process.env.DATA_ENCRYPTION_KEY, EPHEMERAL_KEY);
}

function getLookupHmacKey() {
  return parseKey(process.env.DATA_LOOKUP_HMAC_KEY, EPHEMERAL_HMAC);
}

function isEncrypted(value) {
  return typeof value === 'string' && /^enc:v\d+:[A-Za-z0-9+/=]+:[A-Za-z0-9+/=]+:[A-Za-z0-9+/=]*$/.test(value);
}

function encryptField(plaintext) {
  if (plaintext === null || plaintext === undefined) return '';
  const str = String(plaintext);
  if (!str) return '';
  if (isEncrypted(str)) return str;
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', getEncryptionKey(), iv);
  const ct = Buffer.concat([cipher.update(str, 'utf8'), cipher.final()]);
  const tag = cipher.getAuthTag();
  return `${ENC_PREFIX}${getKeyVersion()}:${iv.toString('base64')}:${tag.toString('base64')}:${ct.toString('base64')}`;
}

function decryptField(value) {
  if (typeof value !== 'string' || !value) return value || '';
  if (!isEncrypted(value)) return value;
  const parts = value.split(':');
  if (parts.length !== 5) throw new Error('Invalid encrypted field format.');
  const iv = Buffer.from(parts[2], 'base64');
  const tag = Buffer.from(parts[3], 'base64');
  const ct = Buffer.from(parts[4], 'base64');
  if (iv.length !== 12 || tag.length !== 16) throw new Error('Invalid encrypted field parameters.');
  const decipher = crypto.createDecipheriv('aes-256-gcm', getEncryptionKey(), iv);
  decipher.setAuthTag(tag);
  return Buffer.concat([decipher.update(ct), decipher.final()]).toString('utf8');
}

function normalizeEmail(email) {
  return String(email || '').trim().toLowerCase();
}

function normalizePhone(phone) {
  const digits = String(phone || '').replace(/\D/g, '');
  if (!digits) return '';
  if (digits.length === 10) return `+91${digits}`;
  if (digits.length === 12 && digits.startsWith('91')) return `+${digits}`;
  return `+${digits}`;
}

function blindIndex(value, namespace = 'generic') {
  const norm = namespace === 'email'
    ? normalizeEmail(value)
    : namespace === 'phone'
      ? normalizePhone(value)
      : String(value || '').trim().toLowerCase();
  if (!norm) return '';
  return crypto.createHmac('sha256', getLookupHmacKey()).update(`${namespace}:${norm}`).digest('hex');
}

function hmacDigest(value, purpose = 'token') {
  const secret = process.env.DELIVERY_OTP_SECRET || process.env.JWT_SECRET || getLookupHmacKey();
  return crypto.createHmac('sha256', secret).update(`${purpose}:${String(value || '')}`).digest('hex');
}

function isBcryptHash(value) {
  return typeof value === 'string' && /^\$2[aby]\$\d{2}\$[./A-Za-z0-9]{53}$/.test(value);
}

async function hashPassword(plainPassword) {
  if (typeof plainPassword !== 'string' || !plainPassword) {
    throw new Error('Password is required.');
  }
  if (isBcryptHash(plainPassword)) {
    throw new Error('Refusing to double-hash an existing bcrypt digest.');
  }
  if (Buffer.byteLength(plainPassword, 'utf8') > MAX_BCRYPT_BYTES) {
    throw new Error(`Password must not exceed ${MAX_BCRYPT_BYTES} bytes.`);
  }
  const salt = await bcrypt.genSalt(BCRYPT_ROUNDS);
  return bcrypt.hash(plainPassword, salt);
}

async function verifyPassword(plainPassword, passwordHash) {
  if (typeof plainPassword !== 'string' || !plainPassword || !isBcryptHash(passwordHash)) {
    return false;
  }
  if (Buffer.byteLength(plainPassword, 'utf8') > MAX_BCRYPT_BYTES) {
    return false;
  }
  return bcrypt.compare(plainPassword, passwordHash);
}

function maskEmail(email) {
  const clean = normalizeEmail(decryptField(email));
  const [local, domain] = clean.split('@');
  if (!local || !domain) return '';
  const visible = local.slice(0, Math.min(2, local.length));
  return `${visible}${'*'.repeat(Math.max(2, local.length - visible.length))}@${domain}`;
}

function maskPhone(phone) {
  const clean = String(decryptField(phone) || '').trim();
  if (!clean) return '';
  const digits = clean.replace(/\D/g, '');
  if (digits.length < 4) return '****';
  return `${'*'.repeat(Math.max(4, digits.length - 4))}${digits.slice(-4)}`;
}

function maskName(name) {
  const clean = String(decryptField(name) || '').trim();
  if (!clean) return '';
  return clean.split(/\s+/).map(part => part[0] + '*'.repeat(Math.max(1, part.length - 1))).join(' ');
}

module.exports = {
  BCRYPT_ROUNDS,
  MAX_BCRYPT_BYTES,
  isEncrypted,
  encryptField,
  decryptField,
  normalizeEmail,
  normalizePhone,
  blindIndex,
  hmacDigest,
  isBcryptHash,
  hashPassword,
  verifyPassword,
  maskEmail,
  maskPhone,
  maskName,
};
