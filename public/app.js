const $ = (s) => document.querySelector(s);
const feed = $('#feed');
const DOCK = new URLSearchParams(location.search).get('dock') === '1';
if (DOCK) document.body.classList.add('dock');

const PLACEHOLDERS = { twitch: 'nombre del canal', youtube: '@tucanal', kick: 'nombre del canal', tiktok: '@usuario', facebook: 'página o ID del directo', rumble: 'enlace Live Stream API' };
const CHAT_PLATFORMS = ['twitch', 'youtube', 'kick', 'tiktok', 'facebook', 'rumble'];
const STATE_TEXT = { off: 'Desconectado', connecting: 'Conectando…', on: 'Conectado', error: 'Reintentando' };

// preferencias locales (solo de esta ventana)
let prefs = { hidden: [], eventsOnly: false, modsOnly: false };
try { prefs = { ...prefs, ...JSON.parse(localStorage.getItem('lector-prefs') || '{}') }; } catch {}
const savePrefs = () => { try { localStorage.setItem('lector-prefs', JSON.stringify(prefs)); } catch {} };

const state = { settings: null, status: {}, stats: null, obs: {} };
let messages = [];
let stick = true, query = '', highlightedId = null;

// ---------- utilidades ----------
let toastT;
function toast(t) { const el = $('#toast'); el.textContent = t; el.classList.add('show'); clearTimeout(toastT); toastT = setTimeout(() => el.classList.remove('show'), 3000); }
async function api(url, body) {
  try {
    const r = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body || {}) });
    const j = await r.json().catch(() => ({}));
    if (!r.ok && j.error && j.error !== 'OBS_ABIERTO') toast('⚠ ' + j.error);
    return j;
  } catch { toast('No se pudo contactar con el servidor'); }
}
const fmtTime = (ms) => { const s = Math.floor(ms / 1000); return [s / 3600, (s % 3600) / 60, s % 60].map((x) => String(Math.floor(x)).padStart(2, '0')).join(':'); };

// ---------- ajustes aplicados al panel ----------
function applySettings() {
  const s = state.settings; if (!s) return;
  const r = document.documentElement;
  r.dataset.theme = s.ui.theme;
  r.dataset.density = s.ui.density;
  r.style.setProperty('--accent', s.ui.accent);
  r.style.setProperty('--fs', s.ui.fontSize + 'px');
  document.body.classList.toggle('no-avatars', !s.ui.showAvatars);
  document.body.classList.toggle('no-time', !s.ui.showTime);
  document.body.classList.toggle('no-badges', !s.ui.showBadges);
  document.body.classList.toggle('no-picon', !s.ui.showPlatformIcon);
  document.body.classList.toggle('no-anim', !s.ui.animate);
  Voice.setMax(s.tts.maxQueue);
  // tu icono en la cabecera y en la pestaña/ventana
  const icon = s.branding?.icon;
  const logoBox = document.querySelector('.brand .logo');
  if (logoBox && logoBox.dataset.src !== (icon || '')) {
    logoBox.dataset.src = icon || '';
    logoBox.innerHTML = icon ? `<img src="${esc(icon)}" alt="">` : '💬';
    const fav = document.querySelector('link[rel=icon]'); if (fav) fav.href = icon || 'icono.png';
  }
  if (s.branding?.name) document.querySelector('.brand h1').textContent = `${s.branding.name} · Centro de Directo`;
  const on = s.tts.enabled;
  $('#btnTts').textContent = on ? '🔊' : '🔇';
  $('#btnTts').classList.toggle('active', on);
  $('#btnTts').title = on ? 'Voz del chat: ACTIVADA (clic para apagar)' : 'Voz del chat: apagada (clic para encender)';
}

// ---------- ventana emergente (para añadir cuentas y destinos) ----------
function modal(title, bodyHtml, onReady) {
  closeModal();
  const bg = document.createElement('div'); bg.className = 'modal-bg'; bg.id = 'modalBg';
  bg.innerHTML = `<div class="modal" role="dialog" aria-label="${esc(title)}"><header><h3>${esc(title)}</h3><button class="btn icon small" data-close>✕</button></header><div class="modal-body">${bodyHtml}</div></div>`;
  bg.addEventListener('click', (e) => { if (e.target === bg || e.target.closest('[data-close]')) closeModal(); });
  document.body.appendChild(bg);
  onReady?.(bg.querySelector('.modal-body'));
  bg.querySelector('input:not([type=checkbox]), select')?.focus();
}
function closeModal() { $('#modalBg')?.remove(); }
// rejilla de redes para elegir
const tileGrid = (items) => `<div class="tiles">${items.map((t) => `<button class="tile" data-v="${esc(t.value)}" style="--pc:${t.color}">${t.logo}<b>${esc(t.name)}</b>${t.sub ? `<small>${esc(t.sub)}</small>` : ''}</button>`).join('')}</div>`;

