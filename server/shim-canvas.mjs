// Node-only (bake): the shim plus a real canvas, so the world build reads the same pixels it does in a browser
import './shim.mjs';
import { createCanvas, GlobalFonts, Image as NImage } from '@napi-rs/canvas';
import { readdirSync } from 'node:fs';
const fonts = new URL('../public/fonts/', import.meta.url);
for (const f of readdirSync(fonts)) if (f.endsWith('.woff2') || f.endsWith('.ttf')) {
  const fam = /luckiest/.test(f) ? 'Luckiest Guy' : /alfa/.test(f) ? 'Alfa Slab One' : /nunito/.test(f) ? 'Nunito' : null; if (fam) GlobalFonts.registerFromPath(new URL(f, fonts).pathname, fam); }
const mk = () => { const c = createCanvas(300, 150); c.style = {}; c.addEventListener = () => {}; return c; };
const old = globalThis.document.createElement;
globalThis.document.createElement = t => t === 'canvas' ? mk() : old(t);
globalThis.OffscreenCanvas = class { constructor(w, h) { const c = createCanvas(w, h); return c; } };
globalThis.Image = NImage;
