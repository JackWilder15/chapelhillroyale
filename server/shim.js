globalThis.HEADLESS = true;
// Minimal browser stand-ins so the game modules load and build without a screen
const noop = () => {};
const ctx2d = new Proxy({}, { get: (t, k) => {
  if (k === 'measureText') return s => ({ width: String(s).length * 10 });
  if (k === 'getImageData') return (x, y, w, h) => ({ data: new Uint8ClampedArray(Math.max(1, w * h * 4)), width: w, height: h });
  if (k === 'createImageData') return (w, h) => ({ data: new Uint8ClampedArray(Math.max(1, w * h * 4)), width: w, height: h });
  if (k === 'createLinearGradient' || k === 'createRadialGradient' || k === 'createPattern') return () => ({ addColorStop: noop });
  if (k in t) return t[k]; return noop; }, set: (t, k, v) => { t[k] = v; return true; } });
class FakeCanvas { constructor() { this.width = 1; this.height = 1; this.style = {}; } getContext() { return ctx2d; } toDataURL() { return ''; } addEventListener() {} }
const el = () => ({ style: {}, classList: { add: noop, remove: noop, toggle: noop, contains: () => false }, appendChild: noop, append: noop, addEventListener: noop, setAttribute: noop, querySelector: () => null, querySelectorAll: () => [], dataset: {}, children: [] });
globalThis.document = { createElement: t => t === 'canvas' ? new FakeCanvas() : el(), getElementById: () => el(), querySelector: () => null, querySelectorAll: () => [], body: el(), addEventListener: noop, fonts: { load: async () => {}, ready: Promise.resolve() } };
globalThis.window = globalThis; globalThis.addEventListener = noop; try { Object.defineProperty(globalThis, 'navigator', { value: { userAgent: 'node' }, configurable: true }); } catch (e) {}
globalThis.requestAnimationFrame = noop; globalThis.localStorage = { getItem: () => null, setItem: noop };
globalThis.Image = class { set src(v) { setTimeout(() => this.onload?.(), 0); } };
globalThis.OffscreenCanvas = FakeCanvas; globalThis.HTMLCanvasElement = FakeCanvas;
