// Control de OBS por obs-websocket + configuración de claves de emisión en los archivos de OBS
import { OBSWebSocket } from 'obs-websocket-js';
import { createVerticalFix } from './vertical-fix.js';
import fs from 'node:fs';
import path from 'node:path';
import { spawn, execFile } from 'node:child_process';

const VC = 'aitum-vertical-canvas';
const MS = 'aitum-multistream';

// Plataformas de emisión. "main" = puede ser la salida principal de OBS.
export const STREAM_TARGETS = [
  { id: 'twitch', name: 'Twitch', canvas: 'h', server: 'rtmp://live.twitch.tv/app', serverEditable: false, keyHelp: 'dashboard.twitch.tv/settings/stream → Clave de transmisión principal' },
  { id: 'youtube', name: 'YouTube', canvas: 'h', server: 'rtmp://a.rtmp.youtube.com/live2', serverEditable: false, keyHelp: 'studio.youtube.com → Crear → Emitir en directo → Clave de transmisión' },
  { id: 'kick', name: 'Kick', canvas: 'h', server: '', serverEditable: true, keyHelp: 'kick.com → Creator Dashboard → Settings → Stream URL y Stream Key' },
  { id: 'facebook', name: 'Facebook', canvas: 'h', server: 'rtmps://live-api-s.facebook.com:443/rtmp/', serverEditable: false, keyHelp: 'facebook.com/live/producer → Clave de transmisión' },
  { id: 'rumble', name: 'Rumble', canvas: 'h', server: '', serverEditable: true, keyHelp: 'rumble.com → Go Live → Stream key y URL' },
  { id: 'trovo', name: 'Trovo', canvas: 'h', server: 'rtmp://livepush.trovo.live/live/', serverEditable: false, keyHelp: 'studio.trovo.live → Stream Settings → Stream Key' },
  { id: 'x', name: 'X (Twitter)', canvas: 'h', server: '', serverEditable: true, keyHelp: 'studio.x.com → Producer → Crear fuente RTMP' },
  { id: 'linkedin', name: 'LinkedIn', canvas: 'h', server: '', serverEditable: true, keyHelp: 'LinkedIn → Evento en directo → Herramienta externa → URL y clave' },
  { id: 'dlive', name: 'DLive', canvas: 'h', server: 'rtmp://stream.dlive.tv/live', serverEditable: false, keyHelp: 'dlive.tv → Go Live → Stream Key' },
  { id: 'bilibili', name: 'Bilibili', canvas: 'h', server: '', serverEditable: true, keyHelp: 'link.bilibili.com → 直播设置 → 服务器地址 y 串流密钥' },
  { id: 'vk', name: 'VK Video', canvas: 'h', server: '', serverEditable: true, keyHelp: 'VK Video Live → Configuración de emisión → URL y clave' },
  { id: 'custom_h', name: 'Otra (horizontal)', canvas: 'h', server: '', serverEditable: true, keyHelp: 'Cualquier plataforma con RTMP/RTMPS' },
  { id: 'tiktok', name: 'TikTok', canvas: 'v', server: '', serverEditable: true, keyHelp: 'TikTok LIVE Studio / LIVE Producer → URL del servidor y Clave de transmisión' },
  { id: 'youtube_shorts', name: 'YouTube (vertical)', canvas: 'v', server: 'rtmp://a.rtmp.youtube.com/live2', serverEditable: false, keyHelp: 'Crea una SEGUNDA emisión en YouTube Studio y usa su clave' },
  { id: 'instagram', name: 'Instagram', canvas: 'v', server: '', serverEditable: true, keyHelp: 'Instagram en el PC → Crear → Directo → URL y clave de transmisión (si tu cuenta lo permite)' },
  { id: 'kick_v', name: 'Kick (vertical)', canvas: 'v', server: '', serverEditable: true, keyHelp: 'Segundo canal de Kick para vertical' },
  { id: 'facebook_v', name: 'Facebook (vertical)', canvas: 'v', server: 'rtmps://live-api-s.facebook.com:443/rtmp/', serverEditable: false, keyHelp: 'facebook.com/live/producer → directo vertical → Clave de transmisión' },
  { id: 'twitch_v', name: 'Twitch (vertical)', canvas: 'v', server: 'rtmp://live.twitch.tv/app', serverEditable: false, keyHelp: 'Segundo canal de Twitch para vertical' },
  { id: 'custom_v', name: 'Otra (vertical)', canvas: 'v', server: '', serverEditable: true, keyHelp: 'Cualquier plataforma vertical con RTMP' },
];

