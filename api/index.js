const { app, ensureReady } = require('../server');

module.exports = async (req, res) => {
  try {
    if (req.url === '/api/health' || req.url.startsWith('/api/health?')) {
      return app(req, res);
    }
    await ensureReady();
    return app(req, res);
  } catch (err) {
    console.error('[CHEFNAVI Vercel Handler Error]', err.name);
    return res.status(500).json({
      message: 'Serverless initialization failed.',
    });
  }
};
