const path = require('path');
const os = require('os');
const fs = require('fs');

const APP_NAME = 'parqueadero-js';
const APP_TITLE = 'Parking La Primera - Sistema de Gestión';
const DB_FILENAME = 'db.json';
const KEY_FILENAME = 'db.key';
const SCHEMA_VERSION = 2;

function resolveUserDataDir(electronApp = null) {
  if (process.env.PARKING_USER_DATA_DIR) {
    return process.env.PARKING_USER_DATA_DIR;
  }

  if (electronApp && typeof electronApp.getPath === 'function') {
    return electronApp.getPath('userData');
  }

  const appData = process.env.APPDATA ||
    (process.platform === 'darwin'
      ? path.join(os.homedir(), 'Library', 'Application Support')
      : path.join(os.homedir(), '.config'));

  return path.join(appData, APP_NAME);
}

function ensureDir(dirPath) {
  if (!fs.existsSync(dirPath)) {
    fs.mkdirSync(dirPath, { recursive: true });
  }
  return dirPath;
}

module.exports = {
  APP_NAME,
  APP_TITLE,
  DB_FILENAME,
  KEY_FILENAME,
  SCHEMA_VERSION,
  SEED_DB_PATH: path.join(__dirname, 'seed-db.json'),
  resolveUserDataDir,
  ensureDir
};
