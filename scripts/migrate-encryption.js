require('dotenv').config();
const dns = require('dns');
const mongoose = require('mongoose');
const User = require('../models/User');
const {
  isEncrypted,
  encryptField,
  decryptField,
  normalizeEmail,
  normalizePhone,
  blindIndex,
  isBcryptHash,
} = require('../services/crypto');

async function runMigration({ apply = false, rollback = false, uri = process.env.MONGO_URI } = {}) {
  if (!uri) throw new Error('MONGO_URI is required.');
  if (uri.startsWith('mongodb+srv://')) dns.setServers(['8.8.8.8', '1.1.1.1']);
  if ((apply || rollback) && !process.env.DATA_ENCRYPTION_KEY) {
    throw new Error('DATA_ENCRYPTION_KEY is required for --apply or --rollback.');
  }

  const ownConn = mongoose.connection.readyState !== 1;
  if (ownConn) await mongoose.connect(uri, { serverSelectionTimeoutMS: 10000 });

  try {
    const col = mongoose.connection.db.collection('users');
    const docs = await col.find({}, {
      projection: { _id: 1, name: 1, email: 1, phone: 1, address: 1, passwordHash: 1, password: 1, googleId: 1, piiEncrypted: 1, emailHash: 1, phoneHash: 1, role: 1 },
    }).toArray();

    const summary = {
      dbName: mongoose.connection.db.databaseName,
      mode: rollback ? 'rollback' : apply ? 'apply' : 'dry-run',
      totalUsers: docs.length,
      alreadyEncrypted: 0,
      pendingEncryption: 0,
      validBcryptPasswords: 0,
      googleOAuthWithoutPassword: 0,
      plaintextPasswordIncidents: 0,
      updated: 0,
      rolledBack: 0,
      conflicts: 0,
    };

    const seenEmailHashes = new Set();
    for (const d of docs) {
      if (typeof d.password === 'string' && d.password.length > 0) summary.plaintextPasswordIncidents++;
      else if (isBcryptHash(d.passwordHash)) summary.validBcryptPasswords++;
      else if (!d.passwordHash) summary.googleOAuthWithoutPassword++;

      const emailEnc = isEncrypted(d.email);
      if (emailEnc && d.piiEncrypted) summary.alreadyEncrypted++;
      else summary.pendingEncryption++;

      const plainEmail = normalizeEmail(emailEnc ? decryptField(d.email) : d.email);
      const emailHash = plainEmail ? blindIndex(plainEmail, 'email') : '';
      if (emailHash) {
        if (seenEmailHashes.has(emailHash)) {
          summary.conflicts++;
          continue;
        }
        seenEmailHashes.add(emailHash);
      }

      if (rollback && emailEnc) {
        const plainName = isEncrypted(d.name) ? decryptField(d.name) : d.name;
        const plainPhone = isEncrypted(d.phone) ? decryptField(d.phone) : d.phone;
        const plainAddr = isEncrypted(d.address) ? decryptField(d.address) : d.address;
        await col.updateOne(
          { _id: d._id },
          { $set: { name: plainName, email: plainEmail, phone: plainPhone || '', address: plainAddr || '', piiEncrypted: false } }
        );
        summary.rolledBack++;
        continue;
      }

      if (apply && (!emailEnc || !d.piiEncrypted || !d.emailHash)) {
        const plainName = isEncrypted(d.name) ? decryptField(d.name) : d.name;
        const plainPhone = isEncrypted(d.phone) ? decryptField(d.phone) : d.phone;
        const plainAddr = isEncrypted(d.address) ? decryptField(d.address) : d.address;
        const normPhone = normalizePhone(plainPhone);
        const encEmail = encryptField(plainEmail);
        const encName = encryptField(plainName);
        if (decryptField(encEmail) !== plainEmail || decryptField(encName) !== plainName) {
          throw new Error('Round-trip encryption verification failed.');
        }
        await col.updateOne(
          { _id: d._id },
          {
            $set: {
              name: encName,
              email: encEmail,
              ...(plainPhone ? { phone: encryptField(plainPhone) } : {}),
              ...(plainAddr ? { address: encryptField(plainAddr) } : {}),
              emailHash,
              ...(normPhone ? { phoneHash: blindIndex(normPhone, 'phone') } : {}),
              piiEncrypted: true,
            },
          }
        );
        summary.updated++;
      }
    }
    return summary;
  } finally {
    if (ownConn) await mongoose.disconnect();
  }
}

if (require.main === module) {
  const args = process.argv.slice(2);
  const apply = args.includes('--apply');
  const rollback = args.includes('--rollback');
  runMigration({ apply, rollback })
    .then(res => {
      console.log(JSON.stringify(res, null, 2));
      process.exit(0);
    })
    .catch(err => {
      console.error('Migration failed:', err.message);
      process.exit(1);
    });
}

module.exports = { runMigration, User };
