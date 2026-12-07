// Lectura en voz alta del chat. Motor "neural" (voces de Microsoft Edge, gratis, online) o "windows" (voces del sistema en el navegador).
import { MsEdgeTTS, OUTPUT_FORMAT } from 'msedge-tts';

export function createTTS({ getSettings, broadcast }) {
  const audioCache = new Map(); // id -> Buffer mp3
  let voicesCache = null;
  let pending = 0;
  let counter = 0;
  const lastByUser = new Map();

  async function listVoices() {
    if (voicesCache) return voicesCache;
    const tts = new MsEdgeTTS();
    const all = await tts.getVoices();
    voicesCache = all.map((v) => ({ id: v.ShortName, name: v.FriendlyName.replace(/^Microsoft\s+/, '').replace(/\s+Online.*$/, ''), locale: v.Locale, gender: v.Gender }))
      .sort((a, b) => (b.locale.startsWith('es') - a.locale.startsWith('es')) || a.locale.localeCompare(b.locale) || a.name.localeCompare(b.name));
    return voicesCache;
  }

  async function synth(text, voice, rate, pitch) {
    const tts = new MsEdgeTTS();
    await tts.setMetadata(voice, OUTPUT_FORMAT.AUDIO_24KHZ_96KBITRATE_MONO_MP3);
    const { audioStream } = tts.toStream(text, { rate: `${rate >= 0 ? '+' : ''}${rate}%`, pitch: `${pitch >= 0 ? '+' : ''}${pitch}Hz` });
    const chunks = [];
    await new Promise((resolve, reject) => {
      audioStream.on('data', (d) => chunks.push(d));
      audioStream.on('end', resolve);
      audioStream.on('error', reject);
      setTimeout(() => reject(new Error('La voz tardó demasiado')), 15000);
    });
    try { tts.close(); } catch {}
    return Buffer.concat(chunks);
  }

  const lines = (s) => String(s || '').split(/\r?\n/).map((x) => x.trim()).filter(Boolean);
  const EMOJI = /[\p{Extended_Pictographic}\p{Regional_Indicator}\u{1F3FB}-\u{1F3FF}\u{FE0F}\u{200D}\u{20E3}]/gu;

  function cleanText(text, t) {
    let s = String(text || '');
    s = s.replace(/:[a-zA-Z0-9_]+:/g, ' '); // emotes tipo :nombre:
    if (t.skipLinks) s = s.replace(/https?:\/\/\S+|www\.\S+/gi, ' enlace ');
    if (t.skipEmojis) s = s.replace(EMOJI, ' ');
    if (!t.readSymbols) s = s.replace(/[#$%&*_~^|<>{}[\]\\/=+@`´¨·•°¬¦§©®™]+/g, ' ');
    if (!t.readNumbersLong) s = s.replace(/\d{7,}/g, ' número ');
    s = s.replace(/(.)\1{3,}/g, '$1$1$1'); // "holaaaaaa" -> "holaaa"
    s = s.replace(/\b(\w{1,4})(\1){2,}\b/gi, '$1$1$1'); // "jajajajaja" -> "jajaja"
    for (const r of lines(t.replacements)) {
      const i = r.indexOf('='); if (i < 1) continue;
      const from = r.slice(0, i).trim(), to = r.slice(i + 1).trim();
      s = s.replace(new RegExp(`(^|[^\\p{L}\\p{N}])${from.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(?=$|[^\\p{L}\\p{N}])`, 'giu'), `$1${to}`);
    }
    s = s.replace(/\s+/g, ' ').trim();
    if (s.length > t.maxChars) s = s.slice(0, t.maxChars).replace(/\s+\S*$/, '') + '…';
    return s;
  }

  function pickVoice(m, t) {
    const per = t.voicePerPlatform?.[m.platform];
    if (t.randomVoicePerUser && voicesCache) {
      const pool = voicesCache.filter((v) => v.locale.startsWith((t.voice || 'es').slice(0, 2)));
      if (pool.length) {
        let h = 0; for (const c of String(m.user)) h = (h * 31 + c.charCodeAt(0)) >>> 0;
        return pool[h % pool.length].id;
      }
    }
    return per || t.voice;
  }

  // Decide si se lee y con qué texto
  function prepare(m) {
    const s = getSettings(); const t = s.tts;
    if (!t.enabled || m.bot || m.blocked || m.spam) return null;
    if (t.platforms[m.platform] === false) return null;
    const isEvent = m.type === 'event';
    // donaciones: se leen siempre (si superan el mínimo), con su mensaje y voz propia
    if (isEvent && m.value && s.donations.enabled && m.value >= (s.donations.minTts || 0)) {
      const msg = s.donations.readMessage && m.donationMessage ? `. ${cleanText(m.donationMessage, t)}` : '';
      return { text: `${m.user} ${cleanText(m.text, t)}${msg}`, voice: t.donationVoice || null };
    }
    if (isEvent ? !t.readEvents : !t.readChat) return null;
    if (!isEvent) {
      if (t.modsOnly && !m.mod) return null;
      let text = m.text || '';
      if (t.prefix) {
        if (!text.toLowerCase().startsWith(t.prefix.toLowerCase())) return null;
        text = text.slice(t.prefix.length);
      } else if (t.skipCommands && text.trim().startsWith('!')) return null;
      if (lines(t.ignoreUsers).some((u) => u.toLowerCase() === String(m.user).toLowerCase())) return null;
      if (t.cooldownPerUser > 0) {
        const last = lastByUser.get(m.user) || 0;
        if (Date.now() - last < t.cooldownPerUser * 1000) return null;
        lastByUser.set(m.user, Date.now());
      }
      const msg = cleanText(text, t);
      if (!msg || msg.replace(/[^\p{L}\p{N}]/gu, '').length < (t.minLength || 1)) return null;
      return { text: (t.readUser ? t.template : '{message}').replaceAll('{user}', m.user).replaceAll('{message}', msg).replaceAll('{platform}', m.platform) };
    }
    return { text: (t.eventTemplate || '{user} {message}').replaceAll('{user}', m.user).replaceAll('{message}', cleanText(m.text, t)).replaceAll('{platform}', m.platform) };
  }

  async function speak(text, voice, source = {}) {
    const s = getSettings(); const t = s.tts;
    const id = `${Date.now()}-${++counter}`;
    const item = { id, text, output: t.output, volume: t.volume, gap: t.gap, user: source.user, platform: source.platform, priority: !!source.value };
    if (t.engine === 'windows') {
      broadcast({ kind: 'tts', item: { ...item, engine: 'windows', rate: t.rate, pitch: t.pitch, browserVoice: t.browserVoice } });
      return;
    }
    if (pending >= t.maxQueue) return; // cola llena: se descarta para no ir con retraso
    pending++;
    try {
      const buf = await synth(text, voice || t.voice, t.rate, t.pitch);
      audioCache.set(id, buf);
      if (audioCache.size > 40) audioCache.delete(audioCache.keys().next().value);
      broadcast({ kind: 'tts', item: { ...item, engine: 'neural', audio: `/tts/${id}.mp3` } });
    } catch (e) {
      console.log('[voz] error:', e.message);
      broadcast({ kind: 'notice', level: 'error', text: 'La voz falló: ' + e.message });
    } finally { pending--; }
  }

  return {
    listVoices,
    handleMessage(m) {
      const r = prepare(m);
      if (r) speak(r.text, r.voice || pickVoice(m, getSettings().tts), m);
    },
    speak,
    getAudio: (id) => audioCache.get(id),
    skip: () => broadcast({ kind: 'tts-skip' }),
    clear: () => broadcast({ kind: 'tts-clear' }),
    // para que los reproductores sepan cuándo termina un audio (contador de cola)
    done: () => {},
  };
}
