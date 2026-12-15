const { app, BrowserWindow, ipcMain, shell, dialog } = require('electron');
const path = require('path');
const fs = require('fs');
const os = require('os');
const { spawnSync, spawn } = require('child_process');
const { pipeline } = require('stream/promises');
const { Readable } = require('stream');
const extract = require('extract-zip');
const { Client, Authenticator } = require('minecraft-launcher-core');
const { Auth } = require('msmc');
const { fabric, forge, neoforge } = require('tomate-loaders');

let win, currentAuthorization = null, currentProfile = null, gameProcess = null, launching = false;
const gameDir = () => path.join(app.getPath('userData'), 'minecraft');
const folders = {
  mods: 'mods',
  resourcepacks: 'resourcepacks',
  shaderpacks: 'shaderpacks',
  plugins: path.join('server-files', 'plugins'),
  datapacks: path.join('server-files', 'datapacks')
};
const MODRINTH = 'https://api.modrinth.com/v2';
const USER_AGENT = 'GazikClient/2.0.0 (launcher; contact: support@gazikclient.local)';

function send(channel, payload) { if (win && !win.isDestroyed()) win.webContents.send(channel, payload); }
function log(message) { send('launcher-log', String(message)); }
function ensureGameFolders() {
  fs.mkdirSync(gameDir(), { recursive: true });
  for (const folder of Object.values(folders)) fs.mkdirSync(path.join(gameDir(), folder), { recursive: true });
  fs.mkdirSync(path.join(gameDir(), 'versions'), { recursive: true });
  fs.mkdirSync(path.join(gameDir(), 'runtimes'), { recursive: true });
}

const protectedModsFile = () => path.join(gameDir(), 'gazikclient-protected-mods.json');
function getProtectedMods() {
  try {
    const data = JSON.parse(fs.readFileSync(protectedModsFile(), 'utf8'));
    return new Set(Array.isArray(data) ? data.map(x => String(x).toLowerCase()) : []);
  } catch { return new Set(); }
}
function saveProtectedMods(names) {
  fs.writeFileSync(protectedModsFile(), JSON.stringify([...new Set(names.map(x => String(x).toLowerCase()))], null, 2), 'utf8');
}
function assertModNotProtected(filename) {
  const clean = String(filename || '').toLowerCase();
  const base = clean.endsWith('.disabled') ? clean.slice(0, -9) : clean;
  if (getProtectedMods().has(base)) {
    throw new Error('Tego moda nie można wyłączyć ani usunąć — jest wymaganym składnikiem GazikClient.');
  }
}
function installBundledGazikMod() {
  ensureGameFolders();
  const targetDir = path.join(gameDir(), 'mods');
  fs.mkdirSync(targetDir, { recursive: true });

  const candidates = [
    path.join(process.resourcesPath || '', 'mods'),
    path.join(process.resourcesPath || '', 'app.asar.unpacked', 'mods'),
    path.join(app.getAppPath(), 'mods'),
    path.join(app.getAppPath(), 'dist-mod', 'mods'),
    path.join(__dirname, '..', 'mods'),
    path.join(__dirname, '..', 'dist-mod', 'mods')
  ];

  log(`Instaluję mody GazikClient do: ${targetDir}`);
  log(`Lokalizacje wbudowanych modów: ${candidates.join(' | ')}`);

  let sourceDir = null;
  for (const dir of candidates) {
    try {
      const jars = fs.existsSync(dir)
        ? fs.readdirSync(dir).filter(name => name.toLowerCase().endsWith('.jar'))
        : [];
      if (jars.length) {
        sourceDir = dir;
        break;
      }
    } catch (e) {
      log(`Nie można odczytać ${dir}: ${e.message}`);
    }
  }

  if (!sourceDir) {
    const message = 'Nie znaleziono modów dołączonych do tej wersji launchera. Zbuduj nowy EXE przez GitHub Actions.';
    log(message);
    throw new Error(message);
  }

  const bundledJars = fs.readdirSync(sourceDir).filter(name => name.toLowerCase().endsWith('.jar'));
  let copied = 0;
  const protectedNames = [...getProtectedMods()];
  for (const file of bundledJars) {
    const source = path.join(sourceDir, file);
    const target = path.join(targetDir, file);
    // Always refresh bundled client/API files so launcher updates repair missing or outdated copies.
    fs.copyFileSync(source, target);
    protectedNames.push(file.toLowerCase());
    copied++;
    log(`Automatycznie zainstalowano/odświeżono: ${file}`);
  }

  saveProtectedMods(protectedNames);
  const installed = fs.readdirSync(targetDir);
  const gazikMod = installed.some(file => /^gazikclient-mod.*\.jar$/i.test(file));
  const fabricApi = installed.some(file => /^fabric-api.*\.jar$/i.test(file));

  if (!gazikMod) throw new Error(`Po kopiowaniu nadal brakuje GazikClient-Mod.jar w ${targetDir}.`);
  if (!fabricApi) throw new Error(`Po kopiowaniu nadal brakuje Fabric API w ${targetDir}.`);
  log(`Automatyczna instalacja modów zakończona. Skopiowano/odświeżono ${copied} plików JAR.`);
  return true;
}


