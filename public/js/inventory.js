// Inventory (Q): a full-screen panel in the style of the reference — RESOURCES (wood and each ammo type) above a LOADOUT
// row of big rarity-coloured cards, with the hovered item's name, rarity and type along the bottom. The mouse is freed
// while it is open: drag a card onto another to swap them, drag it out of the panel to drop it on the ground.
import { RARITY, WEAPONS, USES, itemName, SPECIALS } from './actors.js';
import { itemPic } from './itempics.js';

let ctx = null, open = false, drag = null, hoverI = -1;
const $ = id => document.getElementById(id);
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const AMMO = [['smg', 'Light'], ['ar', 'Medium'], ['shotgun', 'Shells'], ['sniper', 'Heavy'], ['dukear', 'Duke AR']];
export const WOOD = `<svg width="38" height="30" viewBox="0 0 38 30"><g stroke="#5b3a1e" stroke-width="1.5"><rect x="3" y="15" width="30" height="9" rx="4.5" fill="#c98a4b"/><rect x="6" y="6" width="28" height="9" rx="4.5" fill="#d99a58"/></g><circle cx="31" cy="19.5" r="3.6" fill="#f0d2a0" stroke="#5b3a1e"/><circle cx="31" cy="10.5" r="3.6" fill="#f0d2a0" stroke="#5b3a1e"/></svg>`;
const BULLETS = (c, n) => `<svg width="38" height="32" viewBox="0 0 38 32">${Array.from({ length: n }, (_, i) => { const x = 19 - (n - 1) * 4.5 + i * 9; return `<rect x="${x - 3}" y="12" width="6" height="16" rx="1" fill="${c}" stroke="#5a4210" stroke-width="1"/><path d="M${x - 3} 12 Q${x} 2 ${x + 3} 12Z" fill="#c9893a" stroke="#5a4210" stroke-width="1"/>`; }).join('')}</svg>`;
const AMMO_ICON = { smg: BULLETS('#f2d06b', 3), ar: BULLETS('#e8b640', 2), shotgun: BULLETS('#d6433a', 2), sniper: BULLETS('#cfa13a', 1), dukear: BULLETS('#7fa8e8', 2) };
const CARD = ['#8b939c', '#5fb92f', '#3f8ff0', '#f08a1c', '#d8342f']; // grey (consumables), then the rarity colours

const css = `
#inv{position:fixed;inset:0;z-index:60;background:linear-gradient(180deg,rgba(8,52,66,.97),rgba(10,70,86,.96) 60%,rgba(6,42,56,.98));font-family:Nunito,Arial,sans-serif;color:#fff;user-select:none}
#inv.hidden{display:none}
#invPanel{position:absolute;left:4vw;top:6vh;width:min(660px,88vw);padding:6px 0}
#inv h3{font:italic 900 17px 'Luckiest Guy',Nunito,sans-serif;letter-spacing:1px;color:#b9d3dc;margin:22px 0 14px;text-transform:uppercase}
#invRes{display:flex;flex-wrap:wrap;gap:8px}
.ires{width:68px;height:68px;background:rgba(255,255,255,.1);border-radius:3px;display:flex;flex-direction:column;align-items:center;justify-content:center;font-weight:900;font-size:15px}
.ires .ic{height:34px;display:flex;align-items:center}.ires small{font-size:10px;color:#cfe3ea;font-weight:700;margin-top:1px}
#invLoad{display:flex;gap:9px}
.icard{width:118px;height:118px;border-radius:2px;position:relative;cursor:grab;overflow:hidden;box-shadow:0 2px 0 rgba(0,0,0,.25);transition:transform .08s}
.icard:hover{transform:translateY(-3px)}
.icard.empty{background:rgba(255,255,255,.07);border:3px solid rgba(255,255,255,.15);cursor:default;box-sizing:border-box}
.icard .pic{position:absolute;left:8px;right:8px;top:12px;height:70px;display:flex;align-items:center;justify-content:center}
.icard .pic img{max-width:100%;max-height:100%;filter:drop-shadow(0 3px 2px rgba(0,0,0,.35))}
.icard .ft{position:absolute;left:0;right:0;bottom:0;height:28px;background:rgba(0,0,0,.16);display:flex;align-items:center;justify-content:center;font:900 19px Nunito,sans-serif}
.icard .st{position:absolute;left:5px;top:5px;background:rgba(0,0,0,.35);border-radius:2px;font-size:9px;padding:1px 4px;letter-spacing:1px}
.icard .key{position:absolute;right:6px;top:4px;font-size:11px;font-weight:900;opacity:.75}
.icard.sel::after{content:'';position:absolute;left:4px;right:4px;bottom:-1px;height:4px;background:#fff}
.icard.over{outline:3px solid #fff;outline-offset:-3px}
#invInfo{position:absolute;left:0;right:0;top:calc(100% + 26px);height:78px;border-top:2px solid rgba(255,255,255,.12);padding:10px 4px}
#invInfo b{font:italic 900 24px 'Luckiest Guy',Nunito,sans-serif;letter-spacing:.5px}
#invInfo .r{margin-top:6px;font-weight:900;font-size:14px;color:#d9e7ec}
#invInfo .tag{position:absolute;right:4px;top:12px;background:rgba(0,0,0,.35);padding:4px 9px;font-weight:800;font-size:14px}
#invHint{position:absolute;right:4vw;bottom:5vh;text-align:right;font-weight:800;color:#bfd6de;font-size:14px;line-height:1.6}
#invHint kbd{background:rgba(255,255,255,.18);border-radius:3px;padding:1px 7px;font:900 13px Nunito,Arial,sans-serif;color:#fff}
#invGhost{position:fixed;z-index:61;pointer-events:none;width:96px;height:96px;opacity:.9;transform:translate(-50%,-50%) rotate(-4deg)}
#invGhost img{width:100%;height:100%;object-fit:contain;filter:drop-shadow(0 4px 4px rgba(0,0,0,.5))}
#invDrop{position:absolute;inset:0;pointer-events:none;display:none;align-items:flex-end;justify-content:center;padding-bottom:16vh;font:900 22px Nunito,sans-serif;color:#ffd7a0}
#inv.dragging #invDrop{display:flex}`;

