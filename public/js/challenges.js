// Skin challenges: lifetime stats kept in localStorage, one challenge per locked skin (ranked easiest -> hardest).
// The Graduate is free. Playing under the name "poop" unlocks every skin for as long as that name is in use; your real
// progress is untouched and comes straight back when you change the name.
export const CHALLENGES = [
  { skin: 'guard', who: 'Crossing Guard', title: 'Walk and Talk',     desc: 'Say Hi to both Whiz and Rita in the same match!',          stat: 'guards',     goal: 1, msg: "You've unlocked Crossing Guard! Way to be friendly!" },
  { skin: 'frat',  who: 'Frat Boy',      title: 'RAGGHHHH',          desc: 'Drink 10 BORGs',                                           stat: 'borgs',      goal: 10, unit: 'BORGs', msg: "You've unlocked Frat Boy! RAGGHHHH!" },
  { skin: 'soro',  who: 'Sorority Girl', title: 'Expensive Taste',   desc: 'Equip all four golden rarity weapons',                     stat: 'goldHeld',   goal: 4, unit: 'gold weapons at once', msg: "You've unlocked Sorority Girl! Gold looks good on you!" },
  { skin: 'coach', who: 'Coach',         title: 'Lombardi Trophy',   desc: 'Find a special item at a little known lookout spot',       stat: 'trophy',     goal: 1, msg: "You've unlocked Coach! Enjoy the view!" },
  { skin: 'hoop',  who: 'Hooper',        title: 'Jordan Flu Game',   desc: 'Win a Chapel Hill Royale wearing the Special Air Jordans', stat: 'jordanWins', goal: 1, msg: "You've unlocked Hooper! You're the GOAT!" },
];
const KEY = 'chr-progress';
let P = {}; try { P = JSON.parse(localStorage.getItem(KEY) || '{}') || {}; } catch (e) { P = {}; }
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(P)); } catch (e) { } };
let nameFn = () => '', onUnlock = () => { };
export function initChallenges(opts) { nameFn = opts.name; onUnlock = opts.onUnlock || onUnlock; }
export const cheat = () => (nameFn() || '').trim().toLowerCase() === 'poop';
const earned = c => (P[c.stat] || 0) >= c.goal;
export function isUnlocked(skin) { if (!skin || skin === 'grad' || cheat()) return true; const c = CHALLENGES.find(q => q.skin === skin); return !c || earned(c); }
export const stat = k => P[k] || 0;
export const earnedSkin = skin => { const c = CHALLENGES.find(q => q.skin === skin); return !c || earned(c); }; // real progress only (ignores the name cheat)
function changed(k, before) { for (const c of CHALLENGES) if (c.stat === k && before < c.goal && P[k] >= c.goal) onUnlock(c); save(); }
export function bump(k, n = 1) { const b = P[k] || 0; P[k] = b + n; changed(k, b); }
export function setMax(k, v) { const b = P[k] || 0; if (v <= b) return; P[k] = v; changed(k, b); }

// the Challenges tab: one card per skin, hardest last, with a progress bar
export function renderChallenges(el, pics = {}) {
  el.innerHTML = '';
  const cw = cheat(); if (cw) { const n = document.createElement('p'); n.className = 'chcheat'; n.textContent = 'Every skin is unlocked while you play as "poop". Change your name to go back to your own progress.'; el.append(n); }
  CHALLENGES.forEach((c, i) => {
    const have = Math.min(c.goal, P[c.stat] || 0), done = have >= c.goal, card = document.createElement('div'); card.className = 'chcard' + (done ? ' done' : '');
    card.innerHTML = `<div class="chtop">${pics[c.skin] !== undefined ? `<b class="chsw" style="${pics[c.skin]}"></b>` : ''}<b>${c.title}</b><span class="chskin">${c.who}</span></div>
      <p>${c.desc}</p><div class="chbar"><i style="width:${Math.round(have / c.goal * 100)}%"></i></div>
      <small>${done ? '✓ Unlocked' : `${have} / ${c.goal}${c.unit ? ' ' + c.unit : ''}`}</small>`;
    el.append(card);
  });
}
