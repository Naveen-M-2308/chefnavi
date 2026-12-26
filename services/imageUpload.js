const crypto = require('node:crypto');
const multer = require('multer');

const MAX_IMAGE_BYTES = 5 * 1024 * 1024; // 5 MB
const ALLOWED_MIMES = new Set(['image/jpeg', 'image/png', 'image/webp']);

function detectImageType(buf) {
  if (!Buffer.isBuffer(buf) || buf.length < 12) return null;
  if (buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) {
    return { ext: 'jpg', mime: 'image/jpeg' };
  }
  if (buf.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) {
    return { ext: 'png', mime: 'image/png' };
  }
  if (buf.subarray(0, 4).toString('ascii') === 'RIFF' && buf.subarray(8, 12).toString('ascii') === 'WEBP') {
    return { ext: 'webp', mime: 'image/webp' };
  }
  return null;
}

const multerUpload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: MAX_IMAGE_BYTES, files: 1 },
  fileFilter: (_req, file, cb) => {
    if (!ALLOWED_MIMES.has(file.mimetype)) {
      const err = new Error('Unsupported or invalid image format. Upload JPEG, PNG, or WebP.');
      err.status = 400;
      return cb(err);
    }
    cb(null, true);
  },
});

function uploadSingleImageMiddleware(req, res, next) {
  multerUpload.single('image')(req, res, (err) => {
    if (err) {
      if (err instanceof multer.MulterError && err.code === 'LIMIT_FILE_SIZE') {
        return res.status(413).json({ message: 'Image must be 5 MB or smaller.' });
      }
      return res.status(err.status || 400).json({ message: err.message || 'Invalid image upload.' });
    }
    next();
  });
}

function cloudinaryConfig() {
  const cloudName = String(process.env.CLOUDINARY_CLOUD_NAME || '').trim();
  const apiKey = String(process.env.CLOUDINARY_API_KEY || '').trim();
  const apiSecret = String(process.env.CLOUDINARY_API_SECRET || '').trim();
  return cloudName && apiKey && apiSecret ? { cloudName, apiKey, apiSecret } : null;
}

function signCloudinary(params, apiSecret) {
  const base = Object.keys(params)
    .sort()
    .map((k) => `${k}=${params[k]}`)
    .join('&');
  return crypto.createHash('sha1').update(base + apiSecret).digest('hex');
}

async function uploadImageBuffer(buffer, mime, folder) {
  const cfg = cloudinaryConfig();
  if (!cfg) {
    const err = new Error('Permanent image storage is not configured.');
    err.status = 503;
    throw err;
  }
  const timestamp = Math.floor(Date.now() / 1000);
  const signature = signCloudinary({ folder, timestamp }, cfg.apiSecret);
  const form = new FormData();
  form.append('file', new Blob([buffer], { type: mime }), `upload.${mime.split('/')[1]}`);
  form.append('folder', folder);
  form.append('timestamp', String(timestamp));
  form.append('api_key', cfg.apiKey);
  form.append('signature', signature);

  const res = await fetch(`https://api.cloudinary.com/v1_1/${cfg.cloudName}/image/upload`, {
    method: 'POST',
    body: form,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok || !data.secure_url) {
    const err = new Error(data.error?.message || 'Cloud image upload failed.');
    err.status = 502;
    throw err;
  }
  return { url: data.secure_url, publicId: data.public_id };
}

async function destroyImageAsset(publicId) {
  const cfg = cloudinaryConfig();
  if (!cfg || !publicId || !String(publicId).startsWith('chefnavi/restaurants/')) return false;
  const timestamp = Math.floor(Date.now() / 1000);
  const signature = signCloudinary({ public_id: publicId, timestamp }, cfg.apiSecret);
  const form = new FormData();
  form.append('public_id', publicId);
  form.append('timestamp', String(timestamp));
  form.append('api_key', cfg.apiKey);
  form.append('signature', signature);
  const res = await fetch(`https://api.cloudinary.com/v1_1/${cfg.cloudName}/image/destroy`, {
    method: 'POST',
    body: form,
  });
  return res.ok;
}

module.exports = {
  MAX_IMAGE_BYTES,
  detectImageType,
  uploadSingleImageMiddleware,
  uploadImageBuffer,
  destroyImageAsset,
};
