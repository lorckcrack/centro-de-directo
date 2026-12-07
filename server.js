// Centro de Directo: chat multiplataforma + voz + alertas + donaciones + control de OBS
//   Panel:    http://localhost:4747
//   Overlay:  /overlay (horizontal)  /overlay?v=1 (vertical)
//   Alertas:  /alerts     Widgets: /widgets (metas, encuestas, sorteos, preguntas)
//   Audio:    /audio      (voz y sonidos para OBS)
import express from 'express';
import { WebSocketServer, WebSocket } from 'ws';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { loadSettings, applyPatch, DEFAULTS } from './lib/settings.js';
import { createConnectors, friendlyError } from './lib/connectors.js';
import { createTTS } from './lib/tts.js';
import { createOBS } from './lib/obs.js';
import { createAntiSpam, normalizeFancy } from './lib/antispam.js';
import { createInteractive } from './lib/interactive.js';
import { createExternalDonations } from './lib/donations.js';
import { createPhone } from './lib/phone.js';
import { createProfiles } from './lib/profiles.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const PORT = Number(process.env.PORT) || 4747;
const PLATFORMS = ['twitch', 'youtube', 'kick', 'tiktok', 'facebook', 'rumble'];
const ALL = [...PLATFORMS, 'externo'];
const { settings, save } = loadSettings(__dirname);

const app = express();
app.use(express.json({ limit: '15mb' })); // grande para poder subir logos
app.use(express.static(path.join(__dirname, 'public')));
const soundsDir = path.join(__dirname, 'sonidos');
fs.mkdirSync(soundsDir, { recursive: true });
app.use('/sonidos', express.static(soundsDir));
// logos propios de cada usuario (carpeta "marca", fuera de git)
const brandDir = path.join(__dirname, 'marca');
fs.mkdirSync(brandDir, { recursive: true });
app.use('/marca', express.static(brandDir, { maxAge: 0 }));
for (const page of ['overlay', 'alerts', 'audio', 'widgets', 'pantalla']) app.get(`/${page}`, (_q, r) => r.sendFile(path.join(__dirname, 'public', `${page}.html`)));

const server = http.createServer(app);
const wss = new WebSocketServer({ server, path: '/ws' });
const broadcast = (obj) => { const d = JSON.stringify(obj); for (const c of wss.clients) if (c.readyState === WebSocket.OPEN) c.send(d); };

// ---------- estado ----------
const history = [];
const status = Object.fromEntries([...PLATFORMS, 'streamlabs', 'streamelements'].map((p) => [p, { state: 'off', detail: '' }]));
const stats = {
  platforms: Object.fromEntries(ALL.map((p) => [p, { messages: 0, viewers: null }])),
  users: new Map(), times: [], events: 0, spam: 0, since: Date.now(),
};
const statsPublic = () => {
  const now = Date.now();
  stats.times = stats.times.filter((t) => now - t < 60000);
  return {
    platforms: stats.platforms, perMinute: stats.times.length, uniqueUsers: stats.users.size, events: stats.events, spam: stats.spam,
    since: stats.since,
    top: [...stats.users.entries()].sort((a, b) => b[1].count - a[1].count).slice(0, 10).map(([user, v]) => ({ user, ...v })),
  };
};

// ---------- registro en archivo ----------
const logDir = path.join(__dirname, 'registros');
function logLine(m) {
  if (!settings.log.enabled) return;
  try {
    fs.mkdirSync(logDir, { recursive: true });
    const d = new Date(m.time);
    const day = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
    fs.appendFileSync(path.join(logDir, `${day}.txt`), `[${d.toLocaleTimeString('es')}] [${m.platform}] ${m.type === 'event' ? '★ ' : ''}${m.spam ? '(spam) ' : ''}${m.user}: ${m.text}${m.donationMessage ? ' — ' + m.donationMessage : ''}\n`);
  } catch {}
}

