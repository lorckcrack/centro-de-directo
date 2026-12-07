// Anti-spam y filtros inteligentes. No borra nada en las plataformas (el lector solo lee):
// marca los mensajes para que no salgan en pantalla ni se lean en voz alta.
const EMOJI = /\p{Extended_Pictographic}|\p{Regional_Indicator}/gu;
const LINK = /\b(?:https?:\/\/|www\.)\S+|\b[a-z0-9-]+\.(?:com|net|org|gg|tv|ly|io|me|xyz|link|shop|site|club|live)(?:\/\S*)?/gi;
// letras "raras" (tipografías unicode ℍ𝕠𝕝𝕒, texto zalgo, etc.)
const FANCY = /[\u{1D400}-\u{1D7FF}\u{2100}-\u{214F}\u{FF00}-\u{FFEF}\u{24B6}-\u{24E9}]/gu;
const ZALGO = /[̀-ͯ҃-҉᪰-᫿᷀-᷿⃐-⃿︠-︯]/g;

const lines = (s) => String(s || '').split(/\r?\n/).map((x) => x.trim().toLowerCase()).filter(Boolean);

// Convierte 𝐇𝐨𝐥𝐚 / Ｈｏｌａ en "Hola" (útil para leer en voz alta)
export function normalizeFancy(s) {
  return String(s).normalize('NFKC').replace(ZALGO, '');
}

export function createAntiSpam(getSettings) {
  const lastByUser = new Map();      // usuario -> hora último mensaje aceptado
  const recentByUser = new Map();    // usuario -> [horas] (último minuto)
  const lastText = new Map();        // usuario -> { text, time }

  return function check(m) {
    const a = getSettings().antispam;
    const reasons = [];
    if (!a.enabled || m.type === 'event' || m.mod) return reasons;
    const key = `${m.platform}:${String(m.user).toLowerCase()}`;
    const now = m.time;
    const text = String(m.text || '');

    // frecuencia
    const times = (recentByUser.get(key) || []).filter((t) => now - t < 60000);
    times.push(now); recentByUser.set(key, times);
    if (a.maxPerMinute > 0 && times.length > a.maxPerMinute) reasons.push('demasiados mensajes');
    const last = lastByUser.get(key) || 0;
    if (a.userCooldown > 0 && now - last < a.userCooldown * 1000) reasons.push('escribe muy seguido');
    // repetido
    const norm = text.toLowerCase().replace(/\s+/g, ' ').trim();
    const prev = lastText.get(key);
    if (a.duplicateWindow > 0 && prev && prev.text === norm && now - prev.time < a.duplicateWindow * 1000) reasons.push('mensaje repetido');
    lastText.set(key, { text: norm, time: now });
    // mayúsculas
    const letters = text.replace(/[^\p{L}]/gu, '');
    if (a.capsMax < 100 && letters.length >= a.capsMinLength) {
      const caps = letters.replace(/[^\p{Lu}]/gu, '').length;
      if ((caps / letters.length) * 100 > a.capsMax) reasons.push('todo en mayúsculas');
    }
    // emojis
    const emojis = (text.match(EMOJI) || []).length;
    if (a.maxEmojis > 0 && emojis > a.maxEmojis) reasons.push('demasiados emojis');
    // caracteres repetidos ("aaaaaaaaaa")
    if (a.maxRepeat > 0 && new RegExp(`(.)\\1{${Math.max(a.maxRepeat, 2) + 4},}`, 'u').test(text)) reasons.push('letras repetidas');
    // longitud mínima
    if (text.trim().length < a.minLength) reasons.push('muy corto');
    // enlaces
    const links = text.match(LINK) || [];
    if (links.length && a.links !== 'allow') {
      const allowed = lines(a.allowedDomains);
      const bad = links.filter((l) => !allowed.some((d) => l.toLowerCase().includes(d)));
      if (bad.length && (a.links === 'block' || (a.links === 'mods' && !m.mod && !m.sub))) reasons.push('enlace no permitido');
    }
    // símbolos y letras raras
    if (a.symbols === 'block' && (FANCY.test(text) || (text.match(ZALGO) || []).length > 3)) reasons.push('símbolos raros');
    FANCY.lastIndex = 0;

    if (!reasons.length) lastByUser.set(key, now);
    return reasons;
  };
}
