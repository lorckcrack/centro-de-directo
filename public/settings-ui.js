// Ajustes: se generan a partir de este esquema. adv:true = solo visible en "Modo avanzado".
const P4 = [['twitch', 'Twitch'], ['youtube', 'YouTube'], ['kick', 'Kick'], ['tiktok', 'TikTok'], ['facebook', 'Facebook'], ['rumble', 'Rumble'], ['externo', 'Externo']];
const CURRENCIES = [['USD', 'Dólar (USD)'], ['EUR', 'Euro (EUR)'], ['MXN', 'Peso mexicano'], ['ARS', 'Peso argentino'], ['COP', 'Peso colombiano'], ['CLP', 'Peso chileno'], ['PEN', 'Sol peruano'], ['BRL', 'Real'], ['GTQ', 'Quetzal'], ['BOB', 'Boliviano'], ['UYU', 'Peso uruguayo'], ['VES', 'Bolívar']];
const SCHEMA = {
  general: { icon: '🎨', title: 'General', fields: [
    { h: 'Apariencia del panel' },
    { k: 'ui.theme', t: 'select', label: 'Tema', options: [['oscuro', 'Oscuro'], ['medianoche', 'Medianoche'], ['neon', 'Neón'], ['claro', 'Claro'], ['contraste', 'Alto contraste']] },
    { k: 'ui.accent', t: 'color', label: 'Color de acento' },
    { k: 'ui.fontSize', t: 'range', label: 'Tamaño de letra', min: 11, max: 30, unit: 'px' },
    { k: 'ui.density', t: 'select', label: 'Espaciado', options: [['compacta', 'Compacto'], ['normal', 'Normal'], ['amplia', 'Amplio']] },
    { k: 'ui.showAvatars', t: 'switch', label: 'Mostrar fotos de perfil' },
    { k: 'ui.showTime', t: 'switch', label: 'Mostrar hora' },
    { k: 'ui.showBadges', t: 'switch', label: 'Mostrar insignias (mod, sub, VIP…)' },
    { k: 'ui.logoStyle', t: 'select', label: 'Logo de la red social en cada mensaje', options: [['badge', 'Círculo de color (recomendado)'], ['icon', 'Solo el dibujo'], ['none', 'Sin logo']] },
    { k: 'ui.showSpam', t: 'switch', label: 'Ver mensajes marcados como spam (atenuados)', help: 'Nunca salen en pantalla ni se leen; aquí solo los ves tú.' },
    { k: 'ui.hideBots', t: 'switch', label: 'Ocultar bots en el panel', help: 'Los bots de la lista de Filtros nunca salen en pantalla ni se leen.' },
    { k: 'ui.animate', t: 'switch', label: 'Animaciones', adv: true },
    { k: 'ui.maxMessages', t: 'range', label: 'Mensajes guardados en pantalla', min: 100, max: 2000, step: 100, adv: true },
    { h: 'Tu marca (pantallas de inicio, pausa y fin)' },
    { k: 'branding.name', t: 'text', label: 'Tu nombre de streamer', help: 'Se usa si no subes un logo.' },
    { t: 'brandimg', kind: 'logo', label: 'Logo (nombre)', help: 'Sale grande en las pantallas de inicio, pausa y fin. Si tiene fondo negro, se quita solo.' },
    { t: 'brandimg', kind: 'icono', label: 'Icono / inicial', help: 'Sale en la cabecera del panel y como marca de agua en el directo.' },
    { t: 'palette', label: 'Colores de tu marca', help: 'Se usan en las pantallas, alertas, metas y el chat del directo.' },
    { k: 'branding.tagline', t: 'text', label: 'Tu frase', help: 'Sale en las pantallas de inicio, pausa y fin.' },
    { t: 'taglines' },
    { k: 'branding.socials', t: 'textarea', label: 'Tus redes (una por línea)', help: 'Ej: TikTok @tuusuario' },
    { k: 'branding.countdown', t: 'range', label: 'Cuenta atrás en "Empezamos en breve"', min: 0, max: 30, unit: ' min', help: '0 = sin cuenta atrás. Empieza al mostrar la escena.' },
    { k: 'branding.showChat', t: 'switch', label: 'Mostrar el chat en las pantallas de inicio y pausa' },
    { k: 'branding.color1', t: 'color', label: 'Color 1', adv: true },
    { k: 'branding.color2', t: 'color', label: 'Color 2', adv: true },
    { k: 'branding.startText', t: 'text', label: 'Texto de inicio', adv: true },
    { k: 'branding.pauseText', t: 'text', label: 'Texto de pausa', adv: true },
    { k: 'branding.endText', t: 'text', label: 'Texto de fin', adv: true },
    { h: 'Funcionamiento' },
    { k: 'autoConnect', t: 'switch', label: 'Conectar los chats al abrir' },
    { k: 'log.enabled', t: 'switch', label: 'Guardar el chat en archivos de texto', help: 'Se guardan en LectorChat\\registros, un archivo por día.' },
    { t: 'buttons', adv: true, buttons: [['📁 Carpeta de registros', () => api('/api/open-folder/registros')], ['📁 Grabaciones', () => api('/api/open-folder/grabaciones')], ['↺ Restablecer apariencia', () => resetSection('ui')]] },
    { h: 'Copia de seguridad', adv: true },
    { t: 'buttons', adv: true, buttons: [['⬇ Exportar mis ajustes', () => { location.href = '/api/settings/export'; }], ['⬆ Importar ajustes', importSettings]] },
  ] },
  voz: { icon: '🔊', title: 'Voz', fields: [
    { k: 'tts.enabled', t: 'switch', label: 'Leer el chat en voz alta', big: true },
    { k: 'tts.engine', t: 'select', label: 'Motor de voz', options: [['neural', 'Voces neuronales (naturales, necesitan internet)'], ['windows', 'Voces de Windows (sin internet, solo en el panel)']] },
    { k: 'tts.voice', t: 'voice', label: 'Voz' },
    { k: 'tts.rate', t: 'range', label: 'Velocidad', min: -50, max: 100, unit: '%' },
    { k: 'tts.pitch', t: 'range', label: 'Tono', min: -50, max: 50, unit: 'Hz' },
    { k: 'tts.volume', t: 'range', label: 'Volumen', min: 0, max: 100, unit: '%' },
    { k: 'tts.gap', t: 'range', label: 'Pausa entre cada comentario', min: 0, max: 10, step: 0.1, unit: ' s', help: 'Tiempo de silencio entre un mensaje leído y el siguiente.' },
    { k: 'tts.output', t: 'select', label: 'Dónde suena', options: [['obs', 'En el directo (lo oyen tus espectadores y tú)'], ['panel', 'Solo en este panel (solo tú)'], ['both', 'En los dos']], help: 'En el directo suena a través de la fuente "Voz y sonidos del chat" de OBS.' },
    { k: 'tts.readUser', t: 'switch', label: 'Decir el nombre de quien escribe' },
    { k: 'tts.readChat', t: 'switch', label: 'Leer mensajes del chat' },
    { k: 'tts.readEvents', t: 'switch', label: 'Leer regalos, subs y follows' },
    { k: 'tts.platforms', t: 'platforms', label: 'Plataformas que se leen' },
    { t: 'buttons', buttons: [['▶ Probar voz', () => api('/api/tts/test', { text: document.getElementById('ttsTestText')?.value })], ['⏭ Saltar', () => api('/api/tts/skip')], ['🗑 Vaciar cola', () => api('/api/tts/clear')]] },
    { t: 'testtext' },
    { h: 'Avanzado', adv: true },
    { k: 'tts.template', t: 'text', label: 'Formato de lectura', adv: true, help: 'Usa {user}, {message} y {platform}. Ej: "{user} en {platform}: {message}"' },
    { k: 'tts.eventTemplate', t: 'text', label: 'Formato de eventos', adv: true },
    { k: 'tts.prefix', t: 'text', label: 'Solo leer mensajes que empiecen por…', adv: true, help: 'Ej: !tts — vacío = leer todo. El prefijo no se lee.' },
    { k: 'tts.modsOnly', t: 'switch', label: 'Leer solo a moderadores', adv: true },
    { k: 'tts.skipCommands', t: 'switch', label: 'No leer comandos (mensajes que empiezan por !)', adv: true },
    { k: 'tts.skipLinks', t: 'switch', label: 'Cambiar enlaces por la palabra "enlace"', adv: true },
    { k: 'tts.skipEmojis', t: 'switch', label: 'No leer emojis', adv: true },
    { k: 'tts.readSymbols', t: 'switch', label: 'Leer símbolos (# $ % & * @ …)', adv: true },
    { k: 'tts.readNumbersLong', t: 'switch', label: 'Leer números largos (teléfonos, códigos)', adv: true },
    { k: 'tts.minLength', t: 'range', label: 'No leer mensajes con menos letras que', min: 1, max: 20, adv: true },
    { k: 'tts.donationVoice', t: 'voice', label: 'Voz especial para donaciones', adv: true, empty: true },
    { k: 'tts.maxChars', t: 'range', label: 'Máximo de letras por mensaje', min: 20, max: 500, step: 10, adv: true },
    { k: 'tts.maxQueue', t: 'range', label: 'Máximo de mensajes en cola', min: 1, max: 30, adv: true, help: 'Si el chat va muy rápido se descartan los más antiguos para no ir con retraso.' },
    { k: 'tts.cooldownPerUser', t: 'range', label: 'Espera por usuario', min: 0, max: 120, unit: ' s', adv: true, help: 'Evita que una persona acapare la voz.' },
    { k: 'tts.randomVoicePerUser', t: 'switch', label: 'Una voz distinta para cada usuario', adv: true },
    { k: 'tts.voicePerPlatform.twitch', t: 'voice', label: 'Voz para Twitch', adv: true, empty: true },
    { k: 'tts.voicePerPlatform.youtube', t: 'voice', label: 'Voz para YouTube', adv: true, empty: true },
    { k: 'tts.voicePerPlatform.kick', t: 'voice', label: 'Voz para Kick', adv: true, empty: true },
    { k: 'tts.voicePerPlatform.tiktok', t: 'voice', label: 'Voz para TikTok', adv: true, empty: true },
    { k: 'tts.ignoreUsers', t: 'textarea', label: 'No leer a estos usuarios (uno por línea)', adv: true },
    { k: 'tts.replacements', t: 'textarea', label: 'Reemplazos (palabra=lectura, uno por línea)', adv: true, help: 'Para abreviaturas: xd=equis de' },
    { t: 'buttons', adv: true, buttons: [['↺ Restablecer voz', () => resetSection('tts')]] },
  ] },
  overlay: { icon: '🖥️', title: 'Overlay', fields: [
    { t: 'preview' },
    { k: 'overlay.fontSize', t: 'range', label: 'Tamaño de letra (horizontal)', min: 12, max: 60, unit: 'px' },
    { k: 'overlay.verticalFontSize', t: 'range', label: 'Tamaño de letra (vertical)', min: 14, max: 70, unit: 'px' },
    { k: 'overlay.max', t: 'range', label: 'Mensajes a la vez (horizontal)', min: 1, max: 30 },
    { k: 'overlay.verticalMax', t: 'range', label: 'Mensajes a la vez (vertical)', min: 1, max: 20 },
    { k: 'overlay.fade', t: 'range', label: 'Segundos visibles (0 = siempre)', min: 0, max: 120, unit: ' s' },
    { k: 'overlay.animation', t: 'select', label: 'Animación de entrada', options: [['slide', 'Deslizar'], ['fade', 'Aparecer'], ['pop', 'Rebote'], ['none', 'Ninguna']] },
    { k: 'overlay.showEvents', t: 'switch', label: 'Mostrar regalos, subs y follows' },
    { k: 'overlay.platforms', t: 'platforms', label: 'Plataformas en pantalla' },
    { k: 'overlay.logoStyle', t: 'select', label: 'Logo de la red social', options: [['badge', 'Círculo de color'], ['icon', 'Solo el dibujo'], ['none', 'Sin logo']] },
    { k: 'overlay.messageGap', t: 'range', label: 'Intervalo entre comentarios en pantalla', min: 0, max: 10, step: 0.5, unit: ' s', help: 'Si el chat va muy rápido, los mensajes entran de uno en uno con esta separación.' },
    { k: 'overlay.layout', t: 'select', label: 'Diseño', adv: true, options: [['inline', 'Nombre y mensaje en una línea'], ['stacked', 'Nombre arriba, mensaje abajo'], ['bubble', 'Burbujas']] },
    { k: 'overlay.nameStyle', t: 'select', label: 'Color del nombre', adv: true, options: [['color', 'Color del usuario'], ['platform', 'Color de la plataforma'], ['white', 'Blanco']] },
    { k: 'overlay.showTime', t: 'switch', label: 'Mostrar hora', adv: true },
    { k: 'overlay.showAvatars', t: 'switch', label: 'Fotos de perfil', adv: true },
    { k: 'overlay.align', t: 'select', label: 'Alineación', options: [['left', 'Izquierda'], ['right', 'Derecha']], adv: true },
    { k: 'overlay.font', t: 'select', label: 'Fuente', adv: true, options: [['Segoe UI', 'Segoe UI'], ['Arial Black', 'Arial Black'], ['Bahnschrift', 'Bahnschrift'], ['Verdana', 'Verdana'], ['Trebuchet MS', 'Trebuchet'], ['Comic Sans MS', 'Comic Sans'], ['Impact', 'Impact'], ['Consolas', 'Consolas']] },
    { k: 'overlay.textColor', t: 'color', label: 'Color del texto', adv: true },
    { k: 'overlay.bgColor', t: 'color', label: 'Color de fondo', adv: true },
    { k: 'overlay.bgOpacity', t: 'range', label: 'Opacidad del fondo', min: 0, max: 100, unit: '%', adv: true },
    { k: 'overlay.radius', t: 'range', label: 'Bordes redondeados', min: 0, max: 30, unit: 'px', adv: true },
    { k: 'overlay.outline', t: 'switch', label: 'Sombra en el texto', adv: true },
    { k: 'overlay.hideCommands', t: 'switch', label: 'Ocultar comandos (!algo)', adv: true },
    { t: 'urls' },
    { t: 'buttons', adv: true, buttons: [['↺ Restablecer overlay', () => resetSection('overlay')]] },
  ] },
  alertas: { icon: '🔔', title: 'Alertas', custom: 'renderAlerts' },
  metas: { icon: '🎯', title: 'Metas', custom: 'renderGoals' },
  filtros: { icon: '🛡️', title: 'Filtros', fields: [
    { k: 'filters.highlightWords', t: 'textarea', label: 'Palabras destacadas (tu nombre, apodos…)', help: 'Los mensajes que las contengan se marcan en dorado y suenan.' },
    { k: 'filters.highlightFirst', t: 'switch', label: 'Marcar a quien escribe por primera vez' },
    { k: 'filters.ignoreUsers', t: 'textarea', label: 'Bots / usuarios ignorados (uno por línea)', help: 'No salen en pantalla ni se leen en voz alta.' },
    { k: 'filters.blockedWords', t: 'textarea', label: 'Palabras prohibidas (una por línea)', adv: true },
    { k: 'filters.blockedAction', t: 'select', label: 'Con palabras prohibidas…', adv: true, options: [['mask', 'Taparlas con *** en pantalla'], ['hide', 'Ocultar el mensaje en pantalla']], help: 'Los mensajes con palabras prohibidas nunca se leen en voz alta.' },
  ] },
  antispam: { icon: '🧹', title: 'Anti-spam', fields: [
    { k: 'antispam.enabled', t: 'switch', label: 'Activar anti-spam', big: true, help: 'Los mensajes de spam no salen en pantalla ni se leen en voz alta. Los moderadores nunca se filtran.' },
    { h: 'Intervalos' },
    { k: 'antispam.userCooldown', t: 'range', label: 'Tiempo mínimo entre mensajes de una misma persona', min: 0, max: 120, unit: ' s', help: '0 = sin límite. Ej: 10 s = si alguien escribe antes de 10 s, ese mensaje se ignora.' },
    { k: 'antispam.maxPerMinute', t: 'range', label: 'Máximo de mensajes por persona y minuto', min: 0, max: 60, help: '0 = sin límite' },
    { k: 'antispam.duplicateWindow', t: 'range', label: 'Ignorar el mismo mensaje repetido durante', min: 0, max: 300, step: 5, unit: ' s' },
    { h: 'Filtros inteligentes' },
    { k: 'antispam.links', t: 'select', label: 'Enlaces', options: [['allow', 'Permitir a todos'], ['mods', 'Solo moderadores y suscriptores'], ['block', 'Bloquear siempre']] },
    { k: 'antispam.allowedDomains', t: 'textarea', label: 'Webs siempre permitidas (una por línea)', adv: true },
    { k: 'antispam.symbols', t: 'select', label: 'Letras y símbolos raros (𝓗𝓸𝓵𝓪, Ｈｏｌａ, z̷a̷l̷g̷o̷)', options: [['clean', 'Convertirlos a letras normales'], ['read', 'Dejarlos tal cual'], ['block', 'Marcar como spam']] },
    { k: 'antispam.capsMax', t: 'range', label: 'Máximo de MAYÚSCULAS', min: 30, max: 100, step: 5, unit: '%', help: '100% = permitir todo en mayúsculas' },
    { k: 'antispam.capsMinLength', t: 'range', label: 'Solo revisar mayúsculas en mensajes de más de', min: 4, max: 40, unit: ' letras', adv: true },
    { k: 'antispam.maxEmojis', t: 'range', label: 'Máximo de emojis por mensaje', min: 0, max: 30, help: '0 = sin límite' },
    { k: 'antispam.maxRepeat', t: 'range', label: 'Letras repetidas permitidas (holaaaaaaa)', min: 0, max: 20, adv: true, help: '0 = sin límite' },
    { k: 'antispam.minLength', t: 'range', label: 'Longitud mínima del mensaje', min: 1, max: 10, adv: true },
    { t: 'buttons', adv: true, buttons: [['↺ Restablecer anti-spam', () => resetSection('antispam')]] },
  ] },
  donaciones: { icon: '💰', title: 'Donaciones', fields: [
    { k: 'donations.enabled', t: 'switch', label: 'Contar donaciones y regalos', big: true },
    { k: 'donations.currency', t: 'select', label: 'Moneda', options: CURRENCIES },
    { t: 'donsummary' },
    { t: 'note', text: '🎯 Las metas del directo (me gusta, seguidores, regalos, diamantes…) se configuran en la pestaña Metas.' },
    { h: 'Avisos' },
    { k: 'donations.bigAmount', t: 'number', label: 'Donación "grande" a partir de', help: 'Las grandes tienen alerta especial y su propio sonido.' },
    { k: 'donations.bigSound', t: 'sound', label: 'Sonido de donación grande' },
    { k: 'donations.readMessage', t: 'switch', label: 'Leer en voz alta el mensaje del donador' },
    { k: 'donations.minTts', t: 'number', label: 'Leer donaciones a partir de', adv: true, help: 'Las donaciones se leen siempre (aunque la voz no lea el chat normal) si superan esta cantidad.' },
    { k: 'donations.minAlert', t: 'number', label: 'Alerta en pantalla a partir de', adv: true },
    { h: 'Valor de los regalos (aprox.)', adv: true },
    { k: 'donations.diamondValue', t: 'number', label: 'Valor de 1 diamante de TikTok', adv: true, step: 0.001 },
    { k: 'donations.bitValue', t: 'number', label: 'Valor de 1 bit de Twitch', adv: true, step: 0.001 },
    { k: 'donations.kickValue', t: 'number', label: 'Valor de 1 Kick', adv: true, step: 0.001 },
    { h: 'Donaciones con PayPal / tarjeta' },
    { k: 'donations.streamlabsToken', t: 'secret', label: 'Token de Streamlabs (Socket API Token)', help: 'streamlabs.com → Configuración → API Tokens → "Your Socket API Token"' },
    { k: 'donations.streamelementsToken', t: 'secret', label: 'Token de StreamElements (JWT)', help: 'streamelements.com → tu perfil → Channels → Show secrets → JWT Token' },
    { t: 'extstatus' },
  ] },
  interactivo: { icon: '🎮', title: 'Interactivo', custom: 'renderInteractive' },
  plataformas: { icon: '🔌', title: 'Plataformas', fields: [
    { h: 'TikTok' },
    { k: 'channels.tiktokSignKey', t: 'secret', label: 'Clave de Euler Stream (opcional)', help: 'TikTok limita cuántas veces se puede conectar el chat. Con una clave gratis de eulerstream.com el chat de TikTok es mucho más estable.' },
    { h: 'Facebook' },
    { k: 'channels.facebookToken', t: 'secret', label: 'Token de acceso de tu página', help: 'developers.facebook.com/tools/explorer → elige tu página → permisos pages_read_engagement y pages_read_user_content → Generar token. Luego añade la cuenta de Facebook con "+ Añadir" (nombre o ID de tu página).' },
    { h: 'Rumble' },
    { t: 'note', text: 'En rumble.com/account/livestream-api crea tu enlace "Live Stream API" y pégalo en la tarjeta de Rumble de la izquierda.' },
    { h: 'Kick' },
    { k: 'channels.kickKey', t: 'text', label: 'Clave de chat de Kick', adv: true, help: 'Solo si Kick cambia su clave interna y el chat deja de funcionar.' },
    { h: 'Otras apps (webhook)' },
    { t: 'note', text: 'Cualquier programa (Streamer.bot, Tipeee, bots…) puede enviar mensajes o donaciones al lector con: POST http://localhost:4747/api/inject  { "user": "Nombre", "text": "Hola", "amount": 5, "message": "gracias" }' },
    { h: 'OBS' },
    { k: 'obsPath', t: 'text', label: 'Carpeta de OBS', adv: true, help: 'Vacío = la carpeta OBS que está junto al lector. Si usas OBS instalado: C:\\Program Files\\obs-studio (reinicia el lector).' },
    { t: 'buttons', buttons: [['➕ Añadir chat, alertas, voz y widgets a mis escenas de OBS', async () => { const r = await api('/api/obs/installSources'); if (r?.ok) toast('✓ Fuentes añadidas a OBS'); }]] },
  ] },
  emision: { icon: '🔑', title: 'Emisión', custom: 'renderTargets' },
  dispositivos: { icon: '🎙️', title: 'Dispositivos', custom: 'renderDevices' },
  stats: { icon: '📊', title: 'Estadísticas', custom: 'renderStats' },
  ayuda: { icon: '❓', title: 'Ayuda', custom: 'renderHelp' },
};

