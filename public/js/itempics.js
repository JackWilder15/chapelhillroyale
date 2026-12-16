// one shared set of item pictures (the 3D-rendered style used in the inventory) for the hotbar and the inventory:
// rendered once per item and rarity, one at a time in idle moments, kept as small blob URLs
const cache = {}, queue = [], waiting = new Set(); let busy = false, art = null;
const key = it => it.id + ':' + (it.r ?? '');
function pump() {
  if (busy || !queue.length) return; busy = true; const it = queue.shift(), k = key(it);
  (art ||= import('./art.js')).then(m => {
    let url = null; try { url = m.itemPicture(it, 160); } catch (e) { cache[k] = ''; }
    if (url) cache[k] = url; // keep the data URL itself (fetching it can be blocked by the page's security policy)
  }).catch(() => { cache[k] = ''; }).finally(() => { waiting.delete(k); busy = false; setTimeout(pump, 30); });
}
export function itemPic(it) {
  const k = key(it); if (k in cache) return cache[k];
  if (!waiting.has(k)) { waiting.add(k); queue.push({ id: it.id, r: it.r }); pump(); }
  return null;
}
