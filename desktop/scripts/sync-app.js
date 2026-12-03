/* Copies the web app (index.html, css, js, data) nach desktop/app – vor jedem Start/Build. */
const fs = require('fs'), path = require('path');
const src = path.join(__dirname, '..', '..');
const dst = path.join(__dirname, '..', 'app');
fs.rmSync(dst, { recursive: true, force: true });
fs.mkdirSync(dst, { recursive: true });
for (const item of ['index.html', 'css', 'js', 'data']) fs.cpSync(path.join(src, item), path.join(dst, item), { recursive: true });
const count = d => fs.readdirSync(d, { withFileTypes: true }).reduce((n, e) => n + (e.isDirectory() ? count(path.join(d, e.name)) : 1), 0);
console.log(`Web-App kopiert: ${count(dst)} Dateien → ${dst}`);
