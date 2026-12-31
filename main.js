const { app, BrowserWindow, globalShortcut, screen, ipcMain, clipboard, safeStorage } = require('electron');
const fs = require('fs');
const path = require('path');
const { makeFish } = require('./fish.js');
const { getPhoto } = require('./photos.js');
const { Vault } = require('./vault.js');

const TANK_WIDTH = 420;
const TANK_HEIGHT = 260;   // 120 of air (for the text card) above 140 of ocean
const WATER_TOP = 120;
const GAP = 12;
const MAX_FISH = 25;
let tank;
let ocean;                 // the large ocean window
let book;                  // the collection book window
let tankWasVisible = false; // so the small tank comes back when the ocean closes
let overlay;               // a see-through window over the screen where the flight happens
let dragTimer = null;
const clips = new Map();   // id -> { text, length, kind, seed }, kept in memory only
let collection = [];       // every animal you ever got (no copied text is saved)
const pending = new Map(); // id -> fish still flying to the tank
let nextId = 1;
let vault;                 // the Big Fish's belly (private copies, encrypted)
let armed = false;         // the next copy goes to the Big Fish instead of becoming an animal
let armTimer = null;
let pendingSecret = null;  // swallowed, waiting for you to name it
let keywordWin = null;
let bellyWin = null;
let fromVault = null;      // a secret we put on the clipboard: it must not become a fish

const collectionFile = () => path.join(app.getPath('userData'), 'collection.json');
const positionFile = () => path.join(app.getPath('userData'), 'position2.json');

function defaultPosition() {
  const { x, y, width, height } = screen.getPrimaryDisplay().workArea;
  return { x: x + width - TANK_WIDTH - GAP, y: y + height - TANK_HEIGHT - GAP };
}

function loadPosition() {
  try {
    const saved = JSON.parse(fs.readFileSync(positionFile(), 'utf8'));
    // ignore a saved spot that is no longer on any screen
    const visible = screen.getAllDisplays().some(({ workArea: a }) =>
      saved.x + TANK_WIDTH / 2 >= a.x && saved.x + TANK_WIDTH / 2 <= a.x + a.width &&
      saved.y >= a.y && saved.y <= a.y + a.height - 30);
    if (visible) return saved;
  } catch {
    // no saved position yet
  }
  return defaultPosition();
}

function overlayWindow(options) {
  return new BrowserWindow({
    frame: false,
    transparent: true,
    resizable: false,
    hasShadow: false,
    skipTaskbar: true,
    alwaysOnTop: true,
    focusable: false,
    show: false,
    webPreferences: { preload: path.join(__dirname, 'preload.js') },
    ...options
  });
}

function createWindows() {
  tank = overlayWindow({ ...loadPosition(), width: TANK_WIDTH, height: TANK_HEIGHT });
  tank.setIgnoreMouseEvents(true);
  tank.loadFile('tank.html');

  overlay = overlayWindow({ width: 800, height: 600 });
  overlay.setIgnoreMouseEvents(true);
  overlay.setAlwaysOnTop(true, 'screen-saver');
  overlay.loadFile('fly.html');

  // tell the tank where the mouse is, even while clicks pass through
  setInterval(() => {
    if (tank.isDestroyed() || !tank.isVisible()) return;
    const mouse = screen.getCursorScreenPoint();
    const bounds = tank.getContentBounds();
    tank.webContents.send('cursor', { x: mouse.x - bounds.x, y: mouse.y - bounds.y });
  }, 30);
}

function stopDrag() {
  if (!dragTimer) return;
  clearInterval(dragTimer);
  dragTimer = null;
  console.log('Dropped the tank');
  const [x, y] = tank.getPosition();
  fs.writeFileSync(positionFile(), JSON.stringify({ x, y }));
}

function startDrag(centerOnMouse) {
  stopDrag();
  console.log('Picked up the tank');
  tank.setIgnoreMouseEvents(false);
  const cursor = screen.getCursorScreenPoint();
  const [x, y] = tank.getPosition();
  const offset = centerOnMouse
    ? { x: TANK_WIDTH / 2, y: TANK_HEIGHT / 2 }
    : { x: cursor.x - x, y: cursor.y - y };
  dragTimer = setInterval(() => {
    const now = screen.getCursorScreenPoint();
    tank.setBounds({ x: now.x - offset.x, y: now.y - offset.y, width: TANK_WIDTH, height: TANK_HEIGHT });
  }, 16);
}