// Pantalla de inicio de los ajustes: iconos por grupos, como las apps de un móvil
const GROUPS = [
  { name: 'Mi directo', items: ['emision', 'dispositivos', 'alertas', 'metas'] },
  { name: 'Chat', items: ['voz', 'overlay', 'filtros', 'antispam'] },
  { name: 'Comunidad', items: ['interactivo', 'donaciones', 'stats'] },
  { name: 'Configuración', items: ['general', 'plataformas', 'ayuda'] },
];
const APP = {
  emision: { kw: 'clave rtmp tiktok youtube destino servidor emitir', name: 'Emitir', desc: 'Dónde emites y tus claves', c: ['#7c3aed', '#c084fc'] },
  dispositivos: { kw: 'microfono camara capturadora ipad pantalla audio webcam', name: 'Cámara y micro', desc: 'Micrófono, cámara, capturadora', c: ['#0ea5e9', '#67e8f9'] },
  alertas: { kw: 'confeti sonido regalo seguidor follow me gusta compartir bienvenida donacion raid tamaño', name: 'Alertas', desc: 'Regalos, seguidores, sonidos', c: ['#f59e0b', '#fde047'] },
  metas: { kw: 'meta objetivo reto recompensa likes diamantes rosas progreso', name: 'Metas', desc: 'Retos para tu público', c: ['#ec4899', '#f9a8d4'] },
  voz: { kw: 'tts leer voz velocidad tono volumen hablar', name: 'Voz', desc: 'Leer el chat en voz alta', c: ['#10b981', '#6ee7b7'] },
  overlay: { kw: 'overlay desaparecer segundos letra fuente color fondo animacion', name: 'Chat en pantalla', desc: 'Cómo se ve el chat en el directo', c: ['#6366f1', '#a5b4fc'] },
  filtros: { name: 'Filtros', desc: 'Bots, palabras, menciones', c: ['#64748b', '#cbd5e1'] },
  antispam: { name: 'Anti-spam', desc: 'Frena el spam y los enlaces', c: ['#ef4444', '#fca5a5'] },
  interactivo: { kw: 'encuesta votar sorteo ganador pregunta', name: 'Interactivo', desc: 'Encuestas, sorteos, preguntas', c: ['#8b5cf6', '#f0abfc'] },
  donaciones: { name: 'Donaciones', desc: 'Top donadores y PayPal', c: ['#eab308', '#fef08a'] },
  stats: { name: 'Estadísticas', desc: 'Quién escribe más', c: ['#14b8a6', '#99f6e4'] },
  general: { kw: 'tema color logo marca nombre redes oscuro claro', name: 'Apariencia', desc: 'Tema, colores, tu marca', c: ['#f43f5e', '#fda4af'] },
  plataformas: { kw: 'tiktok euler facebook token rumble kick obs webhook', name: 'Conexiones', desc: 'TikTok, Facebook, OBS', c: ['#3b82f6', '#93c5fd'] },
  ayuda: { name: 'Ayuda', desc: 'Cómo usar todo', c: ['#475569', '#94a3b8'] },
};
let homeQuery = '';
function renderHome(body) {
  const q = homeQuery.trim().toLowerCase();
  const norm = (s) => String(s).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  const match = (id) => !q || norm(`${APP[id].name} ${APP[id].desc} ${APP[id].kw || ''} ${SCHEMA[id].title}`).includes(norm(q));
  // también busca dentro de las opciones ("velocidad", "confeti"…)
  const deep = q ? Object.entries(SCHEMA).flatMap(([id, t]) => (t.fields || []).filter((f) => f.label && `${f.label} ${f.help || ''}`.toLowerCase().includes(q)).map((f) => ({ id, label: f.label }))).slice(0, 8) : [];
  body.innerHTML = `
    <div class="home-search"><span>🔍</span><input id="homeSearch" type="search" placeholder="Buscar un ajuste (ej: voz, confeti, micrófono…)" value="${esc(homeQuery)}"></div>
    ${GROUPS.map((g) => {
      const items = g.items.filter(match);
      if (!items.length) return '';
      return `<section class="appgroup"><h5>${g.name}</h5><div class="apps">${items.map((id) => `
        <button class="appt" data-tab="${id}" title="${esc(APP[id].desc)}">
          <span class="appicon" style="--a:${APP[id].c[0]};--b:${APP[id].c[1]}">${SCHEMA[id].icon}</span>
          <b>${esc(APP[id].name)}</b><small>${esc(APP[id].desc)}</small>
        </button>`).join('')}</div></section>`;
    }).join('')}
    ${deep.length ? `<section class="appgroup"><h5>Opciones encontradas</h5><div class="cardgroup">${deep.map((d) => `<button class="deeplink" data-tab="${d.id}"><span>${SCHEMA[d.id].icon}</span><span>${esc(d.label)}</span><small>${esc(APP[d.id].name)} ›</small></button>`).join('')}</div></section>` : ''}
    ${q && !deep.length && !GROUPS.some((g) => g.items.some(match)) ? '<p class="muted" style="text-align:center;margin-top:30px">No se encontró nada con esa palabra.</p>' : ''}`;
  const inp = body.querySelector('#homeSearch');
  inp.oninput = () => { homeQuery = inp.value; const pos = inp.selectionStart; renderHome(body); const n = body.querySelector('#homeSearch'); n.focus(); n.setSelectionRange(pos, pos); };
  body.querySelectorAll('[data-tab]').forEach((b) => b.onclick = () => { currentTab = b.dataset.tab; renderDrawer(); });
}

