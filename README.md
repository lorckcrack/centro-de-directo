# 💬 Centro de Directo

**Todos los chats de tus directos en una sola ventana, leídos en voz alta y con alertas, donaciones, encuestas y sorteos. Gratis y de código abierto.**

Si haces directo en varias plataformas a la vez, ya no tienes que tener cinco pestañas abiertas: el Centro de Directo junta el chat de **Twitch, YouTube, Kick, TikTok, Facebook y Rumble**, te lo lee con voces naturales, pone las alertas en tu directo y controla OBS con un solo botón.

> Funciona en tu propio PC (Windows). No necesitas crear cuentas en ningún sitio ni pagar nada.

---

## ✨ Qué hace

| | |
|---|---|
| 💬 **Chat unificado** | Twitch, YouTube, Kick, TikTok, Facebook y Rumble juntos, con **varias cuentas por red** (por ejemplo, dos TikTok en el mismo directo). Cada mensaje lleva el **logo de su red social**, la foto, las insignias y la hora. |
| 🔊 **Voz del chat** | Lee los mensajes en voz alta con más de 300 voces naturales (45 en español). Puedes cambiar la voz, la velocidad, el tono y la **pausa entre comentarios**. |
| 🧹 **Anti-spam inteligente** | Tiempo mínimo entre mensajes de una misma persona, máximo de mensajes por minuto, mensajes repetidos, MAYÚSCULAS, exceso de emojis, enlaces (solo para mods o webs permitidas) y letras raras 𝓪𝓼í (las convierte a normales o las bloquea). |
| 💰 **Donaciones** | Cuenta los Super Chats, bits, regalos de TikTok (diamantes), Kicks, Rants de Rumble y las donaciones por PayPal o tarjeta (vía Streamlabs o StreamElements). Muestra el **top de donadores**, una **barra de meta** y avisos especiales para las donaciones grandes. |
| 🎮 **Interactivo** | **Encuestas** (el chat vota escribiendo un número), **sorteos** (participan escribiendo una palabra; elige el ganador con una ruleta animada), **cola de preguntas** (se muestran en pantalla con un clic) y metas de "me gusta" y seguidores. |
| 🔔 **Alertas** | Avisos animados de follows, subs, regalos, donaciones y raids, con sonido. |
| 🖥️ **Overlays para OBS** | Chat en pantalla (horizontal y vertical), alertas, widgets y voz. Todo se personaliza con vista previa en vivo. |
| 🎬 **Control de OBS** | Botón **▶ Empezar directo** que arranca a la vez todas tus emisiones, incluido el multistream horizontal + vertical con los plugins Aitum. Además: escenas, micro, grabación, estado de la conexión y elección de micrófono, cámara y pantalla. |
| 📱 **Juegos de móvil** | Con un botón muestra la pantalla de tu Android en OBS por USB (con [scrcpy](https://github.com/Genymobile/scrcpy)), con sonido y casi sin retraso. Incluye escenas para juegos en horizontal y en vertical. |
| ✨ **Pantallas con tu marca** | "Empezamos en breve" (con cuenta atrás), "Volvemos enseguida" y "Fin del directo", animadas, con tu nombre, tus redes y el chat en vivo (`/pantalla?tipo=inicio`, `pausa` o `fin`; añade `&v=1` para vertical). |
| 👤 **Perfiles de canal** | Si tienes varios canales (gaming, personal, viajes…), cada perfil guarda sus cuentas, logo, redes y claves de emisión. Cambias de uno a otro con un clic y OBS se ajusta solo. |
| 🎨 **Personalizable** | 5 temas, colores, tamaños, sonidos propios (.mp3), modo fácil y **modo avanzado** con todas las opciones. |

---

## 🚀 Cómo se instala (5 minutos)

1. Instala **[Node.js](https://nodejs.org)** (versión LTS, botón verde) si no lo tienes.
2. Descarga este proyecto: botón verde **Code → Download ZIP**, y descomprímelo.
3. Haz doble clic en **`Iniciar.vbs`**. Se abre el panel como una aplicación, sin ventanas de consola. La primera vez instala lo necesario (tarda un minuto).
   - Truco: clic derecho en `Iniciar.vbs` → *Enviar a → Escritorio (crear acceso directo)*, y cámbiale el icono por `public/icono.ico`.
   - Si algo falla, abre `Iniciar.bat`: hace lo mismo pero enseña la consola con los mensajes de error.
   - Si no usas el panel ni OBS durante 2 minutos, el lector se cierra solo.
4. En la columna de la izquierda escribe el nombre de tu canal en cada plataforma y pulsa **Conectar**. ¡Listo!

### Añadirlo a OBS

- Abre OBS → **Herramientas → Configuración de WebSocket** → marca **Habilitar servidor WebSocket**.
  Si OBS está instalado normalmente (no portable), pon su carpeta en el panel → ⚙️ → 🔌 Plataformas → *Carpeta de OBS* (modo avanzado).
- En el panel: ⚙️ Ajustes → 🔌 Plataformas → **➕ Añadir chat, alertas, voz y widgets a mis escenas de OBS**. Lo coloca todo automáticamente.
- O añádelo a mano como *Fuente de navegador*:

| Fuente | Dirección | Tamaño |
|---|---|---|
| Chat | `http://localhost:4747/overlay` | 420 × 640 |
| Chat vertical | `http://localhost:4747/overlay?v=1` | 1080 × 440 |
| Alertas | `http://localhost:4747/alerts` | 1920 × 1080 |
| Widgets (metas, encuestas, sorteos, preguntas) | `http://localhost:4747/widgets` | 1920 × 1080 |
| Voz y sonidos | `http://localhost:4747/audio` | 64 × 64 (marca "Controlar audio mediante OBS") |

### Emitir en horizontal y vertical a la vez (opcional)

Instala en OBS los plugins gratuitos **[Aitum Vertical](https://github.com/Aitum/obs-vertical-canvas)** y **[Aitum Multistream](https://github.com/Aitum/obs-aitum-multistream)**. Luego, en el panel → ⚙️ → 🔑 **Emisión**, pega la clave de cada plataforma: el Centro de Directo las coloca en OBS y el botón **▶ Empezar directo** las arranca todas juntas.

Plataformas de emisión incluidas:
- **Horizontal:** Twitch, YouTube, Kick, Facebook, Rumble, Trovo, X, LinkedIn y cualquier RTMP.
- **Vertical:** TikTok, YouTube, Instagram, Kick y cualquier RTMP.

---

## ❓ Preguntas frecuentes

**¿Necesito darle mi contraseña?**
No. Los chats se leen como lo haría un espectador, solo con el nombre de tu canal. Para Facebook hace falta un token de tu página. Para donaciones por PayPal, el token de Streamlabs o StreamElements. Todo se guarda solo en tu PC.

**¿Puede escribir o banear en el chat?**
No. Es de solo lectura a propósito: no puede hacer nada en tus cuentas. El anti-spam solo oculta mensajes en tu directo.

**YouTube o TikTok aparecen en amarillo.**
Solo se conectan cuando ya estás en directo. Se reintentan solos.

**El chat de TikTok se desconecta mucho.**
TikTok limita las conexiones. Consigue una clave gratis en [eulerstream.com](https://www.eulerstream.com) y ponla en ⚙️ → 🔌 Plataformas.

**¿Otras apps pueden mandarle mensajes?**
Sí, con un webhook. Envía `POST http://localhost:4747/api/inject` con `{"user":"Nombre","text":"Hola","amount":5,"message":"gracias"}`. Sirve con Streamer.bot, bots, etc.

---

## 🛠️ Para desarrolladores

- **Tecnologías:** Node.js 20+, Express y WebSocket. Sin compilación: el front es HTML, CSS y JS puro.
- **Estructura:**
  - `server.js`: servidor y API.
  - `lib/`: conectores de chat, voz (Edge TTS), anti-spam, interactivo, donaciones y OBS (obs-websocket 5).
  - `public/`: panel y overlays.
- **Datos privados:** se guardan en `settings.json` y `destinos.json`, que están en `.gitignore`.
- **Librerías principales:** [tmi.js](https://github.com/tmijs/tmi.js), [youtubei.js](https://github.com/LuanRT/YouTube.js), [tiktok-live-connector](https://github.com/zerodytrash/TikTok-Live-Connector), [obs-websocket-js](https://github.com/obs-websocket-community-projects/obs-websocket-js) y [msedge-tts](https://github.com/Migushthe2nd/MsEdgeTTS).

Los aportes son bienvenidos: abre un *issue* o un *pull request*.

## 📄 Licencia

[MIT](LICENSE): úsalo, cámbialo y compártelo libremente.

*Proyecto independiente, sin relación con Twitch, YouTube, Kick, TikTok, Meta, Rumble ni OBS. Las marcas pertenecen a sus dueños.*
