const { normalizarPlaca, validarPlaca } = require('../../src/shared/validators/plateValidator');
const { validarTarifa, validarTolerancia } = require('../../src/shared/validators/tariffValidator');
const { validarRegistroCuenta, validarCorreoPermitido } = require('../../src/shared/validators/accountValidator');
const {
  validarNombrePersona,
  validarTelefono,
  validarIdentificadorUsuario
} = require('../../src/shared/validators/textValidator');

describe('Validadores Compartidos - v2.1', () => {
  test('normalizarPlaca elimina espacios, guiones y convierte a mayúsculas', () => {
    expect(normalizarPlaca(' abc-123 ')).toBe('ABC123');
    expect(normalizarPlaca('  xyz-98e ')).toBe('XYZ98E');
    expect(normalizarPlaca('')).toBe('');
  });

  test('CP15 / DEF-004: la placa exige 3 letras seguidas de 3 números (moto: ABC12D)', () => {
    expect(validarPlaca('ABC123')).toBe(true);
    expect(validarPlaca('ABC123', 'CARRO')).toBe(true);
    expect(validarPlaca('ABC123', 'MOTO')).toBe(true);
    expect(validarPlaca('XYZ98E', 'MOTO')).toBe(true);
    expect(validarPlaca('XYZ98E', 'CARRO')).toBe(false);
    expect(validarPlaca('123456')).toBe(false);
    expect(validarPlaca('AB123')).toBe(false);
    expect(validarPlaca('AB1234')).toBe(false);
    expect(validarPlaca('ABCD12')).toBe(false);
    expect(validarPlaca('ABC@#$')).toBe(false);
    expect(validarPlaca('ABCDEFGH')).toBe(false);
    expect(validarPlaca('   ')).toBe(false);
    expect(validarPlaca('')).toBe(false);
  });

  test('CP29 / CP30 / DEF-002: validarTarifa rechaza negativos, cero, texto, decimales e infinitos', () => {
    expect(validarTarifa(0)).toBe(false);
    expect(validarTarifa(-500)).toBe(false);
    expect(validarTarifa('-5000')).toBe(false);
    expect(validarTarifa('abc')).toBe(false);
    expect(validarTarifa('Tres mil')).toBe(false);
    expect(validarTarifa('')).toBe(false);
    expect(validarTarifa('Infinity')).toBe(false);
    expect(validarTarifa('1e309')).toBe(false);
    expect(validarTarifa('1e3')).toBe(false);
    expect(validarTarifa(3000.5)).toBe(false);
    expect(validarTarifa(true)).toBe(false);
    expect(validarTarifa([])).toBe(false);
    expect(validarTarifa(1000000000)).toBe(false);
    expect(validarTarifa(3000)).toBe(true);
    expect(validarTarifa('  3000  ')).toBe(true);
    expect(validarTarifa(999999999)).toBe(true);
  });

  test('validarTolerancia acepta enteros de 0 a 59 minutos', () => {
    expect(validarTolerancia(0)).toBe(true);
    expect(validarTolerancia(6)).toBe(true);
    expect(validarTolerancia('10')).toBe(true);
    expect(validarTolerancia(59)).toBe(true);
    expect(validarTolerancia(60)).toBe(false);
    expect(validarTolerancia(-1)).toBe(false);
    expect(validarTolerancia('seis')).toBe(false);
    expect(validarTolerancia(2.5)).toBe(false);
  });

  test('validarCorreoPermitido solo acepta @gmail.com, @hotmail.com, @outlook.com (case-insensitive)', () => {
    expect(validarCorreoPermitido('user@GMAIL.COM')).toBe(true);
    expect(validarCorreoPermitido('user@hotmail.com')).toBe(true);
    expect(validarCorreoPermitido('user@Outlook.Com')).toBe(true);
    expect(validarCorreoPermitido('user@yahoo.com')).toBe(false);
    expect(validarCorreoPermitido('sin-arroba')).toBe(false);
    expect(validarCorreoPermitido('<b>x</b>@gmail.com')).toBe(false);
  });

  test('CP07 / CP08: validarRegistroCuenta valida vacíos, límite de 50 caracteres y coincidencia', () => {
    const base = { nombre: 'Ana', apellido: 'Perez', correo: 'ana@gmail.com', password: '123', confirmPassword: '123' };

    expect(validarRegistroCuenta({ ...base, confirmPassword: '' }).ok).toBe(false);

    const largo = validarRegistroCuenta({ ...base, nombre: 'A'.repeat(51) });
    expect(largo.ok).toBe(false);
    expect(largo.mensaje).toMatch(/50 caracteres/);
    expect(validarRegistroCuenta({ ...base, nombre: 'A'.repeat(50) }).ok).toBe(true);

    // Aunque el correo también sea inválido, el mensaje es el de contraseñas.
    const distinto = validarRegistroCuenta({
      ...base, correo: 'esto_no_es_un_correo', password: 'Clave123*', confirmPassword: 'Clave456*'
    });
    expect(distinto.ok).toBe(false);
    expect(distinto.mensaje).toBe('Las contraseñas no coinciden');

    expect(validarRegistroCuenta({ ...base, correo: 'ana@outlook.com' }).ok).toBe(true);
  });

  test('CP16 / CP46: los nombres con HTML o scripts se rechazan', () => {
    expect(validarNombrePersona("<script>alert('hackeado')</script>").ok).toBe(false);
    expect(validarNombrePersona('<img src=x onerror="window.__xss=1">').ok).toBe(false);
    expect(validarNombrePersona("María José O'Connor").ok).toBe(true);
    expect(validarNombrePersona('De la Cruz Peña').ok).toBe(true);
    expect(validarNombrePersona('A'.repeat(51)).ok).toBe(false);
    expect(validarIdentificadorUsuario('xss<user>').ok).toBe(false);
    expect(validarIdentificadorUsuario('cajero.turno1').ok).toBe(true);
  });

  test('CP44: el teléfono solo admite números', () => {
    expect(validarTelefono('abcdefg').ok).toBe(false);
    expect(validarTelefono('300 123').ok).toBe(false);
    expect(validarTelefono('3001234567').ok).toBe(true);
    expect(validarTelefono('', { obligatorio: false }).ok).toBe(true);
  });
});
