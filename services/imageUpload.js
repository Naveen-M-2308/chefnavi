const crypto = require('node:crypto');

const MAX_IMAGE_BYTES = 5 * 1024 * 1024; // 5 MB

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

function parseMultipartSingleImage(bodyBuf, contentType) {
  if (!Buffer.isBuffer(bodyBuf) || !contentType) return null;
  const match = String(contentType).match(/boundary=(?:"([^"]+)"|([^;\s]+))/i);
  if (!match) return null;
  const boundary = match[1] || match[2];
  const delim = Buffer.from(`--${boundary}`);
  const parts = [];
  let start = bodyBuf.indexOf(delim);
  while (start !== -1) {
    const next = bodyBuf.indexOf(delim, start + delim.length);
    if (next === -1) break;
    let slice = bodyBuf.subarray(start + delim.length, next);
    if (slice.subarray(0, 2).equals(Buffer.from('\r\n'))) slice = slice.subarray(2);
    if (slice.subarray(slice.length - 2).equals(Buffer.from('\r\n'))) slice = slice.subarray(0, slice.length - 2);
    const headerEnd = slice.indexOf(Buffer.from('\r\n\r\n'));
    if (headerEnd !== -1) {
      const headers = slice.subarray(0, headerEnd).toString('utf8');
      const data = slice.subarray(headerEnd + 4);
      const nameMatch = headers.match(/name="([^"]+)"/i);
      const fileMatch = headers.match(/filename="([^"]*)"/i);
      parts.push({ name: nameMatch?.[1] || '', filename: fileMatch?.[1] || '', data });
    }
    start = next;
  }
  const filePart = parts.find((p) => p.name === 'image' && p.data.length > 0);
  const assetType = (parts.find((p) => p.name === 'assetType')?.data.toString('utf8') || 'dish').trim();
  return filePart ? { file: filePart, assetType } : null;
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
    const err = new Error('Image upload storage is not configured. Add CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY, and CLOUDINARY_API_SECRET.');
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
  parseMultipartSingleImage,
  uploadImageBuffer,
  destroyImageAsset,
};