function pic(it, el) {
  const u = itemPic(it); if (u) { el.innerHTML = `<img src="${u}" alt="">`; return; }
  const t = setInterval(() => { const v = itemPic(it); if (v !== null) { clearInterval(t); if (v) el.innerHTML = `<img src="${v}" alt="">`; else el.textContent = itemName(it); } }, 150);
}
export const cardCol = it => SPECIALS[it.id] ? CARD[4] /* Air Jordans + the scooter: the same red card as the Duke AR */ : it.r !== undefined && WEAPONS[it.id] ? CARD[1 + Math.min(it.r, 3)] : CARD[0];
const stars = it => '★'.repeat(it.r !== undefined ? it.r + 1 : 1);
const countOf = it => WEAPONS[it.id] && !WEAPONS[it.id].melee ? `${it.mag} <span style="font-size:13px;opacity:.85">▮▮</span>` : it.n ? it.n : '';
const kindOf = it => WEAPONS[it.id] ? 'Weapon' : USES[it.id] ? 'Consumable' : 'Item';

function render() {
  const p = ctx.G.player; if (!p) return;
  const res = [`<div class="ires"><span class="ic">${WOOD}</span>${p.wood}<small>Wood</small></div>`];
  for (const [id, lab] of AMMO) if (id !== 'dukear' || p.ammo[id]) res.push(`<div class="ires"><span class="ic">${AMMO_ICON[id]}</span>${p.ammo[id] || 0}<small>${lab}</small></div>`);
  $('invRes').innerHTML = res.join('');
  const L = $('invLoad'); L.innerHTML = '';
  for (let i = 1; i <= 5; i++) { const it = p.slots[i], d = document.createElement('div'); d.dataset.i = i;
    if (!it) { d.className = 'icard empty'; } else {
      d.className = 'icard' + (i === p.sel ? ' sel' : ''); d.style.background = `linear-gradient(160deg,${cardCol(it)}ee,${cardCol(it)}aa)`;
      d.innerHTML = `<span class="st">${stars(it)}</span><span class="key">${i}</span><div class="pic"></div><div class="ft">${countOf(it)}</div>`; pic(it, d.querySelector('.pic')); }
    d.onpointerenter = () => { hoverI = i; info(); }; L.appendChild(d); }
  info();
}
function info() {
  const p = ctx.G.player, it = p && p.slots[hoverI > 0 ? hoverI : p.sel];
  $('invInfo').innerHTML = it && it.id !== 'pickaxe' ? `<b>${esc(itemName(it).toUpperCase())}</b><div class="r">${it.r !== undefined ? '★'.repeat(it.r + 1) + ' (' + RARITY[it.r].n.toUpperCase() + ')' : '(COMMON)'}</div><span class="tag">${kindOf(it)}</span>` : '';
}

