# Parking La Primera — Versión 2.0 (`parqueadero-js 2.0`)

Sistema de gestión y cobro de parqueadero para vehículos (`CARRO` y `MOTO`) desarrollado con **Electron**, **Node.js**, **HTML5**, **CSS3** y **JavaScript**, reestructurado con arquitectura modular, aislamiento de contexto (`contextBridge`), base de datos cifrada en `AppData` y suite de pruebas automatizadas.

## Descarga
Versión actual: **v2.1.0** para Windows 10/11 (64 bits). No requiere instalar Node.js ni otras dependencias.

- **[Descargar instalador (recomendado)](https://github.com/NONIMAN-001/ING-SOFTWARE-2/releases/download/v2.1.0/Parking.La.Primera.Setup.2.1.0.exe)**: crea accesos directos en el escritorio y el menú Inicio.
- **[Descargar versión portable](https://github.com/NONIMAN-001/ING-SOFTWARE-2/releases/download/v2.1.0/Parking.La.Primera.2.1.0.exe)**: se ejecuta sin instalar.
- [Ver todas las versiones](https://github.com/NONIMAN-001/ING-SOFTWARE-2/releases)

> Si Windows muestra **"Windows protegió su PC"**, haz clic en *Más información → Ejecutar de todas formas* (el ejecutable no tiene firma digital).

## Tecnologías utilizadas
- **Electron** (`^45.7.0`) + **`@electron/fuses`** (`^2.1.3`)
- **JavaScript (CommonJS / ES2022)**, **HTML5**, **CSS3**
- **Criptografía nativa Node.js (`crypto` AES-256-GCM)** + **`safeStorage`** de Electron
- **Jest** (pruebas unitarias y de integración), **ESLint**, **Prettier**, **electron-builder** (`^26.18.0`)

## Requisitos
- Node.js >= 22.12.0 (en Node 22.11.0 usar `NODE_OPTIONS=--experimental-require-module` al instalar Electron)
- npm >= 10.x
- Windows 10/11 64 bits (para ejecución nativa y compilación `.exe`)

## Instalación
```bash
npm install
```

## Ejecución
```bash
# Modo normal
npm start

# Modo desarrollo con depuración remota
npm run start:dev
```

## Pruebas y Calidad
```bash
# Ejecutar todas las pruebas (unitarias + integración)
npm test

# Solo unitarias
npm run test:unit

# Solo integración y persistencia
npm run test:integration

# Linter y formato
npm run lint
npm run format:check
```

## Construcción / Empaquetado (Preparación)
```bash
# Verificar archivos requeridos para empaquetado
npm run build:verify

# Empaquetado de directorio (sin instalador)
npm run pack:win

# Generar instalador NSIS 64 bits (`dist/Parqueadero-Setup-2.0.exe`)
npm run dist:win
```

## Persistencia, Respaldos y Limitación de `safeStorage`
- La base de datos (`db.json` cifrado con AES-256-GCM), la clave (`db.key`) y los respaldos se almacenan en `%APPDATA%\parqueadero-js` (`app.getPath('userData')`), fuera de la carpeta de instalación.
- El instalador NSIS tiene `deleteAppDataOnUninstall: false`: las actualizaciones y desinstalaciones conservan intactos los datos del parqueadero.
- **Limitación de portabilidad (`safeStorage` / Windows DPAPI):** El archivo `db.key` está cifrado mediante DPAPI vinculado al **usuario de Windows y equipo actual**. Copiar únicamente `db.json` y `db.key` a otro equipo o a otra cuenta de Windows impedirá descifrar `db.json`. Antes de migrar de equipo, debe realizarse una exportación/respaldo descifrado controlado o migración desde la sesión original de Windows.
