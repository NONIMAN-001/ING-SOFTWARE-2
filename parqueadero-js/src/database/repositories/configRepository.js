class ConfigRepository {
  constructor(connection) {
    this.connection = connection;
  }

  getConfig() {
    const db = this.connection.read();
    return db.config || {};
  }

  updateConfig(partial) {
    const db = this.connection.read();
    db.config = { ...(db.config || {}), ...partial };
    return this.connection.write(db);
  }
}

module.exports = { ConfigRepository };