export function initInventory(c) {
  ctx = c;
  const st = document.createElement('style'); st.textContent = css; document.head.appendChild(st);
  const root = document.createElement('div'); root.id = 'inv'; root.className = 'hidden';
  root.innerHTML = `<div id="invPanel"><h3>Resources</h3><div id="invRes"></div><h3>Loadout</h3><div id="invLoad"></div><div id="invInfo"></div></div>
    <div id="invDrop">Release outside the panel to drop</div><div id="invHint">Drag a card onto another to swap<br>Drag it off the panel to drop it<br><kbd>Q</kbd> / <kbd>Esc</kbd> close</div>`;
  document.body.appendChild(root);
  root.addEventListener('pointerdown', e => {
    const card = e.target.closest('.icard'); if (!card || card.classList.contains('empty')) return;
    const i = +card.dataset.i, it = ctx.G.player.slots[i]; if (!it) return;
    e.preventDefault(); drag = { i, x0: e.clientX, y0: e.clientY, moved: false, ghost: null };
  });
  addEventListener('pointermove', e => { if (!drag) return;
    if (!drag.moved && Math.hypot(e.clientX - drag.x0, e.clientY - drag.y0) > 6) { drag.moved = true; root.classList.add('dragging');
      const g = document.createElement('div'); g.id = 'invGhost'; const src = document.querySelector(`.icard[data-i="${drag.i}"] .pic img`); g.innerHTML = src ? `<img src="${src.src}">` : ''; document.body.appendChild(g); drag.ghost = g; }
    if (drag.ghost) { drag.ghost.style.left = e.clientX + 'px'; drag.ghost.style.top = e.clientY + 'px'; }
    document.querySelectorAll('.icard.over').forEach(x => x.classList.remove('over'));
    const over = document.elementFromPoint(e.clientX, e.clientY)?.closest?.('.icard'); if (over && +over.dataset.i !== drag.i) over.classList.add('over');
  });
  addEventListener('pointerup', e => { if (!drag) return; const d = drag; drag = null; root.classList.remove('dragging'); d.ghost?.remove(); document.querySelectorAll('.icard.over').forEach(x => x.classList.remove('over'));
    const p = ctx.G.player; if (!p || !p.alive) return;
    if (!d.moved) { p.select(d.i); render(); return; } // a click picks that slot
    const el = document.elementFromPoint(e.clientX, e.clientY), card = el?.closest?.('.icard'), panel = $('invPanel').getBoundingClientRect();
    const inside = e.clientX >= panel.left && e.clientX <= panel.right && e.clientY >= panel.top && e.clientY <= panel.bottom + 110;
    if (card) { const j = +card.dataset.i; if (j !== d.i) { const t = p.slots[j]; p.slots[j] = p.slots[d.i]; p.slots[d.i] = t; if (p.sel === d.i) p.sel = j; else if (p.sel === j) p.sel = d.i; ctx.sfx?.('pick', 0.35); } }
    else if (!inside) { const it = p.slots[d.i]; p.slots[d.i] = null; if (p.sel === d.i) p.select(0);
      const fx = -Math.sin(p.yaw), fz = -Math.cos(p.yaw); ctx.dropItem(it, p.pos.x + fx * 1.8, p.pos.y + 0.05, p.pos.z + fz * 1.8); ctx.sfx?.('drop', 0.4); }
    render();
  });
  // keep the cards fresh while open (ammo and pickups change)
  setInterval(() => { if (open && !drag) { const p = ctx.G.player; if (p) { const sig = p.slots.map(s => s ? s.id + s.r + (s.mag ?? '') + (s.n ?? '') : '-').join() + p.wood + JSON.stringify(p.ammo) + p.sel; if (sig !== render.sig) { render.sig = sig; render(); } } } }, 250);
}
export const invOpen = () => open;
export function toggleInventory(force) {
  const want = force ?? !open; const p = ctx?.G.player;
  if (want && (!p || !p.alive || !(ctx.G.phase === 'play' || ctx.G.phase === 'bus'))) return;
  if (want === open) return; open = want; hoverI = -1;
  $('inv').classList.toggle('hidden', !open);
  if (open) { render(); document.exitPointerLock?.(); ctx.hidePause?.(); setTimeout(() => ctx.hidePause?.(), 50); } // the inventory never sits on top of the pause screen
  else { drag?.ghost?.remove(); drag = null; ctx.requestLock(); } // closing it takes the mouse straight back
}