ipcMain.on('set-solid', (event, solid) => tank.setIgnoreMouseEvents(!solid));
ipcMain.on('drag-start', () => startDrag(false));
ipcMain.on('drag-end', stopDrag);

ipcMain.handle('get-clip', (event, id) => clips.get(id)?.text ?? null);

ipcMain.handle('copy-clip', async (event, id) => {
  const clip = clips.get(id);
  if (!clip) return false;
  fromVault = clip.text;   // copying a fish must not create a second one
  await clipboard.writeText(clip.text);
  return true;
});

function record(clip) {
  const fish = makeFish(clip.seed, clip.length);
  collection.push({
    species: fish.sp, rarity: fish.rarity, slot: fish.slot,
    length: clip.length, date: new Date().toISOString().slice(0, 10)
  });
  try { fs.writeFileSync(collectionFile(), JSON.stringify(collection)); } catch { /* not important */ }
}

// the flight is over: the animal swims into the tank
ipcMain.on('fly-done', (event, id) => {
  const clip = pending.get(id);
  pending.delete(id);
  if (!clip) return;
  record(clip);
  tank.webContents.send('new-clip', clip);
  sendOcean();
  sendBook();
});
ipcMain.on('fly-idle', () => overlay.hide());

// ---------- the Big Fish: private copies ----------
function overlayGeometry() {
  const cursor = screen.getCursorScreenPoint();
  const b = screen.getDisplayNearestPoint(cursor).bounds;
  overlay.setBounds({ x: b.x, y: b.y, width: b.width, height: b.height - 1 });
  overlay.showInactive();
  const t = tank.getBounds();
  return { cursor, from: { x: cursor.x - b.x, y: cursor.y - b.y }, tankRect: { x: t.x - b.x, y: t.y - b.y, w: t.width, h: t.height }, tankVisible: tank.isVisible() };
}
const keywords = () => vault.list().map((i) => i.keyword);
ipcMain.handle('hide-clip', (event, id) => {
  const clip = clips.get(id);
  if (!clip || pendingSecret !== null || keywordWin) return false;
  pendingSecret = clip.text;
  clips.delete(id);
  promptKeyword();
  return true;
});
ipcMain.on('spot', (event, text) => { if (tank && !tank.isDestroyed()) tank.webContents.send('spot', String(text || '')); if (ocean && !ocean.isDestroyed()) ocean.webContents.send('spot', String(text || '')); });
function broadcastSecrets() {
  if (tank && !tank.isDestroyed()) tank.webContents.send('secrets', vault.list());
  if (ocean && !ocean.isDestroyed()) ocean.webContents.send('secrets', vault.list());
  if (bellyWin && !bellyWin.isDestroyed()) bellyWin.webContents.reload();
}
function setArmed(on) {
  armed = on;
  clearTimeout(armTimer);
  if (on) {
    const g = overlayGeometry();
    overlay.webContents.send('arm', { on: true, keywords: keywords(), tankRect: g.tankRect });
    armTimer = setTimeout(() => setArmed(false), 45000);   // the Big Fish gets tired of waiting
    console.log('Big Fish is hungry: the next copy will be swallowed');
  } else if (overlay && !overlay.isDestroyed()) {
    overlay.webContents.send('arm', { on: false });
  }
}
function swallow(text) {            // the text is never sent to a window: the animation only shows dots
  armed = false;
  clearTimeout(armTimer);
  pendingSecret = text;
  const g = overlayGeometry();
  overlay.webContents.send('swallow', { length: text.length, from: g.from, tankRect: g.tankRect });
  console.log('Big Fish swallowed a secret');
  setTimeout(() => { if (pendingSecret !== null && !keywordWin) promptKeyword(); }, 6000);   // in case the animation never reports back
}
ipcMain.on('swallow-done', promptKeyword);
function promptKeyword() {
  if (pendingSecret === null || keywordWin) return;
  if (overlay && !overlay.isDestroyed()) overlay.webContents.send('arm', { on: false });
  const area = screen.getDisplayNearestPoint(screen.getCursorScreenPoint()).workArea;
  keywordWin = new BrowserWindow({
    width: 380, height: 215, x: Math.round(area.x + area.width / 2 - 190), y: Math.round(area.y + area.height / 2 - 108),
    frame: false, resizable: false, alwaysOnTop: true, skipTaskbar: true, backgroundColor: '#1a1140',
    webPreferences: { preload: path.join(__dirname, 'preload.js') }
  });
  keywordWin.loadFile('keyword.html');
  keywordWin.on('closed', () => { keywordWin = null; keepSecret(''); });   // closing it counts as "skip"
}
function keepSecret(name) {
  if (pendingSecret === null) return;
  const text = pendingSecret;
  pendingSecret = null;
  vault.ready.then(() => { vault.add(name, text); broadcastSecrets(); });
  setTimeout(async () => { if ((await clipboard.readText()) === text) clipboard.clear(); }, 30000);   // do not leave a secret on the clipboard
  console.log(`Saved the secret (${vault.persistent ? 'encrypted' : 'memory only'})`);
}
ipcMain.on('keyword-submit', (event, name) => {
  keepSecret(String(name || ''));
  if (keywordWin && !keywordWin.isDestroyed()) keywordWin.close();
});
ipcMain.handle('secrets-keywords', async () => { await vault.ready; return vault.list(); });
ipcMain.handle('belly-list', async () => { await vault.ready; return { items: vault.list(), persistent: vault.persistent }; });
ipcMain.handle('belly-copy', async (event, id) => {
  const text = vault.get(id);
  if (text === null) return false;
  fromVault = text;
  await clipboard.writeText(text);
  setTimeout(async () => { if ((await clipboard.readText()) === text) clipboard.clear(); }, 20000);
  return true;
});
ipcMain.handle('belly-forget', (event, id) => { vault.remove(id); broadcastSecrets(); return true; });
function openBelly() {
  if (bellyWin && !bellyWin.isDestroyed()) { bellyWin.show(); bellyWin.focus(); return; }
  const area = screen.getDisplayNearestPoint(screen.getCursorScreenPoint()).workArea;
  // a short search box that sits just above the pond
  let x = Math.round(area.x + area.width / 2 - 180), y = area.y + 40;
  if (tank && !tank.isDestroyed() && tank.isVisible()) {
    const pond = tank.getBounds();
    x = Math.round(pond.x + pond.width / 2 - 180);
    y = Math.max(area.y, pond.y + 100 - 220);
  }
  bellyWin = new BrowserWindow({
    width: 360, height: 220, x, y,
    frame: false, alwaysOnTop: true, skipTaskbar: false, backgroundColor: '#150e38',
    webPreferences: { preload: path.join(__dirname, 'preload.js') }
  });
  bellyWin.loadFile('belly.html');
  bellyWin.on('closed', () => { bellyWin = null; });
}
ipcMain.on('open-belly', openBelly);
ipcMain.on('close-belly', () => { if (bellyWin && !bellyWin.isDestroyed()) bellyWin.close(); });

