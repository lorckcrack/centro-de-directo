// Ajustes persistentes del lector (settings.json). Se comparten en vivo con panel, overlay, alertas y audio.
import fs from 'node:fs';
import path from 'node:path';

export const DEFAULTS = {
  channels: {
    twitch: '', youtube: '', kick: '', tiktok: '', kickKey: '', tiktokSignKey: '',
    facebook: '', facebookToken: '', rumble: '',
  },
  obsPath: '',
  scrcpyPath: '',
  activeProfile: '',
  accounts: [], // [{ id, platform, channel, label, enabled }] — varias cuentas por red
  phone: { bitrate: 16, maxSize: 1920 },
  branding: {
    name: '', tagline: '', socials: '', color1: '#7c3aed', color2: '#ec4899', logo: '', icon: '', watermark: true,
    startText: 'EMPEZAMOS EN BREVE', pauseText: 'VOLVEMOS ENSEGUIDA', endText: 'GRACIAS POR VER EL DIRECTO',
    countdown: 5, showChat: true,
  },
  antispam: {
    enabled: true, userCooldown: 0, duplicateWindow: 30, maxPerMinute: 12, capsMax: 80, capsMinLength: 12,
    links: 'mods', allowedDomains: 'youtube.com\nyoutu.be\ntwitch.tv\nkick.com\ntiktok.com',
    symbols: 'clean', maxEmojis: 8, minLength: 1, maxRepeat: 4, hideSpam: true,
  },
  donations: {
    enabled: true, currency: 'USD', diamondValue: 0.005, bitValue: 0.01, kickValue: 0.01,
    minAlert: 0, bigAmount: 10, bigSound: 'fanfarria', readMessage: true, minTts: 0,
    goalTitle: 'Meta del directo', goalTarget: 50, goalShow: true,
    streamlabsToken: '', streamelementsToken: '',
  },
  interactive: {
    pollCommand: '!votar', giveawayCommand: '!participar', questionCommand: '!pregunta',
    questionAuto: true, likesGoal: 1000, followsGoal: 50, showWidgets: true,
  },
  autoConnect: true,
  advanced: false,
  ui: {
    theme: 'oscuro', accent: '#a78bfa', fontSize: 15, density: 'normal', logoStyle: 'badge', showSpam: true,
    platformsShown: ['twitch', 'youtube', 'kick', 'tiktok', 'facebook', 'rumble'],
    showAvatars: true, showTime: true, showBadges: true, showPlatformIcon: true,
    hideBots: false, animate: true, maxMessages: 600,
  },
  tts: {
    enabled: false, engine: 'neural', voice: 'es-MX-DaliaNeural', browserVoice: '', rate: 0, pitch: 0, volume: 80,
    output: 'obs', readUser: true, template: '{user} dice: {message}', eventTemplate: '{user} {message}',
    platforms: { twitch: true, youtube: true, kick: true, tiktok: true, facebook: true, rumble: true, externo: true },
    gap: 0.4, readChat: true, readEvents: true, modsOnly: false, prefix: '', skipCommands: true, skipLinks: true,
    skipEmojis: true, maxChars: 200, maxQueue: 8, ignoreUsers: '', replacements: 'xd=equis de\nlol=jajaja\nq=que\nxq=porque\npq=porque\ntmb=también\nk=que',
    voicePerPlatform: { twitch: '', youtube: '', kick: '', tiktok: '', facebook: '', rumble: '' }, randomVoicePerUser: false,
    donationVoice: '', readLinks: false, readSymbols: false, readNumbersLong: false, minLength: 2,
    cooldownPerUser: 0,
  },
  overlay: {
    font: 'Segoe UI', fontSize: 20, textColor: '#ffffff', bgColor: '#0c0a14', bgOpacity: 62, radius: 12,
    fade: 30, max: 12, animation: 'slide', showIcons: true, showAvatars: false, showEvents: true,
    hideCommands: true, align: 'left', outline: true, logoStyle: 'badge', messageGap: 0, showTime: false,
    nameStyle: 'color', layout: 'inline',
    platforms: { twitch: true, youtube: true, kick: true, tiktok: true, facebook: true, rumble: true, externo: true },
    verticalFontSize: 30, verticalMax: 6,
  },
  alerts: {
    enabled: true, duration: 6, position: 'top', follow: true, sub: true, gift: true, superchat: true, raid: true, member: true,
    other: true, color1: '#7c3aed', color2: '#ec4899', sound: 'fanfarria', ttsRead: true,
  },
  sounds: { output: 'both', volume: 60, newMessage: 'ninguno', event: 'campana', mention: 'ding' },
  filters: {
    ignoreUsers: 'nightbot\nstreamelements\nstreamlabs\nmoobot\nfossabot\nwizebot\nbotrixoficial\nkickbot\nsery_bot',
    blockedWords: '', blockedAction: 'mask', highlightWords: '', highlightFirst: true,
  },
  log: { enabled: true },
};

const isObj = (v) => v && typeof v === 'object' && !Array.isArray(v);
export function deepMerge(base, extra) {
  const out = { ...base };
  for (const [k, v] of Object.entries(extra || {})) {
    if (!(k in base) && !isObj(base)) continue;
    out[k] = isObj(v) && isObj(base[k]) ? deepMerge(base[k], v) : v;
  }
  return out;
}

export function loadSettings(dir) {
  const file = path.join(dir, 'settings.json');
  let saved = {};
  try { saved = JSON.parse(fs.readFileSync(file, 'utf8').replace(/^﻿/, '')); }
  catch (e) { if (fs.existsSync(file)) console.log('Aviso: settings.json no es válido; se usan valores por defecto.', e.message); }
  // migración desde la primera versión (config.json)
  try {
    const old = JSON.parse(fs.readFileSync(path.join(dir, 'config.json'), 'utf8').replace(/^﻿/, ''));
    saved.channels ??= { twitch: old.twitch, youtube: old.youtube, kick: old.kick, tiktok: old.tiktok, kickKey: old.kickKey || '' };
  } catch {}
  const settings = deepMerge(DEFAULTS, saved);
  const save = () => fs.writeFileSync(file, JSON.stringify(settings, null, 2));
  save();
  return { settings, save };
}

// Aplica cambios del tipo { "tts.rate": 10, "ui.theme": "claro" } o un objeto anidado
export function applyPatch(settings, patch) {
  for (const [k, v] of Object.entries(patch)) {
    if (k.includes('.')) {
      const parts = k.split('.');
      let o = settings;
      for (const p of parts.slice(0, -1)) { if (!isObj(o[p])) return; o = o[p]; }
      o[parts.at(-1)] = v;
    } else if (isObj(v) && isObj(settings[k])) Object.assign(settings[k], deepMerge(settings[k], v));
    else if (k in settings) settings[k] = v;
  }
}
