const ROLES = {
  ADMIN: 'administrador',
  CAJERO: 'cajero'
};

const VEHICLE_TYPES = {
  CARRO: 'CARRO',
  MOTO: 'MOTO'
};

const SERVICE_TYPES = {
  FRACCION: 'fraccion',
  DIA: 'dia',
  MEDIA_MENSUALIDAD: 'media_mensualidad',
  MENSUALIDAD: 'mensualidad'
};

const DEFAULT_TARIFFS = {
  CARRO: {
    fraccion15: 3000,
    fraccion30: 3000,
    fraccion45: 3000,
    fraccion60: 3000,
    fraccion: 3000,
    dia: 15000,
    media_mensualidad: 70000,
    mensualidad: 120000
  },
  MOTO: {
    fraccion15: 1500,
    fraccion30: 1500,
    fraccion45: 1500,
    fraccion60: 1500,
    fraccion: 1500,
    dia: 8000,
    media_mensualidad: 35000,
    mensualidad: 60000
  }
};

const FRACTION_DURATION_MINUTES = 60;
// Tiempo de prórroga (gracia) por defecto; el administrador lo ajusta desde la ventana de tarifas.
const FRACTION_TOLERANCE_MINUTES = 6;
const MAX_PERSONAL_FIELD_LENGTH = 50;
const MIN_TOLERANCE_MINUTES = 0;
const MAX_TOLERANCE_MINUTES = 59;
const MAX_TARIFF_VALUE = 999999999;

const SUBSCRIPTION_DAYS = {
  mensualidad: 30,
  media_mensualidad: 15
};

const MAX_ACCOUNT_FIELD_LENGTH = 50;
const MAX_PHONE_LENGTH = 15;
const ALLOWED_EMAIL_DOMAINS = ['gmail.com', 'hotmail.com', 'outlook.com'];
const MAX_LOGIN_ATTEMPTS = 5;
const LOGIN_LOCKOUT_MS = 30000;

const PARKING_INFO = {
  nombre: 'PARKING LA PRIMERA',
  nit: '900.824.120-1'
};

module.exports = {
  ROLES,
  VEHICLE_TYPES,
  SERVICE_TYPES,
  DEFAULT_TARIFFS,
  FRACTION_DURATION_MINUTES,
  FRACTION_TOLERANCE_MINUTES,
  MAX_PERSONAL_FIELD_LENGTH,
  MIN_TOLERANCE_MINUTES,
  MAX_TOLERANCE_MINUTES,
  MAX_TARIFF_VALUE,
  SUBSCRIPTION_DAYS,
  MAX_ACCOUNT_FIELD_LENGTH,
  MAX_PHONE_LENGTH,
  ALLOWED_EMAIL_DOMAINS,
  MAX_LOGIN_ATTEMPTS,
  LOGIN_LOCKOUT_MS,
  PARKING_INFO
};
