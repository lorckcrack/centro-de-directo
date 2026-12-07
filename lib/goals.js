// Metas del directo basadas en lo que pasa en el directo (no en dinero).
// Psicología aplicada:
//  - "efecto meta cercana": se muestra cuánto FALTA y la barra se acelera al final, la gente empuja más cerca del objetivo
//  - recompensa clara: cada meta promete algo ("si llegamos, sorteo")
//  - prueba social: se nombra a quien acaba de aportar
//  - celebración y siguiente meta automática: nunca se queda "terminado", siempre hay un siguiente reto
import fs from 'node:fs';

export const GOAL_TYPES = {
  likes: { icon: '❤️', label: 'Me gusta', unit: 'me gusta' },
  follows: { icon: '➕', label: 'Seguidores nuevos', unit: 'seguidores' },
  shares: { icon: '↗️', label: 'Compartidos', unit: 'compartidos' },
  gifts: { icon: '🎁', label: 'Regalos', unit: 'regalos' },
  diamonds: { icon: '💎', label: 'Diamantes', unit: 'diamantes' },
  gift: { icon: '🌹', label: 'Un regalo concreto', unit: '' },
  members: { icon: '⭐', label: 'Fans / suscriptores', unit: 'fans' },
  messages: { icon: '💬', label: 'Mensajes en el chat', unit: 'mensajes' },
  chatters: { icon: '👋', label: 'Personas nuevas en el chat', unit: 'personas' },
  money: { icon: '💰', label: 'Donaciones (dinero)', unit: '' },
};

export function createGoals({ getSettings, broadcast, file }) {
  let prog = {};
  try { prog = JSON.parse(fs.readFileSync(file, 'utf8')); } catch {}
  let saveTimer = null;
  const persist = () => { clearTimeout(saveTimer); saveTimer = setTimeout(() => { try { fs.writeFileSync(file, JSON.stringify(prog)); } catch {} }, 1000); };
  const list = () => (getSettings().goals.list || []).filter((g) => g.on !== false);
  const pr = (g) => (prog[g.id] ||= { value: 0, target: g.target, done: 0, last: null, doneAt: 0 });

  function publicState() {
    return list().map((g) => {
      const p = pr(g); const t = GOAL_TYPES[g.type] || GOAL_TYPES.likes;
      const target = Math.max(1, p.target || g.target);
      return { id: g.id, type: g.type, icon: g.type === 'gift' ? '🎁' : t.icon, label: g.label || (g.type === 'gift' ? `Regalos "${g.gift}"` : t.label),
        unit: g.type === 'gift' ? (g.gift || '') : t.unit, target, value: Math.min(p.value, target), raw: p.value, reward: g.reward || '',
        left: Math.max(0, target - p.value), pct: Math.min(100, (p.value / target) * 100), done: p.done, last: p.last, justDone: Date.now() - p.doneAt < 8000 };
    });
  }
  let pushTimer = null;
  const push = () => { if (pushTimer) return; pushTimer = setTimeout(() => { pushTimer = null; broadcast({ kind: 'goals', goals: publicState() }); }, 200); };

  function add(type, amount, who, match = null) {
    if (!(amount > 0)) return;
    for (const g of list()) {
      if (g.type !== type) continue;
      if (type === 'gift' && (!match || !String(match).toLowerCase().includes(String(g.gift || '').toLowerCase()))) continue;
      const p = pr(g);
      if (g.auto === 'none' && p.done > 0) continue; // meta terminada: ya no cuenta más
      p.value += amount;
      if (who) p.last = { user: who, amount: Math.round(amount * 100) / 100 };
      const reached = p.target || g.target;
      if (p.value >= reached) {
        p.done++; p.doneAt = Date.now();
        const label = g.label || (g.type === 'gift' ? `${g.gift || 'regalos'}` : GOAL_TYPES[g.type]?.label);
        broadcast({ kind: 'goal-done', goal: { label, reward: g.reward, target: reached, icon: GOAL_TYPES[g.type]?.icon } });
        // siguiente meta automática (lo que sobra cuenta para la siguiente; un aporte enorme puede saltar varios niveles)
        if (g.auto === 'none') { p.target = reached; p.value = reached; }
        else {
          let t = reached, guard = 0;
          do { t = g.auto === 'plus' ? t + g.target : t * 2; } while (p.value >= t && ++guard < 50);
          p.target = t;
        }
      }
    }
    persist(); push();
  }

  // traduce un mensaje/evento del chat en avance de metas
  function onMessage(m) {
    if (m.bot || m.spam) return;
    if (m.type === 'chat') {
      add('messages', 1, m.user);
      if (m.first) add('chatters', 1, m.user);
      return;
    }
    switch (m.event) {
      case 'follow': add('follows', 1, m.user); break;
      case 'gift': add('gifts', m.count || 1, m.user); add('diamonds', m.diamonds || 0, m.user); add('gift', m.count || 1, m.user, m.giftName || m.text); break;
      case 'member': case 'sub': add('members', 1, m.user); break;
      case 'other': if (/compart/i.test(m.text)) add('shares', 1, m.user); break;
      case 'share': add('shares', 1, m.user); break;
    }
    if (m.value) add('money', m.value, m.user);
    if (m.event === 'superchat' && m.diamonds) add('diamonds', m.diamonds, m.user);
  }

  return {
    publicState, onMessage, push,
    addLikes: (delta, who) => add('likes', delta, who),
    reset(id) { if (id) delete prog[id]; else prog = {}; persist(); push(); },
    adjust(id, delta) { const g = list().find((x) => x.id === id); if (!g) return; const p = pr(g); p.value = Math.max(0, p.value + Number(delta || 0)); persist(); push(); },
  };
}