// Start the bundled GazikClient API automatically. Users do not enter a URL or start Node manually.
let gazikApiProcess = null;
const gazikApiPort = 18787;
const gazikApiData = () => path.join(app.getPath('userData'), 'gazikclient-api-data');
function bundledApiPath() {
  const candidates = [
    path.join(process.resourcesPath || '', 'gazikclient-backend', 'server.js'),
    path.join(app.getAppPath(), 'gazikclient-backend', 'server.js'),
    path.join(__dirname, '..', 'gazikclient-backend', 'server.js')
  ];
  return candidates.find(p => fs.existsSync(p));
}
async function startBundledGazikApi() {
  gazikApiBase = `http://127.0.0.1:${gazikApiPort}`;
  saveGazikSession();
  const healthUrl = `${gazikApiBase}/health`;
  try {
    const response = await fetch(healthUrl);
    if (response.ok) { log('Wbudowany serwer kont GazikClient jest gotowy.'); return true; }
  } catch {}
  const script = bundledApiPath();
  if (!script) {
    log('Nie znaleziono wbudowanego serwera kont. Funkcje online będą niedostępne.');
    return false;
  }
  gazikApiProcess = spawn(process.execPath, [script], {
    env: { ...process.env, ELECTRON_RUN_AS_NODE: '1', HOST: '127.0.0.1',
      PORT: String(gazikApiPort), GAZIK_DATA_DIR: gazikApiData() },
    windowsHide: true, stdio: 'ignore'
  });
  gazikApiProcess.on('error', e => log(`Nie udało się uruchomić serwera kont: ${e.message}`));
  gazikApiProcess.on('exit', code => { gazikApiProcess = null; log(`Serwer kont zakończył pracę (${code}).`); });
  for (let i=0;i<40;i++) {
    try {
      const response = await fetch(healthUrl);
      if (response.ok) { log('Serwer kont GazikClient uruchomiony automatycznie.'); return true; }
    } catch {}
    await new Promise(resolve => setTimeout(resolve, 250));
  }
  log('Nie udało się uruchomić lokalnego serwera kont. Sprawdź log launchera.');
  return false;
}
function stopBundledGazikApi() {
  if (gazikApiProcess && !gazikApiProcess.killed) {
    try { gazikApiProcess.kill(); } catch {}
  }
}

function makeWindow() {
  win = new BrowserWindow({
    width: 1240, height: 850, minWidth: 980, minHeight: 680,
    backgroundColor: '#09090d', title: 'GazikClient', autoHideMenuBar: true,
    webPreferences: { preload: path.join(__dirname, 'preload.js'), contextIsolation: true, nodeIntegration: false, sandbox: false }
  });
  win.loadFile(path.join(__dirname, 'index.html'));
}

