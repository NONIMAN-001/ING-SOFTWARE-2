const { ROLES, MAX_PERSONAL_FIELD_LENGTH } = require('../../shared/constants');
const { hashPassword } = require('../../shared/utils/hashUtils');
const {
  validarRegistroCuenta,
  validarConfirmacionContrasenas
} = require('../../shared/validators/accountValidator');
const { validarTextoSeguro } = require('../../shared/validators/textValidator');

class UserService {
  constructor(userRepo, authService) {
    this.userRepo = userRepo;
    this.authService = authService;
  }

  // D-07: Búsqueda parcial insensible a mayúsculas sobre todos los campos relevantes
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

    return lista.filter((u) => {
      const campos = [u.nombre, u.usuario, u.cedula, u.telefono, u.rol];
      return campos.some((val) => String(val || '').toLowerCase().includes(filtroNorm));
    });
  }

  crearCuentaPublica(datos) {
    const validacion = validarRegistroCuenta(datos);
    if (!validacion.ok) {
      return { exito: false, mensaje: validacion.mensaje };
    }

    // DF-02: Exigir contraseña de administrador verificada en proceso principal
    const adminPassword = datos && datos.adminPassword ? String(datos.adminPassword).trim() : '';
    if (!adminPassword || !this.authService.verificarPasswordAdmin(adminPassword)) {
      return {
        exito: false,
        mensaje: 'Contraseña del administrador incorrecta o vacía. Autorización denegada.'
      };
    }

    const correo = String(datos.correo).trim();
    const existente = this.userRepo.findByUsername(correo);
    if (existente) {
      return { exito: false, mensaje: 'Ya existe una cuenta registrada con este correo o usuario.' };
    }

    const nuevoUsuario = {
      usuario: correo,
      clave: hashPassword(datos.password),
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
    const tel = String(telefono || '').trim();

    if (!nom || !usr) {
      return { exito: false, mensaje: 'Nombre y usuario son requeridos.' };
    }

    const seguroNom = validarTextoSeguro(nom, 'El nombre');
    if (!seguroNom.ok) return { exito: false, mensaje: seguroNom.mensaje };
    const seguroUsr = validarTextoSeguro(usr, 'El usuario');
    if (!seguroUsr.ok) return { exito: false, mensaje: seguroUsr.mensaje };

    if (
      nom.length > MAX_PERSONAL_FIELD_LENGTH ||
      usr.length > MAX_PERSONAL_FIELD_LENGTH ||
      tel.length > MAX_PERSONAL_FIELD_LENGTH
    ) {
      return {
        exito: false,
        mensaje: `Los datos personales no pueden superar los ${MAX_PERSONAL_FIELD_LENGTH} caracteres.`
      };
    }

    const valPass = validarConfirmacionContrasenas(password, confirmPassword);
    if (!valPass.ok) {
      return { exito: false, mensaje: valPass.mensaje };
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
      telefono: tel,
      clave: hashPassword(String(password)),
      rol: ROLES.CAJERO
    });

    return ok
      ? { exito: true, mensaje: `Cuenta de ${nom} creada exitosamente.` }
      : { exito: false, mensaje: 'Ocurrió un error al guardar el usuario.' };
  }

  actualizarUsuario({ usuarioOriginal, nuevoNombre, nuevoUsuario, nuevoTelefono, nuevaPass, confirmPass, adminPassword }) {
    const nom = String(nuevoNombre || '').trim();
    const usr = String(nuevoUsuario || '').trim();
    const tel = String(nuevoTelefono || '').trim();

    if (!nom || !usr) {
      return { exito: false, mensaje: 'El nombre y el usuario no pueden estar vacíos.' };
    }

    const seguroNom = validarTextoSeguro(nom, 'El nombre');
    if (!seguroNom.ok) return { exito: false, mensaje: seguroNom.mensaje };
    const seguroUsr = validarTextoSeguro(usr, 'El usuario');
    if (!seguroUsr.ok) return { exito: false, mensaje: seguroUsr.mensaje };

    if (
      nom.length > MAX_PERSONAL_FIELD_LENGTH ||
      usr.length > MAX_PERSONAL_FIELD_LENGTH ||
      tel.length > MAX_PERSONAL_FIELD_LENGTH
    ) {
      return {
        exito: false,
        mensaje: `Los datos personales no pueden superar los ${MAX_PERSONAL_FIELD_LENGTH} caracteres.`
      };
    }

    if ((nuevaPass || confirmPass) && nuevaPass !== confirmPass) {
      return { exito: false, mensaje: 'Las contraseñas no coinciden' };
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
      telefono: tel
    };

    if (nuevaPass) {
      campos.clave = hashPassword(nuevaPass);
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
    const sesion = this.authService.obtenerSesionActiva ? this.authService.obtenerSesionActiva() : null;
    if (sesion && sesion.usuario && sesion.usuario.toLowerCase() === String(usuario || '').toLowerCase()) {
      return { exito: false, mensaje: 'No puede eliminar su propia cuenta mientras la sesión está activa.' };
    }
    const objetivo = this.userRepo.findByUsername(usuario);
    if (!objetivo) {
      return { exito: false, mensaje: 'No se encontró el usuario a eliminar.' };
    }
    const rolObj = String(objetivo.rol || '').toLowerCase();
    if (rolObj === ROLES.ADMIN || rolObj === 'admin') {
      const admins = this.userRepo.findAll().filter((u) => {
        const r = String(u.rol || '').toLowerCase();
        return r === ROLES.ADMIN || r === 'admin';
      });
      if (admins.length <= 1) {
        return { exito: false, mensaje: 'No se puede eliminar al único administrador del sistema.' };
      }
    }
    const ok = this.userRepo.delete(objetivo.usuario);
    return ok
      ? { exito: true, mensaje: `El usuario ${objetivo.usuario} ha sido eliminado del sistema.` }
      : { exito: false, mensaje: 'No se encontró el usuario a eliminar.' };
  }
}

module.exports = { UserService };
