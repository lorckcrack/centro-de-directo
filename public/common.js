// Utilidades compartidas entre el panel y las páginas de OBS
const PLATFORM_INFO = {
  twitch:   { name: 'Twitch',   short: 'TW', color: '#9146FF', fg: '#fff' },
  youtube:  { name: 'YouTube',  short: 'YT', color: '#FF0033', fg: '#fff' },
  kick:     { name: 'Kick',     short: 'KK', color: '#53FC18', fg: '#000' },
  tiktok:   { name: 'TikTok',   short: 'TT', color: '#FE2C55', fg: '#fff', bg: '#000' },
  facebook: { name: 'Facebook', short: 'FB', color: '#1877F2', fg: '#fff' },
  rumble:   { name: 'Rumble',   short: 'RB', color: '#85C742', fg: '#fff' },
  externo:  { name: 'Donación', short: '$',  color: '#F59E0B', fg: '#000' },
};
const PLATFORM_ICONS = {
  twitch: '<svg viewBox="0 0 24 24"><path fill="currentColor" d="M4 2 2.5 6v14H7v2.5h2.5L12 20h3.5L21 14.5V2H4Zm15 11.5L16 16.5h-4l-2.5 2.5v-2.5H6V4h13v9.5ZM15 7h2v5h-2V7Zm-5 0h2v5h-2V7Z"/></svg>',
  youtube: '<svg viewBox="0 0 24 24"><path fill="currentColor" d="M23 7.2a3 3 0 0 0-2.1-2.1C19 4.6 12 4.6 12 4.6s-7 0-8.9.5A3 3 0 0 0 1 7.2 31 31 0 0 0 .5 12 31 31 0 0 0 1 16.8a3 3 0 0 0 2.1 2.1c1.9.5 8.9.5 8.9.5s7 0 8.9-.5a3 3 0 0 0 2.1-2.1c.4-1.6.5-4.8.5-4.8s0-3.2-.5-4.8ZM9.7 15.1V8.9l5.8 3.1-5.8 3.1Z"/></svg>',
  kick: '<svg viewBox="0 0 24 24"><path fill="currentColor" d="M3 3h6v5h2V6h2V4h2V3h6v6h-2v2h-2v2h2v2h2v6h-6v-1h-2v-2h-2v-2H9v5H3V3Z"/></svg>',
  tiktok: '<svg viewBox="0 0 24 24"><path fill="currentColor" d="M16.6 2h-3.4v13.6a2.9 2.9 0 1 1-2-2.8V9.3a6.3 6.3 0 1 0 5.4 6.3V8.7a8 8 0 0 0 4.4 1.4V6.7a4.6 4.6 0 0 1-4.4-4.7Z"/></svg>',
  facebook: '<svg viewBox="0 0 24 24"><path fill="currentColor" d="M14 8.5V6.6c0-.9.6-1.1 1-1.1h2.6V1.6L14 1.5c-4 0-4.9 3-4.9 4.9v2.1H6.8v4h2.3V22.5H14V12.5h3.3l.4-4H14Z"/></svg>',
  rumble: '<svg viewBox="0 0 24 24"><path fill="currentColor" d="M18.9 9.3a3.3 3.3 0 0 1 0 5.4l-8.8 6a3.3 3.3 0 0 1-5.2-2.7V6a3.3 3.3 0 0 1 5.2-2.7l8.8 6Zm-4.4 2.1-3.6-2.3a.7.7 0 0 0-1.1.6v4.6c0 .6.6.9 1.1.6l3.6-2.3a.7.7 0 0 0 0-1.2Z"/></svg>',
  externo: '<svg viewBox="0 0 24 24"><path fill="currentColor" d="M12 21s-7.5-4.6-9.6-9.3C.9 8.3 3 4.5 6.6 4.5c2 0 3.6 1.1 4.4 2.6.8-1.5 2.4-2.6 4.4-2.6 3.6 0 5.7 3.8 4.2 7.2C19.5 16.4 12 21 12 21Z"/></svg>',
};
// Logo de la red social: 'badge' = círculo con el color de la marca, 'icon' = solo el dibujo, 'none' = nada
function platformLogo(p, style = 'badge') {
  const i = PLATFORM_INFO[p] || PLATFORM_INFO.externo;
  const svg = PLATFORM_ICONS[p] || PLATFORM_ICONS.externo;
  if (style === 'none') return '';
  if (style === 'icon') return `<span class="plogo icon" style="color:${i.color}" title="${i.name}">${svg}</span>`;
  return `<span class="plogo badge" style="background:${i.bg || i.color};color:${p === 'tiktok' ? '#fff' : i.fg}" title="${i.name}">${svg}</span>`;
}
const LOGO_CSS = `.plogo{display:inline-grid;place-items:center;flex:none}.plogo svg{width:1em;height:1em;display:block}
.plogo.badge{width:1.45em;height:1.45em;border-radius:50%;box-shadow:0 1px 3px #0006}.plogo.badge svg{width:.85em;height:.85em}
.plogo.badge[title="TikTok"] svg{filter:drop-shadow(1.2px 1.2px 0 #25F4EE) drop-shadow(-1.2px -1.2px 0 #FE2C55)}`;
(() => { try { const s = document.createElement('style'); s.textContent = LOGO_CSS; document.head.appendChild(s); } catch {} })();

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const linkify = (s) => esc(s).replace(/(https?:\/\/[^\s<]+)/g, '<a href="$1" target="_blank" rel="noopener">$1</a>');
function readableColor(c, fallback) {
  if (!c || !/^#?[0-9a-f]{6}$/i.test(c)) return fallback;
  c = c.replace('#', '');
  const [r, g, b] = [0, 2, 4].map((i) => parseInt(c.slice(i, i + 2), 16));
  const lum = (0.299 * r + 0.587 * g + 0.114 * b);
  return lum < 90 ? `color-mix(in srgb, #${c} 55%, white)` : '#' + c;
}
const money = (n, cur = 'USD') => { try { return new Intl.NumberFormat('es', { style: 'currency', currency: cur }).format(n || 0); } catch { return `${(n || 0).toFixed(2)} ${cur}`; } };
function connectSocket(onData, onOpen, onClose) {
  const ws = new WebSocket(`${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.host}/ws`);
  ws.onmessage = (e) => onData(JSON.parse(e.data));
  ws.onopen = () => onOpen?.();
  ws.onclose = () => { onClose?.(); setTimeout(() => connectSocket(onData, onOpen, onClose), 2000); };
}