// GazikClient account and cosmetics API bridge.
let gazikApiBase = process.env.GAZIK_API_URL || 'http://127.0.0.1:8787';
let gazikApiToken = null;
const gazikSessionFile = () => path.join(app.getPath('userData'), 'gazikclient-session.json');
try {
  const saved = JSON.parse(fs.readFileSync(gazikSessionFile(), 'utf8'));
  if (saved && typeof saved.apiBase === 'string') gazikApiBase = saved.apiBase;
  if (saved && typeof saved.token === 'string') gazikApiToken = saved.token;
} catch {}
function saveGazikSession() {
  fs.mkdirSync(app.getPath('userData'), { recursive: true });
  fs.writeFileSync(gazikSessionFile(), JSON.stringify({apiBase:gazikApiBase,token:gazikApiToken}, null, 2), 'utf8');
}
async function gazikApi(route, options={}) {
  const headers={'content-type':'application/json',...(options.headers||{})};
  if(gazikApiToken)headers.authorization=`Bearer ${gazikApiToken}`;
  const response=await fetch(gazikApiBase.replace(/\/+$/,'')+route,{...options,headers});
  const data=await response.json().catch(()=>({error:'Nieprawidłowa odpowiedź API.'}));
  if(!response.ok)throw new Error(data.error||`API HTTP ${response.status}`);
  return data;
}
ipcMain.handle('gazik-api-config', async () => ({apiBase:gazikApiBase}));
ipcMain.handle('gazik-api-register', async (_, data) => {
  const result=await gazikApi('/v1/register',{method:'POST',body:JSON.stringify(data||{})});
  gazikApiToken=result.token;saveGazikSession();return result.user;
});
ipcMain.handle('gazik-api-login', async (_, data) => {
  const result=await gazikApi('/v1/login',{method:'POST',body:JSON.stringify(data||{})});
  gazikApiToken=result.token;saveGazikSession();return result.user;
});
ipcMain.handle('gazik-api-logout', async () => {gazikApiToken=null;saveGazikSession();return true;});
ipcMain.handle('gazik-api-me', async () => gazikApi('/v1/me'));
ipcMain.handle('gazik-api-catalog', async () => gazikApi('/v1/catalog'));
ipcMain.handle('gazik-api-equipment', async (_, equipment) => gazikApi('/v1/me/equipment',{method:'PUT',body:JSON.stringify({equipment})}));
ipcMain.handle('gazik-api-friends', async () => gazikApi('/v1/me/friends'));
ipcMain.handle('gazik-api-add-friend', async (_, minecraftName) => gazikApi('/v1/me/friends',{method:'POST',body:JSON.stringify({minecraftName})}));
ipcMain.handle('gazik-api-shop', async () => gazikApi('/v1/shop/catalog'));
ipcMain.handle('gazik-api-purchase', async (_, itemId) => gazikApi('/v1/shop/purchase',{method:'POST',body:JSON.stringify({itemId})}));

app.whenReady().then(async () => {
  ensureGameFolders();
  await startBundledGazikApi();
  makeWindow();
  try { installBundledGazikMod(); }
  catch (e) { log(`AUTOMATYCZNA INSTALACJA MODÓW: ${e.message}`); }
});
app.on('before-quit', stopBundledGazikApi);
app.on('window-all-closed', () => { if (process.platform !== 'darwin') app.quit(); });

ipcMain.handle('open-external', async (_, url) => {
  if (typeof url === 'string' && /^https:\/\/(www\.)?(modrinth\.com|curseforge\.com|fabricmc\.net|minecraft\.net|adoptium\.net|discord\.com|discord\.gg)/i.test(url)) await shell.openExternal(url);
});
ipcMain.handle('open-game-folder', async () => { ensureGameFolders(); await shell.openPath(gameDir()); return gameDir(); });

ipcMain.handle('login-offline', async (_, username) => {
  const name = String(username || '').trim();
  if (!/^[A-Za-z0-9_]{3,16}$/.test(name)) throw new Error('Nick musi mieć 3–16 znaków: litery, cyfry lub _.');
  currentAuthorization = Authenticator.getAuth(name);
  currentProfile = { name, mode: 'offline' };
  send('profile', currentProfile);
  log(`Profil offline ustawiony: ${name}. Serwery premium wymagają konta Microsoft.`);
  return currentProfile;
});

