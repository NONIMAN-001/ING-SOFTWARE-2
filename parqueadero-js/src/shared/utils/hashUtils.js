const crypto = require('crypto');

function hashSha256(plainText) {
  return crypto.createHash('sha256').update(String(plainText)).digest('hex');
}

function verifyPasswordHash(plainText, storedHash) {
  if (!plainText || !storedHash) return false;
  const computed = hashSha256(plainText);
  return computed.toLowerCase() === String(storedHash).trim().toLowerCase();
}

module.exports = {
  hashSha256,
  verifyPasswordHash
};
