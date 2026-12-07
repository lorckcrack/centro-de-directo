// Donaciones externas (PayPal, tarjeta…) a través de Streamlabs o StreamElements.
// Cada uno da un "token" en su panel; con él escuchamos las donaciones en tiempo real.
import io from 'socket.io-client';

export function createExternalDonations({ emit, setStatus }) {
  let sl = null, se = null;

  function streamlabs(token) {
    try { sl?.close(); } catch {}
    sl = null;
    if (!token) return setStatus('streamlabs', 'off');
    setStatus('streamlabs', 'connecting');
    sl = io(`https://sockets.streamlabs.com?token=${encodeURIComponent(token)}`, { transports: ['websocket'], reconnection: true });
    sl.on('connect', () => setStatus('streamlabs', 'on', 'Streamlabs'));
    sl.on('connect_error', (e) => setStatus('streamlabs', 'error', 'Token de Streamlabs no válido o sin conexión'));
    sl.on('disconnect', () => setStatus('streamlabs', 'error', 'Desconectado'));
    sl.on('event', (e) => {
      if (e?.type !== 'donation') return;
      for (const d of [].concat(e.message || [])) {
        emit({ platform: 'externo', type: 'event', event: 'superchat', user: d.name || d.from || 'Anónimo', amount: Number(d.amount) || 0,
          donationMessage: d.message || '', text: `donó ${d.formatted_amount || `${d.amount} ${d.currency || ''}`}` });
      }
    });
  }

  function streamelements(token) {
    try { se?.close(); } catch {}
    se = null;
    if (!token) return setStatus('streamelements', 'off');
    setStatus('streamelements', 'connecting');
    se = io('https://realtime.streamelements.com', { transports: ['websocket'], reconnection: true });
    se.on('connect', () => se.emit('authenticate', { method: 'jwt', token }));
    se.on('authenticated', () => setStatus('streamelements', 'on', 'StreamElements'));
    se.on('unauthorized', () => setStatus('streamelements', 'error', 'Token de StreamElements no válido'));
    se.on('disconnect', () => setStatus('streamelements', 'error', 'Desconectado'));
    se.on('event', (e) => {
      if (e?.type !== 'tip') return;
      const d = e.data || {};
      emit({ platform: 'externo', type: 'event', event: 'superchat', user: d.username || d.displayName || 'Anónimo', amount: Number(d.amount) || 0,
        donationMessage: d.message || '', text: `donó ${d.amount} ${d.currency || ''}` });
    });
  }

  return { streamlabs, streamelements };
}