let currentTab = null;
let voices = null;
let soundList = null;

const getPath = (o, k) => k.split('.').reduce((a, p) => a?.[p], o);
function setLocal(k, v) {
  const parts = k.split('.'); let o = state.settings;
  for (const p of parts.slice(0, -1)) o = o[p];
  o[parts.at(-1)] = v;
}
let saveTimers = {};
function saveSetting(k, v) {
  setLocal(k, v);
  applySettings();
  clearTimeout(saveTimers[k]);
  saveTimers[k] = setTimeout(() => api('/api/settings', { [k]: v }), 250);
}
async function resetSection(section) {
  if (!confirm('¿Volver a los valores originales de esta sección?')) return;
  await api('/api/settings/reset', { section });
}

function openDrawer(tab) {
  currentTab = tab || null; // sin sección: pantalla de inicio con los iconos
  homeQuery = '';
  document.getElementById('drawer').classList.add('open');
  document.getElementById('drawerBg').hidden = false;
  renderDrawer();
}
function closeDrawer() {
  document.getElementById('drawer').classList.remove('open');
  document.getElementById('drawerBg').hidden = true;
}

function renderDrawer() {
  const adv = !!state.settings.advanced;
  document.getElementById('advToggle').checked = adv;
  const body = document.getElementById('drawerBody');
  const head = document.getElementById('drawerTitle');
  const back = document.getElementById('drawerBack');
  body.scrollTop = 0;
  body.classList.toggle('home', !currentTab);
  const tab = currentTab && SCHEMA[currentTab];
  back.hidden = !tab;
  // "Más opciones" solo aparece en las secciones que tienen opciones avanzadas
  document.getElementById('advWrap').hidden = !tab || !(tab.fields?.some((f) => f.adv) || ['interactivo'].includes(currentTab));
  if (!tab) { head.innerHTML = 'Ajustes'; renderHome(body); return; }
  const meta = APP[currentTab] || { name: tab.title, c: ['#7c3aed', '#ec4899'] };
  head.innerHTML = `<span class="appicon sm" style="--a:${meta.c[0]};--b:${meta.c[1]}">${tab.icon}</span>${esc(meta.name)}`;
  if (tab.custom) { window[tab.custom](body); return; }
  body.innerHTML = '';
  // las opciones se agrupan en tarjetas (cada título abre una tarjeta nueva)
  let card = null;
  const newCard = () => { card = document.createElement('div'); card.className = 'cardgroup'; body.appendChild(card); };
  for (const f of tab.fields) {
    if (f.adv && !adv) continue;
    const el = renderField(f);
    if (f.h || f.t === 'h') { body.appendChild(el); newCard(); continue; }
    if (f.t === 'preview' || f.t === 'note') { body.appendChild(el); card = null; continue; }
    if (!card) newCard();
    card.appendChild(el);
  }
  body.querySelectorAll('.cardgroup:empty').forEach((c) => c.remove());
  if (!adv && tab.fields.some((f) => f.adv)) {
    const n = document.createElement('p'); n.className = 'adv-note';
    n.innerHTML = `Hay ${tab.fields.filter((f) => f.adv && f.k).length} opciones más en <a href="#" id="goAdv">Modo avanzado</a>.`;
    body.appendChild(n);
    n.querySelector('#goAdv').onclick = (e) => { e.preventDefault(); toggleAdvanced(true); };
  }
}
function toggleAdvanced(on) {
  state.settings.advanced = on;
  api('/api/settings', { advanced: on });
  renderDrawer();
}

function row(label, control, help, cls = '') {
  const el = document.createElement('div');
  el.className = 'field ' + cls;
  el.innerHTML = `<div class="flabel">${esc(label || '')}${help ? `<small>${esc(help)}</small>` : ''}</div>`;
  el.appendChild(control);
  return el;
}

