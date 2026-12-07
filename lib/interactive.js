// Funciones interactivas: donaciones y metas, encuestas, sorteos y cola de preguntas.
// Todo funciona leyendo el chat (no hace falta que el bot escriba en ninguna plataforma).
export function createInteractive({ getSettings, broadcast }) {
  const st = {
    donations: { total: 0, list: [], top: {} },  // top: usuario -> { amount, platform }
    goal: { current: 0 },
    counters: { likes: 0, follows: 0, shares: 0 },
    poll: null,       // { question, options:[{text,votes}], voters:Set, open, endsAt }
    giveaway: null,   // { keyword, entries: Map(user->{platform}), open, winner }
    questions: [],    // { id, user, platform, text, time, done }
  };
  const publicState = () => ({
    donations: { total: +st.donations.total.toFixed(2), last: st.donations.list.slice(-15).reverse(),
      top: Object.entries(st.donations.top).sort((a, b) => b[1].amount - a[1].amount).slice(0, 10).map(([user, v]) => ({ user, ...v, amount: +v.amount.toFixed(2) })) },
    goal: { ...st.goal, current: +st.goal.current.toFixed(2) },
    counters: st.counters,
    poll: st.poll && { question: st.poll.question, options: st.poll.options, open: st.poll.open, total: st.poll.voters.size, endsAt: st.poll.endsAt },
    giveaway: st.giveaway && { keyword: st.giveaway.keyword, open: st.giveaway.open, count: st.giveaway.entries.size, winner: st.giveaway.winner,
      entries: [...st.giveaway.entries.entries()].slice(-50).map(([user, v]) => ({ user, platform: v.platform })) },
    questions: st.questions.filter((q) => !q.done).slice(-50),
    current: st.currentQuestion || null,
  });
  // se agrupan los cambios para no saturar (los "me gusta" de TikTok llegan muy rápido)
  let pushTimer = null;
  const push = () => {
    if (pushTimer) return;
    pushTimer = setTimeout(() => { pushTimer = null; broadcast({ kind: 'interactive', data: publicState() }); }, 250);
  };

  // ---------- donaciones ----------
  function addDonation({ user, platform, amount, label, message }) {
    const s = getSettings().donations;
    if (!s.enabled || !(amount > 0)) return;
    st.donations.total += amount;
    st.goal.current += amount;
    st.donations.list.push({ user, platform, amount: +amount.toFixed(2), label, message, time: Date.now() });
    if (st.donations.list.length > 200) st.donations.list.shift();
    const t = st.donations.top[user] || { amount: 0, platform };
    t.amount += amount; st.donations.top[user] = t;
    push();
  }
  // valor aproximado de cada evento en la moneda elegida
  function valueOf(m) {
    const s = getSettings().donations;
    if (m.amount != null) return m.amount;                  // ya viene en dinero (super chat, streamlabs…)
    if (m.diamonds) return m.diamonds * s.diamondValue;      // TikTok
    if (m.bits) return m.bits * s.bitValue;                  // Twitch
    if (m.kicks) return m.kicks * s.kickValue;               // Kick
    return 0;
  }

  // ---------- comandos del chat ----------
  function onMessage(m) {
    const s = getSettings().interactive;
    if (m.type === 'event') {
      if (m.event === 'follow') { st.counters.follows++; push(); }
      if (m.event === 'share' || (m.event === 'other' && /compart/i.test(m.text))) { st.counters.shares++; push(); }
      const v = valueOf(m);
      if (v > 0 && m.test) m.value = +v.toFixed(2);
      else if (v > 0) { m.value = +v.toFixed(2); addDonation({ user: m.user, platform: m.platform, amount: v, label: m.text, message: m.donationMessage }); }
      return;
    }
    if (m.spam || m.bot) return;
    const text = String(m.text || '').trim();
    const lower = text.toLowerCase();
    // encuesta: "!votar 2" o solo "2"
    if (st.poll?.open) {
      const re = new RegExp(`^(?:${escapeRe(s.pollCommand)}\\s*)?(\\d{1,2})$`, 'i');
      const mm = lower.match(re);
      const who = `${m.platform}:${m.user}`;
      if (mm && !st.poll.voters.has(who)) {
        const i = Number(mm[1]) - 1;
        if (st.poll.options[i]) { st.poll.options[i].votes++; st.poll.voters.add(who); push(); }
      }
    }
    // sorteo
    if (st.giveaway?.open && lower.startsWith(st.giveaway.keyword.toLowerCase())) {
      if (!st.giveaway.entries.has(m.user)) { st.giveaway.entries.set(m.user, { platform: m.platform }); push(); }
    }
    // preguntas
    const isCmd = lower.startsWith(s.questionCommand.toLowerCase());
    if (isCmd || (s.questionAuto && text.endsWith('?') && text.length > 12)) {
      const q = isCmd ? text.slice(s.questionCommand.length).trim() : text;
      if (q) { st.questions.push({ id: m.id, user: m.user, platform: m.platform, text: q, time: m.time }); if (st.questions.length > 300) st.questions.shift(); push(); }
    }
  }
  const escapeRe = (x) => x.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

  // ---------- acciones desde el panel ----------
  let pollTimer;
  const actions = {
    pollStart({ question, options, seconds }) {
      const opts = (options || []).map((t) => String(t).trim()).filter(Boolean).slice(0, 9);
      if (!question || opts.length < 2) throw new Error('Escribe una pregunta y al menos 2 opciones');
      clearTimeout(pollTimer);
      st.poll = { question, options: opts.map((text) => ({ text, votes: 0 })), voters: new Set(), open: true, endsAt: seconds > 0 ? Date.now() + seconds * 1000 : null };
      if (seconds > 0) pollTimer = setTimeout(() => actions.pollEnd(), seconds * 1000);
      push();
    },
    pollEnd() { if (st.poll) { st.poll.open = false; clearTimeout(pollTimer); push(); } },
    pollClear() { st.poll = null; clearTimeout(pollTimer); push(); },
    giveawayStart({ keyword }) {
      st.giveaway = { keyword: (keyword || getSettings().interactive.giveawayCommand).trim(), entries: new Map(), open: true, winner: null };
      push();
    },
    giveawayClose() { if (st.giveaway) { st.giveaway.open = false; push(); } },
    giveawayDraw() {
      const g = st.giveaway; if (!g || !g.entries.size) throw new Error('No hay participantes');
      const names = [...g.entries.keys()].filter((n) => n !== g.winner?.user);
      const user = names[Math.floor(Math.random() * names.length)] || [...g.entries.keys()][0];
      g.open = false; g.winner = { user, platform: g.entries.get(user).platform, time: Date.now() };
      push();
      broadcast({ kind: 'giveaway-winner', winner: g.winner });
    },
    giveawayClear() { st.giveaway = null; push(); },
    questionShow({ id }) { st.currentQuestion = st.questions.find((q) => q.id === id) || null; push(); },
    questionDone({ id }) { const q = st.questions.find((x) => x.id === id); if (q) q.done = true; if (st.currentQuestion?.id === id) st.currentQuestion = null; push(); },
    questionsClear() { st.questions = []; st.currentQuestion = null; push(); },
    goalSet({ current }) { st.goal.current = Number(current) || 0; push(); },
    donationAdd({ user, amount, message }) { addDonation({ user: user || 'Anónimo', platform: 'externo', amount: Number(amount), label: 'donación manual', message }); },
    donationsReset() { st.donations = { total: 0, list: [], top: {} }; st.goal.current = 0; push(); },
    countersReset() { st.counters = { likes: 0, follows: 0, shares: 0 }; push(); },
  };

  return {
    onMessage, actions, publicState, push, addDonation,
    // "me gusta" totales: se suman los de cada cuenta (p. ej. dos TikTok)
    setLikes(total, key = 'default') {
      st.likesBy ||= {};
      if (!(total > (st.likesBy[key] || 0))) return;
      st.likesBy[key] = total;
      st.counters.likes = Object.values(st.likesBy).reduce((a, b) => a + b, 0);
      push();
    },
  };
}