// ---------- mis cuentas de chat (barra lateral) ----------
const ACCOUNT_HELP = {
  twitch: { ph: 'nombre del canal', help: 'El nombre que sale en twitch.tv/<b>tucanal</b>' },
  youtube: { ph: '@tucanal o enlace del directo', help: 'Se conecta cuando estés en directo' },
  kick: { ph: 'nombre del canal', help: 'El nombre que sale en kick.com/<b>tucanal</b>' },
  tiktok: { ph: 'usuario (sin @)', help: 'Se conecta cuando estés en directo. Puedes añadir varias cuentas de TikTok.' },
  facebook: { ph: 'página o ID del directo', help: 'Necesita un token de tu página: ⚙️ → 🔌 Plataformas' },
  rumble: { ph: 'enlace "Live Stream API"', help: 'Se crea en rumble.com/account/livestream-api' },
};
// redes que tienen alguna cuenta (para los filtros de arriba)
const shownPlatforms = () => [...new Set((state.settings?.accounts || []).map((a) => a.platform))];
let builtFor = '';
function openAddAccount(platform) {
  if (!platform) {
    modal('Añadir cuenta de chat', `<p class="muted">¿De qué red es la cuenta? Puedes añadir varias de la misma (por ejemplo, dos TikTok).</p>` +
      tileGrid(CHAT_PLATFORMS.map((p) => ({ value: p, name: PLATFORM_INFO[p].name, color: PLATFORM_INFO[p].color, logo: platformLogo(p, 'badge') }))),
      (b) => b.querySelectorAll('.tile').forEach((t) => t.onclick = () => openAddAccount(t.dataset.v)));
    return;
  }
  const h = ACCOUNT_HELP[platform];
  modal(`Añadir ${PLATFORM_INFO[platform].name}`, `
    <form class="mform">
      <div class="mhead">${platformLogo(platform, 'badge')}<b>${PLATFORM_INFO[platform].name}</b></div>
      <label>Canal o usuario<input name="channel" placeholder="${esc(h.ph)}" autocomplete="off" spellcheck="false" required></label>
      <small class="muted">${h.help}</small>
      <label>Nombre para reconocerla <span class="muted">(opcional)</span><input name="label" placeholder="ej: Principal, Cuenta 2…" autocomplete="off"></label>
      <div class="btnrow"><button type="button" class="btn ghost" data-back>← Otra red</button><button class="btn primary">Añadir y conectar</button></div>
    </form>`, (b) => {
    b.querySelector('[data-back]').onclick = () => openAddAccount();
    b.querySelector('form').onsubmit = async (e) => {
      e.preventDefault();
      const f = new FormData(e.target);
      const r = await api('/api/accounts/add', { platform, channel: String(f.get('channel')).replace(/^@/, ''), label: f.get('label') });
      if (r?.ok) { closeModal(); toast(`✓ ${PLATFORM_INFO[platform].name} añadido`); renderChecklist(); }
    };
  });
}
function accountMenu(id) {
  const a = state.settings.accounts.find((x) => x.id === id); if (!a) return;
  modal(`${PLATFORM_INFO[a.platform].name} · ${a.label || a.channel}`, `
    <form class="mform">
      <label>Canal o usuario<input name="channel" value="${esc(a.channel)}" autocomplete="off" spellcheck="false"></label>
      <label>Nombre para reconocerla<input name="label" value="${esc(a.label || '')}" autocomplete="off"></label>
      <div class="btnrow"><button type="button" class="btn ghost danger-text" data-del>🗑 Quitar cuenta</button><button class="btn primary">Guardar</button></div>
    </form>`, (b) => {
    b.querySelector('form').onsubmit = async (e) => {
      e.preventDefault(); const f = new FormData(e.target);
      const r = await api('/api/accounts/update', { id, channel: String(f.get('channel')).replace(/^@/, ''), label: f.get('label') });
      if (r?.ok) { closeModal(); toast('✓ Guardado'); }
    };
    b.querySelector('[data-del]').onclick = async () => {
      if (!confirm(`¿Quitar ${PLATFORM_INFO[a.platform].name} "${a.label || a.channel}"?`)) return;
      const r = await api('/api/accounts/remove', { id }); if (r?.ok) { closeModal(); toast('Cuenta quitada'); renderChecklist(); }
    };
  });
}
$('#addAccount').onclick = () => openAddAccount();
function renderPlatforms() {
  if (!state.settings) return;
  if (shownPlatforms().join(',') !== builtFor) { builtFor = shownPlatforms().join(','); buildFilters(); applyPrefs(); }
  const accs = state.settings.accounts || [];
  const vb = state.stats?.viewersByAccount || {};
  const box = $('#platforms');
  if (!accs.length) box.innerHTML = '<p class="muted small empty-acc">Aún no hay cuentas. Pulsa <b>+ Añadir</b> para leer el chat de una red.</p>';
  else box.innerHTML = accs.map((a) => {
    const st = state.status[a.id] || { state: a.enabled ? 'connecting' : 'off' };
    const label = a.label ? `${esc(a.label)} <span class="muted">@${esc(a.channel)}</span>` : `@${esc(a.channel)}`;
    const detail = !a.enabled ? 'Pausada' : st.state === 'on' ? (vb[a.id] != null ? `👁 ${vb[a.id].toLocaleString('es')} viendo` : 'Conectada') : `${STATE_TEXT[st.state]}${st.detail ? ' · ' + st.detail : ''}`;
    return `<div class="acc" data-id="${a.id}" data-state="${a.enabled ? st.state : 'off'}" style="--pc:${PLATFORM_INFO[a.platform].color}">
      ${platformLogo(a.platform, 'badge')}
      <div class="acc-main" title="Editar"><div class="acc-name">${label}</div><div class="acc-detail">${esc(detail)}</div></div>
      <span class="pdot"></span>
      <label class="switch" title="${a.enabled ? 'Pausar' : 'Activar'}"><input type="checkbox" ${a.enabled ? 'checked' : ''}><span></span></label>
    </div>`;
  }).join('');
  box.querySelectorAll('.acc').forEach((el) => {
    el.querySelector('.acc-main').onclick = () => accountMenu(el.dataset.id);
    el.querySelector('input').onchange = (e) => api('/api/accounts/update', { id: el.dataset.id, enabled: e.target.checked });
  });
  let viewers = 0, any = false;
  for (const a of accs) if (vb[a.id] != null) { viewers += vb[a.id]; any = true; }
  $('#totalViewers').textContent = any ? viewers.toLocaleString('es') : '–';
  if (state.stats) { $('#perMinute').textContent = state.stats.perMinute; $('#uniqueUsers').textContent = state.stats.uniqueUsers; }
}

