/* Erzeugt build/icon.png (512×512) aus einer SVG – Aufruf: npx electron scripts/make-icon.js */
const { app, BrowserWindow } = require('electron');
const fs = require('fs'), path = require('path');
const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512">
  <defs><linearGradient id="g" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#1a7fe0"/><stop offset="1" stop-color="#0b5cad"/></linearGradient></defs>
  <rect x="16" y="16" width="480" height="480" rx="104" fill="url(#g)"/>
  <path d="M256 92 132 142v92c0 86 54 160 124 186 70-26 124-100 124-186v-92z" fill="none" stroke="#fff" stroke-width="30" stroke-linejoin="round"/>
  <path d="m196 262 42 42 82-90" fill="none" stroke="#fff" stroke-width="32" stroke-linecap="round" stroke-linejoin="round"/>
</svg>`;
app.whenReady().then(async () => {
  const win = new BrowserWindow({ width: 512, height: 512, show: false, frame: false, transparent: true, useContentSize: true, webPreferences: { offscreen: true } });
  await win.loadURL('data:text/html,' + encodeURIComponent(`<html><body style="margin:0;background:transparent">${svg.replace('<svg ', '<svg width="512" height="512" ')}</body></html>`));
  await new Promise(r => setTimeout(r, 300));
  const img = await win.webContents.capturePage({ x: 0, y: 0, width: 512, height: 512 });
  const out = path.join(__dirname, '..', 'build', 'icon.png');
  fs.mkdirSync(path.dirname(out), { recursive: true });
  fs.writeFileSync(out, img.resize({ width: 512, height: 512 }).toPNG());
  console.log('Icon geschrieben:', out);
  app.quit();
});
