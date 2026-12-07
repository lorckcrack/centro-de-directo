// Pantalla del móvil Android en el PC con scrcpy (gratis, por USB, con el sonido del juego).
// OBS la recoge con la fuente "Pantalla del móvil" (captura de la ventana "Pantalla del movil").
import { spawn, execFile } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

export const PHONE_WINDOW = 'Pantalla del movil';

export function createPhone({ dir }) {
  const exe = path.join(dir, 'scrcpy.exe');
  const adb = path.join(dir, 'adb.exe');
  // adb guarda su clave dentro de la carpeta (no en el perfil de Windows)
  const env = { ...process.env, ANDROID_USER_HOME: path.join(dir, 'android-home'), ADB_VENDOR_KEYS: path.join(dir, 'android-home') };
  fs.mkdirSync(env.ANDROID_USER_HOME, { recursive: true });
  let proc = null;
  let lastError = '';

  const installed = () => fs.existsSync(exe);
  function devices() {
    return new Promise((res) => {
      if (!installed()) return res([]);
      execFile(adb, ['devices', '-l'], { env, windowsHide: true, timeout: 8000 }, (e, out) => {
        if (e) return res([]);
        res(out.split(/\r?\n/).slice(1).map((l) => l.trim()).filter(Boolean).map((l) => {
          const [serial, state] = l.split(/\s+/);
          const model = l.match(/model:(\S+)/)?.[1]?.replace(/_/g, ' ') || serial;
          return { serial, state, model };
        }));
      });
    });
  }

  async function status() {
    const list = await devices();
    return {
      installed: installed(), running: !!proc, error: lastError,
      devices: list,
      ready: list.some((d) => d.state === 'device'),
      unauthorized: list.some((d) => d.state === 'unauthorized'),
    };
  }

  function launch(opts, withAudioDup) {
    const args = [
      `--window-title=${PHONE_WINDOW}`, '--stay-awake', '--max-fps=60',
      `--max-size=${opts.maxSize || 1920}`, `--video-bit-rate=${opts.bitrate || 16}M`,
      '--window-x=40', '--window-y=40',
    ];
    if (withAudioDup) args.push('--audio-dup'); // el sonido sigue saliendo también por el móvil (Android 13+)
    if (opts.serial) args.push(`--serial=${opts.serial}`);
    const p = spawn(exe, args, { cwd: dir, env, windowsHide: true, stdio: ['ignore', 'pipe', 'pipe'] });
    let out = '';
    p.stdout.on('data', (d) => { out += d; });
    p.stderr.on('data', (d) => { out += d; });
    const started = Date.now();
    p.on('exit', (code) => {
      if (proc === p) proc = null;
      // si el móvil no admite --audio-dup, se vuelve a abrir sin esa opción
      if (code && withAudioDup && Date.now() - started < 8000 && /audio-dup|audio/i.test(out)) { proc = launch(opts, false); return; }
      if (code && Date.now() - started < 8000) lastError = (out.match(/ERROR: (.+)/g) || []).pop()?.replace('ERROR: ', '') || 'scrcpy se cerró';
    });
    return p;
  }

  return {
    status,
    async start(opts = {}) {
      if (!installed()) throw new Error('scrcpy no está instalado');
      if (proc) return;
      const st = await status();
      if (st.unauthorized) throw new Error('En el móvil sale "¿Permitir depuración USB?": pulsa Permitir (marca "Siempre")');
      if (!st.ready) throw new Error('No se detecta el móvil. Conéctalo por USB y activa la "Depuración USB" (ver Ayuda)');
      lastError = '';
      proc = launch({ ...opts, serial: st.devices.find((d) => d.state === 'device')?.serial }, true);
    },
    stop() { try { proc?.kill(); } catch {} proc = null; },
  };
}
