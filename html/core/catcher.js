// The NUI page in prop mode (Config.PhoneMode 'prop', plan 015 phase 2). The phone is drawn on the prop in the hand by
// a DUI (screen.html); this page draws nothing. It is the input catcher, while the phone has NUI focus:
//   - the mouse: where it points (0-1 of the screen), its buttons and its wheel go to Lua, which casts a ray from the
//     camera onto the prop's screen and sends the DUI the mouse there (client/prop_input.lua). Over the screen the
//     system cursor hides: the screen draws its own;
//   - the keys: each one goes to Lua, which hands it to the DUI (a DUI gets no keyboard of its own);
//   - route B of the DUI's bridge (core/screen_bridge.js): what the DUI posts on BroadcastChannel('whip_phone') is
//     posted to Lua from here, and the answer sent back, should the DUI not reach Lua by itself.
// And, phone in the pocket or not (plan 015 phase 4): the pocket toasts (core/toast.js) and every sound of the phone.
// The phone's page is a DUI, which may be given back while pocketed and whose audio is not the game's to rely on, so
// its ringtone, tones and previews play here (core/sounds.js), with the SIM's choices sent along (client/pocket.lua).
import { createPocketToasts } from './toast.js';
import { PhoneSounds } from './sounds.js';

const CHANNEL = 'whip_phone';
// the screen bridge's posts this page passes on (bridge.js's list, and the DUI's own two)
const FORWARD = new Set(['ready', 'request', 'close', 'state', 'typing', 'asset', 'callVolume', 'forcedDone', 'rumble', 'keys', 'screenHello', 'screenRoutes', 'pocket', 'sound', 'accent', 'call']);
// keys never sent: modifiers alone, and the ones the game or the OS keep for themselves
const SKIP_KEYS = new Set(['Shift', 'Control', 'Alt', 'Meta', 'CapsLock', 'NumLock', 'ScrollLock', 'ContextMenu', 'Dead', 'Unidentified']);
const MODE_TRIES = 4;
const MODE_WAIT_MS = 1500;

const resource = () => (typeof window.GetParentResourceName === 'function' ? window.GetParentResourceName() : 'whip_phone');

async function post(name, data = {}) {
  try {
    const r = await fetch(`https://${resource()}/${name}`, { method: 'POST', headers: { 'Content-Type': 'application/json; charset=UTF-8' }, body: JSON.stringify(data) });
    const t = await r.text();
    return t ? JSON.parse(t) : {};
  } catch { return { ok: false, reason: 'no response' }; }
}

/**
 * How the phone is shown, asked of Lua before the page boots (client/screen.lua 'mode'): 'nui' or 'prop'. Outside the
 * game (the preview) and when Lua does not answer, 'nui': the overlay, as the phone always was.
 */
export async function askMode() {
  if (typeof window.GetParentResourceName !== 'function') return 'nui';
  for (let i = 0; i < MODE_TRIES; i++) {
    const ctl = new AbortController();
    const timer = setTimeout(() => ctl.abort(), MODE_WAIT_MS);
    try {
      const r = await fetch(`https://${resource()}/mode`, { method: 'POST', headers: { 'Content-Type': 'application/json; charset=UTF-8' }, body: '{}', signal: ctl.signal });
      const t = await r.text();
      const j = t ? JSON.parse(t) : {};
      if (j && (j.mode === 'prop' || j.mode === 'nui')) return j.mode;
    } catch { /* not listening yet (the client scripts still starting), or no answer: again */ }
    finally { clearTimeout(timer); }
  }
  return 'nui';
}

export function bootCatcher() {
  document.body.classList.add('prop');
  const css = document.createElement('style');
  css.textContent = '#gl,#os-layer{display:none}#prop-catch{position:fixed;inset:0;background:transparent;cursor:default}#prop-catch.hit{cursor:none}';
  document.head.appendChild(css);
  const pad = document.createElement('div');
  pad.id = 'prop-catch';
  document.body.appendChild(pad);

  // The mouse: one position a frame at most.
  let at = null, queued = false;
  addEventListener('pointermove', (e) => {
    at = { x: e.clientX / Math.max(1, innerWidth), y: e.clientY / Math.max(1, innerHeight) };
    if (queued) return;
    queued = true;
    requestAnimationFrame(() => { queued = false; if (at) post('propPointer', at); });
  }, { passive: true });
  addEventListener('pointerdown', (e) => { post('propButton', { button: e.button, down: true }); });
  addEventListener('pointerup', (e) => { post('propButton', { button: e.button, down: false }); });
  addEventListener('contextmenu', (e) => e.preventDefault());
  addEventListener('wheel', (e) => { post('propWheel', { dy: e.deltaY, dx: e.deltaX }); }, { passive: true });

  // The keys: every one but the modifiers, pressed and let go.
  const key = (e, down) => {
    if (SKIP_KEYS.has(e.key) || /^F\d+$/.test(e.key)) return;
    post('propKey', { key: e.key, code: e.code, down, repeat: !!e.repeat, shift: e.shiftKey, ctrl: e.ctrlKey, alt: e.altKey });
    if (e.key === 'Tab' || e.key === 'Backspace' || e.key === ' ') e.preventDefault();
  };
  addEventListener('keydown', (e) => key(e, true));
  addEventListener('keyup', (e) => key(e, false));

  // Lua: the ray is on the screen (the system cursor hides; the screen draws its own), or off it. The pocket toasts and
  // the phone's sounds (plan 015 phase 4).
  const toasts = createPocketToasts(document.body);
  const sounds = new PhoneSounds();
  addEventListener('message', (e) => {
    const d = e.data;
    if (!d || typeof d !== 'object') return;
    if (d.type === 'propCursor') pad.classList.toggle('hit', !!d.on);
    else if (d.type === 'pocketToasts') toasts.set(d.list || [], d.keys || {});
    else if (d.type === 'phoneSound') playSound(sounds, d);
  });

  // Route B: the DUI's posts, passed on to Lua.
  if (typeof BroadcastChannel === 'function') {
    const chan = new BroadcastChannel(CHANNEL);
    chan.addEventListener('message', async (e) => {
      const d = e.data;
      if (!d || d.dir !== 'post' || typeof d.name !== 'string' || !FORWARD.has(d.name)) return;
      const body = await post(d.name, d.data && typeof d.data === 'object' ? d.data : {});
      chan.postMessage({ dir: 'reply', id: d.id, body });
    });
  }
  return { mode: 'prop', toasts, sounds };
}

/** One of the phone page's sound calls (screen_main.js soundProxy): { op, kind, id, prefs }. */
function playSound(sounds, d) {
  if (d.prefs && typeof d.prefs === 'object') sounds.setPrefs(d.prefs);
  switch (d.op) {
    case 'ring': sounds.ring(d.kind || null); break;
    case 'alert': sounds.alert(d.kind === 'message' ? 'message' : 'notify'); break;
    case 'preview': sounds.previewTone(d.kind, d.id); break;
    case 'stopPreview': sounds.stopPreview(); break;
    case 'stop': sounds.stopLoop(); sounds.stopPreview(); break;
    default: break;   // 'prefs': only the choices (a ringing call follows a volume change)
  }
}