// ---------- OBS ----------
function renderOBS() {
  const o = state.obs || {};
  const pill = $('#obsPill');
  pill.textContent = o.connected ? 'OBS conectado' : o.running ? 'OBS abriéndose…' : 'OBS cerrado';
  pill.className = 'pill ' + (o.connected ? 'ok' : 'bad');
  $('#btnOpenObs').hidden = !!o.running || !!o.connected;
  const live = o.streaming || o.verticalStreaming;
  const goBtn = $('#btnGoLive');
  goBtn.textContent = live ? '■ Terminar directo' : '▶ Empezar directo';
  goBtn.classList.toggle('on', !!live);
  goBtn.disabled = !o.connected;
  $('#liveTimer').hidden = !live;
  if (live) $('#liveTimer b').textContent = fmtTime(o.stats?.duration || 0);
  const s = o.stats || {};
  $('#mKbps').textContent = o.streaming ? `${(s.kbps / 1000).toFixed(1)} Mb/s` : '–';
  const d = $('#mDrop'); d.textContent = o.streaming ? `${s.droppedPct}%` : '–'; d.className = s.droppedPct > 1 ? 'bad' : '';
  $('#mFps').textContent = o.connected ? s.fps : '–';
  const c = $('#mCpu'); c.textContent = o.connected ? `${s.cpu}%` : '–'; c.className = s.cpu > 70 ? 'bad' : '';
  $('#btnMic').textContent = o.micMuted ? '🔇' : '🎙️';
  $('#btnMic').classList.toggle('danger', !!o.micMuted);
  $('#btnMic').title = o.micMuted ? 'Micrófono SILENCIADO (clic para activar)' : 'Micrófono activo (clic para silenciar)';
  $('#btnRec').classList.toggle('danger', !!o.recording);
  const sc = (list, cur, action) => (list || []).map((n) => `<button class="scene ${n === cur ? 'on' : ''}" data-a="${action}" data-n="${esc(n)}">${esc(n)}</button>`).join('');
  $('#scenesH').innerHTML = o.connected ? sc(o.scenes, o.scene, 'scene') : '<p class="muted">Abre OBS para ver tus escenas</p>';
  $('#scenesV').innerHTML = o.connected ? sc(o.verticalScenes, o.verticalScene, 'verticalScene') || '<p class="muted">–</p>' : '';
  const outs = [];
  if (o.connected) {
    outs.push(`<span class="out ${o.streaming ? 'on' : ''}">Principal</span>`);
    for (const x of o.outputs || []) if (!x.vertical) outs.push(`<span class="out">${esc(x.name)}</span>`);
    outs.push(`<span class="out ${o.verticalStreaming ? 'on' : ''}">Vertical</span>`);
  }
  $('#outputs').innerHTML = outs.join('');
}
document.addEventListener('click', (e) => {
  const b = e.target.closest('.scene'); if (!b) return;
  api(`/api/obs/${b.dataset.a}`, { name: b.dataset.n });
});
$('#btnGoLive').onclick = async () => {
  const live = state.obs.streaming || state.obs.verticalStreaming;
  if (live) { if (confirm('¿Terminar el directo en todas las plataformas?')) api('/api/obs/stopAll'); return; }
  const t = await (await fetch('/api/targets')).json();
  if (!t.targets.some((x) => x.hasKey && x.enabled)) { toast('Primero pon tus claves de emisión'); openDrawer('emision'); return; }
  toast('Empezando el directo…');
  api('/api/obs/startAll');
};
$('#btnOpenObs').onclick = () => { api('/api/obs/open'); toast('Abriendo OBS…'); };
$('#btnMic').onclick = () => api('/api/obs/toggleMic');
$('#btnRec').onclick = () => api('/api/obs/toggleRecord');
$('#btnClip').onclick = async () => { const r = await api('/api/obs/saveClip'); if (r?.ok) toast('✂️ Clip guardado en Grabaciones\\Clips'); };
document.addEventListener('keydown', (e) => { if (e.ctrlKey && e.key.toLowerCase() === 'k') { e.preventDefault(); $('#btnClip').click(); } });

