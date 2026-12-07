// Reproductor compartido: voz del chat (cola) y sonidos de aviso. Lo usan el panel y la fuente "audio" de OBS.
const Sounds = (() => {
  let ctx;
  const ac = () => (ctx ||= new (window.AudioContext || window.webkitAudioContext)());
  function tone(freq, start, dur, type = 'sine', vol = 0.3, slideTo) {
    const c = ac(), o = c.createOscillator(), g = c.createGain();
    o.type = type; o.frequency.setValueAtTime(freq, c.currentTime + start);
    if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, c.currentTime + start + dur);
    g.gain.setValueAtTime(0.0001, c.currentTime + start);
    g.gain.exponentialRampToValueAtTime(vol, c.currentTime + start + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, c.currentTime + start + dur);
    o.connect(g).connect(c.destination); o.start(c.currentTime + start); o.stop(c.currentTime + start + dur + 0.05);
  }
  const builtin = {
    campana: (v) => { tone(880, 0, 0.9, 'sine', v); tone(1320, 0, 0.7, 'sine', v * 0.4); },
    ding: (v) => tone(1046, 0, 0.35, 'triangle', v),
    pop: (v) => tone(400, 0, 0.12, 'sine', v, 900),
    moneda: (v) => { tone(988, 0, 0.08, 'square', v * 0.5); tone(1319, 0.08, 0.35, 'square', v * 0.5); },
    fanfarria: (v) => { [523, 659, 784, 1046].forEach((f, i) => tone(f, i * 0.11, i === 3 ? 0.6 : 0.14, 'triangle', v)); },
    burbuja: (v) => { tone(300, 0, 0.15, 'sine', v, 1200); tone(500, 0.12, 0.15, 'sine', v * 0.6, 1500); },
    'láser': (v) => tone(1800, 0, 0.25, 'sawtooth', v * 0.4, 200),
    'caja registradora': (v) => { tone(2093, 0, 0.08, 'square', v * 0.4); tone(2637, 0.07, 0.08, 'square', v * 0.4); tone(3136, 0.14, 0.5, 'sine', v * 0.6); },
    aplausos: (v) => { // ruido corto repetido
      const c = ac();
      for (let i = 0; i < 14; i++) {
        const len = 0.06, buf = c.createBuffer(1, c.sampleRate * len, c.sampleRate), d = buf.getChannelData(0);
        for (let j = 0; j < d.length; j++) d[j] = (Math.random() * 2 - 1) * (1 - j / d.length);
        const s = c.createBufferSource(), g = c.createGain(); g.gain.value = v * 0.8;
        s.buffer = buf; s.connect(g).connect(c.destination); s.start(c.currentTime + i * 0.07 + Math.random() * 0.03);
      }
    },
  };
  return {
    play(name, volume = 60) {
      if (!name || name === 'ninguno') return;
      const v = Math.max(0.0001, (volume / 100) * 0.5);
      try {
        if (builtin[name]) return builtin[name](v);
        const a = new Audio('/sonidos/' + encodeURIComponent(name)); a.volume = volume / 100; a.play().catch(() => {});
      } catch {}
    },
    unlock() { try { ac().resume(); } catch {} },
  };
})();

const Voice = (() => {
  const queue = [];
  let current = null; // { audio } o { utter }
  let maxQueue = 8;
  const onChange = new Set();
  const notify = () => onChange.forEach((f) => f(queue.length + (current ? 1 : 0), current?.item));
  let gapTimer = null;
  // al terminar un mensaje, espera el "intervalo entre comentarios" antes del siguiente
  function finished(item) {
    current = { waiting: true, item }; notify();
    const gap = Math.max(0, Number(item?.gap) || 0) * 1000;
    clearTimeout(gapTimer);
    gapTimer = setTimeout(next, gap);
  }
  function next() {
    current = null;
    const item = queue.shift();
    notify();
    if (!item) return;
    if (item.engine === 'windows') {
      if (!('speechSynthesis' in window)) return next();
      const u = new SpeechSynthesisUtterance(item.text);
      const voices = speechSynthesis.getVoices();
      u.voice = voices.find((v) => v.name === item.browserVoice) || voices.find((v) => v.lang.startsWith('es')) || null;
      u.rate = Math.min(3, Math.max(0.3, 1 + (item.rate || 0) / 100));
      u.pitch = Math.min(2, Math.max(0, 1 + (item.pitch || 0) / 50));
      u.volume = (item.volume ?? 80) / 100;
      u.onend = u.onerror = () => finished(item);
      current = { utter: u, item }; notify();
      speechSynthesis.speak(u);
    } else {
      const a = new Audio(item.audio);
      a.volume = (item.volume ?? 80) / 100;
      a.onended = a.onerror = () => finished(item);
      current = { audio: a, item }; notify();
      a.play().catch(() => finished(item));
    }
  }
  return {
    setMax(n) { maxQueue = n; },
    add(item) {
      if (item.priority) queue.unshift(item); // donaciones primero y nunca se descartan
      else { if (queue.length >= maxQueue) { const i = queue.findIndex((q) => !q.priority); if (i >= 0) queue.splice(i, 1); } queue.push(item); }
      if (!current) next(); else notify();
    },
    skip() {
      if (current?.audio) { current.audio.pause(); clearTimeout(gapTimer); next(); }
      else if (current?.utter) speechSynthesis.cancel();
      else if (current?.waiting) { clearTimeout(gapTimer); next(); }
    },
    clear() { queue.length = 0; this.skip(); notify(); },
    onChange: (f) => onChange.add(f),
  };
})();
