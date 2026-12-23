// Offline, size-limited development backups. For live writes use managed consistent snapshots.
const fs = require('node:fs/promises');
const crypto = require('node:crypto');
const { mongo: { MongoClient, BSON } } = require('mongoose');

const limit = 64 * 1024 * 1024;
const header = Buffer.from('ChefNavi-1');
const transient = new Set(['sessions', 'otpverifications']);
function validateKey(key) {
  if (!Buffer.isBuffer(key) || key.length !== 32) throw new Error('Expected a separate 32-byte backup key.');
}
async function backup(db, filename, key) {
  validateKey(key);
  const collections = [];
  let size = 0;
  for (const { name } of await db.listCollections({ type: 'collection' }).toArray()) {
    if (name.startsWith('system.') || transient.has(name)) continue;
    const documents = [];
    const source = db.collection(name);
    for await (const doc of source.find({}, { promoteValues: false })) {
      size += BSON.calculateObjectSize(doc);
      if (size > limit) throw new Error('Use managed snapshots for larger datasets.');
      documents.push(doc);
    }
    const indexes = (await source.indexes()).filter(i => i.name !== '_id_').map(i => {
      const index = { ...i };
      delete index.v;
      delete index.ns;
      if (index.key._fts && index.weights) {
        index.key = Object.fromEntries(Object.keys(index.weights).map(field => [field, 'text']));
      }
      return index;
    });
    collections.push({ name, documents, indexes });
  }
  const raw = BSON.serialize({ collections });
  if (raw.length > limit) throw new Error('Backup exceeds limit.');
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', key, iv);
  cipher.setAAD(header);
  const encrypted = Buffer.concat([cipher.update(raw), cipher.final()]);
  await fs.writeFile(filename, Buffer.concat([header, iv, cipher.getAuthTag(), encrypted]), { flag: 'wx', mode: 0o600 });
  return collections.length;
}

async function restoreTest(db, filename, key) {
  validateKey(key);
  if (!/^chefnavi_restore_[a-z0-9_]+$/.test(db.databaseName) || (await db.listCollections().toArray()).length) {
    throw new Error('Restore requires an empty chefnavi_restore_ database.');
  }
  if ((await fs.stat(filename)).size > limit + 64) throw new Error('Invalid backup size.');
  const data = await fs.readFile(filename);
  const offset = header.length;
  if (!data.subarray(0, offset).equals(header)) throw new Error('Unrecognized backup.');
  const decipher = crypto.createDecipheriv('aes-256-gcm', key, data.subarray(offset, offset + 12));
  decipher.setAAD(header);
  decipher.setAuthTag(data.subarray(offset + 12, offset + 28));
  const verified = Buffer.concat([decipher.update(data.subarray(offset + 28)), decipher.final()]);
  const { collections } = BSON.deserialize(verified);
  for (const { name, indexes, documents } of collections) {
    const dest = await db.createCollection(name);
    if (indexes.length) await dest.createIndexes(indexes);
    if (documents.length) await dest.insertMany(documents);
    if (await dest.countDocuments() !== documents.length) throw new Error('Restored row count differs.');
  }
  return collections.length;
}

async function run() {
  const [action, filename] = process.argv.slice(2);
  const uri = action === 'backup' ? process.env.BACKUP_SOURCE_URI : process.env.RESTORE_TEST_URI;
  const key = Buffer.from(process.env.BACKUP_KEY_BASE64 || '', 'base64');
  if (!uri || !filename || !['backup','restore-test'].includes(action)) throw new Error('Missing backup arguments.');
  validateKey(key);
  const client = new MongoClient(uri);
  try {
    await client.connect();
    const count = await (action === 'backup' ? backup : restoreTest)(client.db(), filename, key);
    console.log(action, 'completed for', count, 'collections.');
  } finally { await client.close(); }
}
if (require.main === module) run().catch(err => { console.error('Backup task failed.', err.name); process.exitCode = 1; });
module.exports = { backup, restoreTest };
