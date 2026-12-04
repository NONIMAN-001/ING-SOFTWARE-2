const { ROLES } = require('../../shared/constants');
const { hashSha256 } = require('../../shared/utils/hashUtils');
const { validarRegistroCuenta } = require('../../shared/validators/accountValidator');

class UserService {
  constructor(userRepo, authService) {
    this.userRepo = userRepo;
    this.authService = authService;
  }

  listarUsuarios(filtro = '') {
    const lista = this.userRepo.findAll().map((u) => ({
      usuario: u.usuario,
      nombre: u.nombre,
      telefono: u.telefono || '',
      cedula: u.cedula || '',
      rol: u.rol || ROLES.CAJERO
    }));

    const filtroNorm = String(filtro || '').trim().toLowerCase();
    if (!filtroNorm) return lista;

    return lista.filter((u) =>
      (u.nombre || '').toLowerCase().includes(filtroNorm) ||
      (u.usuario || '').toLowerCase().includes(filtroNorm) ||
      (u.cedula || '').toLowerCase().includes(filtroNorm)
    );
  }

  crearCuentaPublica(datos) {
    const validacion = validarRegistroCuenta(datos);
    if (!validacion.ok) {
      return { exito: false, mensaje: validacion.mensaje };
    }

    const correo = String(datos.correo).trim();
    const existente = this.userRepo.findByUsername(correo);
    if (existente) {
      return { exito: false, mensaje: 'Ya existe una cuenta registrada con este correo o usuario.' };
    }

    const nuevoUsuario = {
      usuario: correo,
      clave: hashSha256(datos.password),
      nombre: `${String(datos.nombre).trim()} ${String(datos.apellido).trim()}`,
      rol: ROLES.CAJERO
    };

    const ok = this.userRepo.create(nuevoUsuario);
    return ok
      ? { exito: true, mensaje: '¡Cuenta creada con éxito! Redirigiendo...' }
      : { exito: false, mensaje: 'Error al guardar en la base de datos. Verifique los permisos.' };
  }

  crearUsuarioAdmin({ nombre, usuario, telefono, password, confirmPassword, adminPassword }) {
    const nom = String(nombre || '').trim();
    const usr = String(usuario || '').trim();
    const pass = String(password || '');
    const conf = String(confirmPassword || '');

    if (!nom || !usr || !pass) {
      return { exito: false, mensaje: 'Nombre, usuario y contraseña son requeridos.' };
    }
    if (pass !== conf) {
      return { exito: false, mensaje: 'La contraseña y la confirmación no son iguales.' };
    }
    if (!adminPassword || !this.authService.verificarPasswordAdmin(adminPassword)) {
      return { exito: false, mensaje: 'Contraseña de administrador incorrecta. Autorización denegada.' };
    }
    if (this.userRepo.findByUsername(usr)) {
      return { exito: false, mensaje: 'Ya existe una cuenta con este nombre de usuario o correo.' };
    }

    const ok = this.userRepo.create({
      usuario: usr,
      nombre: nom,
      telefono: String(telefono || '').trim(),
      clave: hashSha256(pass),
      rol: ROLES.CAJERO
    });

    return ok
      ? { exito: true, mensaje: `Cuenta de ${nom} creada exitosamente.` }
      : { exito: false, mensaje: 'Ocurrió un error al guardar el usuario.' };
  }

  actualizarUsuario({ usuarioOriginal, nuevoNombre, nuevoUsuario, nuevoTelefono, nuevaPass, confirmPass, adminPassword }) {
    const nom = String(nuevoNombre || '').trim();
    const usr = String(nuevoUsuario || '').trim();

    if (!nom || !usr) {
      return { exito: false, mensaje: 'El nombre y el usuario no pueden estar vacíos.' };
    }
    if (nuevaPass && nuevaPass !== confirmPass) {
      return { exito: false, mensaje: 'La nueva contraseña y la confirmación no son iguales.' };
    }
    if (!adminPassword || !this.authService.verificarPasswordAdmin(adminPassword)) {
      return { exito: false, mensaje: 'Contraseña de administrador incorrecta. No se aplicaron los cambios.' };
    }

    const actual = this.userRepo.findByUsername(usuarioOriginal);
    if (!actual) {
      return { exito: false, mensaje: 'No se encontró el registro original.' };
    }

    if (usr.toLowerCase() !== String(usuarioOriginal).toLowerCase()) {
      if (this.userRepo.findByUsername(usr)) {
        return { exito: false, mensaje: 'El nombre de usuario o correo ya está registrado.' };
      }
    }

    const campos = {
      nombre: nom,
      usuario: usr,
      telefono: String(nuevoTelefono || '').trim()
    };

    if (nuevaPass) {
      campos.clave = hashSha256(nuevaPass);
    }

    const ok = this.userRepo.update(actual.usuario, campos);
    return ok
      ? { exito: true, mensaje: `Los datos de ${nom} se actualizaron correctamente.` }
      : { exito: false, mensaje: 'No se pudo guardar en la base de datos.' };
  }

  eliminarUsuario(usuario, adminPassword) {
    if (!adminPassword || !this.authService.verificarPasswordAdmin(adminPassword)) {
      return { exito: false, mensaje: 'Contraseña de administrador incorrecta. No se eliminó el usuario.' };
    }
    const ok = this.userRepo.delete(usuario);
    return ok
      ? { exito: true, mensaje: `El usuario ${usuario} ha sido eliminado del sistema.` }
      : { exito: false, mensaje: 'No se encontró el usuario a eliminar.' };
  }
}

module.exports = { UserService };