// ---------- filtros del feed ----------
function buildFilters() {
  $('#filters').innerHTML = [...shownPlatforms(), 'externo'].map((p) => [p, PLATFORM_INFO[p]]).map(([p, info]) =>
    `<button class="chip" data-p="${p}" style="--pc:${info.color}" title="Mostrar/ocultar ${info.name}">${platformLogo(p, 'badge')}<span>${info.name}</span></button>`).join('');
  document.querySelectorAll('.chip').forEach((c) => c.addEventListener('click', () => {
    const p = c.dataset.p;
    prefs.hidden = prefs.hidden.includes(p) ? prefs.hidden.filter((x) => x !== p) : [...prefs.hidden, p];
    savePrefs(); applyPrefs(); rerender();
  }));
}
function applyPrefs() {
  document.querySelectorAll('.chip').forEach((c) => c.classList.toggle('off', prefs.hidden.includes(c.dataset.p)));
  $('#eventsOnly').classList.toggle('active', prefs.eventsOnly);
  $('#modsOnly').classList.toggle('active', prefs.modsOnly);
}
const visible = (m) => !prefs.hidden.includes(m.platform)
  && (!prefs.eventsOnly || m.type === 'event')
  && (!prefs.modsOnly || m.mod)
  && (!state.settings?.ui.hideBots || !m.bot)
  && (state.settings?.ui.showSpam !== false || !m.spam)
  && (!query || `${m.user} ${m.text}`.toLowerCase().includes(query));

