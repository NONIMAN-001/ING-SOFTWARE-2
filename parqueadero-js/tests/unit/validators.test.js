const { normalizarPlaca, validarPlaca } = require('../../src/shared/validators/plateValidator');
const { validarTarifa } = require('../../src/shared/validators/tariffValidator');
const { validarRegistroCuenta, validarCorreoPermitido } = require('../../src/shared/validators/accountValidator');

describe('Validadores Compartidos - v2.0', () => {
  test('normalizarPlaca elimina espacios, guiones y convierte a mayúsculas', () => {
    expect(normalizarPlaca(' abc-123 ')).toBe('ABC123');
    expect(normalizarPlaca('  xyz-98e ')).toBe('XYZ98E');
    expect(normalizarPlaca('')).toBe('');
  });

  test('validarPlaca acepta formatos válidos y rechaza inválidos', () => {
    expect(validarPlaca('ABC123')).toBe(true);
    expect(validarPlaca('XYZ98E')).toBe(true);
    expect(validarPlaca('')).toBe(false);
    expect(validarPlaca('AB')).toBe(false);
    expect(validarPlaca('@@#123')).toBe(false);
  });

  test('validarTarifa rechaza 0, negativos y no numéricos; acepta positivos', () => {
    expect(validarTarifa(0)).toBe(false);
    expect(validarTarifa(-500)).toBe(false);
    expect(validarTarifa('abc')).toBe(false);
    expect(validarTarifa('')).toBe(false);
    expect(validarTarifa(3000)).toBe(true);
  });

  test('validarCorreoPermitido solo acepta @gmail.com, @hotmail.com, @outlook.com (case-insensitive)', () => {
    expect(validarCorreoPermitido('user@GMAIL.COM')).toBe(true);
    expect(validarCorreoPermitido('user@hotmail.com')).toBe(true);
    expect(validarCorreoPermitido('user@Outlook.Com')).toBe(true);
    expect(validarCorreoPermitido('user@yahoo.com')).toBe(false);
    expect(validarCorreoPermitido('sin-arroba')).toBe(false);
  });

  test('validarRegistroCuenta valida vacíos, límite 100 chars, dominio y coincidencia', () => {
    const vacio = validarRegistroCuenta({
      nombre: 'Ana',
      apellido: 'Perez',
      correo: 'ana@gmail.com',
      password: '123',
      confirmPassword: ''
    });
    expect(vacio.ok).toBe(false);

    const largo = validarRegistroCuenta({
      nombre: 'A'.repeat(101),
      apellido: 'Perez',
      correo: 'ana@gmail.com',
      password: '123',
      confirmPassword: '123'
    });
    expect(largo.ok).toBe(false);
    expect(largo.mensaje).toBe('Límite de caracteres alcanzado');

    const distinto = validarRegistroCuenta({
      nombre: 'Ana',
      apellido: 'Perez',
      correo: 'ana@gmail.com',
      password: '123',
      confirmPassword: '456'
    });
    expect(distinto.ok).toBe(false);
    expect(distinto.mensaje).toBe('Las contraseñas no coinciden');

    const valido = validarRegistroCuenta({
      nombre: 'Ana',
      apellido: 'Perez',
      correo: 'ana@outlook.com',
      password: '123',
      confirmPassword: '123'
    });
    expect(valido.ok).toBe(true);
  });
});
