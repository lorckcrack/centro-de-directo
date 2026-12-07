// Decide si un evento lleva alerta, de qué tamaño y con qué texto/sonido.
// Niveles (psicología): lo pequeño se agradece sin interrumpir; lo grande se celebra a lo grande,
// así quien apoya más se siente especial y el resto ve que su ayuda también se nota.
export function createAlerts(getSettings) {
  // valor en "💎 equivalentes": diamantes de TikTok o dinero convertido al valor del diamante
  function points(m) {
    const s = getSettings();
    if (m.diamonds) return m.diamonds;
    if (m.value) return m.value / (s.donations.diamondValue || 0.005);
    return 0;
  }
  const fill = (tpl, m, extra = {}) => String(tpl || '').replace(/\{(\w+)\}/g, (_, k) => {
    const v = { user: m.user, gift: m.giftName || 'regalo', count: m.count || 1, diamonds: m.diamonds || 0, total: m.total || 0,
      amount: m.amountText || (m.value ? m.value : ''), viewers: m.viewers || '', platform: m.platform, message: m.donationMessage || '', ...extra }[k];
    return v == null ? '' : String(v);
  });

  return function build(m) {
    const s = getSettings(); const a = s.alerts;
    if (!a.enabled || m.bot || m.spam) return null;
    let type = m.type === 'event' ? m.event : (m.first ? 'first' : null);
    if (!type) return null;
    if (type === 'other') type = /compart/i.test(m.text) ? 'share' : null;
    const t = a.types?.[type];
    if (!t || !t.on) return null;
    const pts = points(m);
    if (type === 'gift' && pts < (t.min || 0)) return null;
    let tier = 'normal';
    if (['gift', 'superchat'].includes(type)) tier = pts >= a.tierBig ? 'big' : pts >= a.tierMedium ? 'normal' : 'mini';
    else if (['follow', 'share', 'first'].includes(type)) tier = 'mini';
    return { type, tier, text: fill(t.text, m), sound: t.sound, image: m.giftImage || m.avatar || '', points: Math.round(pts) };
  };
}
