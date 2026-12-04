
const { app, ensureReady } = require("../backend/server");

module.exports = async (req, res) => {
  try {
    await ensureReady();
    return app(req, res);
  } catch (error) {
    console.error("API initialization failed:", error);

    return res.status(500).json({
      message: "Server initialization failed."
    });
  }
};