ipcMain.handle('login-microsoft', async () => {
  log('Uruchamiam okno autoryzacji Microsoft...');
  try {
    const authManager = new Auth('select_account');
    const xboxManager = await authManager.launch('electron', { width: 520, height: 720, resizable: true });
    const token = await xboxManager.getMinecraft();
    const mcToken = token.mclc();
    if (!mcToken || !token.profile?.name) throw new Error('Konto nie ma profilu Minecraft Java Edition lub Microsoft nie zwrócił profilu.');
    currentAuthorization = mcToken;
    currentProfile = { name: token.profile.name, uuid: token.profile.id || token.profile.uuid || null, mode: 'microsoft' };
    send('profile', currentProfile);
    log(`Zalogowano jako ${token.profile.name}.`);
    return currentProfile;
  } catch (e) {
    log(`BŁĄD MICROSOFT AUTH: ${e?.stack || e?.message || String(e)}`);
    throw new Error(e?.message || String(e));
  }
});

function safeFilename(name) {
  const cleaned = path.basename(String(name || '').replace(/[<>:"/\\|?*\x00-\x1F]/g, '_'));
  if (!cleaned || cleaned === '.' || cleaned === '..') throw new Error('Nieprawidłowa nazwa pliku.');
  return cleaned;
}
ipcMain.handle('list-content', async (_, kind) => {
  if (!folders[kind]) throw new Error('Nieznany typ plików.');
  ensureGameFolders();
  const dir = path.join(gameDir(), folders[kind]);
  return fs.readdirSync(dir, { withFileTypes: true }).filter(x => x.isFile()).map(x => {
    const full = path.join(dir, x.name);
    return { name: x.name, enabled: !x.name.endsWith('.disabled'), size: fs.statSync(full).size, protected: kind === 'mods' && getProtectedMods().has(x.name.toLowerCase().endsWith('.disabled') ? x.name.toLowerCase().slice(0, -9) : x.name.toLowerCase()) };
  });
});
ipcMain.handle('add-content', async (_, kind) => {
  if (!folders[kind]) throw new Error('Nieznany typ plików.');
  const filters = kind === 'mods' || kind === 'plugins'
    ? [{ name: 'Pliki Java', extensions: ['jar'] }]
    : [{ name: 'Paczki ZIP', extensions: ['zip'] }, { name: 'Wszystkie pliki', extensions: ['*'] }];
  const picked = await dialog.showOpenDialog(win, { title: 'Wybierz pliki do dodania', properties: ['openFile', 'multiSelections'], filters });
  if (picked.canceled) return [];
  ensureGameFolders();
  const dir = path.join(gameDir(), folders[kind]);
  for (const src of picked.filePaths) {
    const dest = path.join(dir, safeFilename(path.basename(src)));
    if (path.resolve(src) !== path.resolve(dest)) fs.copyFileSync(src, dest);
  }
  log(`Dodano ${picked.filePaths.length} plik(ów) do ${folders[kind]}.`);
  return fs.readdirSync(dir);
});
ipcMain.handle('toggle-mod', async (_, filename) => {
  assertModNotProtected(filename);
  if (typeof filename !== 'string' || path.basename(filename) !== filename) throw new Error('Nieprawidłowa nazwa pliku.');
  const dir = path.join(gameDir(), 'mods');
  const from = path.join(dir, filename);
  const to = filename.endsWith('.disabled') ? path.join(dir, filename.slice(0, -9)) : path.join(dir, filename + '.disabled');
  if (!fs.existsSync(from)) throw new Error('Nie znaleziono moda.');
  fs.renameSync(from, to);
  return true;
});
ipcMain.handle('remove-content', async (_, kind, filename) => {
  if (kind === 'mods') assertModNotProtected(filename);
  if (!folders[kind] || typeof filename !== 'string' || path.basename(filename) !== filename) throw new Error('Nieprawidłowy plik.');
  const target = path.join(gameDir(), folders[kind], filename);
  if (fs.existsSync(target)) fs.unlinkSync(target);
  return true;
});
ipcMain.handle('list-versions', async () => {
  ensureGameFolders();
  const dir = path.join(gameDir(), 'versions');
  return fs.readdirSync(dir, { withFileTypes: true }).filter(x => x.isDirectory()).map(x => x.name).sort().reverse();
});

function modrinthType(type) {
  const map = {
    mods: { facet: 'project_type:mod', folder: 'mods', ext: '.jar' },
    plugins: { facet: 'all_project_types:plugin', folder: folders.plugins, ext: '.jar' },
    resourcepacks: { facet: 'project_type:resourcepack', folder: 'resourcepacks', ext: '.zip' },
    shaders: { facet: 'project_type:shader', folder: 'shaderpacks', ext: '.zip' },
    datapacks: { facet: 'all_project_types:datapack', folder: folders.datapacks, ext: '.zip' }
  };
  if (!map[type]) throw new Error('Nieobsługiwany typ projektu Modrinth.');
  return map[type];
}
async function mrFetch(url, options = {}) {
  const response = await fetch(url, { ...options, headers: { 'User-Agent': USER_AGENT, ...(options.headers || {}) } });
  if (!response.ok) {
    const body = await response.text().catch(() => '');
    throw new Error(`Modrinth zwrócił HTTP ${response.status}${body ? `: ${body.slice(0, 180)}` : ''}`);
  }
  return response;
}
ipcMain.handle('modrinth-search', async (_, params) => {
  const type = String(params?.type || 'mods');
  const spec = modrinthType(type);
  const query = String(params?.query || '').trim().slice(0, 100);
  const mcVersion = String(params?.gameVersion || '1.21.4').trim();
  const loader = String(params?.loader || 'fabric').toLowerCase();
  const facets = [[spec.facet], [`versions:${mcVersion}`]];
  if (type === 'mods' && ['fabric', 'forge', 'neoforge', 'quilt'].includes(loader)) facets.push([`categories:${loader}`]);
  const url = new URL(`${MODRINTH}/search`);
  url.searchParams.set('query', query);
  url.searchParams.set('facets', JSON.stringify(facets));
  url.searchParams.set('limit', '20');
  url.searchParams.set('index', 'downloads');
  const data = await (await mrFetch(url)).json();
  return (data.hits || []).map(p => ({
    id: p.project_id, slug: p.slug, title: p.title, author: p.author,
    description: p.description, downloads: p.downloads, icon: p.icon_url || null,
    url: `https://modrinth.com/${type === 'mods' ? 'mod' : type === 'plugins' ? 'plugin' : type === 'resourcepacks' ? 'resourcepack' : type === 'shaders' ? 'shader' : 'datapack'}/${p.slug}`
  }));
});
ipcMain.handle('modrinth-install', async (_, payload) => {
  const type = String(payload?.type || 'mods');
  const spec = modrinthType(type);
  const projectId = String(payload?.projectId || '');
  if (!/^[A-Za-z0-9]{5,12}$/.test(projectId)) throw new Error('Nieprawidłowy identyfikator projektu.');
  const gameVersion = String(payload?.gameVersion || '1.21.4');
  const loader = String(payload?.loader || 'fabric').toLowerCase();
  const url = new URL(`${MODRINTH}/project/${encodeURIComponent(projectId)}/version`);
  url.searchParams.set('game_versions', JSON.stringify([gameVersion]));
  if (type === 'mods') url.searchParams.set('loaders', JSON.stringify([loader]));
  if (type === 'plugins') url.searchParams.set('loaders', JSON.stringify(['paper', 'purpur', 'spigot', 'folia']));
  const versions = await (await mrFetch(url)).json();
  if (!Array.isArray(versions) || !versions.length) throw new Error(`Brak wersji zgodnej z Minecraft ${gameVersion}${type === 'mods' ? ` i loaderem ${loader}` : ''}.`);
  const version = versions.find(v => v.files?.some(f => f.primary)) || versions[0];
  const file = version.files?.find(f => f.primary) || version.files?.[0];
  if (!file?.url || !/^https:\/\/cdn\.modrinth\.com\//i.test(file.url)) throw new Error('Modrinth nie zwrócił prawidłowego adresu pliku.');
  const filename = safeFilename(file.filename || `${projectId}${spec.ext}`);
  if (!filename.toLowerCase().endsWith(spec.ext)) throw new Error(`Nieoczekiwany typ pliku: ${filename}`);
  ensureGameFolders();
  const destDir = path.join(gameDir(), spec.folder);
  fs.mkdirSync(destDir, { recursive: true });
  const dest = path.join(destDir, filename);
  const response = await mrFetch(file.url);
  const buffer = Buffer.from(await response.arrayBuffer());
  if (!buffer.length || buffer.length > 1024 * 1024 * 1024) throw new Error('Plik jest pusty lub przekracza limit 1 GB.');
  fs.writeFileSync(dest, buffer);
  log(`Pobrano z Modrinth: ${filename} → ${spec.folder}`);
  return { filename, folder: spec.folder, version: version.name || version.version_number };
});

function requiredJavaMajor(version) {
  const m = version.match(/^(\d+)\.(\d+)(?:\.(\d+))?/);
  if (!m) return 21;
  const major = Number(m[1]), minor = Number(m[2]), patch = Number(m[3] || 0);
  if (major === 1 && minor <= 16) return 8;
  if (major === 1 && minor <= 20 && minor >= 17) return 17;
  return 21;
}
function findJavaExecutable(dir) {
  const wanted = process.platform === 'win32' ? 'java.exe' : 'java';
  const stack = [dir];
  while (stack.length) {
    const current = stack.pop();
    let entries = [];
    try { entries = fs.readdirSync(current, { withFileTypes: true }); } catch { continue; }
    for (const entry of entries) {
      const full = path.join(current, entry.name);
      if (entry.isFile() && entry.name.toLowerCase() === wanted.toLowerCase() && full.toLowerCase().includes(`${path.sep}bin${path.sep}`)) return full;
      if (entry.isDirectory() && stack.length < 200) stack.push(full);
    }
  }
  return null;
}
async function getJavaPath(mcVersion) {
  const major = requiredJavaMajor(mcVersion);
  const runtimeDir = path.join(gameDir(), 'runtimes', `temurin-${major}`);
  const existing = findJavaExecutable(runtimeDir);
  if (existing) return existing;
  const systemJava = process.platform === 'win32' ? 'java.exe' : 'java';
  const check = spawnSync(systemJava, ['-version'], { encoding: 'utf8', windowsHide: true });
  const javaText = `${check.stdout || ''} ${check.stderr || ''}`;
  const versionMatch = javaText.match(/version\s+["']?(\d+)/i);
  const detectedMajor = versionMatch ? Number(versionMatch[1]) : 0;
  if (!check.error && check.status === 0 && detectedMajor === major) {
    log(`Używam Javy ${detectedMajor} z systemu.`);
    return systemJava;
  }
  if (detectedMajor && detectedMajor !== major) log(`Wykryto Javę ${detectedMajor}, ale Minecraft ${mcVersion} wymaga Javy ${major}. Pobieram właściwą wersję.`);
  if (process.platform !== 'win32' || process.arch !== 'x64') {
    throw new Error(`Nie znaleziono Javy ${major}. Automatyczne pobieranie jest obecnie przygotowane dla Windows 64-bit. Zainstaluj Temurin ${major} lub użyj Windows x64.`);
  }
  log(`Nie znaleziono Javy ${major}. Pobieram prywatne środowisko Java do GazikClient...`);
  send('launch-state', { busy: true, text: `POBIERANIE JAVA ${major}...` });
  const downloadUrl = `https://api.adoptium.net/v3/binary/latest/${major}/ga/windows/x64/jre/hotspot/normal/eclipse`;
  const response = await fetch(downloadUrl, { redirect: 'follow', headers: { 'User-Agent': USER_AGENT } });
  if (!response.ok) throw new Error(`Nie udało się pobrać Javy (HTTP ${response.status}).`);
  const zipPath = path.join(gameDir(), 'runtimes', `temurin-${major}.zip`);
  await pipeline(Readable.fromWeb(response.body), fs.createWriteStream(zipPath));
  fs.mkdirSync(runtimeDir, { recursive: true });
  try {
    await extract(zipPath, { dir: runtimeDir });
  } finally {
    try { fs.unlinkSync(zipPath); } catch {}
  }
  const javaPath = findJavaExecutable(runtimeDir);
  if (!javaPath) throw new Error('Java została pobrana, ale nie znaleziono pliku bin/java.exe.');
  const verify = spawnSync(javaPath, ['-version'], { encoding: 'utf8', windowsHide: true });
  if (verify.error || verify.status !== 0) throw new Error('Pobrana Java nie uruchamia się poprawnie.');
  log(`Java ${major} gotowa: ${javaPath}`);
  return javaPath;
}
ipcMain.handle('java-status', async (_, version) => {
  const major = requiredJavaMajor(String(version || '1.21.4'));
  const runtime = findJavaExecutable(path.join(gameDir(), 'runtimes', `temurin-${major}`));
  const check = spawnSync(process.platform === 'win32' ? 'java.exe' : 'java', ['-version'], { encoding: 'utf8', windowsHide: true });
  return { major, installed: !!runtime || (!check.error && check.status === 0), bundled: !!runtime };
});

ipcMain.handle('launch-game', async (_, settings) => {
  if (launching) throw new Error('Minecraft jest już uruchamiany.');
  if (!currentAuthorization || !currentProfile) throw new Error('Najpierw zaloguj się albo wybierz profil offline.');
  const ram = Math.max(2, Math.min(16, Number(settings?.ram) || 4));
  const version = String(settings?.version || '1.21.4').trim();
  if (!/^\d{1,2}\.\d{1,2}(?:\.\d{1,2})?$/.test(version)) throw new Error('Wpisz poprawną wersję, np. 1.21.4.');
  const loaderName = ['vanilla', 'fabric', 'forge', 'neoforge'].includes(settings?.loader) ? settings.loader : 'fabric';
  ensureGameFolders();
  launching = true;
  send('launch-state', { busy: true, text: 'SPRAWDZANIE JAVY...' });
  log(`Przygotowuję Minecraft ${version} / ${loaderName}, RAM: ${ram} GB.`);
  try {
    if (loaderName === 'fabric') installBundledGazikMod();
    const javaPath = await getJavaPath(version);
    const launcher = new Client();
    let config = {};
    if (loaderName !== 'vanilla') {
      const loaders = { fabric, forge, neoforge };
      config = await loaders[loaderName].getMCLCLaunchConfig({ gameVersion: version, rootPath: gameDir() });
    }
    launcher.on('debug', e => log(e));
    launcher.on('data', e => log(e));
    launcher.on('download', e => log(`Pobrano: ${e}`));
    launcher.on('progress', e => { if (e && typeof e === 'object') send('launch-progress', e); });
    launcher.on('close', code => {
      log(`Minecraft zakończył działanie (kod ${code}).`);
      launching = false; gameProcess = null;
      send('launch-state', { busy: false, text: 'Minecraft został zamknięty.' });
    });
    launcher.on('error', e => log(`BŁĄD GRY: ${e?.message || e}`));
    const options = {
      ...config, authorization: currentAuthorization, root: gameDir(), javaPath,
      ...(loaderName === 'vanilla' ? { version: { number: version, type: 'release' } } : {}),
      memory: { min: '2G', max: `${ram}G` },
      window: { width: 1280, height: 720, fullscreen: false }
    };
    gameProcess = await launcher.launch(options);
    log('Polecenie uruchomienia gry zostało przekazane.');
    return { started: true };
  } catch (e) {
    launching = false;
    send('launch-state', { busy: false, text: 'NIE UDAŁO SIĘ URUCHOMIĆ GRY.' });
    log(`BŁĄD STARTU: ${e?.stack || e?.message || e}`);
    throw new Error(e?.message || String(e));
  }
});
