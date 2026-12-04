const fs = require('fs');
const path = require('path');

class BackupManager {
  constructor(backupDir, maxBackups = 10) {
    this.backupDir = backupDir;
    this.maxBackups = maxBackups;
  }

  ensureBackupDir() {
    if (!fs.existsSync(this.backupDir)) {
      fs.mkdirSync(this.backupDir, { recursive: true });
    }
  }

  createBackup(sourceFilePath, tag = 'auto') {
    try {
      if (!sourceFilePath || !fs.existsSync(sourceFilePath)) return null;
      this.ensureBackupDir();
      const stamp = new Date().toISOString().replace(/[:.]/g, '-');
      const backupFile = path.join(this.backupDir, `db_${tag}_${stamp}.json`);
      fs.copyFileSync(sourceFilePath, backupFile);
      this.pruneOldBackups();
      return backupFile;
    } catch (err) {
      console.error('Error creando respaldo de base de datos:', err.message);
      return null;
    }
  }

  listBackups() {
    if (!fs.existsSync(this.backupDir)) return [];
    return fs.readdirSync(this.backupDir)
      .filter((f) => f.startsWith('db_') && f.endsWith('.json'))
      .map((f) => path.join(this.backupDir, f))
      .sort()
      .reverse();
  }

  pruneOldBackups() {
    const backups = this.listBackups();
    if (backups.length <= this.maxBackups) return;
    const toDelete = backups.slice(this.maxBackups);
    toDelete.forEach((file) => {
      try {
        fs.unlinkSync(file);
      } catch (e) {
        // Ignorar si no se pudo borrar un respaldo antiguo
      }
    });
  }
}

module.exports = { BackupManager };
