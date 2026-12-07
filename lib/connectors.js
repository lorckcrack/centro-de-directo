// Conectores de chat de solo lectura: Twitch, YouTube, Kick y TikTok
import tmi from 'tmi.js';
import { WebSocket } from 'ws';
import { TikTokLiveConnection, WebcastEvent } from 'tiktok-live-connector';
import { Innertube, YTNodes, Log } from 'youtubei.js';

Log.setLevel(Log.Level.NONE);
const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36';

// "$5.00", "MX$100.00", "€2,50" -> número
export function parseMoney(s) {
  const t = String(s || '').replace(/[^\d.,]/g, '');
  if (!t) return 0;
  const norm = /,\d{2}$/.test(t) ? t.replace(/\./g, '').replace(',', '.') : t.replace(/,/g, '');
  return Number(norm) || 0;
}

export function createConnectors({ emit, setStatus, setViewers, getKickKey, getTikTokKey, getFacebookToken, onLikes }) {
  // ---------- TWITCH ----------
  let twitch = null;
  async function twitchOn(input) {
    const channel = input.replace(/^.*twitch\.tv\//i, '').replace(/[^a-zA-Z0-9_]/g, '').toLowerCase();
    if (!channel) throw new Error('Escribe el nombre del canal');
    twitch = new tmi.Client({ connection: { secure: true, reconnect: true }, channels: [channel] });
    const name = (t) => t?.['display-name'] || t?.username || t || 'alguien';
    twitch.on('message', (_c, tags, text) => emit({
      platform: 'twitch', user: name(tags), color: tags.color, text,
      badges: Object.keys(tags.badges || {}), mod: !!tags.mod || !!tags.badges?.broadcaster, sub: !!tags.subscriber,
      first: tags['first-msg'] === true,
    }));
    twitch.on('subscription', (_c, user) => emit({ platform: 'twitch', type: 'event', event: 'sub', user, text: '¡se ha suscrito!' }));
    twitch.on('resub', (_c, user, months) => emit({ platform: 'twitch', type: 'event', event: 'sub', user, text: `renovó su suscripción (${months} meses)` }));
    twitch.on('subgift', (_c, user, _s, recipient) => emit({ platform: 'twitch', type: 'event', event: 'gift', user, text: `regaló una suscripción a ${recipient}` }));
    twitch.on('submysterygift', (_c, user, n) => emit({ platform: 'twitch', type: 'event', event: 'gift', user, text: `regaló ${n} suscripciones` }));
    twitch.on('cheer', (_c, tags, text) => emit({
      platform: 'twitch', type: 'event', event: 'superchat', user: name(tags), bits: Number(tags.bits) || 0,
      donationMessage: String(text || '').replace(/\b\w+\d+\b/g, '').trim(), text: `donó ${tags.bits} bits`,
    }));
    twitch.on('raided', (_c, user, viewers) => emit({ platform: 'twitch', type: 'event', event: 'raid', user, viewers, text: `¡hizo raid con ${viewers} espectadores!` }));
    twitch.on('disconnected', (r) => twitch && setStatus('twitch', 'error', String(r)));
    twitch.on('connected', () => setStatus('twitch', 'on', `#${channel}`));
    await twitch.connect();
    // espectadores (la misma API pública que usa la web de Twitch)
    pollTwitchViewers(channel);
  }
  let twitchViewerTimer;
  function pollTwitchViewers(channel) {
    clearInterval(twitchViewerTimer);
    const run = async () => {
      try {
        const r = await fetch('https://gql.twitch.tv/gql', {
          method: 'POST', headers: { 'Client-Id': 'kimne78kx3ncx6brgo4mv6wki5h1ko', 'Content-Type': 'application/json' },
          body: JSON.stringify({ query: `query{user(login:"${channel}"){stream{viewersCount}}}` }),
        });
        const n = (await r.json())?.data?.user?.stream?.viewersCount;
        setViewers('twitch', typeof n === 'number' ? n : null);
      } catch {}
    };
    run(); twitchViewerTimer = setInterval(run, 60000);
  }
  async function twitchOff() { clearInterval(twitchViewerTimer); const c = twitch; twitch = null; try { await c?.disconnect(); } catch {} }

  // ---------- YOUTUBE ----------
  let ytChat = null, yt = null;
  async function resolveYouTubeVideo(input) {
    input = input.trim();
    const direct = input.match(/(?:v=|youtu\.be\/|\/live\/|\/shorts\/)([\w-]{11})/);
    if (direct) return direct[1];
    if (/^[\w-]{11}$/.test(input) && !input.startsWith('@')) return input;
    let handle = input.replace(/^.*youtube\.com\//i, '').replace(/\/.*$/, '');
    if (!handle.startsWith('@') && !handle.startsWith('channel')) handle = '@' + handle;
    const html = await (await fetch(`https://www.youtube.com/${handle}/live`, {
      headers: { 'User-Agent': UA, 'Accept-Language': 'es-ES,es;q=0.9', Cookie: 'CONSENT=YES+1' },
    })).text();
    const canon = html.match(/<link rel="canonical" href="https:\/\/www\.youtube\.com\/watch\?v=([\w-]{11})"/);
    if (canon) return canon[1];
    throw new Error('No hay directo activo en ese canal todavía');
  }
  async function youtubeOn(input) {
    if (!input) throw new Error('Escribe tu @canal o el enlace del directo');
    const videoId = await resolveYouTubeVideo(input);
    yt ??= await Innertube.create({ lang: 'es', location: 'ES' });
    const info = await yt.getInfo(videoId);
    ytChat = info.getLiveChat();
    ytChat.on('start', () => setStatus('youtube', 'on', info.basic_info.title || videoId));
    ytChat.on('error', (e) => setStatus('youtube', 'error', e.message));
    ytChat.on('end', () => setStatus('youtube', 'error', 'El directo terminó'));
    ytChat.on('metadata-update', (m) => {
      const n = parseInt(String(m?.views?.view_count?.toString?.() || '').replace(/\D/g, ''), 10);
      if (!Number.isNaN(n)) setViewers('youtube', n);
    });
    ytChat.on('chat-update', (action) => {
      if (!action.is(YTNodes.AddChatItemAction)) return;
      const item = action.as(YTNodes.AddChatItemAction).item;
      if (!item) return;
      const user = item.author?.name?.toString?.() ?? String(item.author?.name ?? '');
      const text = item.message?.toString?.() ?? '';
      const avatar = item.author?.thumbnails?.[0]?.url;
      const badges = [];
      if (item.author?.is_moderator) badges.push('moderator');
      if (item.author?.is_verified) badges.push('verified');
      if (item.author?.badges?.some?.((b) => /member|miembro/i.test(b.tooltip || ''))) badges.push('member');
      const ev = (event, t) => emit({ platform: 'youtube', type: 'event', event, user, avatar, text: t });
      switch (item.type) {
        case 'LiveChatTextMessage': emit({ platform: 'youtube', user, text, avatar, badges, mod: !!item.author?.is_moderator }); break;
        case 'LiveChatPaidMessage':
        case 'LiveChatPaidSticker': {
          const amount = parseMoney(item.purchase_amount);
          emit({ platform: 'youtube', type: 'event', event: 'superchat', user, avatar, amount, amountText: item.purchase_amount, donationMessage: text,
            text: `${item.type === 'LiveChatPaidSticker' ? 'Super Sticker' : 'Super Chat'} de ${item.purchase_amount}` });
          break;
        }
        case 'LiveChatMembershipItem': ev('member', '¡se hizo miembro!'); break;
        case 'LiveChatSponsorshipsGiftPurchaseAnnouncement': ev('gift', 'regaló membresías'); break;
        case 'GiftMessageView': emit({ platform: 'youtube', type: 'event', event: 'gift', user: item.author_name?.content || 'alguien', text: item.text?.content || 'envió un regalo' }); break;
      }
    });
    ytChat.start();
  }
  async function youtubeOff() { try { ytChat?.stop(); } catch {} ytChat = null; }

  // ---------- KICK ----------
  const KICK_KEYS = ['34bf7a0ff419a2a775b9', '32cbd69e4b950bf97679'];
  let kickWs = null, kickPing = null, kickViewerTimer = null;
  async function kickChannel(slug) {
    const r = await fetch(`https://kick.com/api/v2/channels/${slug}`, { headers: { 'User-Agent': UA, Accept: 'application/json' } });
    if (!r.ok) throw new Error(`Kick bloqueó la consulta (${r.status}). Prueba de nuevo en un minuto`);
    return r.json();
  }
  async function kickOn(input, keyIndex = 0) {
    if (!input) throw new Error('Escribe el nombre de tu canal de Kick');
    let id = input.trim(), slug = id, channelId = null;
    if (!/^\d+$/.test(id)) {
      slug = id.replace(/^.*kick\.com\//i, '').replace(/[/?#].*$/, '').toLowerCase();
      const j = await kickChannel(slug);
      if (!j?.chatroom?.id) throw new Error('Canal de Kick no encontrado');
      id = String(j.chatroom.id);
      channelId = j.id ? String(j.id) : null; // los seguidores nuevos llegan por el canal, no por el chat
      setViewers('kick', j.livestream?.viewer_count ?? null);
      clearInterval(kickViewerTimer);
      kickViewerTimer = setInterval(async () => { try { setViewers('kick', (await kickChannel(slug)).livestream?.viewer_count ?? null); } catch {} }, 60000);
    }
    const keys = [...new Set([getKickKey(), ...KICK_KEYS].filter(Boolean))];
    const ws = new WebSocket(`wss://ws-us2.pusher.com/app/${keys[keyIndex]}?protocol=7&client=js&version=8.4.0&flash=false`);
    kickWs = ws;
    const seen = new Set();
    ws.on('open', () => {
      for (const ch of [`chatrooms.${id}.v2`, `chatroom_${id}`, `chatrooms.${id}`, ...(channelId ? [`channel.${channelId}`] : [])]) ws.send(JSON.stringify({ event: 'pusher:subscribe', data: { auth: '', channel: ch } }));
      kickPing = setInterval(() => ws.readyState === WebSocket.OPEN && ws.send('{"event":"pusher:ping","data":{}}'), 60000);
    });
    ws.on('message', (raw) => {
      let ev; try { ev = JSON.parse(raw); } catch { return; }
      if (ev.event === 'pusher:connection_established') return setStatus('kick', 'on', slug);
      if (ev.event === 'pusher:error' && ev.data?.code === 4001) {
        kickWs = null; ws.close(); clearInterval(kickPing);
        if (keyIndex + 1 < keys.length) return kickOn(input, keyIndex + 1).catch((e) => setStatus('kick', 'error', e.message));
        return setStatus('kick', 'error', 'Kick cambió su clave de chat: ponla en Ajustes → Avanzado → Clave de Kick');
      }
      let data = ev.data;
      if (typeof data === 'string') { try { data = JSON.parse(data); } catch { data = {}; } }
      data ||= {};
      switch (ev.event) {
        case 'App\\Events\\ChatMessageEvent': {
          if (seen.has(data.id)) return; seen.add(data.id); if (seen.size > 500) seen.clear();
          const text = String(data.content || '').replace(/\[emote:\d+:([^\]]+)\]/g, ':$1:');
          const badges = (data.sender?.identity?.badges || []).map((b) => b.type);
          emit({ platform: 'kick', user: data.sender?.username, color: data.sender?.identity?.color, text, badges, mod: badges.includes('moderator') || badges.includes('broadcaster') });
          break;
        }
        case 'App\\Events\\SubscriptionEvent': emit({ platform: 'kick', type: 'event', event: 'sub', user: data.username, text: `¡se ha suscrito! (${data.months || 1} meses)` }); break;
        case 'App\\Events\\GiftedSubscriptionsEvent': emit({ platform: 'kick', type: 'event', event: 'gift', user: data.gifter_username, text: `regaló ${data.gifted_usernames?.length || 1} suscripciones` }); break;
        case 'App\\Events\\StreamHostEvent': emit({ platform: 'kick', type: 'event', event: 'raid', user: data.host_username, text: `¡host con ${data.number_viewers} espectadores!` }); break;
        case 'App\\Events\\FollowersUpdated': if (data.followed && data.username) emit({ platform: 'kick', type: 'event', event: 'follow', user: data.username, text: 'te ha empezado a seguir' }); break;
        case 'KicksGifted': emit({ platform: 'kick', type: 'event', event: 'superchat', user: data.sender?.username, kicks: Number(data.gift?.amount) || 0, donationMessage: data.message || '', text: `envió ${data.gift?.amount || ''} Kicks` }); break;
      }
    });
    ws.on('close', () => { clearInterval(kickPing); if (kickWs === ws) setStatus('kick', 'error', 'Conexión cerrada'); });
    ws.on('error', (e) => setStatus('kick', 'error', e.message));
  }
  async function kickOff() { const w = kickWs; kickWs = null; clearInterval(kickPing); clearInterval(kickViewerTimer); try { w?.close(); } catch {} }

  // ---------- TIKTOK ----------
  let tiktok = null;
  async function tiktokOn(input) {
    const user = input.replace(/^.*tiktok\.com\/@?/i, '').replace(/[/?#].*$/, '').replace(/^@/, '');
    if (!user) throw new Error('Escribe tu @usuario de TikTok');
    const signKey = getTikTokKey?.();
    tiktok = new TikTokLiveConnection(user, { enableExtendedGiftInfo: false, ...(signKey ? { signApiKey: signKey } : {}) });
    // La librería cambia los nombres de campos entre versiones: se aceptan los antiguos y los nuevos
    const u = (d) => d?.user || {};
    const avatarOf = (d) => u(d).avatarThumb?.urlList?.[0] || u(d).profilePicture?.url?.[0] || u(d).profilePicture?.urls?.[0];
    const nameOf = (d) => u(d).nickname || u(d).uniqueId || u(d).displayId || 'anónimo';
    const ev = (d, event, text) => emit({ platform: 'tiktok', type: 'event', event, user: nameOf(d), avatar: avatarOf(d), text });
    // TikTok reenvía los últimos mensajes al conectar: se descartan los repetidos por su id
    const seen = new Set();
    const fresh = (d) => {
      const id = d?.common?.msgId; if (!id) return true;
      if (seen.has(id)) return false; seen.add(id); if (seen.size > 2000) seen.clear(); return true;
    };
    const on = (evName, fn) => tiktok.on(evName, (d) => { if (fresh(d)) fn(d); });
    on(WebcastEvent.CHAT, (d) => emit({
      platform: 'tiktok', user: nameOf(d), text: d.content ?? d.comment ?? '', avatar: avatarOf(d),
      mod: !!(u(d).userAttr?.isAdmin || u(d).userAttr?.isSuperAdmin),
    }));
    on(WebcastEvent.GIFT, (d) => {
      const g = d.gift || d.giftDetails || {};
      const type = g.type ?? g.giftType;
      // los regalos en racha (rosas, etc.) llegan muchas veces: solo contamos el final de la racha
      if (type === 1 && !Number(d.repeatEnd)) return;
      const count = Number(d.repeatCount || d.comboCount || 1);
      const diamonds = Number(g.diamondCount ?? g.diamond_count ?? 0) * count;
      emit({ platform: 'tiktok', type: 'event', event: 'gift', user: nameOf(d), avatar: avatarOf(d), diamonds,
        giftName: g.name || g.giftName || d.giftName || 'regalo', count,
        giftImage: g.image?.urlList?.[0] || g.icon?.urlList?.[0],
        text: `envió ${count}x ${g.name || g.giftName || d.giftName || 'regalo'}${diamonds ? ` (${diamonds} 💎)` : ''}` });
    });
    tiktok.on(WebcastEvent.LIKE, (d) => onLikes?.('tiktok', Number(d.totalLikeCount ?? d.total ?? 0)));
    on(WebcastEvent.FOLLOW, (d) => ev(d, 'follow', 'te ha empezado a seguir'));
    on(WebcastEvent.SHARE, (d) => ev(d, 'share', 'compartió el directo'));
    on(WebcastEvent.SUPER_FAN, (d) => ev(d, 'member', '¡se hizo Super Fan!'));
    tiktok.on(WebcastEvent.ROOM_USER, (d) => d.viewerCount != null && setViewers('tiktok', d.viewerCount));
    tiktok.on(WebcastEvent.STREAM_END, () => setStatus('tiktok', 'error', 'El directo terminó'));
    tiktok.on('disconnected', () => tiktok && setStatus('tiktok', 'error', 'Desconectado'));
    await tiktok.connect();
    setStatus('tiktok', 'on', '@' + user);
  }
  async function tiktokOff() { const t = tiktok; tiktok = null; try { t?.disconnect(); } catch {} }

  // ---------- FACEBOOK (API Graph de Meta: necesita un token de acceso de tu página) ----------
  let fbTimer = null;
  async function facebookOn(input) {
    const token = getFacebookToken?.();
    if (!token) throw new Error('Falta el token de Facebook (Ajustes → Plataformas extra)');
    const G = 'https://graph.facebook.com/v21.0';
    const get = async (p) => {
      const r = await fetch(`${G}/${p}${p.includes('?') ? '&' : '?'}access_token=${encodeURIComponent(token)}`);
      const j = await r.json();
      if (j.error) throw new Error('Facebook: ' + j.error.message);
      return j;
    };
    let videoId = input.match(/videos\/(\d+)/)?.[1] || (/^\d{10,}$/.test(input) ? input : null);
    if (!videoId || !(await get(`${videoId}?fields=status`).catch(() => null))?.status) {
      // es una página: buscar su directo activo
      const page = input.replace(/^.*facebook\.com\//i, '').replace(/[/?#].*$/, '');
      const lv = await get(`${page}/live_videos?broadcast_status=["LIVE"]&fields=id,title`);
      videoId = lv.data?.[0]?.id;
      if (!videoId) throw new Error('No hay directo activo en esa página de Facebook todavía');
    }
    const seen = new Set();
    let first = true;
    const poll = async () => {
      try {
        const j = await get(`${videoId}/comments?order=reverse_chronological&live_filter=no_filter&fields=id,from{name,id},message,created_time&limit=50`);
        for (const c of (j.data || []).reverse()) {
          if (seen.has(c.id)) continue; seen.add(c.id);
          if (!first) emit({ platform: 'facebook', user: c.from?.name || 'Usuario de Facebook', text: c.message || '' });
        }
        first = false;
        const v = await get(`${videoId}?fields=live_views`).catch(() => null);
        if (v?.live_views != null) setViewers('facebook', v.live_views);
      } catch (e) { setStatus('facebook', 'error', e.message); clearInterval(fbTimer); }
    };
    await poll();
    fbTimer = setInterval(poll, 3000);
    setStatus('facebook', 'on', `directo ${videoId}`);
  }
  async function facebookOff() { clearInterval(fbTimer); fbTimer = null; }

  // ---------- RUMBLE (enlace "Live Stream API" de tu cuenta) ----------
  let rumbleTimer = null;
  async function rumbleOn(url) {
    if (!/^https:\/\/rumble\.com\/-livestream-api\//i.test(url)) throw new Error('Pega el enlace de "Live Stream API" de Rumble (rumble.com/account/livestream-api)');
    const seen = new Set();
    let first = true;
    const poll = async () => {
      try {
        const j = await (await fetch(url, { headers: { 'User-Agent': UA } })).json();
        const live = (j.livestreams || []).find((l) => l.is_live) || j.livestreams?.[0];
        if (!live) { setStatus('rumble', 'error', 'No hay directo activo en Rumble'); return; }
        setViewers('rumble', live.watching_now ?? null);
        const items = [
          ...(live.chat?.recent_messages || []).map((x) => ({ ...x, kind: 'chat' })),
          ...(live.chat?.recent_rants || []).map((x) => ({ ...x, kind: 'rant' })),
        ].sort((a, b) => String(a.created_on).localeCompare(String(b.created_on)));
        for (const x of items) {
          const id = `${x.kind}|${x.created_on}|${x.username}|${x.text}`;
          if (seen.has(id)) continue; seen.add(id);
          if (first) continue;
          if (x.kind === 'rant') emit({ platform: 'rumble', type: 'event', event: 'superchat', user: x.username, amount: Number(x.amount_dollars) || 0, donationMessage: x.text, text: `Rant de $${x.amount_dollars}` });
          else emit({ platform: 'rumble', user: x.username, text: x.text });
        }
        if (seen.size > 3000) seen.clear();
        first = false;
        setStatus('rumble', 'on', live.title || 'Rumble');
      } catch (e) { setStatus('rumble', 'error', e.message); }
    };
    await poll();
    rumbleTimer = setInterval(poll, 3000);
  }
  async function rumbleOff() { clearInterval(rumbleTimer); rumbleTimer = null; }

  return {
    twitch: [twitchOn, twitchOff],
    youtube: [youtubeOn, youtubeOff],
    kick: [kickOn, kickOff],
    tiktok: [tiktokOn, tiktokOff],
    facebook: [facebookOn, facebookOff],
    rumble: [rumbleOn, rumbleOff],
  };
}

export function friendlyError(platform, e) {
  const m = e?.message || String(e);
  if (platform === 'tiktok' && /offline|not.*live|UserOfflineError|LIVE has ended|Room ID/i.test(m + e?.constructor?.name))
    return 'Aún no hay directo en TikTok (se reintenta solo)';
  if (platform === 'tiktok' && /rate ?limit|429|SignatureRateLimit/i.test(m + e?.constructor?.name))
    return 'TikTok limitó las conexiones por un rato. Se reintenta solo (o pon una clave gratis de Euler Stream en Ajustes → Plataformas)';
  if (platform === 'tiktok' && /captcha/i.test(m)) return 'TikTok pidió verificación; se reintenta en un momento';
  if (platform === 'tiktok' && /DEVICE_BLOCKED|blocked/i.test(m))
    return 'TikTok bloqueó la conexión un rato por reconectar muchas veces. Se reintenta solo en 3 minutos';
  if (/fetch failed|ENOTFOUND|ECONNRESET|ETIMEDOUT/i.test(m)) return 'Sin conexión a internet o la plataforma no responde';
  return m;
}
