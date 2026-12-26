const fs = require('node:fs');
const path = require('node:path');

const rootDir = path.resolve(__dirname, '..');
const distDir = path.join(rootDir, 'dist');
const webDir = path.join(__dirname, 'web');
const assetsDir = path.join(__dirname, 'assets');
const iconSrc = path.join(rootDir, 'public', 'icons', 'icon-512.png');

if (!fs.existsSync(distDir)) {
  console.error('[Desktop] Missing ../dist directory. Run `VITE_BASE_PATH=./ npm run build` from repo root first.');
  process.exit(1);
}

fs.rmSync(webDir, { recursive: true, force: true });
fs.cpSync(distDir, webDir, { recursive: true });

fs.mkdirSync(assetsDir, { recursive: true });
if (fs.existsSync(iconSrc)) {
  fs.copyFileSync(iconSrc, path.join(assetsDir, 'icon.png'));
}

console.log('[Desktop] Copied web assets into desktop/web and desktop/assets/icon.png.');