// ---------- mensajes ----------
const BADGE = { broadcaster: '🎙', moderator: '🛡', vip: '💎', verified: '✔', member: '⭐', subscriber: '⭐', founder: '🏅', og: '👑' };
const time = (t) => new Date(t).toLocaleTimeString('es', { hour: '2-digit', minute: '2-digit' });
function msgEl(m) {
  const info = PLATFORM_INFO[m.platform];
  const el = document.createElement('div');
  el.className = ['msg', m.type === 'event' && 'event', m.value && 'donation', m.big && 'big', m.id === highlightedId && 'hl', m.mention && 'mention', m.first && 'first', m.bot && 'bot', m.blocked && 'blocked', m.spam && 'spam'].filter(Boolean).join(' ');
  el.dataset.id = m.id;
  el.style.setProperty('--pc', info.color);
  const badges = [...new Set((m.badges || []).map((b) => BADGE[b]).filter(Boolean))].map((b) => `<span class="badge">${b}</span>`).join('');
  const cur = state.settings?.donations.currency || 'USD';
  el.innerHTML = `
    <span class="mplat">${platformLogo(m.platform, state.settings?.ui.logoStyle || 'badge')}</span>
    ${m.avatar ? `<img class="avatar" src="${esc(m.avatar)}" alt="" loading="lazy" referrerpolicy="no-referrer">` : `<span class="avatar ph">${esc((m.user || '?')[0].toUpperCase())}</span>`}
    <div class="mbody">
      <div class="mmeta"><b class="user" style="color:${readableColor(m.color, info.color)}">${esc(m.user)}</b>${badges}${m.accountName && (state.settings?.accounts || []).filter((a) => a.platform === m.platform).length > 1 ? `<span class="tag acc-tag" title="Cuenta donde se escribió">en ${esc(m.accountName)}</span>` : ''}${m.first ? '<span class="tag new">nuevo</span>' : ''}${m.bot ? '<span class="tag">bot</span>' : ''}${m.spam ? `<span class="tag spam" title="${esc(m.spam.join(', '))}">spam: ${esc(m.spam[0])}</span>` : ''}${m.value ? `<span class="tag money">≈ ${money(m.value, cur)}</span>` : ''}<time>${time(m.time)}</time></div>
      <div class="mtext">${m.giftImage ? `<img class="gift" src="${esc(m.giftImage)}" alt="" referrerpolicy="no-referrer">` : ''}${linkify(m.text)}${m.donationMessage ? `<div class="dmsg">“${esc(m.donationMessage)}”</div>` : ''}</div>
    </div>
    <div class="mact"><button data-act="hl" title="Destacar en el directo">📌</button><button data-act="say" title="Leer en voz alta">🔊</button><button data-act="copy" title="Copiar">📋</button></div>`;
  return el;
}
function addMessage(m) {
  messages.push(m);
  const max = state.settings?.ui.maxMessages || 600;
  if (messages.length > max * 2) messages.splice(0, messages.length - max);
  const empty = feed.querySelector('.empty'); if (empty) empty.remove();
  if (!visible(m)) return;
  feed.appendChild(msgEl(m));
  while (feed.children.length > max) feed.firstChild.remove();
  if (stick) feed.scrollTop = feed.scrollHeight; else $('#resume').hidden = false;
}
function rerender() {
  feed.innerHTML = '';
  const frag = document.createDocumentFragment();
  messages.filter(visible).slice(-(state.settings?.ui.maxMessages || 600)).forEach((m) => frag.appendChild(msgEl(m)));
  feed.appendChild(frag);
  if (!feed.children.length) feed.innerHTML = `<div class="empty"><div>💬</div><p>Aún no hay mensajes.</p><p>Conecta tus chats a la izquierda o pulsa <b>🧪 Mensajes de prueba</b>.</p></div>`;
  feed.scrollTop = feed.scrollHeight; stick = true;
}
feed.addEventListener('scroll', () => { stick = feed.scrollHeight - feed.scrollTop - feed.clientHeight < 40; if (stick) $('#resume').hidden = true; });
$('#resume').onclick = () => { feed.scrollTop = feed.scrollHeight; };
feed.addEventListener('click', (e) => {
  if (e.target.closest('a')) return;
  const el = e.target.closest('.msg'); if (!el) return;
  const m = messages.find((x) => x.id === el.dataset.id);
  const act = e.target.closest('[data-act]')?.dataset.act || 'hl';
  if (act === 'hl') api('/api/highlight', { id: el.dataset.id === highlightedId ? null : el.dataset.id });
  else if (act === 'say' && m) api('/api/tts/test', { text: `${m.user} dice: ${m.text}` });
  else if (act === 'copy' && m) navigator.clipboard.writeText(`${m.user}: ${m.text}`).then(() => toast('Copiado'));
});
function setHighlight(m) {
  highlightedId = m?.id || null;
  document.querySelectorAll('.msg.hl').forEach((x) => x.classList.remove('hl'));
  if (m) document.querySelector(`.msg[data-id="${m.id}"]`)?.classList.add('hl');
  $('#highlightBar').hidden = !m;
  $('#hlText').textContent = m ? `${m.user}: ${m.text}` : '';
}

