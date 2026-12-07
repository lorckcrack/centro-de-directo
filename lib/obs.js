// Control de OBS por obs-websocket + configuración de claves de emisión en los archivos de OBS
import { OBSWebSocket } from 'obs-websocket-js';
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
  { id: 'custom_h', name: 'Otra (horizontal) 1', canvas: 'h', server: '', serverEditable: true, keyHelp: 'Cualquier plataforma con RTMP/RTMPS' },
  { id: 'custom_h2', name: 'Otra (horizontal) 2', canvas: 'h', server: '', serverEditable: true, keyHelp: 'Cualquier plataforma con RTMP/RTMPS' },
  { id: 'tiktok', name: 'TikTok', canvas: 'v', server: '', serverEditable: true, keyHelp: 'TikTok LIVE Studio / LIVE Producer → URL del servidor y Clave de transmisión' },
  { id: 'youtube_shorts', name: 'YouTube (vertical)', canvas: 'v', server: 'rtmp://a.rtmp.youtube.com/live2', serverEditable: false, keyHelp: 'Crea una SEGUNDA emisión en YouTube Studio y usa su clave' },
  { id: 'instagram', name: 'Instagram', canvas: 'v', server: '', serverEditable: true, keyHelp: 'Instagram en el PC → Crear → Directo → URL y clave de transmisión (si tu cuenta lo permite)' },
  { id: 'kick_v', name: 'Kick (vertical)', canvas: 'v', server: '', serverEditable: true, keyHelp: 'Segundo canal de Kick para vertical' },
  { id: 'custom_v', name: 'Otra (vertical) 1', canvas: 'v', server: '', serverEditable: true, keyHelp: 'Cualquier plataforma vertical con RTMP' },
  { id: 'custom_v2', name: 'Otra (vertical) 2', canvas: 'v', server: '', serverEditable: true, keyHelp: 'Cualquier plataforma vertical con RTMP' },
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
    } catch { state.connected = false; }
    finally { connecting = false; }
  }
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

  function isRunning() {
    return new Promise((res) => execFile('tasklist', ['/FI', 'IMAGENAME eq obs64.exe', '/NH'], (e, out) => res(!e && /obs64\.exe/i.test(out))));
  }

  // ---------- acciones ----------
  const must = () => { if (!state.connected) throw new Error('OBS no está abierto o no responde'); };
  const actions = {
    async startAll() {
      must();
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
  }

  // ---------- claves de emisión ----------
  // Guardamos los destinos en destinos.json (dentro de la carpeta) y los escribimos en los archivos de OBS.
  function readTargets() {
    const saved = readJson(files.targets, { targets: {} });
    const list = STREAM_TARGETS.map((t) => {
      const s = saved.targets?.[t.id] || {};
      return { ...t, server: t.serverEditable ? s.server || '' : t.server, key: s.key || '', enabled: s.enabled !== false && !!s.key };
    });
    const main = list.find((t) => t.canvas === 'h' && t.enabled);
    return { list, main, horizontal: list.filter((t) => t.canvas === 'h' && t.enabled && t !== main), vertical: list.filter((t) => t.canvas === 'v' && t.enabled) };
  }
  function publicTargets() {
    const { list, main } = readTargets();
    const mask = (k) => (k ? '•'.repeat(Math.max(0, Math.min(k.length, 20) - 4)) + k.slice(-4) : '');
    return list.map((t) => ({ id: t.id, name: t.name, canvas: t.canvas, server: t.server, serverEditable: t.serverEditable, keyHelp: t.keyHelp,
      hasKey: !!t.key, keyMasked: mask(t.key), enabled: t.enabled, main: main?.id === t.id }));
  }
  async function saveTargets(changes) {
    if (!assumeClosed && (await isRunning())) throw new Error('OBS_ABIERTO');
    const saved = readJson(files.targets, { targets: {} });
    saved.targets ||= {};
    for (const [id, c] of Object.entries(changes)) {
      const def = STREAM_TARGETS.find((t) => t.id === id); if (!def) continue;
      const cur = saved.targets[id] || {};
      if (typeof c.key === 'string') cur.key = c.key.trim();
      if (typeof c.server === 'string' && def.serverEditable) cur.server = c.server.trim();
      if (typeof c.enabled === 'boolean') cur.enabled = c.enabled;
      if (c.remove) { delete saved.targets[id]; continue; }
      saved.targets[id] = cur;
    }
    for (const [id, t] of Object.entries(saved.targets)) {
      const def = STREAM_TARGETS.find((x) => x.id === id);
      if (t.key && def.serverEditable && !/^rtmps?:\/\/|^srt:\/\//i.test(t.server || '')) throw new Error(`Falta la URL del servidor de ${def.name} (empieza por rtmp:// o rtmps://)`);
    }
    writeJson(files.targets, saved);
    applyToOBS();
  }
  function applyToOBS() {
    const { main, horizontal, vertical } = readTargets();
    // salida principal
    const service = !main ? { type: 'rtmp_custom', settings: { server: '', key: '' } }
      : main.id === 'twitch' ? { type: 'rtmp_common', settings: { service: 'Twitch', server: 'auto', key: main.key } }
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

  return { state, actions, publicTargets, saveTargets, connect, isRunning, listDevices, setDevice, found };
}
