// The phone's page on the prop in the character's hand (html/screen.html, Config.PhoneMode 'prop', plan 015 phase 2).
// A DUI (client/prop.lua) whose picture replaces the Duo prop's screen textures. The same PhoneOS as the screen overlay
// (core/main.js), laid out on the DUI atlas (core/atlas.js): the tablet view on the two inner screens, the phone view
// on the cover screen, both drawn at 2x and always there while the phone is out. Which one is in use follows the fold
// (the page's own Y / fold button; Lua turns the hinge to match). There is no 3D Duo: the prop is the phone.
//
// Lua's messages are the overlay's (page_common.js handleMessage) plus:
//   cursor { x, y, on }   where the mouse's ray meets the screen, in page px (client/prop_input.lua)
//   key { key, code, down, repeat, shift, ctrl, alt }   a key pressed on the NUI page while the phone has focus
//   rules { noTablet }    driving: the phone stays folded (Q5)
//   openFromToast { id }  the open key while a pocket toast was up: open what a tap on it would (plan 015 phase 4)
// The pocketed phone (its toasts, its sounds, the call at the ear, the open app's glow): core/screen_pocket.js.
import { PhoneOS } from './os.js';
import { kit } from './kit.js';
import { I } from './icons.js';
import { ATLAS } from './atlas.js';
import { createScreenBridge } from './screen_bridge.js';
import { KEYMAP, ALL_KEYS, moduleLoader, handleMessage } from './page_common.js';
import { isTyping, typeKey, makeCursor, CURSOR_CSS } from './screen_input.js';
import { attachPocket } from './screen_pocket.js';

export const VERSION = '1.0.0';
const TYPING_LOOK_MS = 250;   // a DUI may not fire focus events: the focused field is looked at this often too
const WARM_WAIT_MS = 3000;    // a page woken for a call or a text waits this long at most for its apps and session
const LET_THROUGH = new Set(['init', 'session', 'module', 'unmodule', 'cursor', 'key']);   // never held (below)

