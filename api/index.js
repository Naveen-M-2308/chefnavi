const { app, ensureReady } = require('../server');

module.exports = async (req, res) => {
  try {
    await ensureReady();
    return app(req, res);
  } catch (err) {
    console.error('[CHEFNAVI Vercel Handler Error]', err);
    return res.status(500).json({
      message: err.message || 'Serverless initialization failed.',
    });
  }
};
