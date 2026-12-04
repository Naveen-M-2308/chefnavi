
const ALLOWED_ORIGINS = [
  ...(process.env.CORS_ORIGIN || 'http://localhost:5173,http://127.0.0.1:5173')
    .split(',')
    .map((o) => o.trim()),
  process.env.VERCEL_URL
    ? `https://${process.env.VERCEL_URL}`
    : null,
  process.env.VERCEL_BRANCH_URL
    ? `https://${process.env.VERCEL_BRANCH_URL}`
    : null
].filter(Boolean);
