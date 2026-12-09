class ClosureRepository {
  constructor(connection) {
    this.connection = connection;
  }

  findAllClosures() {
    const db = this.connection.read();
    return Array.isArray(db.cierresDiarios)
      ? db.cierresDiarios
      : (Array.isArray(db.gananciasFinalesDia) ? db.gananciasFinalesDia : []);
  }

  addClosureAndClearRecords(closure, gananciaTotal, shouldDeleteFn = null) {
    const db = this.connection.read();
    if (!Array.isArray(db.cierresDiarios)) db.cierresDiarios = [];
    if (!Array.isArray(db.gananciasFinalesDia)) db.gananciasFinalesDia = [];

    this.connection.createBackup('pre-cierre');
    db.cierresDiarios.push(closure);
    db.gananciasFinalesDia.push(closure);
    db.ultimaGananciaFinal = gananciaTotal;

    if (typeof shouldDeleteFn === 'function') {
      db.registros = (db.registros || []).filter((r) => !shouldDeleteFn(r));
    } else {
      db.registros = [];
    }

    const saved = this.connection.write(db);
    return {
      saved,
      clientesCount: Array.isArray(db.clientes) ? db.clientes.length : 0,
      registrosRestantes: Array.isArray(db.registros) ? db.registros.length : 0
    };
  }

  saveMonthlyReport(registroInforme) {
    const db = this.connection.read();
    if (!db.gananciasDelMes || typeof db.gananciasDelMes !== 'object') {
      db.gananciasDelMes = { historialInformes: [] };
    }
    db.gananciasDelMes.mesActual = registroInforme.mes;
    db.gananciasDelMes.ultimaActualizacion = registroInforme.timestamp;
    db.gananciasDelMes.gananciasMensualidad = registroInforme.gananciasMensualidad;
    db.gananciasDelMes.gananciasPorRegistros = registroInforme.gananciasPorRegistros;
    db.gananciasDelMes.gananciasTotales = registroInforme.gananciasTotales;
    if (!Array.isArray(db.gananciasDelMes.historialInformes)) {
      db.gananciasDelMes.historialInformes = [];
    }
    db.gananciasDelMes.historialInformes.push(registroInforme);
    return this.connection.write(db);
  }

  deleteClosures(filterFn) {
    const db = this.connection.read();
    const antes = (db.cierresDiarios || []).length;
    this.connection.createBackup('pre-delete-closures');
    db.cierresDiarios = (db.cierresDiarios || []).filter(filterFn);
    db.gananciasFinalesDia = (db.gananciasFinalesDia || []).filter(filterFn);
    this.connection.write(db);
    return antes - db.cierresDiarios.length;
  }
}

module.exports = { ClosureRepository };
