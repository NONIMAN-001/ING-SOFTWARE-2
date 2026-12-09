const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const {
  DB_FILENAME,
  KEY_FILENAME,
  SEED_DB_PATH,
  resolveUserDataDir,
  ensureDir
} = require('../config/appConfig');
const { createInitialSchema, migrateData } = require('./migrations/migrate');
const { BackupManager } = require('./backup/backupManager');
const { logError } = require('../shared/errors/AppError');

class DatabaseConnection {
  constructor({ dbPath = null, keyHex = null, electronApp = null, safeStorage = null } = {}) {
    const userDataDir = dbPath ? path.dirname(dbPath) : resolveUserDataDir(electronApp);
    ensureDir(userDataDir);

    this.userDataDir = userDataDir;
    this.dbPath = dbPath || path.join(userDataDir, DB_FILENAME);
    this.keyFilePath = path.join(userDataDir, KEY_FILENAME);
    this.safeStorage = safeStorage;
    this.backupManager = new BackupManager(path.join(userDataDir, 'backups'));

    const resolvedKeyHex = keyHex || this._loadOrCreateKey();
    this.encryptionKey = (resolvedKeyHex && resolvedKeyHex.length === 64)
      ? Buffer.from(resolvedKeyHex, 'hex')
      : null;

    this._initialize();
  }

  _loadOrCreateKey() {
    if (fs.existsSync(this.keyFilePath)) {
      try {
        const raw = fs.readFileSync(this.keyFilePath);
        if (this.safeStorage && this.safeStorage.isEncryptionAvailable()) {
          try {
            const decrypted = this.safeStorage.decryptString(raw).trim();
            if (/^[0-9a-fA-F]{64}$/.test(decrypted)) return decrypted;
          } catch (e) {
            const plain = raw.toString('utf8').trim();
            if (/^[0-9a-fA-F]{64}$/.test(plain)) {
              fs.writeFileSync(this.keyFilePath, this.safeStorage.encryptString(plain));
              return plain;
            }
          }
        } else {
          const plain = raw.toString('utf8').trim();
          if (/^[0-9a-fA-F]{64}$/.test(plain)) return plain;
        }
      } catch (err) {
        logError('database', '_loadOrCreateKey', err);
      }
    }

    const newKeyHex = crypto.randomBytes(32).toString('hex');
    if (this.safeStorage && this.safeStorage.isEncryptionAvailable()) {
      fs.writeFileSync(this.keyFilePath, this.safeStorage.encryptString(newKeyHex));
    } else {
      fs.writeFileSync(this.keyFilePath, newKeyHex, 'utf8');
    }
    return newKeyHex;
  }

  _encrypt(jsonString) {
    if (!this.encryptionKey) return jsonString;
    const iv = crypto.randomBytes(12);
    const cipher = crypto.createCipheriv('aes-256-gcm', this.encryptionKey, iv);
    const encrypted = Buffer.concat([cipher.update(jsonString, 'utf8'), cipher.final()]);
    const authTag = cipher.getAuthTag();
    return JSON.stringify({
      encrypted: true,
      alg: 'aes-256-gcm',
      iv: iv.toString('hex'),
      authTag: authTag.toString('hex'),
      data: encrypted.toString('hex')
    }, null, 2);
  }

  _decrypt(rawString) {
    const parsed = JSON.parse(rawString);
    if (parsed && parsed.encrypted === true && parsed.alg === 'aes-256-gcm' && parsed.iv && parsed.authTag && parsed.data) {
      if (!this.encryptionKey) {
        throw new Error('Llave de cifrado no disponible para descifrar la base de datos.');
      }
      const decipher = crypto.createDecipheriv(
        'aes-256-gcm',
        this.encryptionKey,
        Buffer.from(parsed.iv, 'hex')
      );
      decipher.setAuthTag(Buffer.from(parsed.authTag, 'hex'));
      const decrypted = Buffer.concat([
        decipher.update(Buffer.from(parsed.data, 'hex')),
        decipher.final()
      ]);
      return JSON.parse(decrypted.toString('utf8'));
    }
    return parsed;
  }

  _initialize() {
    if (!fs.existsSync(this.dbPath)) {
      let seedData = null;
      if (fs.existsSync(SEED_DB_PATH)) {
        try {
          seedData = JSON.parse(fs.readFileSync(SEED_DB_PATH, 'utf8'));
        } catch (e) {
          seedData = null;
        }
      }
      const { data } = migrateData(seedData || createInitialSchema());
      this.write(data);
      return;
    }

    try {
      const raw = fs.readFileSync(this.dbPath, 'utf8');
      const parsed = this._decrypt(raw);
      const { data, migrated } = migrateData(parsed);
      if (migrated || !JSON.parse(raw).encrypted) {
        this.backupManager.createBackup(this.dbPath, 'pre-migration');
        this.write(data);
      }
    } catch (err) {
      logError('database', '_initialize', err);
    }
  }

  read() {
    try {
      if (!fs.existsSync(this.dbPath)) {
        this._initialize();
      }
      const raw = fs.readFileSync(this.dbPath, 'utf8');
      const parsed = this._decrypt(raw);
      const { data } = migrateData(parsed);
      return data;
    } catch (err) {
      logError('database', 'read', err);
      return {
        corrupto: true,
        error: err.message,
        usuarios: [],
        clientes: [],
        registros: [],
        cierresDiarios: [],
        gananciasFinalesDia: [],
        tarifas: { CARRO: {}, MOTO: {} },
        config: {}
      };
    }
  }

  write(data) {
    try {
      ensureDir(path.dirname(this.dbPath));
      const serialized = JSON.stringify(data, null, 4);
      const payload = this._encrypt(serialized);
      const tempPath = `${this.dbPath}.tmp`;
      fs.writeFileSync(tempPath, payload, { encoding: 'utf8', mode: 0o600 });
      fs.renameSync(tempPath, this.dbPath);
      return true;
    } catch (err) {
      logError('database', 'write', err);
      return false;
    }
  }

  createBackup(tag = 'manual') {
    return this.backupManager.createBackup(this.dbPath, tag);
  }

  restoreLatestBackup() {
    const backups = this.backupManager.listBackups();
    if (!backups || backups.length === 0) {
      return { exito: false, mensaje: 'No existen respaldos disponibles para restaurar.' };
    }
    for (const backupFile of backups) {
      try {
        const raw = fs.readFileSync(backupFile, 'utf8');
        const parsed = this._decrypt(raw);
        if (parsed && typeof parsed === 'object' && Array.isArray(parsed.usuarios)) {
          const { data } = migrateData(parsed);
          const ok = this.write(data);
          if (ok) {
            return { exito: true, archivoRestaurado: backupFile };
          }
        }
      } catch (err) {
        logError('database', 'restoreLatestBackup', err);
      }
    }
    return {
      exito: false,
      mensaje: 'No se pudo descifrar o validar ningún respaldo (verifique que db.key corresponda al usuario/equipo).'
    };
  }
}

module.exports = { DatabaseConnection };