export function createOBS({ root, obsDir = path.join(root, 'OBS'), dataDir = path.join(root, 'LectorChat'), broadcast, assumeClosed = false }) {
  const exe = path.join(obsDir, 'bin', '64bit', 'obs64.exe');
  // OBS portable guarda la configuración en su carpeta; OBS instalado normal, en %APPDATA%
  const portableCfg = path.join(obsDir, 'config', 'obs-studio');
  const cfg = fs.existsSync(portableCfg) ? portableCfg : path.join(process.env.APPDATA || '', 'obs-studio');
  const found = fs.existsSync(exe);
  const files = {
    ws: path.join(cfg, 'plugin_config', 'obs-websocket', 'config.json'),
    get service() { return path.join(cfg, 'basic', 'profiles', currentProfile().dir, 'service.json'); },
    multistream: path.join(cfg, 'plugin_config', 'aitum-multistream', 'config.json'),
    vertical: path.join(cfg, 'plugin_config', 'vertical-canvas', 'config.json'),
    targets: path.join(dataDir, 'destinos.json'),
  };
  // perfil activo de OBS (user.ini en OBS 31+, global.ini en versiones anteriores)
  function currentProfile() {
    for (const f of ['user.ini', 'global.ini']) {
      try {
        const t = fs.readFileSync(path.join(cfg, f), 'utf8');
        const dir = t.match(/^ProfileDir=(.+)$/m)?.[1]?.trim();
        const name = t.match(/^Profile=(.+)$/m)?.[1]?.trim();
        if (dir) return { dir, name: name || dir };
      } catch {}
    }
    return { dir: 'Directo', name: 'Directo' };
  }
  const readJson = (p, fb = {}) => { try { return JSON.parse(fs.readFileSync(p, 'utf8').replace(/^﻿/, '')); } catch { return fb; } };
  const writeJson = (p, o) => { fs.mkdirSync(path.dirname(p), { recursive: true }); fs.writeFileSync(p, JSON.stringify(o, null, 2)); };

  const obs = new OBSWebSocket();
  const state = {
    connected: false, running: false, streaming: false, recording: false, verticalStreaming: false,
    scenes: [], scene: '', verticalScenes: [], verticalScene: '', outputs: [],
    stats: { kbps: 0, dropped: 0, droppedPct: 0, fps: 0, cpu: 0, duration: 0, congestion: 0, renderLag: 0 },
    micMuted: false, mic: 'Micrófono',
  };
  const push = () => broadcast({ kind: 'obs', obs: state });

  // ---------- conexión ----------
  let connecting = false;
  async function connect() {
    if (state.connected || connecting) return;
    connecting = true;
    try {
      const ws = readJson(files.ws);
      if (!ws.server_enabled) throw new Error('websocket desactivado');
      await obs.connect(`ws://127.0.0.1:${ws.server_port || 4455}`, ws.auth_required ? ws.server_password : undefined, { rpcVersion: 1 });
      state.connected = true; state.running = true;
      await refreshAll();
      // arreglo del lienzo vertical "todo negro" que deja OBS 33 al cerrarse (ver lib/vertical-fix.js)
      for (const ms of [3000, 10000]) setTimeout(() => state.connected && vfix.repair().catch(() => {}), ms);
      setTimeout(() => state.connected && checkCapture().catch(() => {}), 2000);
    } catch { state.connected = false; }
    finally { connecting = false; }
  }
  // Capturadora: si alguien pone una resolución que no admite (p. ej. la del iPad, 2752x2064),
  // se queda sin imagen NI sonido. La devolvemos a la mayor que sí admite y mantenemos su audio activo.
  async function checkCapture() {
    const input = deviceNames.capture; if (!input) return;
    const { inputSettings: s } = await obs.call('GetInputSettings', { inputName: input });
    const fix = {};
    if (Number(s.res_type) === 1) {
      const { propertyItems } = await obs.call('GetInputPropertiesListPropertyItems', { inputName: input, propertyName: 'resolution' });
      const ok = propertyItems.map((i) => String(i.itemValue));
      if (ok.length && !ok.includes(String(s.resolution))) fix.resolution = ok.includes('1920x1080') ? '1920x1080' : ok[0];
    }
    if (Object.keys(fix).length) await obs.call('SetInputSettings', { inputName: input, inputSettings: fix });
    if (!(await hasCaptureAudioSource()) && !s.use_custom_audio_device && s.video_device_id) await captureAudio(input, s.video_device_id);
  }
  // Si existe la fuente "Audio del iPad" (entrada de Windows de la capturadora, a 48 kHz), el sonido va por ahí
  async function hasCaptureAudioSource() {
    const { inputs } = await obs.call('GetInputList', { inputKind: 'wasapi_input_capture' });
    return inputs.some((i) => /ipad|captur/i.test(i.inputName));
  }
  obs.on('InputSettingsChanged', (e) => { if (e.inputName === deviceNames.capture) setTimeout(() => checkCapture().catch(() => {}), 500); });
  obs.on('ConnectionClosed', () => { state.connected = false; state.streaming = false; state.verticalStreaming = false; push(); });
  obs.on('StreamStateChanged', (e) => { state.streaming = e.outputActive; push(); });
  obs.on('RecordStateChanged', (e) => { state.recording = e.outputActive; push(); });
  obs.on('CurrentProgramSceneChanged', (e) => { state.scene = e.sceneName; push(); });
  obs.on('SceneListChanged', () => refreshScenes().then(push));
  obs.on('InputMuteStateChanged', (e) => { if (e.inputName === state.mic) { state.micMuted = e.inputMuted; push(); } });

  const vendor = async (vendorName, requestType, requestData = {}) => {
    try { return (await obs.call('CallVendorRequest', { vendorName, requestType, requestData })).responseData; } catch { return null; }
  };

  async function refreshScenes() {
    const r = await obs.call('GetSceneList');
    state.scenes = r.scenes.map((s) => s.sceneName).reverse();
    state.scene = r.currentProgramSceneName;
    const vs = await vendor(VC, 'get_scenes');
    state.verticalScenes = (vs?.scenes || []).map((s) => (typeof s === 'string' ? s : s.name)).filter(Boolean);
    const vc = await vendor(VC, 'current_scene');
    state.verticalScene = vc?.scene || vc?.name || state.verticalScene;
  }
  async function refreshAll() {
    // nombres reales de micrófono / audio / cámara / pantalla (cada usuario los llama distinto)
    try {
      const sp = await obs.call('GetSpecialInputs');
      if (sp.mic1) state.mic = sp.mic1;
      deviceNames.mic = sp.mic1; deviceNames.desktop = sp.desktop1;
      const inputs = (await obs.call('GetInputList')).inputs;
      deviceNames.capture = inputs.find((i) => i.inputKind === 'dshow_input' && /captur/i.test(i.inputName))?.inputName;
      deviceNames.camera = inputs.find((i) => i.inputKind === 'dshow_input' && !/captur/i.test(i.inputName))?.inputName;
      deviceNames.screen = inputs.find((i) => i.inputKind === 'monitor_capture')?.inputName;
    } catch {}
    await refreshScenes();
    const st = await obs.call('GetStreamStatus'); state.streaming = st.outputActive;
    const rs = await obs.call('GetRecordStatus'); state.recording = rs.outputActive;
    try { state.micMuted = (await obs.call('GetInputMute', { inputName: state.mic })).inputMuted; } catch {}
    push();
  }

  let lastBytes = 0, lastT = 0;
  async function poll() {
    if (!state.connected) { state.running = await isRunning(); await connect(); push(); return; }
    try {
      const [st, stats, vstat, outs] = await Promise.all([
        obs.call('GetStreamStatus'), obs.call('GetStats'), vendor(VC, 'status'), vendor(MS, 'get_outputs'),
      ]);
      const now = Date.now();
      if (st.outputActive && lastT) state.stats.kbps = Math.max(0, Math.round(((st.outputBytes - lastBytes) * 8) / (now - lastT)));
      else if (!st.outputActive) state.stats.kbps = 0;
      lastBytes = st.outputBytes; lastT = now;
      state.streaming = st.outputActive;
      Object.assign(state.stats, {
        dropped: st.outputSkippedFrames, droppedPct: st.outputTotalFrames ? +(100 * st.outputSkippedFrames / st.outputTotalFrames).toFixed(1) : 0,
        duration: st.outputDuration, congestion: st.outputCongestion, fps: +stats.activeFps.toFixed(0), cpu: +stats.cpuUsage.toFixed(1),
        renderLag: stats.renderTotalFrames ? +(100 * stats.renderSkippedFrames / stats.renderTotalFrames).toFixed(1) : 0,
      });
      state.verticalStreaming = !!vstat?.streaming;
      state.outputs = outs?.outputs || [];
      push();
    } catch {}
  }
  setInterval(poll, 2000);
  poll();
  // guarda la posición buena de los elementos verticales (respeta lo que muevas tú en OBS)
  const layoutFile = path.join(dataDir, 'vertical-layout.json');
  const vfix = createVerticalFix({ obs, file: layoutFile });
  setInterval(() => { if (state.connected) vfix.snapshot().catch(() => {}); }, 30000);

  function isRunning() {
    return new Promise((res) => execFile('tasklist', ['/FI', 'IMAGENAME eq obs64.exe', '/NH'], (e, out) => res(!e && /obs64\.exe/i.test(out))));
  }

  // ---------- acciones ----------
  const must = () => { if (!state.connected) throw new Error('OBS no está abierto o no responde'); };
  const actions = {
    // Guarda los últimos 60 s (horizontal y vertical) en Grabaciones/Clips
    async saveClip() {
      must();
      let ok = false;
      try { const rb = await obs.call('GetReplayBufferStatus'); if (!rb.outputActive) { await obs.call('StartReplayBuffer'); throw new Error('El búfer de clips acaba de arrancar: prueba en unos segundos'); } await obs.call('SaveReplayBuffer'); ok = true; }
      catch (e) { if (/arrancar/.test(e.message)) throw e; }
      const v = await vendor(VC, 'save_backtrack'); if (v?.success) ok = true;
      if (!ok) throw new Error('No se pudo guardar el clip (¿OBS está emitiendo o grabando?)');
    },
    async startAll() {
      must();
      try { await obs.call('StartReplayBuffer'); } catch {}
      await vendor(VC, 'start_backtrack');
      const t = readTargets();
      if (!state.streaming && t.main) await obs.call('StartStream');
      for (const o of (await vendor(MS, 'get_outputs'))?.outputs || []) if (!o.vertical) await vendor(MS, 'start_output', { name: o.name });
      if (t.vertical.length) await vendor(VC, 'start_streaming');
    },
    async stopAll() {
      must();
      if (state.streaming) await obs.call('StopStream');
      for (const o of (await vendor(MS, 'get_outputs'))?.outputs || []) if (!o.vertical) await vendor(MS, 'stop_output', { name: o.name });
      await vendor(VC, 'stop_streaming');
    },
    async toggleMain() { must(); await obs.call('ToggleStream'); },
    async toggleVertical() { must(); await vendor(VC, 'toggle_streaming'); },
    async toggleRecord() { must(); await obs.call('ToggleRecord'); },
    async scene(name) { must(); await obs.call('SetCurrentProgramScene', { sceneName: name }); },
    async verticalScene(name) { must(); await vendor(VC, 'switch_scene', { scene: name }); state.verticalScene = name; push(); },
    async toggleMic() { must(); await obs.call('ToggleInputMute', { inputName: state.mic }); },
    // Añade a TODAS las escenas horizontales las fuentes del Centro de Directo (si faltan)
    async installSources() {
      must();
      if (installing) throw new Error('Ya se están añadiendo las fuentes');
      installing = true;
      try { return await installSourcesNow(); } finally { installing = false; }
    },
    async open() {
      if (await isRunning()) return;
      // "start" lo lanza como proceso independiente: si se cierra el lector, OBS sigue abierto
      spawn('cmd.exe', ['/c', `start "" /d "${path.dirname(exe)}" "${exe}" --disable-shutdown-check`],
        { detached: true, stdio: 'ignore', windowsHide: true, windowsVerbatimArguments: true }).unref();
    },
    async close() {
      if (state.streaming || state.verticalStreaming) throw new Error('Detén el directo antes de cerrar OBS');
      await new Promise((res) => execFile('taskkill', ['/IM', 'obs64.exe'], () => res()));
      for (let i = 0; i < 30 && (await isRunning()); i++) await new Promise((r) => setTimeout(r, 500));
      if (await isRunning()) throw new Error('OBS no se cerró (¿tiene una ventana de confirmación abierta?)');
    },
  };
  let installing = false;
  async function installSourcesNow() {
    {
      const base = 'http://localhost:4747';
      const SOURCES = [
        { name: 'Chat en vivo', url: `${base}/overlay`, w: 420, h: 640, pos: { positionX: 1480, positionY: 420 } },
        { name: 'Widgets del directo', url: `${base}/widgets`, w: 1920, h: 1080 },
        { name: 'Alertas', url: `${base}/alerts`, w: 1920, h: 1080 },
        { name: 'Voz y sonidos del chat', url: `${base}/audio`, w: 64, h: 64, audio: true, pos: { scaleX: 0.01, scaleY: 0.01 } },
      ];
      const existing = new Set((await obs.call('GetInputList')).inputs.map((i) => i.inputName));
      const scenes = (await obs.call('GetSceneList')).scenes.map((s) => s.sceneName);
      let added = 0;
      for (const s of SOURCES) {
        for (const scene of scenes) {
          const items = (await obs.call('GetSceneItemList', { sceneName: scene })).sceneItems;
          if (items.some((i) => i.sourceName === s.name)) continue;
          let id;
          if (!existing.has(s.name)) {
            id = (await obs.call('CreateInput', { sceneName: scene, inputName: s.name, inputKind: 'browser_source',
              inputSettings: { url: s.url, width: s.w, height: s.h, reroute_audio: !!s.audio, shutdown: false, fps: 30 } })).sceneItemId;
            existing.add(s.name);
            if (s.audio) await obs.call('SetInputAudioMonitorType', { inputName: s.name, monitorType: 'OBS_MONITORING_TYPE_MONITOR_AND_OUTPUT' });
          } else id = (await obs.call('CreateSceneItem', { sceneName: scene, sourceName: s.name })).sceneItemId;
          if (s.pos) await obs.call('SetSceneItemTransform', { sceneName: scene, sceneItemId: id, sceneItemTransform: s.pos });
          added++;
        }
      }
      return added;
    }
  }

  // ---------- dispositivos (micro, cámara, pantalla, audio) ----------
  const deviceNames = {};
  const devicesList = () => [
    { input: deviceNames.mic || 'Micrófono', prop: 'device_id', label: 'Micrófono' },
    { input: deviceNames.desktop || 'Audio del escritorio', prop: 'device_id', label: 'Audio del PC (lo que oyes)' },
    { input: deviceNames.camera || 'Cámara', prop: 'video_device_id', label: 'Cámara' },
    ...(deviceNames.capture ? [{ input: deviceNames.capture, prop: 'video_device_id', label: 'Capturadora (iPad / consola)' }] : []),
    { input: deviceNames.screen || 'Pantalla', prop: 'monitor_id', label: 'Pantalla que se captura' },
  ];
  async function listDevices() {
    must();
    const out = [];
    for (const d of devicesList()) {
      try {
        const [items, cur] = await Promise.all([
          obs.call('GetInputPropertiesListPropertyItems', { inputName: d.input, propertyName: d.prop }),
          obs.call('GetInputSettings', { inputName: d.input }),
        ]);
        out.push({ ...d, value: cur.inputSettings[d.prop] ?? '', options: items.propertyItems.filter((i) => i.itemValue !== 'DUMMY').map((i) => ({ name: i.itemName, value: i.itemValue })) });
      } catch { out.push({ ...d, options: [], missing: true }); }
    }
    return out;
  }
  async function setDevice(input, value) {
    must();
    const d = devicesList().find((x) => x.input === input); if (!d) throw new Error('Dispositivo desconocido');
    const settings = { [d.prop]: value };
    if (d.prop === 'video_device_id') Object.assign(settings, { res_type: 1, resolution: '1920x1080', fps_type: 2 });
    // capturadora: 60 fps y sin búfer (menos retraso); el sonido del iPad entra por la propia capturadora
    if (/captur/i.test(input)) Object.assign(settings, { fps_type: 1, frame_interval: 166667, buffering: 2, audio_output_mode: 0, deactivate_when_not_showing: false });
    await obs.call('SetInputSettings', { inputName: input, inputSettings: settings });
    if (/captur/i.test(input) && !(await hasCaptureAudioSource().catch(() => false))) await captureAudio(input, value).catch(() => {});
  }
  // Muchas capturadoras USB dan el sonido como un dispositivo aparte ("USB3.0 Audio", "Cam Link Audio"...):
  // lo buscamos por nombre y lo activamos, con escucha en los auriculares del PC.
  async function captureAudio(input, videoId) {
    const name = String(videoId).split(':')[0];
    const words = name.toLowerCase().replace(/video|capture|captura/g, ' ').split(/[^a-z0-9.]+/).filter((w) => w.length > 2);
    const { propertyItems } = await obs.call('GetInputPropertiesListPropertyItems', { inputName: input, propertyName: 'audio_device_id' });
    const audio = propertyItems.find((i) => words.some((w) => i.itemName.toLowerCase().includes(w)))
      || propertyItems.find((i) => /usb|hdmi|capture|cam link|elgato|avermedia|ugreen/i.test(i.itemName) && !/micr[oó]fono \(|steam/i.test(i.itemName));
    if (audio) await obs.call('SetInputSettings', { inputName: input, inputSettings: { use_custom_audio_device: true, audio_device_id: audio.itemValue, audio_output_mode: 0 } });
    await obs.call('SetInputAudioMonitorType', { inputName: input, monitorType: 'OBS_MONITORING_TYPE_MONITOR_AND_OUTPUT' });
  }

  // ---------- claves de emisión ----------
  // Guardamos los destinos en destinos.json (dentro de la carpeta) y los escribimos en los archivos de OBS.
  // destinos.json = { list: [{ id, type, name, canvas, server, key, enabled }] } — puede haber varios de la misma red
  const tpl = (type) => STREAM_TARGETS.find((t) => t.id === type) || STREAM_TARGETS.find((t) => t.id === 'custom_h');
  function readList() {
    const saved = readJson(files.targets, {});
    if (Array.isArray(saved.list)) return saved.list;
    // formato antiguo: { targets: { twitch: {key, server, enabled} } }
    return Object.entries(saved.targets || {}).filter(([, t]) => t.key).map(([type, t]) => {
      const d = tpl(type);
      return { id: `${type}-1`, type, name: d.name, canvas: d.canvas, server: d.serverEditable ? t.server || '' : d.server, key: t.key, enabled: t.enabled !== false };
    });
  }
  function readTargets() {
    const list = readList().map((t) => ({ ...tpl(t.type), ...t, server: tpl(t.type).serverEditable ? t.server || '' : tpl(t.type).server, enabled: t.enabled !== false && !!t.key }));
    const main = list.find((t) => t.canvas === 'h' && t.enabled);
    return { list, main, horizontal: list.filter((t) => t.canvas === 'h' && t.enabled && t !== main), vertical: list.filter((t) => t.canvas === 'v' && t.enabled) };
  }
  function publicTargets() {
    const { list, main } = readTargets();
    const mask = (k) => (k ? '•'.repeat(Math.max(0, Math.min(k.length, 20) - 4)) + k.slice(-4) : '');
    return list.map((t) => ({ id: t.id, type: t.type, name: t.name, canvas: t.canvas, server: t.server, serverEditable: tpl(t.type).serverEditable, keyHelp: tpl(t.type).keyHelp,
      hasKey: !!t.key, keyMasked: mask(t.key), enabled: t.enabled, main: main?.id === t.id }));
  }
  const templates = () => STREAM_TARGETS.map(({ id, name, canvas, serverEditable, keyHelp, server }) => ({ type: id, name, canvas, serverEditable, keyHelp, server }));
  // ops: [{op:'add', type, name?, server?, key?} | {op:'update', id, ...} | {op:'remove', id}]
  async function saveTargets(ops = []) {
    if (!assumeClosed && (await isRunning())) throw new Error('OBS_ABIERTO');
    const list = readList();
    for (const o of Array.isArray(ops) ? ops : []) {
      if (o.op === 'add') {
        const d = tpl(o.type);
        // nombres únicos (OBS/Multistream los usa para identificar cada salida): "TikTok", "TikTok 2"…
        let name = String(o.name || d.name).trim() || d.name, n = 2;
        while (list.some((t) => t.name.toLowerCase() === name.toLowerCase())) name = `${o.name || d.name} ${n++}`;
        list.push({ id: `${d.id}-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`, type: d.id, name, canvas: d.canvas, server: d.serverEditable ? String(o.server || '').trim() : d.server, key: String(o.key || '').trim(), enabled: true });
      } else {
        const i = list.findIndex((t) => t.id === o.id); if (i < 0) continue;
        if (o.op === 'remove') { list.splice(i, 1); continue; }
        const t = list[i];
        if (typeof o.key === 'string' && o.key.trim()) t.key = o.key.trim();
        if (typeof o.server === 'string' && tpl(t.type).serverEditable) t.server = o.server.trim();
        if (typeof o.enabled === 'boolean') t.enabled = o.enabled;
        if (typeof o.name === 'string' && o.name.trim() && !list.some((x) => x !== t && x.name.toLowerCase() === o.name.trim().toLowerCase())) t.name = o.name.trim();
      }
    }
    for (const t of list) {
      if (t.key && tpl(t.type).serverEditable && !/^rtmps?:\/\/|^srt:\/\//i.test(t.server || '')) throw new Error(`Falta la URL del servidor de "${t.name}" (empieza por rtmp:// o rtmps://)`);
    }
    writeJson(files.targets, { list });
    applyToOBS();
  }
  function applyToOBS() {
    const { main, horizontal, vertical } = readTargets();
    // salida principal
    const service = !main ? { type: 'rtmp_custom', settings: { server: '', key: '' } }
      : main.type === 'twitch' ? { type: 'rtmp_common', settings: { service: 'Twitch', server: 'auto', key: main.key } }
      : { type: 'rtmp_custom', settings: { server: main.server, key: main.key, use_auth: false } };
    writeJson(files.service, service);
    // multistream (resto de horizontales, reutilizando el codificador principal)
    const ms = readJson(files.multistream, { partner_block: 0, profiles: [] });
    ms.profiles ||= [];
    const profName = currentProfile().name;
    let prof = ms.profiles.find((p) => p.name === profName);
    if (!prof) { prof = { name: profName }; ms.profiles.push(prof); }
    prof.outputs = horizontal.map((t) => ({ name: t.name, stream_server: t.server, stream_key: t.key, advanced: false }));
    writeJson(files.multistream, ms);
    // lienzo vertical
    const vc = readJson(files.vertical, { canvas: [] });
    const canvas = vc.canvas?.find((c) => c.width === 1080 && c.height === 1920) || vc.canvas?.[0];
    if (canvas) {
      canvas.stream_outputs = vertical.map((t) => ({ name: t.name, stream_server: t.server, stream_key: t.key, enabled: true }));
      canvas.stream_server = vertical[0]?.server || '';
      canvas.stream_key = vertical[0]?.key || '';
      writeJson(files.vertical, vc);
    }
  }

  return { state, actions, publicTargets, templates, saveTargets, connect, isRunning, listDevices, setDevice, found };
}
