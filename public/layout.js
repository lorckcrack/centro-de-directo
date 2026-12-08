// Zonas libres de cada escena horizontal (1920x1080): dónde van metas, alertas, avisos y encuestas
// para NO tapar la cámara ni el juego. Se elige según la escena activa en OBS.
// Cada zona: x, y (arriba-izquierda), w (ancho). "bottom" = anclada por abajo.
const LAYOUTS = {
  // iPad 4:3 a la izquierda (20-1460) · columna derecha: cámara (20-256) · metas · chat (480-1060)
  right: {
    goals: { x: 1480, y: 266, w: 420, stack: true },
    alerts: { x: 1480, y: 490, w: 420, compact: true },
    toasts: { x: 1480, bottom: 24, w: 420 },
    poll: { x: 1480, y: 490, w: 420 },
    question: { x: 1480, y: 860, w: 420 },
  },
  // iPad/móvil en vertical en el centro (615-1425) · cámara arriba a la izquierda (40-352) · chat a la derecha
  sides: {
    goals: { x: 40, y: 372, w: 555, stack: true },
    alerts: { x: 40, y: 680, w: 555, compact: true },
    toasts: { x: 1450, bottom: 24, w: 440 },
    poll: { x: 1450, y: 720, w: 440 },
    question: { x: 40, y: 860, w: 555 },
  },
  // cámara grande a la izquierda (40-1400) · columna derecha: metas + chat (420-1000)
  camera: {
    goals: { x: 1460, y: 158, w: 420, stack: true },
    alerts: { x: 1460, y: 430, w: 420, compact: true },
    toasts: { x: 1460, bottom: 24, w: 420 },
    poll: { x: 1460, y: 430, w: 420 },
    question: { x: 1460, y: 800, w: 420 },
  },
  // pantallas de inicio / pausa / fin: todo centrado
  screen: {
    goals: { x: 24, y: 24, w: 440, stack: true },
    alerts: { center: true },
    toasts: { x: 24, bottom: 24, w: 520 },
    poll: { x: 1456, y: 24, w: 440 },
    question: { x: 410, bottom: 40, w: 1100 },
  },
};
function layoutFor(scene) {
  const s = String(scene || '').toLowerCase();
  if (/empezamos|pausa|fin|inicio/.test(s)) return LAYOUTS.screen;
  if (/m[oó]vil vertical/.test(s)) return LAYOUTS.sides;
  if (/solo c[aá]mara/.test(s)) return LAYOUTS.camera;
  return LAYOUTS.right;
}
// coloca un elemento en su zona
function placeIn(el, z) {
  if (!el || !z) return;
  Object.assign(el.style, { left: '', right: '', top: '', bottom: '', width: '', transform: '' });
  if (z.center) { el.style.left = '0'; el.style.right = '0'; el.style.top = '40px'; return; }
  el.style.left = z.x + 'px';
  if (z.bottom != null) el.style.bottom = z.bottom + 'px'; else el.style.top = z.y + 'px';
  if (z.w) el.style.width = z.w + 'px';
}
