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
import { createAlerts } from './lib/alerts.js';
import { createGoals, GOAL_TYPES } from './lib/goals.js';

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
// estado de cada cuenta (por id) y de los servicios de donaciones
const status = { streamlabs: { state: 'off', detail: '' }, streamelements: { state: 'off', detail: '' } };
const viewersByAccount = {};
const stats = {
  platforms: Object.fromEntries(ALL.map((p) => [p, { messages: 0, viewers: null }])),
  users: new Map(), times: [], events: 0, spam: 0, since: Date.now(),
};
// migración: antes había una sola cuenta por red en settings.channels[plataforma]
if (!Array.isArray(settings.accounts)) settings.accounts = [];
for (const p of PLATFORMS) {
  if (settings.channels[p]) {
    if (!settings.accounts.some((a) => a.platform === p && a.channel === settings.channels[p]))
      settings.accounts.push({ id: `${p}-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 5)}`, platform: p, channel: settings.channels[p], enabled: true });
    settings.channels[p] = '';
  }
}
save();
const statsPublic = () => {
  const now = Date.now();
  stats.times = stats.times.filter((t) => now - t < 60000);
  for (const p of ALL) {
    const accs = settings.accounts.filter((a) => a.platform === p && viewersByAccount[a.id] != null);
    stats.platforms[p].viewers = accs.length ? accs.reduce((s, a) => s + viewersByAccount[a.id], 0) : null;
  }
  return {
    platforms: stats.platforms, perMinute: stats.times.length, uniqueUsers: stats.users.size, events: stats.events, spam: stats.spam,
    viewersByAccount,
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
  m.alert = buildAlert(m);  // alerta (o aviso pequeño) según el tipo y el valor
  if (!m.test) goals.onMessage(m); // las pruebas no cuentan para las metas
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
function setStatus(id, state, detail = '') {
  status[id] = { state, detail };
  if (state === 'on' || state === 'off') retry[id] = 0;
  if (state === 'error') {
    // espera creciente (10 s, 20 s, 40 s… máx. 60 s); si la plataforma nos limitó o bloqueó, 3 minutos
    const limited = /bloque|limit/i.test(detail);
    nextTry[id] = Date.now() + (limited ? 180000 : Math.min(10000 * 2 ** (retry[id] || 0), 60000));
  }
  if (state !== 'on') delete viewersByAccount[id];
  broadcast({ kind: 'status', status });
  console.log(`[${id}] ${state}${detail ? ' - ' + detail : ''}`);
}
function setViewers(id, n) { if (n == null) delete viewersByAccount[id]; else viewersByAccount[id] = n; }
setInterval(() => broadcast({ kind: 'stats', stats: statsPublic() }), 3000);

const tts = createTTS({ getSettings: () => settings, broadcast });
const obsDir = settings.obsPath || path.join(ROOT, 'OBS');
const obs = createOBS({ root: ROOT, obsDir, dataDir: __dirname, broadcast });
const interactive = createInteractive({ getSettings: () => settings, broadcast });
const buildAlert = createAlerts(() => settings);
const goals = createGoals({ getSettings: () => settings, broadcast, file: path.join(__dirname, 'progreso-metas.json') });
// ajustes antiguos de alertas (alerts.follow = false…) pasan a la lista de tipos
for (const k of ['follow', 'sub', 'gift', 'superchat', 'raid', 'member']) {
  if (settings.alerts[k] === false && settings.alerts.types?.[k]) settings.alerts.types[k].on = false;
  delete settings.alerts[k];
}
delete settings.alerts.other;
save();
// "me gusta": se suman a las metas y, cada X, se lanza una alerta de hito
function handleLikes(total, accountId, platform) {
  const before = interactive.publicState().counters.likes;
  interactive.setLikes(total, accountId);
  const after = interactive.publicState().counters.likes;
  if (after <= before) return;
  goals.addLikes(after - before);
  const every = settings.alerts.types?.like?.every || 0;
  if (every > 0 && Math.floor(after / every) > Math.floor(before / every)) {
    emit({ platform, type: 'event', event: 'like', user: 'El chat', total: Math.floor(after / every) * every, text: `¡${(Math.floor(after / every) * every).toLocaleString('es')} me gusta!` });
  }
}
const external = createExternalDonations({ emit, setStatus });
const profiles = createProfiles({ dir: path.join(__dirname, 'perfiles'), settings, save, targetsFile: path.join(__dirname, 'destinos.json') });

// ---------- cuentas de chat (puede haber varias de la misma red, p. ej. dos TikTok) ----------
const conns = new Map(); // id -> [on, off]
const accountById = (id) => settings.accounts.find((a) => a.id === id);
function connectorFor(acc) {
  // cada cuenta crea sus propios conectores, así no se mezclan entre sí
  return createConnectors({
    emit: (m) => emit({ ...m, account: acc.id, accountName: acc.label || acc.channel }),
    setStatus: (_p, st, d) => setStatus(acc.id, st, d),
    setViewers: (_p, n) => setViewers(acc.id, n),
    getKickKey: () => settings.channels.kickKey,
    getTikTokKey: () => settings.channels.tiktokSignKey,
    getFacebookToken: () => settings.channels.facebookToken,
    onLikes: (_p, total) => handleLikes(total, acc.id, acc.platform),
  })[acc.platform];
}
async function disconnect(id) {
  const c = conns.get(id); conns.delete(id);
  if (c) { try { await c[1](); } catch {} }
}
async function connect(id) {
  await disconnect(id);
  const acc = accountById(id);
  if (!acc || !acc.enabled || !acc.channel) return setStatus(id, 'off');
  const pair = connectorFor(acc);
  if (!pair) return setStatus(id, 'error', 'Plataforma no soportada');
  conns.set(id, pair);
  setStatus(id, 'connecting', acc.channel);
  try { await pair[0](acc.channel); }
  catch (e) { if (conns.get(id) === pair) { await disconnect(id); setStatus(id, 'error', friendlyError(acc.platform, e)); } }
}
const reconnectPlatform = (p) => settings.accounts.filter((a) => a.platform === p).forEach((a) => connect(a.id));
// reintento automático con espera creciente (10 s, 20 s, 40 s… máx. 60 s)
const retry = {};
const nextTry = {};
setInterval(() => {
  const now = Date.now();
  for (const a of settings.accounts) {
    if (!a.enabled || status[a.id]?.state !== 'error') continue;
    if (!(now >= (nextTry[a.id] ?? 0))) continue;
    retry[a.id] = Math.min((retry[a.id] || 0) + 1, 6);
    nextTry[a.id] = Infinity; // se recalcula cuando vuelva a fallar
    connect(a.id);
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
  ws.send(JSON.stringify({ kind: 'init', settings, status, stats: statsPublic(), history: history.slice(-300), obs: obs.state, interactive: interactive.publicState(), goals: goals.publicState(), goalTypes: GOAL_TYPES }));
});

// ---------- API ----------
const ok = (res, extra = {}) => res.json({ ok: true, ...extra });
const wrap = (fn) => async (req, res) => { try { await fn(req, res); } catch (e) { res.status(400).json({ ok: false, error: e.message }); } };

app.get('/api/settings', (_q, r) => r.json(settings));
app.post('/api/settings', wrap(async (req, res) => {
  const before = { ...settings.channels, sl: settings.donations.streamlabsToken, se: settings.donations.streamelementsToken };
  const body = { ...(req.body || {}) };
  delete body.accounts; // las cuentas se cambian con /api/accounts/*
  applyPatch(settings, body);
  save();
  profiles.saveCurrent();
  broadcast({ kind: 'settings', settings });
  ok(res);
  if (before.kickKey !== settings.channels.kickKey) reconnectPlatform('kick');
  if (before.tiktokSignKey !== settings.channels.tiktokSignKey) reconnectPlatform('tiktok');
  if (before.facebookToken !== settings.channels.facebookToken) reconnectPlatform('facebook');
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
// cuentas
const accountsChanged = () => { save(); profiles.saveCurrent(); broadcast({ kind: 'settings', settings }); };
app.post('/api/accounts/add', wrap(async (req, res) => {
  const platform = String(req.body?.platform || '');
  const channel = String(req.body?.channel || '').trim();
  if (!PLATFORMS.includes(platform)) throw new Error('Elige una red');
  if (!channel) throw new Error('Escribe el nombre del canal');
  if (settings.accounts.some((a) => a.platform === platform && a.channel.toLowerCase() === channel.toLowerCase())) throw new Error('Esa cuenta ya está añadida');
  const acc = { id: `${platform}-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`, platform, channel, label: String(req.body?.label || '').trim(), enabled: true };
  settings.accounts.push(acc);
  accountsChanged(); ok(res, { id: acc.id });
  connect(acc.id);
}));
app.post('/api/accounts/update', wrap(async (req, res) => {
  const acc = accountById(req.body?.id); if (!acc) throw new Error('No existe esa cuenta');
  const was = { ...acc };
  if (typeof req.body.channel === 'string' && req.body.channel.trim()) acc.channel = req.body.channel.trim();
  if (typeof req.body.label === 'string') acc.label = req.body.label.trim();
  if (typeof req.body.enabled === 'boolean') acc.enabled = req.body.enabled;
  accountsChanged(); ok(res);
  if (was.channel !== acc.channel || was.enabled !== acc.enabled) connect(acc.id);
}));
app.post('/api/accounts/remove', wrap(async (req, res) => {
  const id = req.body?.id; const i = settings.accounts.findIndex((a) => a.id === id);
  if (i < 0) throw new Error('No existe esa cuenta');
  await disconnect(id);
  settings.accounts.splice(i, 1); delete status[id]; delete viewersByAccount[id];
  accountsChanged(); broadcast({ kind: 'status', status }); ok(res);
}));
app.post('/api/connect/:id', wrap(async (req, res) => { if (!accountById(req.params.id)) throw new Error('No existe esa cuenta'); retry[req.params.id] = 0; ok(res); connect(req.params.id); }));
app.post('/api/disconnect/:id', wrap(async (req, res) => { await disconnect(req.params.id); setStatus(req.params.id, 'off'); ok(res); }));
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
  // se desconectan las cuentas del perfil anterior y se conectan las del nuevo
  for (const id of [...conns.keys()]) { await disconnect(id); delete status[id]; }
  const targetsChanged = profiles.load(req.body?.name);
  copyActiveImages();
  broadcast({ kind: 'settings', settings });
  broadcast({ kind: 'status', status });
  for (const a of settings.accounts) connect(a.id);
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
// prueba de una alerta concreta (tipo y tamaño), igual que si pasara de verdad
const ALERT_SAMPLES = {
  gift: { tiktok: { event: 'gift', user: 'Lucía', giftName: 'Rosa', count: 5, diamonds: 5, text: 'envió 5x Rosa' } },
  giftNormal: { tiktok: { event: 'gift', user: 'Marcos', giftName: 'Perfume', count: 1, diamonds: 20, text: 'envió 1x Perfume' } },
  giftBig: { tiktok: { event: 'gift', user: 'Gran Fan', giftName: 'León', count: 1, diamonds: 299, text: 'envió 1x León' } },
  follow: { tiktok: { event: 'follow', user: 'NuevoSeguidor', text: 'te ha empezado a seguir' } },
  share: { tiktok: { event: 'share', user: 'Amiga_23', text: 'compartió el directo' } },
  like: { tiktok: { event: 'like', user: 'El chat', total: 1000, text: '¡1.000 me gusta!' } },
  member: { tiktok: { event: 'member', user: 'SuperFan', text: '¡se hizo Super Fan!' } },
  sub: { twitch: { event: 'sub', user: 'NuevoSub', text: '¡se ha suscrito!' } },
  superchat: { youtube: { event: 'superchat', user: 'Donador', amount: 5, amountText: '$5.00', donationMessage: '¡Grande!', text: 'Super Chat de $5.00' } },
  raid: { twitch: { event: 'raid', user: 'OtroStreamer', viewers: 42, text: '¡hizo raid con 42 espectadores!' } },
};
app.post('/api/alert-test', (req, res) => {
  const key = req.body?.type || (req.body?.big ? 'giftBig' : 'giftNormal');
  if (key === 'first') { emit({ platform: 'tiktok', user: 'Visitante' + Math.floor(Math.random() * 999), text: 'hola, ¡primera vez aquí!' }); return ok(res); }
  const [platform, sample] = Object.entries(ALERT_SAMPLES[key] || ALERT_SAMPLES.giftNormal)[0];
  emit({ platform, type: 'event', ...sample, test: true });
  ok(res);
});
app.get('/api/goals', (_q, res) => res.json({ goals: goals.publicState(), types: GOAL_TYPES }));
app.post('/api/goals/reset', (req, res) => { goals.reset(req.body?.id); ok(res); });
app.post('/api/goals/adjust', (req, res) => { goals.adjust(req.body?.id, req.body?.delta); ok(res); });
app.post('/api/goals/save', wrap(async (req, res) => {
  const list = Array.isArray(req.body?.list) ? req.body.list : null;
  if (!list) throw new Error('Lista de metas no válida');
  settings.goals.list = list.map((g) => ({
    id: String(g.id || `g-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 5)}`),
    type: GOAL_TYPES[g.type] ? g.type : 'likes', target: Math.max(1, Math.round(Number(g.target) || 1)),
    reward: String(g.reward || '').slice(0, 80), label: String(g.label || '').slice(0, 40), gift: String(g.gift || '').slice(0, 40),
    auto: ['x2', 'plus', 'none'].includes(g.auto) ? g.auto : 'x2', on: g.on !== false,
  }));
  save(); profiles.saveCurrent(); broadcast({ kind: 'settings', settings }); goals.push(); ok(res);
}));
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
app.get('/api/targets', wrap(async (_q, res) => res.json({ targets: obs.publicTargets(), templates: obs.templates(), obsRunning: await obs.isRunning(), obsFound: obs.found })));
app.post('/api/targets', wrap(async (req, res) => {
  try { await obs.saveTargets(req.body?.ops || []); profiles.saveCurrent(); }
  catch (e) { if (e.message === 'OBS_ABIERTO') return res.status(409).json({ ok: false, error: 'OBS_ABIERTO' }); throw e; }
  ok(res, { targets: obs.publicTargets() });
}));

server.on('error', (e) => {
  if (e.code === 'EADDRINUSE') { console.log(`\nEl Centro de Directo ya está abierto (puerto ${PORT} en uso). Abre http://localhost:${PORT}\n`); process.exit(0); }
  throw e;
});
// Escucha en IPv4 e IPv6 (en Windows "localhost" suele ir primero por IPv6 y si no responde va lento),
// pero solo acepta conexiones de este mismo PC.
server.on('connection', (sock) => {
  const ip = String(sock.remoteAddress || '');
  if (!/^(::1|127\.|::ffff:127\.)/.test(ip)) sock.destroy();
});
server.listen({ port: PORT, host: '::', ipv6Only: false }, () => {
  console.log(`\n  Centro de Directo listo:\n   Panel   -> http://localhost:${PORT}\n   Overlay -> http://localhost:${PORT}/overlay\n`);
  for (const a of settings.accounts) if (settings.autoConnect) connect(a.id); else setStatus(a.id, 'off');
  external.streamlabs(settings.donations.streamlabsToken);
  external.streamelements(settings.donations.streamelementsToken);
});
process.on('unhandledRejection', (e) => console.log('[aviso]', e?.message || e));
