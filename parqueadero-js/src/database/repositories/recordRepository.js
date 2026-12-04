class RecordRepository {
  constructor(connection) {
    this.connection = connection;
  }

  findAll() {
    const db = this.connection.read();
    return Array.isArray(db.registros) ? db.registros : [];
  }

  findActiveByPlate(placaNorm) {
    return this.findAll().find((r) => r.placa === placaNorm && !r.salida) || null;
  }

  findById(id) {
    return this.findAll().find((r) => String(r.id) === String(id)) || null;
  }

  create(record) {
    const db = this.connection.read();
    if (!Array.isArray(db.registros)) db.registros = [];
    db.registros.push(record);
    return this.connection.write(db);
  }

  updateById(id, updatedRecord) {
    const db = this.connection.read();
    if (!Array.isArray(db.registros)) return false;
    const idx = db.registros.findIndex((r) => String(r.id) === String(id));
    if (idx === -1) return false;
    db.registros[idx] = { ...db.registros[idx], ...updatedRecord };
    return this.connection.write(db);
  }

  deleteById(id) {
    const db = this.connection.read();
    if (!Array.isArray(db.registros)) return false;
    const before = db.registros.length;
    db.registros = db.registros.filter((r) => String(r.id) !== String(id));
    if (db.registros.length === before) return false;
    return this.connection.write(db);
  }

  clearAll() {
    const db = this.connection.read();
    db.registros = [];
    return this.connection.write(db);
  }
}

module.exports = { RecordRepository };
