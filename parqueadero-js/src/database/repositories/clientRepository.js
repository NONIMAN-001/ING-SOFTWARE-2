class ClientRepository {
  constructor(connection) {
    this.connection = connection;
  }

  findAll() {
    const db = this.connection.read();
    return Array.isArray(db.clientes) ? db.clientes : [];
  }

  findByCedula(cedula) {
    if (!cedula) return null;
    return this.findAll().find((c) => String(c.cedula) === String(cedula)) || null;
  }

  findByPlate(placaNorm) {
    if (!placaNorm) return null;
    return this.findAll().find((c) => c.placa === placaNorm) || null;
  }

  create(client) {
    const db = this.connection.read();
    if (!Array.isArray(db.clientes)) db.clientes = [];
    db.clientes.push(client);
    return this.connection.write(db);
  }

  updateById(id, updatedFields) {
    const db = this.connection.read();
    if (!Array.isArray(db.clientes)) return false;
    const idx = db.clientes.findIndex((c) => String(c.id) === String(id));
    if (idx === -1) return false;
    db.clientes[idx] = { ...db.clientes[idx], ...updatedFields };
    return this.connection.write(db);
  }

  saveAll(clients) {
    const db = this.connection.read();
    db.clientes = clients;
    return this.connection.write(db);
  }
}

module.exports = { ClientRepository };
