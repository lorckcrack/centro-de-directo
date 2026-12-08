// Reparador del lienzo vertical (Aitum Vertical + OBS 33).
// Problema: si un elemento del lienzo vertical se añade editando el archivo de escenas (y no desde OBS),
// OBS 33 lo guarda con tamaño de referencia 0; al abrirlo, la escala sale "infinita" y el vertical se ve negro.
// Solución: mientras OBS funciona bien se guarda la posición de cada elemento (vertical-layout.json);
// al conectar, si hay escalas rotas, se restauran solas.
import fs from 'node:fs';

const BOUNDS = { 0: 'OBS_BOUNDS_NONE', 2: 'OBS_BOUNDS_SCALE_INNER', 3: 'OBS_BOUNDS_SCALE_OUTER' };
// Diseño por defecto (el que creó el Centro de Directo), por si no hay nada guardado
const T = (x, y, o = {}) => ({ positionX: x, positionY: y, scaleX: o.s ?? 1, scaleY: o.s ?? 1, rotation: 0, alignment: 5,
  boundsType: BOUNDS[o.bt || 0], boundsWidth: o.bw || 1, boundsHeight: o.bh || 1, boundsAlignment: 0,
  cropLeft: o.c?.[0] || 0, cropTop: o.c?.[1] || 0, cropRight: o.c?.[2] || 0, cropBottom: o.c?.[3] || 0 });
const common = { 'Voz y sonidos del chat': T(0, 0, { s: 0.01 }), 'Alertas vertical': T(0, 0), 'Widgets vertical': T(0, 0), 'Fondo animado vertical': T(0, 0) };
export const DEFAULT_LAYOUT = {
  // cámara arriba (0-480) · franja de metas (490-640) · juego 4:3 del iPad (650-1460) · chat abajo (1470+)
  'Vertical: móvil horizontal': { ...common,
    'Cámara': T(0, 0, { bt: 3, bw: 1080, bh: 480, c: [0, 60, 0, 167] }), 'Pantalla del móvil': T(0, 650, { bt: 2, bw: 1080, bh: 810 }),
    'Capturadora (iPad)': T(0, 650, { bt: 2, bw: 1080, bh: 810, c: [312, 54, 312, 54] }), 'Chat vertical': T(0, 1470), 'Marca de agua': T(24, 664, { bt: 2, bw: 70, bh: 70 }) },
  'Vertical: móvil vertical': { ...common,
    'Pantalla del móvil': T(0, 0, { bt: 2, bw: 1080, bh: 1920 }), 'Capturadora (iPad)': T(0, 0, { bt: 2, bw: 1080, bh: 1920 }),
    'Cámara': T(760, 60, { bt: 3, bw: 280, bh: 280 }), 'Chat vertical': T(0, 1440), 'Marca de agua': T(30, 600, { bt: 2, bw: 80, bh: 80 }) },
  'Vertical: empezamos': { ...common, 'Pantalla de inicio vertical': T(0, 0) },
  'Vertical: pausa': { ...common, 'Pantalla de pausa vertical': T(0, 0) },
};

const broken = (t) => !Number.isFinite(t.scaleX) || !Number.isFinite(t.scaleY) || t.scaleX === 0 || t.scaleY === 0;
const pick = (t) => ({ positionX: t.positionX, positionY: t.positionY, scaleX: t.scaleX, scaleY: t.scaleY, rotation: t.rotation, alignment: t.alignment,
  boundsType: t.boundsType, boundsWidth: Math.max(1, t.boundsWidth), boundsHeight: Math.max(1, t.boundsHeight), boundsAlignment: t.boundsAlignment,
  cropLeft: t.cropLeft, cropTop: t.cropTop, cropRight: t.cropRight, cropBottom: t.cropBottom });

export function createVerticalFix({ obs, file, log = console.log }) {
  const read = () => { try { return JSON.parse(fs.readFileSync(file, 'utf8')); } catch { return {}; } };
  let saved = read();
  async function canvasUuid() {
    try { return (await obs.call('GetCanvasList')).canvases.find((c) => !c.canvasFlags?.MAIN)?.canvasUuid || null; } catch { return null; }
  }
  async function verticalScenes(uuid) {
    try { return (await obs.call('GetSceneList', { canvasUuid: uuid })).scenes.map((s) => s.sceneName); }
    catch { return Object.keys(DEFAULT_LAYOUT); }
  }
  // Repara en vivo: los elementos rotos no se pueden corregir (OBS vuelve a dividir entre 0),
  // así que se quitan y se vuelven a crear en el mismo orden con su posición buena.
  async function repair() {
    const uuid = await canvasUuid(); if (!uuid) return 0;
    let fixed = 0;
    for (const sceneName of await verticalScenes(uuid)) {
      let items; try { items = (await obs.call('GetSceneItemList', { sceneName, canvasUuid: uuid })).sceneItems; } catch { continue; }
      for (const it of items.sort((a, b) => a.sceneItemIndex - b.sceneItemIndex)) {
        if (!broken(it.sceneItemTransform)) continue;
        const t = saved[sceneName]?.[it.sourceName] || DEFAULT_LAYOUT[sceneName]?.[it.sourceName] || T(0, 0);
        // seguro: primero se crea el nuevo (por su identificador, el nombre solo vale en el lienzo principal),
        // se coloca en el mismo sitio y capa, y SOLO entonces se quita el roto
        let newId = null;
        try {
          newId = (await obs.call('CreateSceneItem', { sceneName, canvasUuid: uuid, sourceUuid: it.sourceUuid, sceneItemEnabled: it.sceneItemEnabled })).sceneItemId;
          await obs.call('SetSceneItemTransform', { sceneName, canvasUuid: uuid, sceneItemId: newId, sceneItemTransform: t });
          if (it.sceneItemLocked) await obs.call('SetSceneItemLocked', { sceneName, canvasUuid: uuid, sceneItemId: newId, sceneItemLocked: true });
          await obs.call('RemoveSceneItem', { sceneName, canvasUuid: uuid, sceneItemId: it.sceneItemId });
          await obs.call('SetSceneItemIndex', { sceneName, canvasUuid: uuid, sceneItemId: newId, sceneItemIndex: it.sceneItemIndex });
          fixed++;
        } catch (e) {
          log('[vertical] no se pudo reparar', sceneName, it.sourceName, e.message);
          if (newId != null) { try { await obs.call('RemoveSceneItem', { sceneName, canvasUuid: uuid, sceneItemId: newId }); } catch {} }
        }
      }
    }
    if (fixed) log(`[vertical] reparados ${fixed} elementos del lienzo vertical`);
    return fixed;
  }
  // guarda la posición actual de todo lo vertical (solo si está sano), para respetar tus cambios
  async function snapshot() {
    const uuid = await canvasUuid(); if (!uuid) return;
    const next = {};
    for (const sceneName of await verticalScenes(uuid)) {
      let items; try { items = (await obs.call('GetSceneItemList', { sceneName, canvasUuid: uuid })).sceneItems; } catch { return; }
      if (items.some((it) => broken(it.sceneItemTransform))) return; // estado roto: no se guarda
      next[sceneName] = Object.fromEntries(items.map((it) => [it.sourceName, pick(it.sceneItemTransform)]));
    }
    if (JSON.stringify(next) !== JSON.stringify(saved)) { saved = next; try { fs.writeFileSync(file, JSON.stringify(saved, null, 1)); } catch {} }
  }
  return { repair, snapshot };
}