function renderField(f) {
  const v = f.k ? getPath(state.settings, f.k) : undefined;
  const mk = (html) => { const d = document.createElement('div'); d.className = 'ctrl'; d.innerHTML = html; return d; };
  switch (f.t ?? (f.h ? 'h' : '')) {
    case 'h': { const h = document.createElement('h4'); h.textContent = f.h; return h; }
    case 'switch': {
      const c = mk(`<label class="switch"><input type="checkbox" ${v ? 'checked' : ''}><span></span></label>`);
      c.querySelector('input').onchange = (e) => saveSetting(f.k, e.target.checked);
      return row(f.label, c, f.help, f.big ? 'big' : '');
    }
    case 'range': {
      const c = mk(`<input type="range" min="${f.min}" max="${f.max}" step="${f.step || 1}" value="${v}"><output>${v}${f.unit || ''}</output>`);
      const [inp, out] = [c.querySelector('input'), c.querySelector('output')];
      inp.oninput = () => { out.textContent = inp.value + (f.unit || ''); saveSetting(f.k, Number(inp.value)); };
      return row(f.label, c, f.help);
    }
    case 'select': {
      const c = mk(`<select>${f.options.map(([val, l]) => `<option value="${esc(val)}" ${val === v ? 'selected' : ''}>${esc(l)}</option>`).join('')}</select>`);
      c.querySelector('select').onchange = (e) => { saveSetting(f.k, e.target.value); if (f.k === 'tts.engine') renderDrawer(); };
      return row(f.label, c, f.help);
    }
    case 'text': {
      const c = mk(`<input type="text" value="${esc(v)}" spellcheck="false">`);
      c.querySelector('input').oninput = (e) => saveSetting(f.k, e.target.value);
      return row(f.label, c, f.help, 'wide');
    }
    case 'textarea': {
      const c = mk(`<textarea rows="4" spellcheck="false">${esc(v)}</textarea>`);
      c.querySelector('textarea').oninput = (e) => saveSetting(f.k, e.target.value);
      return row(f.label, c, f.help, 'wide');
    }
    case 'number': {
      const c = mk(`<input type="number" step="${f.step || 'any'}" min="0" value="${esc(v)}" style="width:120px">`);
      c.querySelector('input').oninput = (e) => { const n = Number(e.target.value); if (!Number.isNaN(n)) saveSetting(f.k, n); };
      return row(f.label, c, f.help);
    }
    case 'secret': {
      const c = mk(`<input type="password" autocomplete="off" spellcheck="false" placeholder="${v ? 'Guardado ✓ (escribe para cambiarlo)' : 'Pégalo aquí'}"><button class="btn ghost small">Guardar</button>${v ? '<button class="btn ghost small">Quitar</button>' : ''}`);
      const [inp, save, rm] = [c.querySelector('input'), ...c.querySelectorAll('button')];
      save.onclick = async () => { if (!inp.value.trim()) return; await api('/api/settings', { [f.k]: inp.value.trim() }); setLocal(f.k, inp.value.trim()); toast('✓ Guardado'); renderDrawer(); };
      if (rm) rm.onclick = async () => { await api('/api/settings', { [f.k]: '' }); setLocal(f.k, ''); renderDrawer(); };
      return row(f.label, c, f.help, 'wide');
    }
    case 'note': { const p = document.createElement('p'); p.className = 'muted small'; p.textContent = f.text; return p; }
    case 'donsummary': {
      const i = state.interactive; const el = document.createElement('div'); el.className = 'field wide';
      if (!i) return el;
      const cur = state.settings.donations.currency;
      const pct = Math.min(100, (i.goal.current / Math.max(1, state.settings.donations.goalTarget)) * 100);
      el.innerHTML = `<div class="statgrid"><div><b>${money(i.donations.total, cur)}</b><span>en este directo</span></div><div><b>${i.donations.last.length}</b><span>últimas donaciones</span></div></div>
        <h4>Top donadores</h4><ol class="ilist">${i.donations.top.map((d) => `<li>${platformLogo(d.platform)}${esc(d.user)}<b>${money(d.amount, cur)}</b></li>`).join('') || '<li class="muted">Aún nadie</li>'}</ol>
        <h4>Añadir donación a mano</h4>
        <div class="btnrow"><input id="dnUser" placeholder="Nombre" style="flex:1"><input id="dnAmount" type="number" min="0" step="any" placeholder="Cantidad" style="width:110px"><button class="btn ghost" id="dnAdd">Añadir</button></div>
        <div class="btnrow" style="margin-top:8px"><button class="btn ghost small" id="dnReset">↺ Poner a cero</button></div>`;
      el.querySelectorAll('input').forEach((x) => { x.className = ''; x.style.cssText += ';background:var(--bg);border:1px solid var(--line);border-radius:8px;padding:7px 9px'; });
      el.querySelector('#dnAdd').onclick = () => api('/api/interactive/donationAdd', { user: el.querySelector('#dnUser').value, amount: el.querySelector('#dnAmount').value }).then(() => setTimeout(renderDrawer, 400));
      el.querySelector('#dnReset').onclick = () => confirm('¿Poner las donaciones y la meta a cero?') && api('/api/interactive/donationsReset').then(() => setTimeout(renderDrawer, 400));
      return el;
    }
    case 'extstatus': {
      const el = document.createElement('div'); el.className = 'btnrow';
      const s = state.status || {};
      el.innerHTML = ['streamlabs', 'streamelements'].map((k) => `<span class="tag ${s[k]?.state === 'on' ? 'ok' : ''}">${k === 'streamlabs' ? 'Streamlabs' : 'StreamElements'}: ${({ on: 'conectado', off: 'sin configurar', connecting: 'conectando…', error: s[k]?.detail || 'error' })[s[k]?.state || 'off']}</span>`).join('');
      return el;
    }
    case 'color': {
      const c = mk(`<input type="color" value="${esc(v)}">`);
      c.querySelector('input').oninput = (e) => saveSetting(f.k, e.target.value);
      return row(f.label, c, f.help);
    }
    case 'platforms': {
      const c = mk(P4.map(([p, l]) => `<label class="pchk" style="--pc:${PLATFORM_INFO[p].color}"><input type="checkbox" data-p="${p}" ${v?.[p] ? 'checked' : ''}>${PLATFORM_ICONS[p]}${l}</label>`).join(''));
      c.classList.add('pchks');
      c.querySelectorAll('input').forEach((i) => i.onchange = () => saveSetting(`${f.k}.${i.dataset.p}`, i.checked));
      return row(f.label, c, f.help, 'wide');
    }
    case 'platformlist': {
      const all = ['twitch', 'youtube', 'kick', 'tiktok', 'facebook', 'rumble'];
      const c = mk(all.map((p) => `<label class="pchk" style="--pc:${PLATFORM_INFO[p].color}"><input type="checkbox" data-p="${p}" ${(v || all).includes(p) ? 'checked' : ''}>${PLATFORM_ICONS[p]}${PLATFORM_INFO[p].name}</label>`).join(''));
      c.classList.add('pchks');
      c.querySelectorAll('input').forEach((i) => i.onchange = () => {
        saveSetting(f.k, [...c.querySelectorAll('input:checked')].map((x) => x.dataset.p));
        renderPlatforms();
      });
      return row(f.label, c, f.help, 'wide');
    }
    case 'palette': {
      const PAL = [['Azul eléctrico', '#00d4ff', '#2b59ff'], ['Rojo fuego', '#ff4d4d', '#b91c1c'], ['Verde tóxico', '#39ff88', '#0f9d58'],
        ['Dorado', '#ffd166', '#f59e0b'], ['Morado neón', '#c084fc', '#6366f1'], ['Blanco y acero', '#e5e7eb', '#64748b']];
      const cur = state.settings.branding;
      const c = mk(PAL.map(([n, a, b]) => `<button class="pal ${cur.color1 === a && cur.color2 === b ? 'on' : ''}" data-a="${a}" data-b="${b}" title="${n}"><i style="background:linear-gradient(135deg,${b},${a})"></i><span>${n}</span></button>`).join(''));
      c.classList.add('pals');
      c.querySelectorAll('.pal').forEach((p) => p.onclick = async () => {
        const a = p.dataset.a, b = p.dataset.b;
        await api('/api/settings', { 'branding.color1': a, 'branding.color2': b, 'alerts.color1': b, 'alerts.color2': a, 'ui.accent': a });
        Object.assign(state.settings.branding, { color1: a, color2: b }); state.settings.ui.accent = a; applySettings(); renderDrawer();
        toast('🎨 Colores aplicados en el panel y en el directo');
      });
      return row(f.label, c, f.help, 'wide');
    }
    case 'taglines': {
      const IDEAS = ['Aquí se juega para ganar', 'Jugadas épicas en directo', 'Juega. Gana. Repite.', 'Modo competitivo activado', 'Sin miedo, a por la victoria', 'Rankeds, risas y buenas jugadas'];
      const c = mk(`<span class="muted small">Ideas:</span>${IDEAS.map((t) => `<button class="chipbtn" data-t="${esc(t)}">${esc(t)}</button>`).join('')}`);
      c.classList.add('chips-wrap');
      c.querySelectorAll('.chipbtn').forEach((b) => b.onclick = () => { saveSetting('branding.tagline', b.dataset.t); renderDrawer(); toast('Frase cambiada'); });
      const el = document.createElement('div'); el.className = 'field wide'; el.appendChild(c); return el;
    }
    case 'brandimg': {
      const cur = state.settings.branding[f.kind === 'logo' ? 'logo' : 'icon'];
      const c = mk(`<div class="brandprev">${cur ? `<img src="${esc(cur)}" alt="">` : '<span class="muted">Sin imagen</span>'}</div>
        <label class="btn ghost small" style="cursor:pointer">📁 Subir<input type="file" accept="image/*" hidden></label>
        <label class="small muted" title="Convierte el fondo negro en transparente"><input type="checkbox" checked> quitar fondo negro</label>
        ${cur ? '<button class="btn ghost small">Quitar</button>' : ''}`);
      const [file, black] = c.querySelectorAll('input');
      file.onchange = async () => {
        try {
          const dataUrl = await processLogo(file.files[0], black.checked);
          const r = await api(`/api/brand/${f.kind}`, { dataUrl });
          if (r?.ok) toast('✓ Imagen guardada');
        } catch (e) { toast('⚠ ' + e.message); }
      };
      c.querySelector('button')?.addEventListener('click', () => api(`/api/brand/${f.kind}`, {}));
      return row(f.label, c, f.help, 'wide');
    }
    case 'voice': return voiceField(f, v);
    case 'sound': {
      const c = mk(`<select></select><button class="btn icon small" title="Escuchar">▶</button>`);
      const sel = c.querySelector('select');
      const fill = () => {
        const all = [...soundList.builtin.map((s) => [s, s[0].toUpperCase() + s.slice(1)]), ...soundList.custom.map((s) => [s, '🎵 ' + s])];
        sel.innerHTML = all.map(([val, l]) => `<option value="${esc(val)}" ${val === v ? 'selected' : ''}>${esc(l)}</option>`).join('');
      };
      if (soundList) fill(); else fetch('/api/sounds').then((r) => r.json()).then((s) => { soundList = s; fill(); });
      sel.onchange = () => { saveSetting(f.k, sel.value); Sounds.play(sel.value, state.settings.sounds.volume); };
      c.querySelector('button').onclick = () => { Sounds.unlock(); Sounds.play(sel.value, state.settings.sounds.volume); };
      return row(f.label, c, f.help);
    }
    case 'buttons': {
      const c = mk(''); c.classList.add('btnrow');
      for (const [l, fn] of f.buttons) { const b = document.createElement('button'); b.className = 'btn ghost'; b.textContent = l; b.onclick = fn; c.appendChild(b); }
      const el = document.createElement('div'); el.className = 'field wide'; el.appendChild(c); return el;
    }
    case 'testtext': {
      const c = mk(`<input id="ttsTestText" type="text" value="Hola, así sonará la voz del chat en tu directo.">`);
      return row('Texto de prueba', c, '', 'wide');
    }
    case 'preview': {
      const el = document.createElement('div'); el.className = 'preview';
      el.innerHTML = `<div class="pv-head"><b>Vista previa</b><button class="btn ghost small" id="pvTest">Enviar mensajes de prueba</button></div><iframe src="/overlay" title="Vista previa del overlay"></iframe>`;
      el.querySelector('#pvTest').onclick = () => api('/api/test');
      return el;
    }
    case 'urls': {
      const el = document.createElement('div'); el.className = 'field wide';
      const urls = [['Chat horizontal', '/overlay'], ['Chat vertical', '/overlay?v=1'], ['Alertas', '/alerts'], ['Voz y sonidos', '/audio']];
      el.innerHTML = `<div class="flabel">Direcciones para OBS<small>Ya están puestas en tus escenas. Solo las necesitas si creas escenas nuevas.</small></div>` +
        urls.map(([l, u]) => `<div class="urlrow"><span>${l}</span><code>${location.origin}${u}</code><button class="btn icon small" data-u="${location.origin}${u}">📋</button></div>`).join('');
      el.querySelectorAll('button').forEach((b) => b.onclick = () => { navigator.clipboard.writeText(b.dataset.u).then(() => toast('Copiado')); });
      return el;
    }
  }
  return document.createElement('div');
}