export function bootScreen() {
  const q = new URLSearchParams(location.search);
  const resource = (q.get('res') || 'whip_phone').replace(/[^\w-]/g, '');
  document.head.appendChild(Object.assign(document.createElement('style'), { textContent: CURSOR_CSS }));
  const layer = document.getElementById('os-layer');
  const bridge = createScreenBridge({ resource, onNoRoute: (r) => noRoute(r) });
  const expected = new Map();                 // module id -> { ns, external } while its script loads
  const st = { hidden: true, focused: false, settled: 'phone', noTablet: false, reported: undefined };

  const os = new PhoneOS(layer, {
    bridge,
    onFold: () => fold(),
    onClose: () => close(true),
    // An incoming call raises the overlay's put-away phone. The phone in the hand stays pocketed: its capsule shows as a
    // toast on the game's screen instead (core/screen_pocket.js), and the answer and decline keys work as always.
    onAttention: () => {},
    onForcedDone: (app, result) => bridge.post('forcedDone', { app, result }),
    onRumble: (ms, strength) => bridge.post('rumble', { ms, strength }),
    onKeys: (on) => bridge.post('keys', { on }),
  });
  os.inner = 'tablet';                        // no upright tablet: the prop is never rolled (tabletP is the overlay's)

  // Each view on its region of the atlas, drawn at 2x (View.setScale keeps the text sharp at that size).
  const place = (key, x, y) => {
    const v = os.views[key];
    v.setScale(ATLAS.scale);
    v.host.style.transform = `translate(${x}px, ${y}px)`;
  };
  place('tablet', ATLAS.inner[0], ATLAS.inner[1]);
  place('phone', ATLAS.cover[0], ATLAS.cover[1]);
  os.views.tabletP.host.style.display = 'none';
  const showHosts = (on) => {
    for (const k of ['phone', 'tablet']) {
      Object.assign(os.views[k].host.style, { visibility: on ? 'visible' : 'hidden', opacity: on ? '1' : '0', pointerEvents: on ? 'auto' : 'none' });
    }
  };
  showHosts(false);
  os.setHidden(true);
  const cursor = makeCursor(document.body);
  const pocket = attachPocket(os, bridge, st);

  window.WhipPhone = Object.freeze({
    version: VERSION,
    /** a module's script calls this once: WhipPhone.module({ id, name, icon, render, ... }) (see docs/MODULES.md) */
    module: (def) => os.register(def, expected.get(def && def.id) || {}),
    kit, icons: I,
  });

  /** tell Lua what the player sees (hidden / phone / tablet): it turns the hinge and frames the camera to match */
  function report() {
    const state = st.hidden ? 'hidden' : st.settled;
    if (state === st.reported) return;
    st.reported = state;
    bridge.post('state', { state });
  }
  function settle(key) {
    st.settled = key;
    os.setMode(key === 'phone' ? 'phone' : 'tablet', key);
    os.renderNow();
  }
  function open(mode = 'phone', focus = true) {
    st.focused = focus;
    let key = mode === 'tablet' ? 'tablet' : 'phone';
    if (key === 'tablet' && st.noTablet && !os.s.forced) key = 'phone';
    st.hidden = false;
    os.setHidden(false);
    showHosts(true);
    if (key !== st.settled || os.activeKey !== key) settle(key);
    report();
    pocket.report();
  }
  /** fromUi: the player put it away from the phone itself (Back at the top level), so Lua puts the prop away too */
  function close(fromUi = false) {
    st.focused = false;
    if (document.activeElement && document.activeElement.blur) document.activeElement.blur();
    st.hidden = true;
    os.setHidden(true);
    showHosts(false);
    cursor.set(0, 0, false);
    report();
    pocket.report();
    if (fromUi) bridge.post('close');
  }
  /** Y or the fold button: the other display. Refused while held to an app, and to a driver (Q5: folded only). */
  function fold() {
    if (st.hidden || os.s.forced) return;
    if (st.settled === 'phone' && st.noTablet) { os.toast('Pull over to use the tablet'); return; }
    if (document.activeElement && document.activeElement.blur) document.activeElement.blur();
    settle(st.settled === 'phone' ? 'tablet' : 'phone');
    report();
  }
  const canInput = () => !st.hidden && st.focused;
  /** info: { repeat, from } (os.command). Y folds, unless the phone is held to an app. */
  function command(cmd, down = true, info = {}) {
    if (cmd === 'y') { if (down) fold(); return; }
    if (canInput()) os.command(cmd, down, info);
  }
  /** a key from the NUI page: text into the focused field, otherwise the phone's navigation (as main.js's keydown) */
  function key(k) {
    if (!canInput() || typeof k.key !== 'string') return;
    if (isTyping()) { if (k.down) typeKey(k); return; }
    const cmd = KEYMAP[k.key] || (os.wantsAllKeys() ? ALL_KEYS[k.code] : null);
    if (!cmd) return;
    if (k.down) {
      os.setInput('keys');
      if (!k.repeat || cmd !== 'a') os.command(cmd, true, { repeat: !!k.repeat, from: 'keys' });
    } else {
      os.command(cmd, false, { from: 'keys' });
    }
  }
  function applyConfig(cfg = {}) {
    if (cfg.defaults) os.applySettings(cfg.defaults);
    if (cfg.clock === 'real') os.setClock(null);
  }
  const loadEach = moduleLoader(os, expected);
  let loading = null;                         // the modules of the last init, while their scripts load
  const loadModules = (list) => (loading = loadEach(list));

  const hooks = {
    applyConfig, loadModules, open, close, command,
    // focus gone: no cursor, and no field keeps the keys (its 'typing' would hold the game's keyboard off)
    focus: (on) => {
      st.focused = on;
      if (on) return;
      cursor.set(0, 0, false);
      if (document.activeElement && document.activeElement.blur) document.activeElement.blur();
    },
    other: (msg) => {
      switch (msg.type) {
        case 'cursor': cursor.set(Number(msg.x), Number(msg.y), !!msg.on && canInput()); break;
        case 'key': key(msg); break;
        case 'rules':
          st.noTablet = !!msg.noTablet;
          if (st.noTablet && !st.hidden && st.settled === 'tablet' && !os.s.forced) { settle('phone'); report(); os.toast('Pull over to use the tablet'); }
          break;
        default: break;
      }
    },
  };
  function dispatch(msg) {
    // This page is made when the phone comes out, so a held app (RunApp) can arrive before its module has loaded: it
    // waits for the modules, as the overlay's page has them long before.
    if (msg.type === 'force' && loading && !os.mods.has(msg.app)) { loading.then(() => handleMessage(os, msg, hooks)); return; }
    if (pocket.take(msg)) return;
    handleMessage(os, msg, hooks);
  }
  // WOKEN IN THE POCKET (plan 015 phase 4): Lua makes this page again for a call or a text that arrives while it is
  // given back (client/screen.lua), and sends the session after it. What came first waits (in order) for the apps to
  // load and the session's contacts, so the call has its app and the toast the sender's name; at most WARM_WAIT_MS.
  let sessionSeen = false, sessionCame = null;
  const sessionArrived = new Promise((resolve) => { sessionCame = resolve; });
  let held = null;
  bridge.on((msg) => {
    if (held && !LET_THROUGH.has(msg.type)) { held.push(msg); return; }
    if (!sessionSeen && (msg.type === 'push' || msg.type === 'notify')) {
      held = [msg];
      const ready = Promise.all([loading, sessionArrived.then(() => os.contacts.load())]);
      Promise.race([ready, new Promise((r) => setTimeout(r, WARM_WAIT_MS))]).then(() => {
        const list = held;
        held = null;
        for (const m of list) dispatch(m);
      });
      return;
    }
    dispatch(msg);
    if (msg.type === 'session' && !sessionSeen) { sessionSeen = true; sessionCame(); }
  });

  // Typing: the game must stop reading the keyboard while a field has it (Lua: screen:typing). The OS hears focusin
  // and focusout; a DUI, which never has the window's focus, may not fire them, so the field is also looked at here.
  setInterval(() => { if (!st.hidden) os.typing(isTyping()); }, TYPING_LOOK_MS);
  addEventListener('pointerup', () => setTimeout(() => os.typing(isTyping()), 0), true);

  /** Neither way to Lua answered (screen_bridge.js): said on the screen itself, as nothing else can say it. */
  function noRoute(r) {
    const box = document.createElement('div');
    box.className = 'no-route';
    box.textContent = `whip_phone: this screen cannot reach the game (route A ${r.A ? 'ok' : 'failed'}, route B ${r.B ? 'ok' : 'failed'}).`;
    document.body.appendChild(box);
  }

  bridge.post('ready', { version: VERSION, screen: true });
  document.body.classList.add('ready');
  return { os, bridge, open, close, command, loadModules, get focused() { return st.focused; } };
}
