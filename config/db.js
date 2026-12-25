const dns = require('dns');
const mongoose = require('mongoose');

if (process.env.MONGO_URI && process.env.MONGO_URI.startsWith('mongodb+srv://')) {
  dns.setServers(['8.8.8.8', '1.1.1.1']);
}

let memoryServer = null;

/**
 * Connects to MongoDB using MONGO_URI.
 * If local MongoDB is unavailable and USE_IN_MEMORY_FALLBACK=true,
 * falls back to mongodb-memory-server for seamless local development.
 */
async function connectDB() {
  if (mongoose.connection.readyState === 1) {
    return { mode: 'existing' };
  }
  const uri = process.env.MONGO_URI || 'mongodb://127.0.0.1:27017/chefnavi';

  try {
    await mongoose.connect(uri, { serverSelectionTimeoutMS: 3000 });
    console.log('[CHEFNAVI DB] Connected to MongoDB');
    return { mode: 'external', uri };
  } catch (err) {
    if (process.env.NODE_ENV === 'production' || process.env.USE_IN_MEMORY_FALLBACK !== 'true') {
      console.error('[CHEFNAVI DB] MongoDB connection failed:', err.name);
      throw err;
    }

    console.warn('[CHEFNAVI DB] Database unavailable. Starting in-memory MongoDB…');
    const { MongoMemoryServer } = require('mongodb-memory-server');
    memoryServer = await MongoMemoryServer.create();
    const memUri = memoryServer.getUri();
    await mongoose.connect(memUri);
    console.log(`[CHEFNAVI DB] Connected to in-memory MongoDB: ${memUri}`);
    return { mode: 'memory', uri: memUri };
  }
}

async function disconnectDB() {
  await mongoose.disconnect();
  if (memoryServer) {
    await memoryServer.stop();
    memoryServer = null;
  }
}

module.exports = { connectDB, disconnectDB };
