'use strict';
const { app, BrowserWindow, Menu, dialog, ipcMain, protocol, net, shell } = require('electron');
const path = require('path');
const fs = require('fs');
const { pathToFileURL } = require('url');

protocol.registerSchemesAsPrivileged([{ scheme: 'app', privileges: { standard: true, secure: true, supportFetchAPI: true } }]);

const DATA_NAME = 'returns-data.json';
let win = null, dataDir = null, lastMtime = 0;

const cfgPath = () => path.join(app.getPath('userData'), 'config.json');
function readCfg() { try { return JSON.parse(fs.readFileSync(cfgPath(), 'utf8')); } catch (e) { return {}; } }
function writeCfg(c) { fs.mkdirSync(path.dirname(cfgPath()), { recursive: true }); fs.writeFileSync(cfgPath(), JSON.stringify(c)); }
const dataFile = () => path.join(dataDir, DATA_NAME);

function readDocs() {
  try { return JSON.parse(fs.readFileSync(dataFile(), 'utf8')).docs || {}; } catch (e) { return null; }
}
function writeDocs(docs) {
  const tmp = dataFile() + '.tmp-' + process.pid;
  fs.writeFileSync(tmp, JSON.stringify({ docs, savedAt: new Date().toISOString() }));
  fs.renameSync(tmp, dataFile());
  try { lastMtime = fs.statSync(dataFile()).mtimeMs; } catch (e) {}
}
function ensureData() {
  fs.mkdirSync(dataDir, { recursive: true });
  if (!fs.existsSync(dataFile())) {
    let seed = {};
    try { seed = JSON.parse(fs.readFileSync(path.join(__dirname, 'seed', 'returns-seed.json'), 'utf8')).docs || {}; } catch (e) {}
    writeDocs(seed);
  }
}
function broadcast() { if (win && !win.isDestroyed()) win.webContents.send('db:changed', readDocs() || {}); }

function watch() {
  fs.unwatchFile(dataFile());
  fs.watchFile(dataFile(), { interval: 1500 }, (cur) => {
    if (cur.mtimeMs && cur.mtimeMs !== lastMtime) { lastMtime = cur.mtimeMs; broadcast(); }
  });
}

ipcMain.handle('db:getAll', () => readDocs() || {});
ipcMain.handle('db:op', (_e, o) => {
  const docs = readDocs() || {}; // re-read so edits from colleagues on a shared folder are not overwritten
  if (!o || typeof o.id !== 'string' || !o.id) throw new Error('bad id');
  if (o.type === 'set') docs[o.id] = o.data;
  else if (o.type === 'update') { if (!docs[o.id]) throw new Error('not found'); docs[o.id] = Object.assign({}, docs[o.id], o.data); }
  else if (o.type === 'delete') delete docs[o.id];
  else throw new Error('bad op');
  writeDocs(docs); broadcast();
  return true;
});
ipcMain.handle('file:save', async (_e, { filename, data }) => {
  const safe = String(filename || 'export.csv').replace(/[\\/:*?"<>|]/g, '_');
  const r = await dialog.showSaveDialog(win, { defaultPath: path.join(app.getPath('documents'), safe) });
  if (r.canceled || !r.filePath) return { canceled: true };
  fs.writeFileSync(r.filePath, String(data), 'utf8');
  return { canceled: false };
});

async function chooseFolder() {
  const r = await dialog.showOpenDialog(win, { title: 'Επίλεξε φάκελο δεδομένων (π.χ. κοινόχρηστο drive)', properties: ['openDirectory', 'createDirectory'] });
  if (r.canceled || !r.filePaths[0]) return;
  const next = r.filePaths[0], target = path.join(next, DATA_NAME);
  const current = readDocs() || {};
  if (fs.existsSync(target)) {
    const c = await dialog.showMessageBox(win, { type: 'question', buttons: ['Χρήση των υπαρχόντων δεδομένων', 'Άκυρο'], defaultId: 0, cancelId: 1,
      message: 'Ο φάκελος έχει ήδη δεδομένα Returns Desk.', detail: 'Θα χρησιμοποιηθούν αυτά. Τα τρέχοντα δεδομένα δεν διαγράφονται από τον παλιό φάκελο.' });
    if (c.response !== 0) return;
    dataDir = next;
  } else { dataDir = next; writeDocs(current); }
  writeCfg({ dataDir }); watch(); broadcast();
}

function buildMenu() {
  const t = [
    { label: 'Αρχείο', submenu: [
      { label: 'Επιλογή φακέλου δεδομένων…', click: chooseFolder },
      { label: 'Άνοιγμα φακέλου δεδομένων', click: () => shell.openPath(dataDir) },
      { label: 'Αντίγραφο ασφαλείας…', click: async () => {
        const r = await dialog.showSaveDialog(win, { defaultPath: path.join(app.getPath('documents'), 'returns-backup-' + new Date().toISOString().slice(0, 10) + '.json') });
        if (!r.canceled && r.filePath) fs.copyFileSync(dataFile(), r.filePath);
      } },
      { type: 'separator' }, { role: 'quit', label: 'Έξοδος' } ] },
    { label: 'Προβολή', submenu: [ { role: 'reload', label: 'Ανανέωση' }, { role: 'togglefullscreen', label: 'Πλήρης οθόνη' }, { role: 'zoomIn' }, { role: 'zoomOut' }, { role: 'resetZoom' } ] }
  ];
  if (process.platform === 'darwin') t.unshift({ role: 'appMenu' }, { role: 'editMenu' });
  else t.splice(1, 0, { label: 'Επεξεργασία', submenu: [ { role: 'undo' }, { role: 'redo' }, { type: 'separator' }, { role: 'cut' }, { role: 'copy' }, { role: 'paste' }, { role: 'selectAll' } ] });
  Menu.setApplicationMenu(Menu.buildFromTemplate(t));
}

function createWindow() {
  win = new BrowserWindow({
    width: 1440, height: 900, minWidth: 380, minHeight: 600, backgroundColor: '#05080f', title: 'Returns Desk',
    webPreferences: { preload: path.join(__dirname, 'preload.js'), contextIsolation: true, nodeIntegration: false, sandbox: true }
  });
  win.webContents.setWindowOpenHandler(({ url }) => { if (/^https:\/\//.test(url)) shell.openExternal(url); return { action: 'deny' }; });
  win.loadURL('app://local/index.html');
}

app.whenReady().then(() => {
  protocol.handle('app', (req) => {
    const u = new URL(req.url);
    const rel = decodeURIComponent(u.pathname).replace(/^\/+/, '') || 'index.html';
    const full = path.normalize(path.join(__dirname, 'src', rel));
    if (!full.startsWith(path.join(__dirname, 'src'))) return new Response('forbidden', { status: 403 });
    return net.fetch(pathToFileURL(full).toString());
  });
  dataDir = readCfg().dataDir || path.join(app.getPath('documents'), 'Returns Desk');
  ensureData(); watch(); buildMenu(); createWindow();
  app.on('activate', () => { if (!BrowserWindow.getAllWindows().length) createWindow(); });
});
app.on('window-all-closed', () => { if (process.platform !== 'darwin') app.quit(); });
