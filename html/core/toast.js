// THE POCKET TOASTS (Config.PhoneMode 'prop', plan 015 phase 4, Q7). While the phone in the hand is pocketed, what its
// notification stack shows (the phone's page, a DUI, html/core/screen_main.js) is mirrored here, on the NUI page, as a
// liquid-glass toast at the top-right edge of the game's screen: the app's icon, the sender, one line, and the keys that
// act on it (answer / decline a call ringing in, end the call at the ear, take the phone out to the newest one).
//
// The look is the phone's own banner (core/style.js .banner / .ico, the dark Liquid Glass material), so a toast and the
// banner it becomes on the phone match. The phone decides what is up and for how long (its stack, os.js notify): this
// only draws the list Lua hands it (client/pocket.lua), keyed by the banner's id so each one slides in and out once.
import { INTER_FONT } from './fonts.js';

const OUT_MS = 420;

export const TOAST_CSS = `${INTER_FONT}
#pocket{position:fixed;top:clamp(14px,2.6vh,34px);right:clamp(14px,1.6vw,34px);width:clamp(300px,22vw,380px);display:flex;flex-direction:column;
  gap:10px;pointer-events:none;z-index:2147483000;font:400 15px/1.29 "Inter","SF Pro Text",-apple-system,system-ui,sans-serif;letter-spacing:-.01em;
  -webkit-font-smoothing:antialiased;color:#fff;--ease:cubic-bezier(.32,.72,0,1)}
#pocket .pt{position:relative;display:flex;gap:11px;align-items:center;padding:12px 14px 12px 12px;border-radius:26px;
  background-color:rgba(36,36,40,.62);background-image:linear-gradient(135deg,rgba(255,255,255,.18),rgba(255,255,255,0) 40%);
  box-shadow:inset 0 0 0 1px rgba(255,255,255,.14),inset 0 1px 0 rgba(255,255,255,.25),inset 0 -1px 0 rgba(255,255,255,.06),0 8px 30px rgba(0,0,0,.35);
  backdrop-filter:blur(24px) saturate(180%);-webkit-backdrop-filter:blur(24px) saturate(180%);
  transform:translateX(calc(100% + 40px));opacity:0;transition:transform .55s var(--ease),opacity .3s,max-height .4s var(--ease),margin .4s var(--ease);max-height:120px}
#pocket .pt.on{transform:none;opacity:1}
#pocket .pt.out{opacity:0;transform:translateX(40px) scale(.96);max-height:0;margin-top:-10px;padding-top:0;padding-bottom:0}
#pocket .pt.call{background-color:rgba(28,28,32,.74)}
#pocket .pt.call.ringing{animation:pt-ring 1.4s ease-in-out infinite}
@keyframes pt-ring{0%,100%{box-shadow:inset 0 0 0 1px rgba(255,255,255,.14),0 8px 30px rgba(0,0,0,.35)}50%{box-shadow:inset 0 0 0 1px rgba(48,209,88,.55),0 0 0 4px rgba(48,209,88,.18),0 8px 30px rgba(0,0,0,.35)}}
#pocket .ico{position:relative;width:38px;height:38px;border-radius:22.5%;overflow:hidden;flex:none;display:grid;place-items:center;
  background:linear-gradient(180deg,var(--c1,#5ac8fa),var(--c2,#007aff));color:var(--fg,#fff);box-shadow:0 1px 2px rgba(0,0,0,.14),0 4px 12px rgba(0,0,0,.16)}
#pocket .ico>svg{width:calc(var(--gs,.6) * 100%);height:calc(var(--gs,.6) * 100%)}
#pocket .ico.b-pic{border-radius:50%}
#pocket .ico.b-pic>svg{display:none}
#pocket .ico .av-pic{position:absolute;inset:0;width:100%;height:100%;object-fit:cover}
#pocket .pm{flex:1;min-width:0}
#pocket .pt-t{font-weight:600;font-size:15px;display:flex;justify-content:space-between;align-items:baseline;gap:8px}
#pocket .pt-t b{font-weight:600;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
#pocket .pt-t span{font-weight:400;font-size:13px;color:rgba(235,235,245,.6);flex:none}
#pocket .pt-x{font-size:15px;opacity:.92;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
#pocket .pt-k{display:flex;gap:6px;margin-top:7px;flex-wrap:wrap}
#pocket .pt-k:empty{display:none}
#pocket .kc{display:inline-flex;align-items:center;gap:6px;font-size:12px;font-weight:500;color:rgba(235,235,245,.78)}
#pocket .kc kbd{font:600 11px/1 "Inter",system-ui,sans-serif;min-width:20px;height:20px;padding:0 6px;box-sizing:border-box;display:inline-grid;place-items:center;
  border-radius:7px;background:rgba(255,255,255,.16);box-shadow:inset 0 0 0 1px rgba(255,255,255,.22);color:#fff}
#pocket .kc.go kbd{background:rgba(48,209,88,.85);box-shadow:none}
#pocket .kc.stop kbd{background:rgba(255,69,58,.85);box-shadow:none}
@media (prefers-reduced-motion:reduce){#pocket .pt{transition:opacity .2s}#pocket .pt.call.ringing{animation:none}}`;

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const chip = (key, label, cls = '') => (key ? `<span class="kc ${cls}"><kbd>${esc(key)}</kbd>${esc(label)}</span>` : '');

