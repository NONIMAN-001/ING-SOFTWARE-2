const { DEFAULT_TARIFFS } = require('../../shared/constants');

class TariffRepository {
  constructor(connection) {
    this.connection = connection;
  }

  getAll() {
    const db = this.connection.read();
    return db.tarifas || JSON.parse(JSON.stringify(DEFAULT_TARIFFS));
  }

  saveAll(tarifas) {
    const db = this.connection.read();
    db.tarifas = tarifas;
    return this.connection.write(db);
  }
}

module.exports = { TariffRepository };
