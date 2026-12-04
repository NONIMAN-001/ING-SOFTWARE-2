class UserRepository {
  constructor(connection) {
    this.connection = connection;
  }

  findAll() {
    const db = this.connection.read();
    return Array.isArray(db.usuarios) ? db.usuarios : [];
  }

  findByUsername(username) {
    if (!username) return null;
    const norm = String(username).trim().toLowerCase();
    return this.findAll().find((u) => u.usuario && u.usuario.toLowerCase() === norm) || null;
  }

  create(user) {
    const db = this.connection.read();
    if (!Array.isArray(db.usuarios)) db.usuarios = [];
    db.usuarios.push(user);
    return this.connection.write(db);
  }

  update(originalUsername, updatedFields) {
    const db = this.connection.read();
    if (!Array.isArray(db.usuarios)) return false;
    const idx = db.usuarios.findIndex((u) => u.usuario === originalUsername);
    if (idx === -1) return false;
    db.usuarios[idx] = { ...db.usuarios[idx], ...updatedFields };
    return this.connection.write(db);
  }

  delete(username) {
    const db = this.connection.read();
    if (!Array.isArray(db.usuarios)) return false;
    const before = db.usuarios.length;
    db.usuarios = db.usuarios.filter((u) => u.usuario !== username);
    if (db.usuarios.length === before) return false;
    return this.connection.write(db);
  }
}

module.exports = { UserRepository };
