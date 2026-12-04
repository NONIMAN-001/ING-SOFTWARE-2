# Parking La Primera — Versión 2.0 (`parqueadero-js 2.0`)

Sistema de gestión y cobro de parqueadero para vehículos (`CARRO` y `MOTO`) desarrollado con **Electron**, **Node.js**, **HTML5**, **CSS3** y **JavaScript**, reestructurado con arquitectura modular, aislamiento de contexto (`contextBridge`), base de datos cifrada en `AppData` y suite de pruebas automatizadas.

## Tecnologías utilizadas
- **Electron** (`^30.0.0`)
- **JavaScript (CommonJS / ES2022)**, **HTML5**, **CSS3**
- **Criptografía nativa Node.js (`crypto` AES-256-GCM)** + **`safeStorage`** de Electron
- **Jest** (pruebas unitarias y de integración), **ESLint**, **Prettier**, **electron-builder**

## Requisitos
- Node.js >= 18.x
- npm >= 9.x
- Windows 10/11 (para ejecución nativa y futura compilación `.exe`)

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

# Generar instalador NSIS + portable (cuando se apruebe fase de producción)
npm run dist:win
```