// sonidos y voz en el panel (si así está configurado)
const panelWants = (o) => o === 'panel' || o === 'both';
function panelSounds(m) {
  const s = state.settings; if (!s || !panelWants(s.sounds.output) || m.bot || m.spam) return;
  if (m.alert) Sounds.play(m.alert.tier === 'big' ? s.donations.bigSound : m.alert.sound, s.sounds.volume);
  else if (m.type === 'event') Sounds.play(s.sounds.event, s.sounds.volume);
  else if (m.mention) Sounds.play(s.sounds.mention, s.sounds.volume);
  else Sounds.play(s.sounds.newMessage, s.sounds.volume);
}
Voice.onChange((n, item) => { $('#ttsQueue').textContent = n ? `${n} en cola` : ''; });
document.addEventListener('pointerdown', () => Sounds.unlock(), { once: true });

// ---------- perfiles de canal ----------
async function loadProfiles() {
  const r = await (await fetch('/api/profiles')).json();
  const sel = $('#profileSel');
  sel.innerHTML = r.list.map((p) => `<option value="${esc(p.name)}" ${p.name === r.active ? 'selected' : ''}>${esc(p.name)}${p.tiktok ? ' · @' + esc(p.tiktok) : ''}</option>`).join('')
    + '<option disabled>──────────</option><option value="__new">➕ Nuevo perfil…</option><option value="__rename">✏️ Renombrar este…</option><option value="__delete">🗑 Borrar un perfil…</option>';
  sel.dataset.active = r.active;
  return r;
}
$('#profileSel').onchange = async (e) => {
  const sel = e.target, v = sel.value, active = sel.dataset.active;
  sel.value = active; // se vuelve a poner hasta que termine la acción
  if (v === '__new') {
    const name = prompt('Nombre del nuevo perfil (ej: Viajes, Programación):');
    if (!name) return;
    const r = await api('/api/profiles/create', { name, copyBrand: confirm('¿Copiar tu logo, colores y redes del perfil actual?\n(Aceptar = sí · Cancelar = empezar en blanco)') });
    if (r?.ok) { await api('/api/profiles/switch', { name }); toast(`Perfil "${name}" creado. Pon sus cuentas y claves.`); }
  } else if (v === '__rename') {
    const to = prompt('Nuevo nombre para el perfil "' + active + '":', active);
    if (to && to !== active) await api('/api/profiles/rename', { from: active, to });
  } else if (v === '__delete') {
    const r = await (await fetch('/api/profiles')).json();
    const others = r.list.map((p) => p.name).filter((n) => n !== active);
    if (!others.length) return toast('No hay otros perfiles para borrar');
    const name = prompt('Escribe el nombre exacto del perfil que quieres borrar:\n' + others.join(', '));
    if (name && others.includes(name) && confirm(`¿Borrar el perfil "${name}"? Sus cuentas y claves guardadas se pierden.`)) await api('/api/profiles/delete', { name });
  } else if (v !== active) {
    toast(`Cambiando al perfil "${v}"…`);
    const r = await api('/api/profiles/switch', { name: v });
    if (r?.ok) toast(r.obsRestarted ? `Perfil "${v}" activo. OBS se reinició con sus claves.` : `Perfil "${v}" activo`);
  }
  loadProfiles();
};
loadProfiles();

// ---------- móvil Android (scrcpy) ----------
let phoneRunning = false;
async function refreshPhone() {
  if (DOCK) return;
  try {
    const p = await (await fetch('/api/phone')).json();
    const st = $('#phoneStatus'), btn = $('#phoneBtn');
    phoneRunning = p.running;
    if (!p.installed) { $('#phoneBox').hidden = true; return; }
    const dev = p.devices.find((d) => d.state === 'device');
    if (p.running) { st.textContent = `✅ ${dev?.model || 'Móvil'} en pantalla`; st.className = 'ok'; }
    else if (dev) { st.textContent = `📱 ${dev.model} conectado`; st.className = ''; }
    else if (p.unauthorized) { st.textContent = 'Acepta "Depuración USB" en el móvil'; st.className = 'warn'; }
    else { st.innerHTML = 'Conecta el móvil por USB <a href="#" id="phoneHelp">¿cómo?</a>'; st.className = 'muted'; $('#phoneHelp').onclick = (e) => { e.preventDefault(); openDrawer('ayuda'); }; }
    if (p.error && !p.running) { st.textContent = '⚠ ' + p.error; st.className = 'warn'; }
    btn.hidden = !dev && !p.running;
    btn.textContent = p.running ? '✖ Quitar pantalla' : '📱 Mostrar pantalla';
  } catch {}
}
$('#phoneBtn').onclick = async () => {
  const r = await api(phoneRunning ? '/api/phone/stop' : '/api/phone/start');
  if (r?.ok && !phoneRunning) toast('Abriendo la pantalla del móvil… (sale en las escenas "Móvil")');
  setTimeout(refreshPhone, 1500);
};
setInterval(refreshPhone, 5000); refreshPhone();

