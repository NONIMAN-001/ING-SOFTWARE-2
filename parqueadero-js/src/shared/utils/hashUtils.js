const crypto = require('crypto');

function hashSha256(plainText) {
  return crypto.createHash('sha256').update(String(plainText)).digest('hex');
}

function hashPassword(plainText) {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(String(plainText), salt, 32).toString('hex');
  return `scrypt$${salt}$${derived}`;
}

function verifyPasswordHash(plainText, storedHash) {
  if (!plainText || !storedHash) return false;
  const input = String(plainText);
  const stored = String(storedHash).trim();

  if (stored.startsWith('scrypt$')) {
    const parts = stored.split('$');
    if (parts.length !== 3) return false;
    const [, salt, hexHash] = parts;
    const derived = crypto.scryptSync(input, salt, 32);
    const expected = Buffer.from(hexHash, 'hex');
    if (derived.length !== expected.length) return false;
    return crypto.timingSafeEqual(derived, expected);
  }

  // Compatibilidad con hashes SHA-256 existentes (64 hex); nunca comparar texto plano
  if (/^[0-9a-f]{64}$/i.test(stored)) {
    const computed = hashSha256(input);
    return computed.toLowerCase() === stored.toLowerCase();
  }

  return false;
}

module.exports = {
  hashSha256,
  hashPassword,
  verifyPasswordHash
};