function sendOcean() {
  if (!ocean || ocean.isDestroyed()) return;
  ocean.webContents.send('ocean-data', [...clips].map(([id, c]) => ({ id, ...c })));
}

function openOcean() {
  if (ocean && !ocean.isDestroyed()) { ocean.show(); ocean.focus(); return; }
  hideTank();
  const area = screen.getDisplayNearestPoint(screen.getCursorScreenPoint()).workArea;
  const width = Math.min(1100, area.width - 80), height = Math.min(720, area.height - 80);
  ocean = new BrowserWindow({
    width, height, frame: false, backgroundColor: '#02111d',
    x: Math.round(area.x + (area.width - width) / 2), y: Math.round(area.y + (area.height - height) / 2),
    webPreferences: { preload: path.join(__dirname, 'preload.js') }
  });
  ocean.loadFile('ocean.html');
  ocean.webContents.once('did-finish-load', sendOcean);
  ocean.on('closed', () => { ocean = null; restoreTank(); });
}

// the small tank hides while a large window is open, and returns when the last one closes
let hiddenCount = 0;
function hideTank() {
  if (hiddenCount++ > 0) return;
  tankWasVisible = tank.isVisible();
  if (tankWasVisible) { stopDrag(); tank.hide(); }
}
function restoreTank() {
  if (--hiddenCount === 0 && tankWasVisible) tank.showInactive();
}

function sendBook() {
  if (book && !book.isDestroyed()) book.webContents.send('book-data', collection);
}

