// Draws the installed app's icon with the cat's own artwork, into build/icon.ico (Windows) and build/icon.png (everything else).
// Run: npx electron scripts/make-app-icon.js
const { app, BrowserWindow } = require('electron');
const fs = require('fs');
const path = require('path');
const SIZES = [16, 20, 24, 32, 40, 48, 64, 128, 256];

// Runs in a page with the cat's artwork. A cat's face on a round-cornered tile, drawn afresh at each size rather than shrunk.
function draw(size) {
  const c = document.createElement('canvas'); c.width = c.height = size;
  const x = c.getContext('2d'), tiny = size < 40, r = size * 0.22, sky = x.createLinearGradient(0, 0, 0, size);
  sky.addColorStop(0, '#5cc3c4'); sky.addColorStop(1, '#22808f');
  x.beginPath(); x.roundRect(0, 0, size, size, r); x.fillStyle = sky; x.fill(); x.clip();
  const cat = { x: 0, y: 0, vx: 0, vy: 0, dir: 1, state: 'sit', t: 1, stateTime: 1, air: false, swat: 0, toYou: 1 }; // sitting, facing you
  for (let i = 0; i < 60; i++) catArt.animate(cat, 1 / 60);
  const scale = size / (tiny ? 27 : 28.5);
  x.translate(size * 0.465, size * (tiny ? 1.41 : 1.37)); x.scale(scale, scale);
  catArt.drawCoat(x, cat, catCoats.builtIn[0], 1, { extras: false });
  return { png: c.toDataURL('image/png').split(',')[1], pixels: [...x.getImageData(0, 0, size, size).data] };
}
// An .ico is a list of pictures: plain 32-bit bitmaps, which everything can read, and a PNG for the largest.
function bitmap(size, pixels) {
  const mask = Math.ceil(size / 32) * 4, b = Buffer.alloc(40 + size * size * 4 + mask * size);
  b.writeUInt32LE(40, 0); b.writeInt32LE(size, 4); b.writeInt32LE(size * 2, 8); b.writeUInt16LE(1, 12); b.writeUInt16LE(32, 14); b.writeUInt32LE(size * size * 4, 20);
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) { // from the bottom row up, blue first
    const from = ((size - 1 - y) * size + x) * 4, to = 40 + (y * size + x) * 4;
    b[to] = pixels[from + 2]; b[to + 1] = pixels[from + 1]; b[to + 2] = pixels[from]; b[to + 3] = pixels[from + 3];
    if (!pixels[from + 3]) b[40 + size * size * 4 + y * mask + (x >> 3)] |= 0x80 >> (x & 7);
  }
  return b;
}
function ico(images) {
  const head = Buffer.alloc(6 + images.length * 16);
  head.writeUInt16LE(1, 2); head.writeUInt16LE(images.length, 4);
  let at = head.length;
  images.forEach(({ size, data }, i) => {
    const e = 6 + i * 16;
    head[e] = head[e + 1] = size % 256; head.writeUInt16LE(1, e + 4); head.writeUInt16LE(32, e + 6); head.writeUInt32LE(data.length, e + 8); head.writeUInt32LE(at, e + 12);
    at += data.length;
  });
  return Buffer.concat([head, ...images.map((i) => i.data)]);
}

app.whenReady().then(async () => {
  const page = new BrowserWindow({ show: false });
  await page.loadURL('about:blank');
  const art = ['coats', 'cat-motion', 'cat-art'].map((name) => fs.readFileSync(path.join(__dirname, '..', 'renderer', `${name}.js`), 'utf8')).join('\n');
  await page.webContents.executeJavaScript(`${art}\n;0`);
  const render = (size) => page.webContents.executeJavaScript(`(${draw})(${size})`);
  const images = [];
  for (const size of SIZES) { const { png, pixels } = await render(size); images.push({ size, data: size === 256 ? Buffer.from(png, 'base64') : bitmap(size, pixels) }); }
  const build = path.join(__dirname, '..', 'build');
  fs.mkdirSync(build, { recursive: true });
  fs.writeFileSync(path.join(build, 'icon.ico'), ico(images));
  fs.writeFileSync(path.join(build, 'icon.png'), Buffer.from((await render(1024)).png, 'base64'));
  app.quit();
}).catch((error) => { console.error(error); app.exit(1); });
