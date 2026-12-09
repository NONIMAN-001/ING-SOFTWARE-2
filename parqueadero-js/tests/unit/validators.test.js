const { normalizarPlaca, validarPlaca } = require('../../src/shared/validators/plateValidator');
const { validarTarifa } = require('../../src/shared/validators/tariffValidator');
const {
  validarRegistroCuenta,
  validarCorreoPermitido,
  validarConfirmacionContrasenas
} = require('../../src/shared/validators/accountValidator');
const { validarTextoSeguro, escaparHtml } = require('../../src/shared/validators/textValidator');

describe('Validadores Compartidos - v2.0', () => {
  test('D-01 (Ronda 2): normalizarPlaca recorta extremos y convierte a mayúsculas sin borrar guiones/espacios internos', () => {
    expect(normalizarPlaca(' abc123 ')).toBe('ABC123');
    expect(normalizarPlaca('  xyz98e ')).toBe('XYZ98E');
    expect(normalizarPlaca('')).toBe('');
  });

  test('D-01 (Ronda 2): validarPlaca acepta 1..10 alfanuméricos sin espacios ni símbolos', () => {
    expect(validarPlaca('A')).toBe(true);
    expect(validarPlaca('ABC123')).toBe(true);
    expect(validarPlaca('AAA99A')).toBe(true);
    expect(validarPlaca('123ABC')).toBe(true);
    expect(validarPlaca('A1B2C3')).toBe(true);
    expect(validarPlaca('ABCDEFGHIJ')).toBe(true);
    expect(validarPlaca('1234567890')).toBe(true);
    expect(validarPlaca('ABCDEFGHIJK')).toBe(false);
    expect(validarPlaca('ABC-123')).toBe(false);
    expect(validarPlaca('ABC 123')).toBe(false);
    expect(validarPlaca('ABC@123')).toBe(false);
    expect(validarPlaca('')).toBe(false);
  });

  test('D-06: validarTarifa rechaza 0, negativos, texto, Infinity, NaN y decimales; acepta enteros positivos', () => {
    expect(validarTarifa(0)).toBe(false);
    expect(validarTarifa(-500)).toBe(false);
    expect(validarTarifa('abc')).toBe(false);
    expect(validarTarifa('')).toBe(false);
    expect(validarTarifa(Infinity)).toBe(false);
    expect(validarTarifa(NaN)).toBe(false);
    expect(validarTarifa(3000.5)).toBe(false);
    expect(validarTarifa(3000)).toBe(true);
  });

  test('validarCorreoPermitido solo acepta @gmail.com, @hotmail.com, @outlook.com (case-insensitive)', () => {
    expect(validarCorreoPermitido('user@GMAIL.COM')).toBe(true);
    expect(validarCorreoPermitido('user@hotmail.com')).toBe(true);
    expect(validarCorreoPermitido('user@Outlook.Com')).toBe(true);
    expect(validarCorreoPermitido('user@yahoo.com')).toBe(false);
    expect(validarCorreoPermitido('sin-arroba')).toBe(false);
  });

  test('D-02: validarConfirmacionContrasenas devuelve mensajes exactos para vacíos y diferencia', () => {
    expect(validarConfirmacionContrasenas('', '')).toEqual({
      ok: false,
      mensaje: 'La contraseña es obligatoria.'
    });
    expect(validarConfirmacionContrasenas('', '123')).toEqual({
      ok: false,
      mensaje: 'Debe ingresar una contraseña.'
    });
    expect(validarConfirmacionContrasenas('123', '')).toEqual({
      ok: false,
      mensaje: 'Debe confirmar la contraseña.'
    });
    expect(validarConfirmacionContrasenas('123', '456')).toEqual({
      ok: false,
      mensaje: 'Las contraseñas no coinciden'
    });
    expect(validarConfirmacionContrasenas('123', '123')).toEqual({ ok: true });
  });

  test('D-03: validarRegistroCuenta aplica límite exacto de 50 caracteres (49, 50, 51) sin limitar contraseñas', () => {
    const ok49 = validarRegistroCuenta({
      nombre: 'A'.repeat(49),
      apellido: 'Perez',
      correo: 'ana@gmail.com',
      password: 'P'.repeat(60),
      confirmPassword: 'P'.repeat(60)
    });
    expect(ok49.ok).toBe(true);

    const ok50 = validarRegistroCuenta({
      nombre: 'A'.repeat(50),
      apellido: 'Perez',
      correo: 'ana@gmail.com',
      password: '123',
      confirmPassword: '123'
    });
    expect(ok50.ok).toBe(true);

    const fail51 = validarRegistroCuenta({
      nombre: 'A'.repeat(51),
      apellido: 'Perez',
      correo: 'ana@gmail.com',
      password: '123',
      confirmPassword: '123'
    });
    expect(fail51.ok).toBe(false);
    expect(fail51.mensaje).toContain('50');
  });

  test('D-05: validarTextoSeguro rechaza HTML/JS y escaparHtml neutraliza etiquetas', () => {
    const xss = "<script>alert('hackeado')</script>";
    expect(validarTextoSeguro(xss, 'El nombre').ok).toBe(false);
    expect(validarTextoSeguro('Juan Pérez', 'El nombre').ok).toBe(true);
    expect(escaparHtml(xss)).toBe('&lt;script&gt;alert(&#39;hackeado&#39;)&lt;/script&gt;');
  });
});