function renderMoney() {
  const i = state.interactive; if (!i || !state.settings) return;
  $('#totalMoney').textContent = money(i.donations.total, state.settings.donations.currency);
  $('#totalLikes').textContent = (i.counters.likes || 0).toLocaleString('es');
}

// ---------- lista de primeros pasos ----------
async function renderChecklist() {
  if (DOCK || !state.settings) return;
  const t = await (await fetch('/api/targets')).json().catch(() => null);
  const steps = [
    [(state.settings.accounts || []).length > 0, 'Añade tu cuenta (+ Añadir, a la izquierda)', () => openAddAccount()],
    [t?.targets.some((x) => x.hasKey), 'Añade dónde emitir (clave de TikTok…)', async () => { if (!targetsCache) await renderDestSide(); openAddDest(null); }],
    [state.obs.connected, 'Abre OBS', () => api('/api/obs/open')],
  ];
  const done = steps.filter((s) => s[0]).length;
  const el = $('#checklist');
  if (done === steps.length || localStorage.getItem('checklist-hidden') === '1') { el.hidden = true; return; }
  el.hidden = false;
  el.innerHTML = `<b>Primeros pasos (${done}/${steps.length})</b>` + steps.map(([ok, label], i) =>
    `<button class="step ${ok ? 'done' : ''}" data-i="${i}">${ok ? '✓' : i + 1} ${label}</button>`).join('') + '<button class="btn icon small" id="hideCl" title="Ocultar">✕</button>';
  el.querySelectorAll('.step').forEach((b) => b.onclick = () => steps[b.dataset.i][2]?.());
  el.querySelector('#hideCl').onclick = () => { localStorage.setItem('checklist-hidden', '1'); el.hidden = true; };
}

// ---------- barra de herramientas ----------
$('#search').addEventListener('input', (e) => { query = e.target.value.trim().toLowerCase(); rerender(); });
$('#eventsOnly').onclick = () => { prefs.eventsOnly = !prefs.eventsOnly; savePrefs(); applyPrefs(); rerender(); };
$('#modsOnly').onclick = () => { prefs.modsOnly = !prefs.modsOnly; savePrefs(); applyPrefs(); rerender(); };
$('#bigger').onclick = () => saveSetting('ui.fontSize', Math.min(30, state.settings.ui.fontSize + 1));
$('#smaller').onclick = () => saveSetting('ui.fontSize', Math.max(11, state.settings.ui.fontSize - 1));
$('#clearBtn').onclick = () => api('/api/clear');
$('#testBtn').onclick = () => api('/api/test');
// destinos de emisión en la columna izquierda
async function renderDestSide() {
  try {
    const r = targetsCache = await (await fetch('/api/targets')).json();
    const box = $('#destSide');
    if (!r.targets.length) { box.innerHTML = '<p class="muted small empty-acc">Aún no hay destinos. Pulsa <b>+ Añadir</b> y pega la clave de TikTok (u otra red).</p>'; return; }
    box.innerHTML = r.targets.map((t) => `<button class="destchip ${t.enabled ? '' : 'off'}" data-id="${t.id}" title="${t.enabled ? 'Activo' : 'Pausado'} · clic para editar">${destLogo(t.type)}<span>${esc(t.name)}</span><small>${t.canvas === 'v' ? 'vertical' : 'horizontal'}</small>${t.hasKey ? '' : '<b class="warn">⚠</b>'}</button>`).join('');
    box.querySelectorAll('.destchip').forEach((b) => b.onclick = () => openEditDest(b.dataset.id, null));
  } catch {}
}
$('#addDestSide').onclick = async () => { if (!targetsCache) await renderDestSide(); openAddDest(null); };
renderDestSide();
document.querySelectorAll('[data-open]').forEach((el) => el.onclick = () => openDrawer(el.dataset.open));
$('#hlClear').onclick = () => api('/api/highlight', { id: null });
$('#btnTts').onclick = () => { Sounds.unlock(); saveSetting('tts.enabled', !state.settings.tts.enabled); toast(state.settings.tts.enabled ? 'Voz del chat activada' : 'Voz del chat apagada'); };
$('#btnSkip').onclick = () => { api('/api/tts/skip'); Voice.skip(); };
$('#btnSettings').onclick = () => openDrawer();
$('#closeDrawer').onclick = closeDrawer;
$('#drawerBack').onclick = () => { currentTab = null; renderDrawer(); };
$('#drawerBg').onclick = closeDrawer;
$('#advToggle').onchange = (e) => toggleAdvanced(e.target.checked);
document.addEventListener('keydown', (e) => {
  // Esc: cierra la ventanita; dentro de una sección vuelve a los iconos; en los iconos cierra los ajustes
  if (e.key === 'Escape') { if ($('#modalBg')) closeModal(); else if (currentTab && $('#drawer').classList.contains('open')) { currentTab = null; renderDrawer(); } else closeDrawer(); }
  if (!e.ctrlKey) return;
  const k = e.key.toLowerCase();
  if (k === 'f') { e.preventDefault(); $('#search').focus(); }
  else if (k === 'm') { e.preventDefault(); $('#btnMic').click(); }
  else if (k === 't') { e.preventDefault(); $('#btnTts').click(); }
  else if (e.code === 'Space') { e.preventDefault(); $('#btnSkip').click(); }
});