/** The keys a toast offers. call: 'incoming' (ringing in) or 'live' (on the call); `newest`: the one F3 opens. */
function keysFor(t, keys, newest) {
  if (t.call === 'incoming') return chip(keys.answer, 'Answer', 'go') + chip(keys.decline, 'Decline', 'stop');
  if (t.call === 'live') return chip(keys.decline, 'End call', 'stop') + chip(keys.open, 'Show');
  return newest && t.app ? chip(keys.open, 'Open') : '';
}

/** The toast stack on `parent` (the NUI page's body). set(list, keys) draws what Lua sent; the rest slide out. */
export function createPocketToasts(parent = document.body) {
  if (!document.getElementById('pocket-css')) document.head.appendChild(Object.assign(document.createElement('style'), { id: 'pocket-css', textContent: TOAST_CSS }));
  const box = parent.appendChild(Object.assign(document.createElement('div'), { id: 'pocket' }));
  box.setAttribute('aria-live', 'polite');
  const shown = new Map();   // id -> element

  /**
   * list: [{ id, app, title, text, kind, icon (the phone's own icon markup), persist, call: 'incoming'|'live'|null }]
   * keys: { answer, decline, open } the player's bound keys, as labels
   */
  function set(list = [], keys = {}) {
    const items = Array.isArray(list) ? list.filter((t) => t && t.id != null).slice(-3) : [];
    const want = new Set(items.map((t) => String(t.id)));
    for (const [id, el] of shown) {
      if (want.has(id)) continue;
      shown.delete(id);
      el.classList.remove('on'); el.classList.add('out');
      setTimeout(() => el.remove(), OUT_MS);
    }
    const newestMsg = [...items].reverse().find((t) => !t.call);
    for (const t of items) {
      const id = String(t.id);
      let el = shown.get(id);
      const fresh = !el;
      if (fresh) {
        el = document.createElement('div');
        shown.set(id, el);
      }
      el.className = `pt${t.call ? ' call' : ''}${t.call === 'incoming' ? ' ringing' : ''}${fresh ? '' : ' on'}`;
      el.innerHTML = `${typeof t.icon === 'string' ? t.icon : ''}<div class="pm"><div class="pt-t"><b>${esc(t.title)}</b>${t.persist ? '' : '<span>now</span>'}</div>` +
        `<div class="pt-x">${esc(t.text)}</div><div class="pt-k">${keysFor(t, keys, t === newestMsg)}</div></div>`;
      box.appendChild(el);   // in order: newest at the bottom, as on the phone
      if (fresh) requestAnimationFrame(() => requestAnimationFrame(() => el.classList.add('on')));
    }
  }
  return { set, clear: () => set([]), get count() { return shown.size; } };
}
