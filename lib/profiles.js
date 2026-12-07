// Perfiles de canal: cada uno guarda sus cuentas, su marca (logo, redes, textos, colores),
// las plataformas visibles y sus claves de emisión. Ej.: Gaming, Personal, Viajes, Programación.
import fs from 'node:fs';
import path from 'node:path';

const slug = (s) => String(s).normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'perfil';

export function createProfiles({ dir, settings, save, targetsFile }) {
  fs.mkdirSync(dir, { recursive: true });
  const file = (name) => path.join(dir, `${slug(name)}.json`);
  const readJson = (p, fb) => { try { return JSON.parse(fs.readFileSync(p, 'utf8').replace(/^﻿/, '')); } catch { return fb; } };

  function list() {
    return fs.readdirSync(dir).filter((f) => f.endsWith('.json'))
      .map((f) => readJson(path.join(dir, f), null)).filter(Boolean)
      .map((p) => ({ name: p.name, accounts: (p.accounts || []).length, tiktok: (p.accounts || []).find((a) => a.platform === 'tiktok')?.channel || p.channels?.tiktok || '', logo: p.branding?.icon || p.branding?.logo || '' }))
      .sort((a, b) => a.name.localeCompare(b.name, 'es'));
  }
  // lo que pertenece a cada perfil
  function snapshot(name) {
    return {
      name,
      channels: structuredClone(settings.channels),
      accounts: structuredClone(settings.accounts || []),
      branding: structuredClone(settings.branding),
      platformsShown: structuredClone(settings.ui.platformsShown),
      targets: readJson(targetsFile, { targets: {} }),
    };
  }
  function saveCurrent() {
    if (!settings.activeProfile) return;
    fs.writeFileSync(file(settings.activeProfile), JSON.stringify(snapshot(settings.activeProfile), null, 2));
  }
  function create(name, { copyBrand = true } = {}) {
    name = String(name || '').trim();
    if (!name) throw new Error('Escribe un nombre para el perfil');
    if (fs.existsSync(file(name))) throw new Error('Ya existe un perfil con ese nombre');
    const p = snapshot(name);
    // un perfil nuevo empieza sin cuentas ni claves (cada canal tiene las suyas)
    p.channels = Object.fromEntries(Object.keys(p.channels).map((k) => [k, /Key$|Token$/.test(k) ? p.channels[k] : '']));
    p.accounts = [];
    p.targets = { targets: {} };
    if (!copyBrand) { p.branding.logo = ''; p.branding.icon = ''; p.branding.socials = ''; p.branding.tagline = ''; }
    fs.writeFileSync(file(name), JSON.stringify(p, null, 2));
    return p;
  }
  // devuelve true si las claves de emisión cambian (hay que aplicarlas en OBS)
  function load(name) {
    const p = readJson(file(name), null);
    if (!p) throw new Error('Ese perfil no existe');
    saveCurrent();
    Object.assign(settings.channels, p.channels || {});
    // perfiles antiguos (una cuenta por red) se convierten en lista de cuentas
    settings.accounts = p.accounts || ['twitch', 'youtube', 'kick', 'tiktok', 'facebook', 'rumble']
      .filter((k) => p.channels?.[k]).map((k) => ({ id: `${k}-${Date.now().toString(36)}`, platform: k, channel: p.channels[k], enabled: true }));
    Object.assign(settings.branding, p.branding || {});
    if (p.platformsShown) settings.ui.platformsShown = p.platformsShown;
    settings.activeProfile = p.name;
    save();
    const before = JSON.stringify(readJson(targetsFile, { targets: {} }));
    const after = JSON.stringify(p.targets || { targets: {} });
    if (before !== after) fs.writeFileSync(targetsFile, JSON.stringify(p.targets || { targets: {} }, null, 2));
    return before !== after;
  }
  function remove(name) {
    if (name === settings.activeProfile) throw new Error('No puedes borrar el perfil que estás usando');
    try { fs.unlinkSync(file(name)); } catch {}
  }
  function rename(oldName, newName) {
    newName = String(newName || '').trim(); if (!newName) throw new Error('Escribe un nombre');
    const p = readJson(file(oldName), null); if (!p) throw new Error('Ese perfil no existe');
    if (slug(oldName) !== slug(newName) && fs.existsSync(file(newName))) throw new Error('Ya existe un perfil con ese nombre');
    p.name = newName; fs.unlinkSync(file(oldName)); fs.writeFileSync(file(newName), JSON.stringify(p, null, 2));
    if (settings.activeProfile === oldName) { settings.activeProfile = newName; save(); }
  }
  // la primera vez: el ajuste actual se convierte en el perfil "Principal"
  if (!settings.activeProfile) { settings.activeProfile = 'Principal'; save(); }
  if (!fs.existsSync(file(settings.activeProfile))) saveCurrent();

  return { list, create, load, remove, rename, saveCurrent, slug };
}