function voiceField(f, v) {
  const t = state.settings.tts;
  const c = document.createElement('div'); c.className = 'ctrl voicectl';
  const engineWin = t.engine === 'windows' && f.k === 'tts.voice';
  c.innerHTML = `<input type="search" placeholder="Buscar voz (ej: México, mujer)…"><select size="1"></select><button class="btn icon small" title="Escuchar esta voz">▶</button>`;
  const [search, sel, btn] = [c.querySelector('input'), c.querySelector('select'), c.querySelector('button')];
  const fill = () => {
    let list;
    if (engineWin) list = speechSynthesis.getVoices().map((x) => ({ id: x.name, name: x.name, locale: x.lang, gender: '' }));
    else list = voices || [];
    const q = search.value.trim().toLowerCase();
    const cur = engineWin ? t.browserVoice : v;
    const filtered = list.filter((x) => !q || `${x.name} ${x.locale} ${x.gender === 'Female' ? 'mujer' : x.gender === 'Male' ? 'hombre' : ''} ${localeName(x.locale)}`.toLowerCase().includes(q));
    sel.innerHTML = (f.empty ? '<option value="">(la voz principal)</option>' : '') + filtered.map((x) =>
      `<option value="${esc(x.id)}" ${x.id === cur ? 'selected' : ''}>${esc(x.name)} · ${esc(localeName(x.locale))}${x.gender ? (x.gender === 'Female' ? ' · mujer' : ' · hombre') : ''}</option>`).join('');
    if (!filtered.length && !f.empty) sel.innerHTML = '<option>Cargando voces…</option>';
  };
  search.oninput = fill;
  sel.onchange = () => saveSetting(engineWin ? 'tts.browserVoice' : f.k, sel.value);
  btn.onclick = () => {
    if (engineWin) { Voice.add({ engine: 'windows', text: 'Hola, así sueno.', browserVoice: sel.value, rate: t.rate, pitch: t.pitch, volume: t.volume }); return; }
    api('/api/tts/test', { voice: sel.value || t.voice, text: document.getElementById('ttsTestText')?.value });
  };
  if (engineWin) { fill(); speechSynthesis.onvoiceschanged = fill; }
  else if (voices) fill();
  else fetch('/api/voices').then((r) => r.json()).then((list) => { voices = list; fill(); }).catch(() => { sel.innerHTML = '<option>No se pudieron cargar (¿sin internet?)</option>'; });
  return row(f.label, c, engineWin ? 'Voces instaladas en Windows. Solo suenan en el panel.' : f.help, 'wide');
}
const LOCALES = { 'es-ES': 'España', 'es-MX': 'México', 'es-AR': 'Argentina', 'es-CO': 'Colombia', 'es-CL': 'Chile', 'es-PE': 'Perú', 'es-US': 'EE. UU. (español)', 'es-VE': 'Venezuela', 'es-UY': 'Uruguay', 'es-EC': 'Ecuador', 'es-BO': 'Bolivia', 'es-CR': 'Costa Rica', 'es-CU': 'Cuba', 'es-DO': 'Rep. Dominicana', 'es-GT': 'Guatemala', 'es-HN': 'Honduras', 'es-NI': 'Nicaragua', 'es-PA': 'Panamá', 'es-PR': 'Puerto Rico', 'es-PY': 'Paraguay', 'es-SV': 'El Salvador', 'es-GQ': 'Guinea Ecuatorial', 'en-US': 'Inglés (EE. UU.)', 'en-GB': 'Inglés (R. Unido)', 'pt-BR': 'Portugués (Brasil)' };
const localeName = (l) => LOCALES[l] || l;

