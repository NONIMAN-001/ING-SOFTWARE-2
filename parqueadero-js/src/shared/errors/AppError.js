const fs = require('fs');
const path = require('path');

class AppError extends Error {
  constructor(message, { code = 'INTERNAL_ERROR', module = 'unknown', operation = 'unknown', cause = null } = {}) {
    super(message);
    this.name = 'AppError';
    this.code = code;
    this.module = module;
    this.operation = operation;
    this.cause = cause;
    this.timestamp = new Date().toISOString();
  }
}

let logFilePath = null;

function setLogDirectory(dirPath) {
  if (!dirPath) return;
  try {
    if (!fs.existsSync(dirPath)) {
      fs.mkdirSync(dirPath, { recursive: true });
    }
    logFilePath = path.join(dirPath, 'app-errors.log');
  } catch (err) {
    // Fallback to console only
  }
}

function logError(moduleName, operation, error) {
  const entry = {
    timestamp: new Date().toISOString(),
    module: moduleName,
    operation,
    code: error && error.code ? error.code : 'ERROR',
    message: error && error.message ? error.message : String(error)
  };

  console.error(`[${entry.timestamp}] [${entry.module}:${entry.operation}] ${entry.message}`);

  if (logFilePath) {
    try {
      fs.appendFileSync(logFilePath, JSON.stringify(entry) + '\n', 'utf8');
    } catch (e) {
      // Ignorar fallo de escritura de log para no interrumpir la operación
    }
  }
  return entry;
}

module.exports = {
  AppError,
  setLogDirectory,
  logError
};
