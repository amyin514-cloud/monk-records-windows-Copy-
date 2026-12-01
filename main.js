
const { app, BrowserWindow, ipcMain, dialog } = require('electron');
const path = require('path');
const Database = require('better-sqlite3');

let db;
let mainWindow;

function createDatabase() {
  const dbPath = path.join(app.getPath('userData'), 'monk-records.db');
  db = new Database(dbPath);

  db.exec(`
    CREATE TABLE IF NOT EXISTS records (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      data TEXT NOT NULL
    )
  `);
}

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1280,
    height: 850,
    minWidth: 900,
    minHeight: 600,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false
    }
  });

  mainWindow.loadFile('index.html');
}

ipcMain.handle('records:get', () => {
  return db.prepare('SELECT id, data FROM records ORDER BY id DESC')
    .all()
    .map(row => ({ id: row.id, ...JSON.parse(row.data) }));
});

ipcMain.handle('records:add', (event, record) => {
  const result = db.prepare('INSERT INTO records (data) VALUES (?)')
    .run(JSON.stringify(record));
  return result.lastInsertRowid;
});

ipcMain.handle('records:delete', (event, id) => {
  return db.prepare('DELETE FROM records WHERE id = ?').run(id).changes;
});

ipcMain.handle('backup:export', async () => {
  const result = await dialog.showSaveDialog(mainWindow, {
    title: 'Backup Monk Records',
    defaultPath: 'monk-records-backup.json',
    filters: [{ name: 'JSON Backup', extensions: ['json'] }]
  });

  if (result.canceled || !result.filePath) return false;

  const records = db.prepare('SELECT data FROM records').all()
    .map(row => JSON.parse(row.data));

  require('fs').writeFileSync(
    result.filePath,
    JSON.stringify(records, null, 2),
    'utf8'
  );

  return true;
});
ipcMain.handle('backup:import', async () => {
  const result = await dialog.showOpenDialog(mainWindow, {
    title: 'Restore Monk Records',
    filters: [{ name: 'JSON Backup', extensions: ['json'] }],
    properties: ['openFile']
  });

  if (result.canceled || !result.filePaths.length) return false;

  const records = JSON.parse(
    require('fs').readFileSync(result.filePaths[0], 'utf8')
  );

  if (!Array.isArray(records)) {
    throw new Error('Invalid backup file');
  }

  db.prepare('DELETE FROM records').run();

  const insert = db.prepare('INSERT INTO records (data) VALUES (?)');
  const restore = db.transaction(items => {
    for (const record of items) {
      insert.run(JSON.stringify(record));
    }
  });

  restore(records);
  return true;
});
app.whenReady().then(() => {
  createDatabase();
  createWindow();
});

app.on('window-all-closed', () => {
  if (db) db.close();
  if (process.platform !== 'darwin') app.quit();
});