// ---------- filtros ----------
const lines = (s) => String(s || '').split(/\r?\n/).map((x) => x.trim().toLowerCase()).filter(Boolean);
const seenUsers = new Set();
const antispam = createAntiSpam(() => settings);
function classify(m) {
  const u = String(m.user || '').toLowerCase();
  if (settings.antispam.symbols !== 'read') m.text = normalizeFancy(m.text);
  if (lines(settings.filters.ignoreUsers).includes(u)) m.bot = true;
  const blocked = lines(settings.filters.blockedWords);
  if (blocked.length) {
    const re = new RegExp(blocked.map((w) => w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|'), 'gi');
    if (re.test(m.text)) { m.blocked = true; m.masked = m.text.replace(re, (x) => '*'.repeat(x.length)); }
  }
  const hl = lines(settings.filters.highlightWords);
  if (hl.some((w) => String(m.text).toLowerCase().includes(w))) m.mention = true;
  const key = `${m.platform}:${u}`;
  if (m.type !== 'event' && !seenUsers.has(key)) { seenUsers.add(key); if (settings.filters.highlightFirst) m.first = true; }
  if (!m.bot) { const r = antispam(m); if (r.length) { m.spam = r; stats.spam++; } }
}

let counter = 0;
function emit(msg) {
  const m = { id: `${Date.now()}-${++counter}`, time: Date.now(), type: 'chat', badges: [], ...msg, user: msg.user || 'anónimo', text: String(msg.text ?? '') };
  if (!stats.platforms[m.platform]) return;
  classify(m);
  interactive.onMessage(m); // calcula m.value en donaciones
  if (m.value) {
    const d = settings.donations;
    m.big = m.value >= d.bigAmount;
    if (m.value < d.minAlert) m.quiet = true;
  }
  if (m.type === 'chat') {
    stats.platforms[m.platform].messages++;
    stats.times.push(m.time);
    const usr = stats.users.get(m.user) || { count: 0, platform: m.platform };
    usr.count++; stats.users.set(m.user, usr);
  } else stats.events++;
  history.push(m);
  if (history.length > 500) history.shift();
  broadcast({ kind: 'message', msg: m });
  logLine(m);
  tts.handleMessage(m);
}
function setStatus(platform, state, detail = '') {
  status[platform] = { state, detail };
  if (state === 'on' || state === 'off') retry[platform] = 0;
  if (state === 'error') {
    // espera creciente (10 s, 20 s, 40 s… máx. 60 s); si la plataforma nos limitó o bloqueó, 3 minutos
    const limited = /bloque|limit/i.test(detail);
    nextTry[platform] = Date.now() + (limited ? 180000 : Math.min(10000 * 2 ** (retry[platform] || 0), 60000));
  }
  broadcast({ kind: 'status', status });
  console.log(`[${platform}] ${state}${detail ? ' - ' + detail : ''}`);
}
function setViewers(platform, n) { if (stats.platforms[platform]) stats.platforms[platform].viewers = n; }
setInterval(() => broadcast({ kind: 'stats', stats: statsPublic() }), 3000);

const tts = createTTS({ getSettings: () => settings, broadcast });
const obsDir = settings.obsPath || path.join(ROOT, 'OBS');
const obs = createOBS({ root: ROOT, obsDir, dataDir: __dirname, broadcast });
const interactive = createInteractive({ getSettings: () => settings, broadcast });
const connectors = createConnectors({
  emit, setStatus, setViewers,
  getKickKey: () => settings.channels.kickKey,
  getTikTokKey: () => settings.channels.tiktokSignKey,
  getFacebookToken: () => settings.channels.facebookToken,
  onLikes: (_p, total) => interactive.setLikes(total),
});
const external = createExternalDonations({ emit, setStatus });
const profiles = createProfiles({ dir: path.join(__dirname, 'perfiles'), settings, save, targetsFile: path.join(__dirname, 'destinos.json') });

async function connect(p) {
  const [on, off] = connectors[p];
  await off();
  stats.platforms[p].viewers = null;
  if (!settings.channels[p]) return setStatus(p, 'off');
  setStatus(p, 'connecting', settings.channels[p]);
  try { await on(settings.channels[p]); }
  catch (e) { await off(); setStatus(p, 'error', friendlyError(p, e)); }
}
// reintento automático con espera creciente (10 s, 20 s, 40 s… máx. 60 s)
const retry = {};
const nextTry = {};
setInterval(() => {
  const now = Date.now();
  for (const p of PLATFORMS) {
    if (!settings.channels[p] || status[p].state !== 'error') continue;
    if (!(now >= (nextTry[p] ?? 0))) continue;
    retry[p] = Math.min((retry[p] || 0) + 1, 6);
    nextTry[p] = Infinity; // se recalcula cuando vuelva a fallar
    connect(p);
  }
}, 2000);

// Cierre automático: si no queda nada abierto (ni el panel ni OBS con sus fuentes) durante 2 minutos,
// el servidor se apaga solo para no quedarse en segundo plano. Desactivable con QUEDARSE_ABIERTO=1.
let emptySince = Date.now();
setInterval(() => {
  if (process.env.QUEDARSE_ABIERTO === '1') return;
  if (wss.clients.size > 0 || obs.state.running) { emptySince = Date.now(); return; }
  if (Date.now() - emptySince > 120000) { console.log('Nada abierto desde hace 2 minutos: cerrando el Centro de Directo.'); process.exit(0); }
}, 10000);

wss.on('connection', (ws) => {
  ws.send(JSON.stringify({ kind: 'init', settings, status, stats: statsPublic(), history: history.slice(-300), obs: obs.state, interactive: interactive.publicState() }));
});

// ---------- API ----------
const ok = (res, extra = {}) => res.json({ ok: true, ...extra });
const wrap = (fn) => async (req, res) => { try { await fn(req, res); } catch (e) { res.status(400).json({ ok: false, error: e.message }); } };

app.get('/api/settings', (_q, r) => r.json(settings));
app.post('/api/settings', wrap(async (req, res) => {
  const before = { ...settings.channels, sl: settings.donations.streamlabsToken, se: settings.donations.streamelementsToken };
  applyPatch(settings, req.body || {});
  save();
  profiles.saveCurrent();
  broadcast({ kind: 'settings', settings });
  ok(res);
  for (const p of PLATFORMS) if (before[p] !== settings.channels[p]) connect(p);
  if (before.kickKey !== settings.channels.kickKey && settings.channels.kick) connect('kick');
  if (before.tiktokSignKey !== settings.channels.tiktokSignKey && settings.channels.tiktok) connect('tiktok');
  if (before.facebookToken !== settings.channels.facebookToken && settings.channels.facebook) connect('facebook');
  if (before.sl !== settings.donations.streamlabsToken) external.streamlabs(settings.donations.streamlabsToken);
  if (before.se !== settings.donations.streamelementsToken) external.streamelements(settings.donations.streamelementsToken);
}));
app.post('/api/settings/reset', wrap(async (req, res) => {
  const section = req.body?.section;
  if (section && DEFAULTS[section] && section !== 'channels') settings[section] = structuredClone(DEFAULTS[section]);
  save(); broadcast({ kind: 'settings', settings }); ok(res);
}));
app.get('/api/settings/export', (_q, res) => {
  const copy = structuredClone(settings);
  copy.channels = { ...DEFAULTS.channels }; // sin canales ni tokens
  copy.donations.streamlabsToken = ''; copy.donations.streamelementsToken = '';
  res.set('Content-Disposition', 'attachment; filename="centro-de-directo-ajustes.json"').json(copy);
});
app.post('/api/settings/import', wrap(async (req, res) => {
  const incoming = req.body || {};
  delete incoming.channels; delete incoming.obsPath;
  if (incoming.donations) { delete incoming.donations.streamlabsToken; delete incoming.donations.streamelementsToken; }
  applyPatch(settings, incoming); save(); broadcast({ kind: 'settings', settings }); ok(res);
}));
app.post('/api/connect/:p', wrap(async (req, res) => { if (!PLATFORMS.includes(req.params.p)) throw new Error('?'); retry[req.params.p] = 0; ok(res); connect(req.params.p); }));
app.post('/api/disconnect/:p', wrap(async (req, res) => {
  const p = req.params.p; if (!PLATFORMS.includes(p)) throw new Error('?');
  await connectors[p][1](); setStatus(p, 'off'); ok(res);
}));
app.post('/api/test', (_q, res) => {
  const s = [
    ['twitch', 'GamerPro', '¡Buenas! ¿Qué juego es este?', '#9146FF'],
    ['youtube', 'María López', 'Saludos desde México 🇲🇽 holaaaaa'],
    ['kick', 'kickfan99', "LET'S GOOO xd", '#53FC18'],
    ['tiktok', 'tiktoker_123', 'primera vez que te veo, me encanta'],
    ['facebook', 'Carlos Ruiz', 'Hola desde Facebook 👋'],
  ];
  s.forEach(([platform, user, text, color], i) => setTimeout(() => emit({ platform, user, text, color }), i * 350));
  setTimeout(() => emit({ platform: 'tiktok', type: 'event', event: 'gift', user: 'Lucía', diamonds: 5, text: 'envió 5x Rosa (5 💎)' }), 1900);
  setTimeout(() => emit({ platform: 'youtube', type: 'event', event: 'superchat', user: 'Donador Pro', amount: 10, donationMessage: '¡Sigue así, crack!', text: 'Super Chat de $10.00' }), 2600);
  setTimeout(() => emit({ platform: 'twitch', type: 'event', event: 'sub', user: 'NuevoSub', text: '¡se ha suscrito!' }), 3300);
  ok(res);
});
// Entrada externa (webhook): otras apps pueden enviar mensajes o donaciones al lector
app.post('/api/inject', wrap(async (req, res) => {
  const b = req.body || {};
  if (!b.user || (!b.text && !b.amount)) throw new Error('Faltan "user" y "text" (o "amount")');
  emit({ platform: ALL.includes(b.platform) ? b.platform : 'externo', user: String(b.user).slice(0, 60), text: String(b.text || '').slice(0, 500),
    ...(b.amount ? { type: 'event', event: 'superchat', amount: Number(b.amount), donationMessage: String(b.message || ''), text: b.text || `donó ${b.amount}` } : {}) });
  ok(res);
}));
app.post('/api/highlight', (req, res) => {
  const msg = req.body?.id ? history.find((m) => m.id === req.body.id) || null : null;
  broadcast({ kind: 'highlight', msg }); ok(res);
});
app.post('/api/clear', (_q, res) => { history.length = 0; broadcast({ kind: 'clear' }); ok(res); });
app.post('/api/stats/reset', (_q, res) => {
  for (const p of ALL) stats.platforms[p].messages = 0;
  stats.users.clear(); stats.times = []; stats.events = 0; stats.spam = 0; stats.since = Date.now(); seenUsers.clear();
  broadcast({ kind: 'stats', stats: statsPublic() }); ok(res);
});
app.get('/api/sounds', (_q, res) => {
  const custom = fs.readdirSync(soundsDir).filter((f) => /\.(mp3|wav|ogg)$/i.test(f));
  res.json({ builtin: ['ninguno', 'campana', 'ding', 'pop', 'moneda', 'fanfarria', 'burbuja', 'láser', 'caja registradora', 'aplausos'], custom });
});
app.post('/api/open-folder/:which', wrap(async (req, res) => {
  const dirs = { sonidos: soundsDir, registros: logDir, grabaciones: path.join(ROOT, 'Grabaciones') };
  const d = dirs[req.params.which]; if (!d) throw new Error('?');
  fs.mkdirSync(d, { recursive: true });
  const { spawn } = await import('node:child_process');
  spawn('explorer.exe', [d], { detached: true, stdio: 'ignore' }).unref();
  ok(res);
}));

// subir logo (llega como PNG en base64, ya procesado en el navegador)
app.post('/api/brand/:kind', wrap(async (req, res) => {
  const kind = req.params.kind;
  if (!['logo', 'icono'].includes(kind)) throw new Error('?');
  const key = kind === 'logo' ? 'logo' : 'icon';
  if (!req.body?.dataUrl) { // quitar (el archivo se conserva por si otro perfil lo usa)
    settings.branding[key] = ''; save(); profiles.saveCurrent(); broadcast({ kind: 'settings', settings }); return ok(res);
  }
  const m = String(req.body.dataUrl).match(/^data:image\/png;base64,(.+)$/);
  if (!m) throw new Error('La imagen debe llegar en PNG');
  // cada perfil tiene sus propias imágenes; "icono.png" es la que usa OBS como marca de agua
  const fname = `${profiles.slug(settings.activeProfile)}-${kind}.png`;
  fs.writeFileSync(path.join(brandDir, fname), Buffer.from(m[1], 'base64'));
  fs.copyFileSync(path.join(brandDir, fname), path.join(brandDir, `${kind}.png`));
  settings.branding[key] = `/marca/${fname}?v=${Date.now()}`;
  save(); profiles.saveCurrent(); broadcast({ kind: 'settings', settings }); ok(res);
}));

// perfiles de canal
const copyActiveImages = () => {
  // la marca de agua de OBS usa marca/icono.png y marca/logo.png: se copian las del perfil activo
  for (const [kind, key] of [['icono', 'icon'], ['logo', 'logo']]) {
    const src = String(settings.branding[key] || '').replace(/^\/marca\//, '').replace(/\?.*$/, '');
    if (src && src !== `${kind}.png` && fs.existsSync(path.join(brandDir, src))) fs.copyFileSync(path.join(brandDir, src), path.join(brandDir, `${kind}.png`));
  }
};
app.get('/api/profiles', (_q, res) => res.json({ active: settings.activeProfile, list: profiles.list() }));
app.post('/api/profiles/create', wrap(async (req, res) => { profiles.create(req.body?.name, { copyBrand: req.body?.copyBrand !== false }); ok(res, { list: profiles.list() }); }));
app.post('/api/profiles/rename', wrap(async (req, res) => { profiles.rename(req.body?.from, req.body?.to); broadcast({ kind: 'settings', settings }); ok(res); }));
app.post('/api/profiles/delete', wrap(async (req, res) => { profiles.remove(req.body?.name); ok(res); }));
app.post('/api/profiles/switch', wrap(async (req, res) => {
  if (obs.state.streaming || obs.state.verticalStreaming) throw new Error('Termina el directo antes de cambiar de perfil');
  const before = { ...settings.channels };
  const targetsChanged = profiles.load(req.body?.name);
  copyActiveImages();
  broadcast({ kind: 'settings', settings });
  for (const p of PLATFORMS) if (before[p] !== settings.channels[p]) connect(p);
  // las claves de emisión del perfil se escriben en OBS (hay que cerrarlo un momento si está abierto)
  if (targetsChanged) {
    const wasRunning = await obs.isRunning();
    if (wasRunning) await obs.actions.close();
    await obs.saveTargets({});
    if (wasRunning) await obs.actions.open();
  }
  ok(res, { obsRestarted: targetsChanged });
}));

// interactivo
app.get('/api/interactive', (_q, r) => r.json(interactive.publicState()));
app.post('/api/interactive/:action', wrap(async (req, res) => {
  const a = interactive.actions[req.params.action];
  if (!a) throw new Error('Acción desconocida');
  a(req.body || {});
  ok(res);
}));

// voz
app.get('/api/voices', wrap(async (_q, res) => res.json(await tts.listVoices())));
app.post('/api/tts/test', wrap(async (req, res) => {
  await tts.speak(req.body?.text || 'Hola, así sonará la voz del chat en tu directo.', req.body?.voice || settings.tts.voice);
  ok(res);
}));
app.post('/api/alert-test', (req, res) => { broadcast({ kind: 'alert-test', big: !!req.body?.big }); ok(res); });
app.post('/api/tts/skip', (_q, res) => { tts.skip(); ok(res); });
app.post('/api/tts/clear', (_q, res) => { tts.clear(); ok(res); });
app.get('/tts/:id.mp3', (req, res) => {
  const buf = tts.getAudio(req.params.id);
  if (!buf) return res.status(404).end();
  res.set('Content-Type', 'audio/mpeg').send(buf);
});

// Móvil Android (scrcpy)
const phone = createPhone({ dir: settings.scrcpyPath || path.join(ROOT, 'Tools', 'scrcpy') });
app.get('/api/phone', wrap(async (_q, res) => res.json(await phone.status())));
app.post('/api/phone/start', wrap(async (_q, res) => { await phone.start(settings.phone); ok(res); }));
app.post('/api/phone/stop', (_q, res) => { phone.stop(); ok(res); });

// OBS
app.get('/api/obs', (_q, r) => r.json(obs.state));
app.get('/api/devices', wrap(async (_q, res) => res.json(await obs.listDevices())));
app.post('/api/devices', wrap(async (req, res) => { await obs.setDevice(req.body.input, req.body.value); ok(res); }));
app.post('/api/obs/:action', wrap(async (req, res) => {
  const a = obs.actions[req.params.action];
  if (!a) throw new Error('Acción desconocida');
  await a(req.body?.name);
  ok(res);
}));
app.get('/api/targets', wrap(async (_q, res) => res.json({ targets: obs.publicTargets(), obsRunning: await obs.isRunning(), obsFound: obs.found })));
app.post('/api/targets', wrap(async (req, res) => {
  try { await obs.saveTargets(req.body || {}); profiles.saveCurrent(); }
  catch (e) { if (e.message === 'OBS_ABIERTO') return res.status(409).json({ ok: false, error: 'OBS_ABIERTO' }); throw e; }
  ok(res, { targets: obs.publicTargets() });
}));

server.on('error', (e) => {
  if (e.code === 'EADDRINUSE') { console.log(`\nEl Centro de Directo ya está abierto (puerto ${PORT} en uso). Abre http://localhost:${PORT}\n`); process.exit(0); }
  throw e;
});
server.listen(PORT, '127.0.0.1', () => {
  console.log(`\n  Centro de Directo listo:\n   Panel   -> http://localhost:${PORT}\n   Overlay -> http://localhost:${PORT}/overlay\n`);
  if (settings.autoConnect) for (const p of PLATFORMS) if (settings.channels[p]) connect(p);
  external.streamlabs(settings.donations.streamlabsToken);
  external.streamelements(settings.donations.streamelementsToken);
});
process.on('unhandledRejection', (e) => console.log('[aviso]', e?.message || e));
