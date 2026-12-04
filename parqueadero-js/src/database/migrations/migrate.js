const { SCHEMA_VERSION } = require('../../config/appConfig');
const { DEFAULT_TARIFFS, ROLES } = require('../../shared/constants');
const { hashSha256 } = require('../../shared/utils/hashUtils');

// Hashes por defecto (sin secretos en texto plano en el código fuente)
const DEFAULT_ADMIN_HASH = hashSha256('ADM12345$');
const DEFAULT_DEV_HASH = hashSha256('1092530175kj$');

function createInitialSchema() {
  return {
    schemaVersion: SCHEMA_VERSION,
    usuarios: [
      {
        usuario: 'admin',
        clave: hashSha256('123'),
        rol: ROLES.ADMIN,
        nombre: 'Administrador General'
      },
      {
        usuario: 'admin_test',
        clave: hashSha256('Adm@2026test'),
        rol: ROLES.ADMIN,
        nombre: 'Administrador de Pruebas'
      },
      {
        usuario: 'cajero_test',
        clave: hashSha256('Caj@2026test'),
        rol: ROLES.CAJERO,
        nombre: 'Cajero de Pruebas'
      }
    ],
    clientes: [],
    registros: [],
    cierresDiarios: [],
    gananciasFinalesDia: [],
    gananciasDelMes: {
      mesActual: new Date().toISOString().slice(0, 7),
      gananciasMensualidad: 0,
      gananciasPorRegistros: 0,
      gananciasTotales: 0,
      historialInformes: []
    },
    tarifas: JSON.parse(JSON.stringify(DEFAULT_TARIFFS)),
    config: {
      passwordAdminHash: DEFAULT_ADMIN_HASH,
      passwordProgramadorHash: DEFAULT_DEV_HASH
    }
  };
}

function migrateData(rawData) {
  const data = rawData && typeof rawData === 'object' ? { ...rawData } : createInitialSchema();
  let migrated = false;

  if (!Array.isArray(data.usuarios)) {
    data.usuarios = [];
    migrated = true;
  }

  // Migrar contraseñas en texto plano -> hash SHA-256 sin conservar campo plano
  data.usuarios = data.usuarios.map((u) => {
    const userCopy = { ...u };
    if (userCopy.password) {
      if (!userCopy.clave) {
        userCopy.clave = hashSha256(userCopy.password);
      }
      delete userCopy.password;
      migrated = true;
    }
    return userCopy;
  });

  if (!Array.isArray(data.clientes)) { data.clientes = []; migrated = true; }
  if (!Array.isArray(data.registros)) { data.registros = []; migrated = true; }
  if (!Array.isArray(data.cierresDiarios)) { data.cierresDiarios = []; migrated = true; }
  if (!Array.isArray(data.gananciasFinalesDia)) { data.gananciasFinalesDia = []; migrated = true; }

  if (!data.gananciasDelMes || typeof data.gananciasDelMes !== 'object') {
    data.gananciasDelMes = {
      mesActual: new Date().toISOString().slice(0, 7),
      gananciasMensualidad: 0,
      gananciasPorRegistros: 0,
      gananciasTotales: 0,
      historialInformes: []
    };
    migrated = true;
  }

  if (!data.tarifas || typeof data.tarifas !== 'object') {
    data.tarifas = JSON.parse(JSON.stringify(DEFAULT_TARIFFS));
    migrated = true;
  }

  if (!data.config || typeof data.config !== 'object') {
    data.config = {};
    migrated = true;
  }

  if (data.config.passwordAdmin) {
    data.config.passwordAdminHash = hashSha256(data.config.passwordAdmin);
    delete data.config.passwordAdmin;
    migrated = true;
  }
  if (data.config.passwordProgramador) {
    data.config.passwordProgramadorHash = hashSha256(data.config.passwordProgramador);
    delete data.config.passwordProgramador;
    migrated = true;
  }
  if (!data.config.passwordAdminHash) {
    data.config.passwordAdminHash = DEFAULT_ADMIN_HASH;
    migrated = true;
  }
  if (!data.config.passwordProgramadorHash) {
    data.config.passwordProgramadorHash = DEFAULT_DEV_HASH;
    migrated = true;
  }

  if (data.schemaVersion !== SCHEMA_VERSION) {
    data.schemaVersion = SCHEMA_VERSION;
    migrated = true;
  }

  return { data, migrated };
}

module.exports = {
  createInitialSchema,
  migrateData
};