function openBook() {
  if (book && !book.isDestroyed()) { book.show(); book.focus(); return; }
  hideTank();
  const area = screen.getDisplayNearestPoint(screen.getCursorScreenPoint()).workArea;
  const width = Math.min(1100, area.width - 80), height = Math.min(720, area.height - 80);
  book = new BrowserWindow({
    width, height, frame: false, backgroundColor: '#02111d',
    x: Math.round(area.x + (area.width - width) / 2) + 20, y: Math.round(area.y + (area.height - height) / 2) + 20,
    webPreferences: { preload: path.join(__dirname, 'preload.js') }
  });
  book.loadFile('book.html');
  book.webContents.once('did-finish-load', sendBook);
  book.on('closed', () => { book = null; restoreTank(); });
}
ipcMain.handle('photo', async (event, species) => {
  try { return await getPhoto(species, path.join(app.getPath('userData'), 'photos')); }
  catch (error) { console.log(`No photo for ${species}: ${error.message}`); return null; }
});
ipcMain.on('close-book', () => { if (book && !book.isDestroyed()) book.close(); });
ipcMain.on('open-ocean', openOcean);
ipcMain.on('close-ocean', () => { if (ocean && !ocean.isDestroyed()) ocean.close(); });
ipcMain.on('open-book', openBook);

function kindOf(text) {
  if (/^https?:\/\/\S+$/i.test(text.trim())) return 'link';
  if (/[{};]|=>|\bdef |\bimport /.test(text)) return 'code';
  return 'text';
}

function hash(text) {
  let h = 5381;
  for (const ch of text) h = ((h * 33) ^ ch.codePointAt(0)) >>> 0;
  return h;
}

// the animal starts at your mouse pointer, where you probably copied the text
function startFlight(clip, text) {
  const cursor = screen.getCursorScreenPoint();
  const b = screen.getDisplayNearestPoint(cursor).bounds;
  overlay.setBounds({ x: b.x, y: b.y, width: b.width, height: b.height - 1 });
  overlay.showInactive();
  const t = tank.getBounds();
  clip.spawnX = 60 + Math.random() * (TANK_WIDTH - 120);
  pending.set(clip.id, clip);
  overlay.webContents.send('fly', {
    ...clip, text,
    tankRect: { x: t.x - b.x, y: t.y - b.y, w: t.width, h: t.height },
    from: { x: cursor.x - b.x, y: cursor.y - b.y },
    to: { x: t.x + clip.spawnX - b.x, y: t.y + WATER_TOP - b.y },
    tankVisible: tank.isVisible()
  });
}

// Windows gives Electron no "copied" event, so we look twice a second.
// readText() returns a Promise in Electron 44+, so we await it.
async function watchClipboard() {
  let last = await clipboard.readText();   // ignore what was copied before start

  async function check() {
    try {
      const text = await clipboard.readText();
      if (text !== last) {
        last = text;
        if (armed && text.trim()) swallow(text);          // private mode: never becomes an animal
        else if (text.trim() && text !== fromVault && ![...clips.values()].some((c) => c.text === text)) {
          const id = nextId++;
          const clip = { id, length: text.length, kind: kindOf(text), seed: hash(text) };
          clips.set(id, { text, length: clip.length, kind: clip.kind, seed: clip.seed });
          if (clips.size > MAX_FISH) clips.delete(clips.keys().next().value);
          console.log(`Copied ${text.length} characters -> new animal`);
          startFlight(clip, text);
        }
      }
    } catch (error) {
      console.log('Could not read the clipboard:', error.message);
    }
    setTimeout(check, 500);   // schedule the next look after this one ends
  }
  check();
}

function toggleTank() {
  const open = [ocean, book].filter((w) => w && !w.isDestroyed());
  if (open.length) {   // the hotkey closes the big windows and brings the small tank back
    tankWasVisible = true;
    open.forEach((w) => w.close());
    return;
  }
  if (tank.isVisible()) {
    stopDrag();
    tank.hide();
  } else {
    tank.showInactive();
  }
}

app.whenReady().then(() => {
  vault = new Vault(path.join(app.getPath('userData'), 'secrets.bin'), safeStorage);
  try { collection = JSON.parse(fs.readFileSync(collectionFile(), 'utf8')); } catch { collection = []; }
  createWindows();
  watchClipboard();
  if (!globalShortcut.register('Control+Alt+F', toggleTank)) {
    console.log('Ctrl+Alt+F is already used by another app.');
  }
  // grab the tank: it jumps under your mouse, move it, click to drop it
  globalShortcut.register('Control+Alt+G', () => {
    if (!tank.isVisible()) tank.showInactive();
    startDrag(true);
    tank.webContents.send('grab');
  });
  // feed the Big Fish: press it, then copy something private. Press again to cancel.
  globalShortcut.register('Control+Alt+B', () => setArmed(!armed));
  globalShortcut.register('Control+Alt+Q', () => app.quit());
  console.log('Fishbowl is running. Ctrl+Alt+F shows the tank, Ctrl+Alt+G moves it, Ctrl+Alt+B feeds the Big Fish.');
});

app.on('will-quit', () => globalShortcut.unregisterAll());