// ---------- Pestaña Emisión (claves) ----------
// logo de cada destino (twitch_v → twitch, youtube_shorts → youtube…; el resto, icono genérico)
function destLogo(type) {
  const base = type.replace(/_(v|shorts)$/, '');
  if (PLATFORM_INFO[base] && base !== 'externo') return platformLogo(base, 'badge');
  const emoji = { trovo: '🟢', x: '✖️', linkedin: '💼', instagram: '📸', dlive: '🔷', bilibili: '📺', vk: '🅥', custom_h: '📡', custom_v: '📡' }[type] || '📡';
  return `<span class="plogo badge" style="background:#334;color:#fff;font-size:.9em">${emoji}</span>`;
}
// aplica cambios de destinos; si OBS está abierto, lo cierra un momento y lo vuelve a abrir
async function applyTargetOps(ops) {
  const post = async () => (await fetch('/api/targets', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ ops }) })).json();
  let j = await post(), reopen = false;
  if (j.error === 'OBS_ABIERTO') {
    if (state.obs.streaming || state.obs.verticalStreaming) { toast('⚠ Termina el directo antes de cambiar los destinos'); return false; }
    if (!confirm('Para guardar hay que cerrar OBS un momento. ¿Lo cierro y lo vuelvo a abrir?')) return false;
    toast('Cerrando OBS un momento…');
    const c = await api('/api/obs/close'); if (!c?.ok) { toast('⚠ ' + (c?.error || 'No se pudo cerrar OBS')); return false; }
    j = await post(); reopen = true;
  }
  if (!j.ok) { toast('⚠ ' + j.error); return false; }
  if (reopen) await api('/api/obs/open');
  toast('✓ Guardado en OBS');
  renderChecklist(); renderDestSide();
  return true;
}
let targetsCache = null;
async function renderTargets(body) {
  body.innerHTML = '<p class="muted">Cargando…</p>';
  const r = targetsCache = await (await fetch('/api/targets')).json();
  const card = (t) => `
    <div class="dest ${t.enabled ? '' : 'off'}" data-id="${t.id}" style="--pc:${PLATFORM_INFO[t.type.replace(/_(v|shorts)$/, '')]?.color || '#667'}">
      ${destLogo(t.type)}
      <div class="dest-main"><b>${esc(t.name)}</b> ${t.main ? '<span class="tag ok">principal</span>' : ''}
        <small>${t.hasKey ? `Clave ${esc(t.keyMasked)}` : '⚠ Falta la clave'}${t.serverEditable ? ` · ${t.server ? esc(t.server.replace(/^rtmps?:\/\//, '').slice(0, 28)) + '…' : '⚠ falta el servidor'}` : ''}</small></div>
      <label class="switch" title="Emitir aquí"><input type="checkbox" ${t.enabled ? 'checked' : ''} ${t.hasKey ? '' : 'disabled'}><span></span></label>
    </div>`;
  const group = (canvas, title, desc) => {
    const list = r.targets.filter((t) => t.canvas === canvas);
    return `<h4>${title}</h4><p class="muted small">${desc}</p>${list.map(card).join('') || '<p class="muted small empty-acc">Ninguno todavía</p>'}`;
  };
  body.innerHTML = `
    <div class="btnrow" style="justify-content:space-between;margin:12px 0"><span class="muted small">Tus claves se guardan solo en tu PC y se ponen en OBS automáticamente.</span><button class="btn primary" id="addDest">+ Añadir destino</button></div>
    ${group('v', '📱 Vertical (9:16)', 'TikTok, YouTube vertical, Instagram… Puedes añadir varias cuentas de la misma red (por ejemplo, dos TikTok).')}
    ${group('h', '🖥️ Horizontal (16:9)', 'El primero es la salida principal; los demás salen a la vez usando el mismo codificador.')}
    <p class="muted small" style="margin-top:16px">🔒 Nunca enseñes esta pestaña en directo: las claves permiten emitir en tu canal.</p>`;
  body.querySelector('#addDest').onclick = () => openAddDest(body);
  body.querySelectorAll('.dest').forEach((el) => {
    el.querySelector('.dest-main').onclick = () => openEditDest(el.dataset.id, body);
    el.querySelector('input').onchange = async (e) => { if (!(await applyTargetOps([{ op: 'update', id: el.dataset.id, enabled: e.target.checked }]))) e.target.checked = !e.target.checked; renderTargets(body); };
  });
}
function destForm(t, isNew) {
  return `<form class="mform">
    <div class="mhead">${destLogo(t.type)}<b>${esc(isNew ? t.name : t.name)}</b><span class="tag">${t.canvas === 'v' ? 'vertical' : 'horizontal'}</span></div>
    <small class="muted">📍 ${esc(t.keyHelp)}</small>
    <label>Nombre<input name="name" value="${esc(t.name)}" autocomplete="off"></label>
    ${t.serverEditable ? `<label>URL del servidor<input name="server" value="${esc(t.server || '')}" placeholder="rtmp://… o rtmps://…" autocomplete="off" spellcheck="false"></label>` : `<small class="muted">Servidor: <code>${esc(t.server)}</code></small>`}
    <label>Clave de transmisión<input name="key" type="password" placeholder="${!isNew && t.hasKey ? 'Guardada ' + esc(t.keyMasked) + ' — escribe otra para cambiarla' : 'Pégala aquí'}" autocomplete="off"></label>
    <div class="btnrow">${isNew ? '<button type="button" class="btn ghost" data-back>← Otra red</button>' : '<button type="button" class="btn ghost danger-text" data-del>🗑 Quitar</button>'}<button class="btn primary">${isNew ? 'Añadir' : 'Guardar'}</button></div>
  </form>`;
}
function openAddDest(body, type) {
  const tpls = targetsCache?.templates || [];
  if (!type) {
    const grid = (canvas) => tileGrid(tpls.filter((t) => t.canvas === canvas).map((t) => ({ value: t.type, name: t.name.replace(/ \((vertical|horizontal)\)/, ''), logo: destLogo(t.type), color: PLATFORM_INFO[t.type.replace(/_(v|shorts)$/, '')]?.color || '#667' })));
    modal('Añadir destino de emisión', `<p class="muted">¿Dónde quieres emitir?</p><p class="tiles-title">📱 Vertical</p>${grid('v')}<p class="tiles-title">🖥️ Horizontal</p>${grid('h')}`,
      (b) => b.querySelectorAll('.tile').forEach((t) => t.onclick = () => openAddDest(body, t.dataset.v)));
    return;
  }
  const t = tpls.find((x) => x.type === type);
  modal(`Añadir ${t.name}`, destForm(t, true), (b) => {
    b.querySelector('[data-back]').onclick = () => openAddDest(body);
    b.querySelector('form').onsubmit = async (e) => {
      e.preventDefault(); const f = new FormData(e.target);
      if (!String(f.get('key')).trim()) return toast('Pega la clave de transmisión');
      if (await applyTargetOps([{ op: 'add', type, name: f.get('name'), server: f.get('server') || '', key: f.get('key') }])) { closeModal(); if (body) renderTargets(body); }
    };
  });
}
function openEditDest(id, body) {
  const t = targetsCache.targets.find((x) => x.id === id); if (!t) return;
  modal(t.name, destForm(t, false), (b) => {
    b.querySelector('form').onsubmit = async (e) => {
      e.preventDefault(); const f = new FormData(e.target);
      const op = { op: 'update', id, name: f.get('name') };
      if (f.get('server') != null) op.server = f.get('server');
      if (String(f.get('key')).trim()) op.key = f.get('key');
      if (await applyTargetOps([op])) { closeModal(); if (body) renderTargets(body); }
    };
    b.querySelector('[data-del]').onclick = async () => {
      if (!confirm(`¿Quitar el destino "${t.name}" y su clave?`)) return;
      if (await applyTargetOps([{ op: 'remove', id }])) { closeModal(); if (body) renderTargets(body); }
    };
  });
}

// Prepara un logo: opcionalmente quita el fondo negro (lo blanco queda opaco), recorta los bordes vacíos y limita el tamaño
function processLogo(file, removeBlack) {
  return new Promise((resolve, reject) => {
    if (!file) return reject(new Error('No elegiste imagen'));
    const img = new Image();
    img.onload = () => {
      const scale = Math.min(1, 2000 / Math.max(img.width, img.height));
      const w = Math.round(img.width * scale), h = Math.round(img.height * scale);
      const cv = document.createElement('canvas'); cv.width = w; cv.height = h;
      const ctx = cv.getContext('2d'); ctx.drawImage(img, 0, 0, w, h);
      const d = ctx.getImageData(0, 0, w, h); const p = d.data;
      let minX = w, minY = h, maxX = 0, maxY = 0;
      for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
        const i = (y * w + x) * 4;
        if (removeBlack) {
          const l = Math.max(p[i], p[i + 1], p[i + 2]);
          const a = l < 40 ? 0 : Math.min(255, ((l - 40) * 255) / 200);
          // conserva el color original, pero con transparencia según el brillo
          const k = l ? 255 / l : 0;
          p[i] = Math.min(255, p[i] * k); p[i + 1] = Math.min(255, p[i + 1] * k); p[i + 2] = Math.min(255, p[i + 2] * k);
          p[i + 3] = Math.min(p[i + 3], a);
        }
        if (p[i + 3] > 20) { if (x < minX) minX = x; if (x > maxX) maxX = x; if (y < minY) minY = y; if (y > maxY) maxY = y; }
      }
      ctx.putImageData(d, 0, 0);
      if (maxX <= minX) return reject(new Error('La imagen quedó vacía (¿es un logo negro sobre fondo negro?). Prueba sin "quitar fondo negro".'));
      const pad = 10, cx = Math.max(0, minX - pad), cy = Math.max(0, minY - pad);
      const cw = Math.min(w, maxX + pad) - cx, ch = Math.min(h, maxY + pad) - cy;
      const out = document.createElement('canvas'); out.width = cw; out.height = ch;
      out.getContext('2d').drawImage(cv, cx, cy, cw, ch, 0, 0, cw, ch);
      resolve(out.toDataURL('image/png'));
    };
    img.onerror = () => reject(new Error('No se pudo leer la imagen'));
    img.src = URL.createObjectURL(file);
  });
}

function importSettings() {
  const inp = document.createElement('input'); inp.type = 'file'; inp.accept = '.json,application/json';
  inp.onchange = async () => {
    try { const j = JSON.parse(await inp.files[0].text()); const r = await api('/api/settings/import', j); if (r?.ok) toast('✓ Ajustes importados'); }
    catch { toast('⚠ Ese archivo no es válido'); }
  };
  inp.click();
}

// ---------- Pestaña Interactivo (encuestas, sorteos, preguntas, contadores) ----------
function renderInteractive(body) {
  const i = state.interactive; if (!i) { body.innerHTML = '<p class="muted">Cargando…</p>'; return; }
  const s = state.settings.interactive;
  const act = (a, data) => api(`/api/interactive/${a}`, data);
  const total = i.poll ? i.poll.options.reduce((a, o) => a + o.votes, 0) : 0;
  body.innerHTML = `
    <div class="callout">Todo esto funciona leyendo el chat de <b>todas</b> las plataformas a la vez y se ve en el directo con la fuente <b>"Widgets del directo"</b>.</div>
    <h4>📊 Encuesta</h4>
    ${i.poll ? `
      <p><b>${esc(i.poll.question)}</b> ${i.poll.open ? '<span class="tag ok">abierta</span>' : '<span class="tag">cerrada</span>'} · ${i.poll.total} votos</p>
      ${i.poll.options.map((o, n) => `<div class="poll-opt" style="--w:${total ? (o.votes / total) * 100 : 0}%"><span><b>${n + 1}.</b> ${esc(o.text)}</span><b>${o.votes}</b></div>`).join('')}
      <p class="muted small">Para votar escriben el número (ej: <code>1</code>) o <code>${esc(s.pollCommand)} 1</code>.</p>
      <div class="btnrow">${i.poll.open ? '<button class="btn ghost" data-a="pollEnd">⏹ Cerrar votación</button>' : ''}<button class="btn ghost" data-a="pollClear">🗑 Quitar encuesta</button></div>`
    : `<div class="ctrl" style="flex-direction:column;align-items:stretch">
        <input id="pq" type="text" placeholder="Pregunta (ej: ¿Qué jugamos ahora?)">
        <textarea id="po" rows="3" placeholder="Opciones, una por línea (máx. 9)"></textarea>
        <div class="btnrow"><label>Duración <input id="ps" type="number" min="0" value="120" style="width:80px"> s (0 = sin límite)</label><button class="btn primary" id="pStart">▶ Empezar encuesta</button></div>
      </div>`}
    <h4>🎁 Sorteo</h4>
    ${i.giveaway ? `
      <p>Palabra para participar: <code>${esc(i.giveaway.keyword)}</code> ${i.giveaway.open ? '<span class="tag ok">abierto</span>' : '<span class="tag">cerrado</span>'} · <b>${i.giveaway.count}</b> participantes</p>
      <div class="entries">${i.giveaway.entries.map((e) => `<span>${platformLogo(e.platform)}${esc(e.user)}</span>`).join('') || '<span class="muted">Nadie aún</span>'}</div>
      ${i.giveaway.winner ? `<div class="winner">🎉 ${esc(i.giveaway.winner.user)}</div>` : ''}
      <div class="btnrow" style="margin-top:8px">${i.giveaway.open ? '<button class="btn ghost" data-a="giveawayClose">⏹ Cerrar inscripción</button>' : ''}<button class="btn primary" data-a="giveawayDraw">🎲 ${i.giveaway.winner ? 'Sortear otra vez' : 'Elegir ganador'}</button><button class="btn ghost" data-a="giveawayClear">🗑 Terminar sorteo</button></div>`
    : `<div class="btnrow"><input id="gk" type="text" value="${esc(s.giveawayCommand)}" style="width:160px"><button class="btn primary" id="gStart">▶ Empezar sorteo</button></div>
       <p class="muted small">Participa quien escriba esa palabra en cualquier chat. Cada persona cuenta una sola vez.</p>`}
    <h4>❓ Preguntas del chat (${i.questions.length})</h4>
    <p class="muted small">Entran las que empiezan por <code>${esc(s.questionCommand)}</code>${s.questionAuto ? ' y las que terminan en "?"' : ''}. Pulsa 📺 para mostrarla en pantalla.</p>
    ${i.questions.slice().reverse().map((q) => `<div class="qitem ${i.current?.id === q.id ? 'on' : ''}">${platformLogo(q.platform)}<div><b>${esc(q.user)}</b><div>${esc(q.text)}</div></div><div class="btnrow"><button class="btn icon small" data-q="questionShow" data-id="${q.id}" title="Mostrar en el directo">📺</button><button class="btn icon small" data-q="questionDone" data-id="${q.id}" title="Respondida">✓</button></div></div>`).join('') || '<p class="muted">Ninguna todavía</p>'}
    ${i.questions.length ? '<div class="btnrow"><button class="btn ghost small" data-a="questionsClear">🗑 Borrar todas</button></div>' : ''}
    <h4>📈 Contadores</h4>
    <div class="statgrid"><div><b>${i.counters.likes.toLocaleString('es')}</b><span>me gusta (TikTok) · meta ${s.likesGoal}</span></div><div><b>${i.counters.follows}</b><span>nuevos seguidores · meta ${s.followsGoal}</span></div></div>
    <div class="btnrow" style="margin-top:8px"><button class="btn ghost small" data-a="countersReset">↺ Poner a cero</button></div>`;
  body.querySelectorAll('[data-a]').forEach((b) => b.onclick = () => act(b.dataset.a));
  body.querySelectorAll('[data-q]').forEach((b) => b.onclick = () => act(b.dataset.q, { id: b.dataset.id }));
  body.querySelectorAll('input[type=text], input[type=number], textarea').forEach((x) => x.style.cssText += ';background:var(--bg);border:1px solid var(--line);border-radius:8px;padding:7px 9px;color:var(--text)');
  body.querySelector('#pStart')?.addEventListener('click', () => act('pollStart', { question: body.querySelector('#pq').value, options: body.querySelector('#po').value.split('\n'), seconds: Number(body.querySelector('#ps').value) }));
  body.querySelector('#gStart')?.addEventListener('click', () => act('giveawayStart', { keyword: body.querySelector('#gk').value }));
  const adv = document.createElement('div');
  if (state.settings.advanced) {
    adv.innerHTML = '<h4>Ajustes</h4>';
    for (const f of [
      { k: 'interactive.pollCommand', t: 'text', label: 'Comando de voto' },
      { k: 'interactive.giveawayCommand', t: 'text', label: 'Palabra del sorteo por defecto' },
      { k: 'interactive.questionCommand', t: 'text', label: 'Comando de pregunta' },
      { k: 'interactive.questionAuto', t: 'switch', label: 'Detectar preguntas automáticamente (terminan en ?)' },
      { k: 'interactive.likesGoal', t: 'number', label: 'Meta de "me gusta"' },
      { k: 'interactive.followsGoal', t: 'number', label: 'Meta de seguidores' },
      { k: 'interactive.showWidgets', t: 'switch', label: 'Mostrar widgets en el directo' },
    ]) adv.appendChild(renderField(f));
  }
  body.appendChild(adv);
}

// ---------- Pestaña Alertas ----------
const ALERT_TYPES = [
  { k: 'gift', ic: '🎁', name: 'Regalos', where: 'TikTok', test: 'giftNormal', vars: '{user} {count} {gift} {diamonds}', extra: { key: 'min', label: 'Desde', unit: '💎', min: 1, max: 1000 } },
  { k: 'follow', ic: '❤️', name: 'Nuevos seguidores', where: 'TikTok, Kick', test: 'follow', vars: '{user}' },
  { k: 'like', ic: '💗', name: 'Me gusta (cada cierto número)', where: 'TikTok', test: 'like', vars: '{total}', extra: { key: 'every', label: 'Cada', unit: 'me gusta', min: 100, max: 100000 } },
  { k: 'share', ic: '↗️', name: 'Compartir el directo', where: 'TikTok', test: 'share', vars: '{user}' },
  { k: 'member', ic: '💎', name: 'Super Fans / miembros', where: 'TikTok, YouTube', test: 'member', vars: '{user}' },
  { k: 'first', ic: '👋', name: 'Bienvenida a quien escribe por primera vez', where: 'Todas', test: 'first', vars: '{user}' },
  { k: 'sub', ic: '⭐', name: 'Suscripciones', where: 'Twitch, Kick', test: 'sub', vars: '{user}' },
  { k: 'superchat', ic: '💰', name: 'Donaciones / Super Chat / bits', where: 'YouTube, Twitch, PayPal', test: 'superchat', vars: '{user} {amount} {message}' },
  { k: 'raid', ic: '🚀', name: 'Raids', where: 'Twitch, Kick', test: 'raid', vars: '{user}' },
];
function soundSelect(value) {
  const all = soundList ? [...soundList.builtin, ...soundList.custom] : ['ninguno', 'campana', 'ding', 'pop', 'moneda', 'fanfarria', 'burbuja', 'láser', 'caja registradora', 'aplausos'];
  return `<select class="snd">${all.map((x) => `<option value="${esc(x)}" ${x === value ? 'selected' : ''}>${esc(x[0].toUpperCase() + x.slice(1))}</option>`).join('')}</select>`;
}
async function renderAlerts(body) {
  if (!soundList) soundList = await (await fetch('/api/sounds')).json();
  const a = state.settings.alerts, s = state.settings.sounds;
  body.innerHTML = `
    <div class="field big"><div class="flabel">Alertas en el directo<small>Salen en OBS (horizontal y vertical) con su sonido.</small></div>
      <div class="ctrl"><label class="switch"><input type="checkbox" id="alOn" ${a.enabled ? 'checked' : ''}><span></span></label></div></div>
    <h4>Tamaño según el valor</h4>
    <div class="tiers">
      <div class="tier"><b>Pequeño</b><small>Aviso discreto que no tapa el juego</small><span class="muted">menos de ${a.tierMedium} 💎</span></div>
      <div class="tier mid"><b>Mediano</b><small>Alerta normal</small><label>desde <input type="number" id="tMed" min="1" value="${a.tierMedium}"> 💎</label></div>
      <div class="tier big"><b>Grande</b><small>Más grande, más tiempo y confeti 🎉</small><label>desde <input type="number" id="tBig" min="1" value="${a.tierBig}"> 💎</label></div>
    </div>
    <p class="muted small">💡 Por qué funciona: quien regala mucho se siente especial al verse en grande, y el resto ve que cualquier apoyo se agradece. Las donaciones en dinero se convierten a 💎 para compararlas.</p>
    <div class="btnrow"><button class="btn ghost small" data-t="gift">▶ Pequeño</button><button class="btn ghost small" data-t="giftNormal">▶ Mediano</button><button class="btn ghost small" data-t="giftBig">▶ Grande</button></div>
    <h4>Qué avisa y cómo</h4>
    <div id="alList">${ALERT_TYPES.map((t) => {
      const c = a.types[t.k] || {};
      return `<div class="altype ${c.on ? '' : 'off'}" data-k="${t.k}">
        <div class="alhead"><span class="alic">${t.ic}</span><div><b>${t.name}</b><small class="muted">${t.where}</small></div>
          <button class="btn ghost small" data-t="${t.test}">▶ Probar</button><label class="switch"><input type="checkbox" class="on" ${c.on ? 'checked' : ''}><span></span></label></div>
        <div class="albody">
          <label>Texto <input class="txt" value="${esc(c.text || '')}" spellcheck="false"><small class="muted">Puedes usar: ${t.vars}</small></label>
          <div class="alrow"><label>Sonido ${soundSelect(c.sound)}</label><button class="btn icon small play" title="Escuchar">🔊</button>
          ${t.extra ? `<label>${t.extra.label} <input type="number" class="ex" min="${t.extra.min}" max="${t.extra.max}" value="${esc(c[t.extra.key] ?? '')}"> ${t.extra.unit}</label>` : ''}</div>
        </div></div>`;
    }).join('')}</div>
    <details class="fold"><summary>Más opciones</summary>
      <div id="alMore"></div>
    </details>`;
  const more = body.querySelector('#alMore');
  for (const f of [
    { k: 'alerts.duration', t: 'range', label: 'Duración de las alertas', min: 2, max: 20, unit: ' s' },
    { k: 'alerts.miniSeconds', t: 'range', label: 'Duración de los avisos pequeños', min: 2, max: 12, unit: ' s' },
    { k: 'alerts.position', t: 'select', label: 'Posición en horizontal', options: [['auto', 'Automática (sin tapar cámara ni juego)'], ['top', 'Arriba en el centro'], ['center', 'Centro'], ['bottom', 'Abajo']], help: 'Automática: se coloca junto a la cámara y el chat según la escena.' },
    { k: 'alerts.vPos', t: 'select', label: 'Posición en vertical (TikTok)', options: [['chat', 'Abajo, sobre el chat'], ['juego', 'En medio, sobre el juego']], help: 'En vertical nunca tapan tu cámara.' },
    { k: 'alerts.confetti', t: 'switch', label: 'Confeti en las alertas grandes' },
    { k: 'alerts.color1', t: 'color', label: 'Color 1' },
    { k: 'alerts.color2', t: 'color', label: 'Color 2' },
    { k: 'donations.bigSound', t: 'sound', label: 'Sonido de las alertas grandes' },
    { k: 'sounds.output', t: 'select', label: 'Dónde suenan', options: [['obs', 'En el directo'], ['panel', 'Solo en este panel'], ['both', 'En los dos']] },
    { k: 'sounds.volume', t: 'range', label: 'Volumen', min: 0, max: 100, unit: '%' },
    { k: 'sounds.newMessage', t: 'sound', label: 'Sonido en cada mensaje del chat' },
    { k: 'sounds.mention', t: 'sound', label: 'Sonido cuando te mencionan' },
    { t: 'buttons', buttons: [['📁 Añadir mis sonidos (.mp3)', () => api('/api/open-folder/sonidos')]] },
  ]) more.appendChild(renderField(f));
  body.querySelector('#alOn').onchange = (e) => saveSetting('alerts.enabled', e.target.checked);
  body.querySelector('#tMed').onchange = (e) => saveSetting('alerts.tierMedium', Math.max(1, Number(e.target.value) || 1));
  body.querySelector('#tBig').onchange = (e) => saveSetting('alerts.tierBig', Math.max(1, Number(e.target.value) || 1));
  body.querySelectorAll('[data-t]').forEach((b) => b.onclick = () => api('/api/alert-test', { type: b.dataset.t }));
  body.querySelectorAll('.altype').forEach((el) => {
    const k = el.dataset.k, t = ALERT_TYPES.find((x) => x.k === k);
    el.querySelector('.on').onchange = (e) => { saveSetting(`alerts.types.${k}.on`, e.target.checked); el.classList.toggle('off', !e.target.checked); };
    el.querySelector('.txt').oninput = (e) => saveSetting(`alerts.types.${k}.text`, e.target.value);
    el.querySelector('.snd').onchange = (e) => { saveSetting(`alerts.types.${k}.sound`, e.target.value); Sounds.unlock(); Sounds.play(e.target.value, state.settings.sounds.volume); };
    el.querySelector('.play').onclick = () => { Sounds.unlock(); Sounds.play(el.querySelector('.snd').value, state.settings.sounds.volume); };
    const ex = el.querySelector('.ex'); if (ex) ex.onchange = () => saveSetting(`alerts.types.${k}.${t.extra.key}`, Math.max(t.extra.min, Number(ex.value) || t.extra.min));
  });
}

// ---------- Pestaña Metas ----------
const GOAL_TEMPLATES = [
  { type: 'likes', target: 500, reward: 'Sorteo entre el chat', auto: 'x2' },
  { type: 'follows', target: 20, reward: 'Partida con seguidores', auto: 'plus' },
  { type: 'gift', gift: 'Rosa', target: 30, reward: 'Leo vuestros mensajes en voz alta', auto: 'plus' },
  { type: 'diamonds', target: 1000, reward: 'Reto que elija el chat', auto: 'x2' },
  { type: 'shares', target: 10, reward: 'Saludo a cada uno', auto: 'plus' },
  { type: 'members', target: 5, reward: 'Directo extra esta semana', auto: 'plus' },
];
const AUTO_TXT = { x2: 'Doblarla (se pone más difícil)', plus: 'Repetirla (misma cantidad otra vez)', none: 'Terminar' };
let goalsDraft = null;
function saveGoals() {
  clearTimeout(saveGoals.t);
  saveGoals.t = setTimeout(() => api('/api/goals/save', { list: goalsDraft }), 400);
}
function renderGoals(body) {
  const types = state.goalTypes || {};
  goalsDraft = structuredClone(state.settings.goals.list || []);
  const live = Object.fromEntries((state.goals || []).map((g) => [g.id, g]));
  const fmt = (n, t) => t === 'money' ? money(n, state.settings.donations.currency) : Math.round(n).toLocaleString('es');
  body.innerHTML = `
    <div class="callout">🎯 <b>Metas del directo:</b> en vez de dinero, cuentan cosas que tu público puede hacer (me gusta, seguir, regalar, compartir…). En el directo se ve <b>cuánto falta</b>, la <b>recompensa</b> y <b>quién acaba de aportar</b>. Al cumplirla sale confeti y empieza la siguiente.</div>
    <div class="goallist">${goalsDraft.map((g, i) => {
      const L = live[g.id], t = types[g.type] || {};
      return `<div class="goalcard ${g.on === false ? 'off' : ''}" data-i="${i}">
        <div class="gchead"><span class="alic">${t.icon || '🎯'}</span>
          <select class="gtype">${Object.entries(types).map(([k, v]) => `<option value="${k}" ${k === g.type ? 'selected' : ''}>${v.icon} ${v.label}</option>`).join('')}</select>
          <label class="switch" title="Activa"><input type="checkbox" class="gon" ${g.on !== false ? 'checked' : ''}><span></span></label>
          <button class="btn icon small gdel" title="Quitar meta">🗑</button></div>
        ${L ? `<div class="gprog"><div class="goalbar"><i style="width:${L.pct}%"></i></div><small>${fmt(L.value, g.type)} / ${fmt(L.target, g.type)}${L.done ? ` · cumplida ${L.done} ${L.done === 1 ? 'vez' : 'veces'}` : ''} · faltan ${fmt(L.left, g.type)}</small>
          <span class="gbtns"><button class="btn ghost small gplus" title="Sumar a mano">+1</button><button class="btn ghost small greset" title="Empezar de cero">↺</button></span></div>` : ''}
        <div class="gfields">
          ${g.type === 'gift' ? `<label>Nombre del regalo <input class="ggift" value="${esc(g.gift || '')}" placeholder="Rosa, León, Perfume…"></label>` : ''}
          <label>Meta <input type="number" class="gtarget" min="1" value="${g.target}"> ${esc(g.type === 'gift' ? (g.gift || 'regalos') : t.unit || '')}</label>
          <label class="wide">🎁 Recompensa <input class="greward" value="${esc(g.reward || '')}" placeholder="¿Qué pasa si llegáis? Ej: sorteo, reto, partida…"></label>
          <label>Al cumplirla <select class="gauto">${Object.entries(AUTO_TXT).map(([k, v]) => `<option value="${k}" ${k === (g.auto || 'x2') ? 'selected' : ''}>${v}</option>`).join('')}</select></label>
        </div></div>`;
    }).join('') || '<p class="muted">No tienes metas. Añade una de las plantillas de abajo.</p>'}</div>
    <h4>➕ Añadir meta</h4>
    <div class="tiles">${GOAL_TEMPLATES.map((t, i) => `<button class="tile" data-tpl="${i}" style="--pc:#ec4899"><span style="font-size:28px">${types[t.type]?.icon || '🎯'}</span><b>${t.target.toLocaleString('es')} ${t.type === 'gift' ? t.gift + 's' : (types[t.type]?.unit || '')}</b><small>${esc(t.reward)}</small></button>`).join('')}</div>
    <h4>En pantalla</h4><div id="gMore"></div>
    <p class="muted small">💡 Consejos: empieza con metas fáciles de cumplir pronto (la primera "victoria" engancha), di la recompensa en voz alta de vez en cuando y agradece por su nombre a quien aporta. Con "Doblarla" siempre hay un siguiente reto.</p>`;
  const more = body.querySelector('#gMore');
  for (const f of [
    { k: 'goals.show', t: 'switch', label: 'Mostrar las metas en el directo' },
    { k: 'goals.maxShown', t: 'range', label: 'Metas a la vez en pantalla', min: 1, max: 3 },
    { k: 'goals.showContributor', t: 'switch', label: 'Dar las gracias a quien acaba de aportar' },
    { k: 'goals.celebrate', t: 'switch', label: 'Celebrar con confeti y fanfarria al cumplirla' },
  ]) more.appendChild(renderField(f));
  body.querySelectorAll('.goalcard').forEach((el) => {
    const i = Number(el.dataset.i), g = goalsDraft[i];
    const upd = (k, v, rerender) => { g[k] = v; saveGoals(); if (rerender) setTimeout(() => renderGoals(body), 450); };
    el.querySelector('.gtype').onchange = (e) => upd('type', e.target.value, true);
    el.querySelector('.gon').onchange = (e) => { upd('on', e.target.checked); el.classList.toggle('off', !e.target.checked); };
    el.querySelector('.gtarget').onchange = (e) => upd('target', Math.max(1, Number(e.target.value) || 1));
    el.querySelector('.greward').oninput = (e) => upd('reward', e.target.value);
    el.querySelector('.gauto').onchange = (e) => upd('auto', e.target.value);
    el.querySelector('.ggift')?.addEventListener('input', (e) => upd('gift', e.target.value));
    el.querySelector('.gdel').onclick = () => { if (confirm('¿Quitar esta meta?')) { goalsDraft.splice(i, 1); saveGoals(); setTimeout(() => renderGoals(body), 450); } };
    el.querySelector('.gplus')?.addEventListener('click', () => api('/api/goals/adjust', { id: g.id, delta: 1 }));
    el.querySelector('.greset')?.addEventListener('click', () => confirm('¿Empezar esta meta de cero?') && api('/api/goals/reset', { id: g.id }));
  });
  body.querySelectorAll('[data-tpl]').forEach((b) => b.onclick = () => {
    const t = GOAL_TEMPLATES[b.dataset.tpl];
    goalsDraft.push({ ...t, id: `g-${Date.now().toString(36)}`, on: true });
    saveGoals(); toast('✓ Meta añadida'); setTimeout(() => renderGoals(body), 450);
  });
}

// ---------- Pestaña Dispositivos ----------
async function renderDevices(body) {
  if (!state.obs.connected) { body.innerHTML = '<div class="callout">Abre OBS para elegir micrófono, cámara y pantalla.</div><button class="btn primary" onclick="api(\'/api/obs/open\')">Abrir OBS</button>'; return; }
  body.innerHTML = '<p class="muted">Buscando dispositivos…</p>';
  const list = await (await fetch('/api/devices')).json();
  if (!Array.isArray(list)) { body.innerHTML = `<p class="muted">${esc(list.error || 'Error')}</p>`; return; }
  body.innerHTML = '<div class="callout">Los cambios se aplican al momento en OBS. Si conectas un micro o una cámara nuevos, pulsa <b>Actualizar</b>.</div>';
  for (const d of list) {
    const c = document.createElement('div'); c.className = 'ctrl';
    const virtual = (n) => /steam streaming|virtual/i.test(n) ? ' (virtual)' : '';
    c.innerHTML = d.options.length
      ? `<select>${d.prop !== 'monitor_id' && d.prop !== 'video_device_id' ? '' : '<option value="">— elige —</option>'}${d.options.map((o) => `<option value="${esc(o.value)}" ${o.value === d.value ? 'selected' : ''}>${esc(o.name + virtual(o.name))}</option>`).join('')}</select>`
      : `<span class="muted">${d.prop === 'video_device_id' ? 'No hay ninguna cámara conectada' : 'No se encontró ninguno'}</span>`;
    const sel = c.querySelector('select');
    if (sel) sel.onchange = async () => { const r = await api('/api/devices', { input: d.input, value: sel.value }); if (r?.ok) toast(`✓ ${d.label} cambiado`); };
    const warn = d.prop === 'device_id' && d.input === 'Micrófono' && (d.value === 'default' || /steam/i.test(d.options.find((o) => o.value === d.value)?.name || '')) && d.options.every((o) => o.value === 'default' || /steam/i.test(o.name))
      ? 'Solo se detecta el micrófono virtual de Steam: conecta tu micrófono real y pulsa Actualizar.' : '';
    body.appendChild(row(d.label, c, warn));
  }
  const b = document.createElement('div'); b.className = 'btnrow'; b.style.marginTop = '14px';
  b.innerHTML = '<button class="btn ghost">↻ Actualizar</button>';
  b.querySelector('button').onclick = () => renderDevices(body);
  body.appendChild(b);
}

// ---------- Pestaña Estadísticas ----------
function renderStats(body) {
  const s = state.stats; if (!s) return;
  const mins = Math.max(1, Math.round((Date.now() - s.since) / 60000));
  body.innerHTML = `
    <div class="statgrid">
      <div><b>${s.perMinute}</b><span>mensajes / minuto</span></div>
      <div><b>${s.uniqueUsers}</b><span>personas distintas</span></div>
      <div><b>${s.events}</b><span>eventos (regalos, subs…)</span></div>
      <div><b>${mins}</b><span>minutos contando</span></div>
    </div>
    <h4>Por plataforma</h4>
    ${P4.map(([p, l]) => `<div class="bar" style="--pc:${PLATFORM_INFO[p].color}"><span>${PLATFORM_ICONS[p]} ${l}</span><b>${s.platforms[p].messages}</b><small>${s.platforms[p].viewers != null ? '👁 ' + s.platforms[p].viewers : ''}</small></div>`).join('')}
    <h4>Quién más escribe</h4>
    <ol class="top">${s.top.map((u) => `<li><span style="color:${PLATFORM_INFO[u.platform].color}">${PLATFORM_ICONS[u.platform]}</span>${esc(u.user)}<b>${u.count}</b></li>`).join('') || '<p class="muted">Aún nadie</p>'}</ol>
    <div class="btnrow"><button class="btn ghost" id="resetStats">↺ Reiniciar estadísticas</button></div>`;
  body.querySelector('#resetStats').onclick = () => api('/api/stats/reset');
}

function renderHelp(body) {
  body.innerHTML = `
    <h4>Para empezar un directo</h4>
    <ol class="help">
      <li>Abre <b>INICIAR-DIRECTO</b> (abre OBS y este panel).</li>
      <li>Pon tu canal en cada plataforma de la izquierda (solo la primera vez).</li>
      <li>Pulsa <b>▶ Empezar directo</b> arriba: empieza a la vez en todas las plataformas con clave.</li>
      <li>Para terminar, pulsa <b>■ Terminar directo</b>.</li>
    </ol>
    <h4>📱 Jugar con el móvil Android (RedMagic, etc.)</h4>
    <ol class="help">
      <li>En el móvil: <b>Ajustes → Acerca del teléfono</b> → toca 7 veces <b>Número de compilación</b> (se activan las "Opciones de desarrollador").</li>
      <li><b>Ajustes → Sistema → Opciones de desarrollador</b> → activa <b>Depuración USB</b>.</li>
      <li>Conecta el móvil al PC con el cable USB. Si sale <i>"¿Permitir depuración USB?"</i>, marca <b>Permitir siempre</b> y acepta.</li>
      <li>En el panel (columna izquierda) pulsa <b>📱 Mostrar pantalla</b>. Sale en las escenas <b>Móvil horizontal / Móvil vertical</b> y <b>Vertical: móvil…</b> de TikTok, con el sonido del juego.</li>
      <li>Usa la escena según cómo juegues: horizontal (Free Fire, CoD, PUBG…) o vertical.</li>
    </ol>
    <h4>🍎 iPhone / iPad</h4>
    <ul class="help">
      <li><b>Por cable (lo más estable):</b> adaptador oficial de Apple a HDMI + capturadora USB (tipo Elgato o una genérica). En OBS añade "Dispositivo de captura de vídeo" en las escenas de móvil.</li>
      <li><b>Sin cable (AirPlay):</b> una app receptora de AirPlay en el PC (LonelyScreen, AirServer o 5KPlayer). Duplica la pantalla y en OBS cambia la fuente "Pantalla del móvil" para capturar esa ventana.</li>
    </ul>
    <h4>Trucos</h4>
    <ul class="help">
      <li><b>Haz clic en un mensaje</b> y saldrá destacado en el directo. Otro clic lo quita.</li>
      <li>Si el chat va rápido, haz scroll hacia arriba: se pausa hasta que vuelvas abajo.</li>
      <li>⏭ salta el mensaje que se está leyendo en voz alta.</li>
      <li>Este panel también está dentro de OBS (menú <i>Docks → Chat en vivo</i>).</li>
      <li>Atajos: <kbd>Ctrl</kbd>+<kbd>F</kbd> buscar · <kbd>Ctrl</kbd>+<kbd>M</kbd> micro · <kbd>Ctrl</kbd>+<kbd>T</kbd> voz on/off · <kbd>Ctrl</kbd>+<kbd>Espacio</kbd> saltar voz · <kbd>Esc</kbd> cerrar ajustes.</li>
    </ul>
    <h4>Si algo no va</h4>
    <ul class="help">
      <li><b>YouTube o TikTok en rojo:</b> solo conectan cuando ya estás en directo. Se reintentan solos cada 45 segundos.</li>
      <li><b>Perdidos &gt; 1%:</b> tu internet no da para tantas plataformas. Baja el bitrate en OBS (Ajustes → Salida) o quita una plataforma.</li>
      <li><b>No se oye la voz en el directo:</b> comprueba que "Voz y sonidos del chat" no está silenciada en el mezclador de OBS.</li>
    </ul>`;
}