// ---------- tiempo real ----------
buildFilters(); applyPrefs();
connectSocket((d) => {
  switch (d.kind) {
    case 'init':
      Object.assign(state, { settings: d.settings, status: d.status, stats: d.stats, obs: d.obs, interactive: d.interactive, goals: d.goals, goalTypes: d.goalTypes });
      messages = d.history; applySettings(); renderPlatforms(); renderOBS(); rerender(); renderChecklist(); renderMoney();
      break;
    case 'interactive':
      state.interactive = d.data; renderMoney();
      if (currentTab === 'interactivo' && $('#drawer').classList.contains('open') && !document.activeElement?.closest('#drawer')) renderInteractive($('#drawerBody'));
      break;
    case 'goals':
      state.goals = d.goals;
      if (currentTab === 'metas' && $('#drawer').classList.contains('open') && !document.activeElement?.closest('#drawer')) renderGoals($('#drawerBody'));
      break;
    case 'goal-done': toast(`🎉 ¡Meta cumplida! ${d.goal.icon || ''} ${d.goal.target} ${d.goal.label || ''}${d.goal.reward ? ' → ' + d.goal.reward : ''}`); break;
    case 'giveaway-winner': toast(`🎉 Ganador del sorteo: ${d.winner.user} (${PLATFORM_INFO[d.winner.platform]?.name || ''})`); Sounds.play('fanfarria', 70); break;
    case 'message': addMessage(d.msg); panelSounds(d.msg); break;
    case 'status': state.status = d.status; renderPlatforms(); break;
    case 'stats':
      state.stats = d.stats; renderPlatforms();
      if (currentTab === 'stats' && $('#drawer').classList.contains('open')) renderStats($('#drawerBody'));
      break;
    case 'obs': { const was = state.obs.connected; state.obs = d.obs; renderOBS(); if (was !== d.obs.connected) renderChecklist(); break; }
    case 'settings': {
      const focused = document.activeElement?.closest('#drawer');
      if (state.settings && d.settings.activeProfile !== state.settings.activeProfile) loadProfiles();
      state.settings = d.settings; applySettings(); renderPlatforms();
      if ($('#drawer').classList.contains('open') && !focused) renderDrawer();
      break;
    }
    case 'clear': messages = []; rerender(); break;
    case 'highlight': setHighlight(d.msg); break;
    // las voces de Windows solo funcionan en el panel, así que ahí suenan siempre
    case 'tts': if (panelWants(d.item.output) || d.item.engine === 'windows') Voice.add(d.item); break;
    case 'tts-skip': Voice.skip(); break;
    case 'tts-clear': Voice.clear(); break;
    case 'notice': toast(d.text); break;
  }
}, () => { $('#conn').textContent = 'En línea'; $('#conn').className = 'ok'; },
() => { $('#conn').textContent = 'Servidor apagado… reintentando'; $('#conn').className = 'bad'; });
