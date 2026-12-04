const fs = require('fs');
const path = require('path');

const rootDir = path.resolve(__dirname, '..');
const pkg = require(path.join(rootDir, 'package.json'));

const requiredPaths = [
  pkg.main,
  'src/preload/preload.js',
  'src/main/window.js',
  'src/renderer/pages/index.html',
  'src/renderer/assets/sistem parking.ico',
  pkg.build && pkg.build.win && pkg.build.win.icon
].filter(Boolean);

let allOk = true;
for (const rel of requiredPaths) {
  const full = path.join(rootDir, rel);
  const exists = fs.existsSync(full);
  console.log(`[${exists ? 'OK' : 'MISSING'}] ${rel}`);
  if (!exists) allOk = false;
}

if (!allOk) {
  console.error('Faltan archivos requeridos para el empaquetado.');
  process.exit(1);
}

console.log('Configuración de empaquetado verificada correctamente.');
