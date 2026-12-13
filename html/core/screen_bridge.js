// The bridge of the phone in the hand (screen.html, a DUI: plan 015 phase 2). The same shape as bridge.js, so the OS
// and every app use it unchanged; only the way to Lua differs.
//
// Lua -> page: SendDuiMessage, which arrives as a window 'message' (a JSON string or an object), as on the NUI page.
// Page -> Lua: a DUI is not the resource's NUI page, so there are two ways, and the page tries both when it boots:
//   A  fetch('https://<resource>/<name>') straight to client/main.lua's RegisterNUICallback, as the NUI page does
//      (the resource name comes from ?res=, as GetParentResourceName may not exist in a DUI).
//   B  a BroadcastChannel('whip_phone') to the NUI page (index.html, which in prop mode only catches the mouse and keys:
//      core/catcher.js). Both pages are https://cfx-nui-<resource>, one origin, so the channel joins them; the NUI page
//      posts with its own fetch and sends the answer back.
// A is used when it answers, B otherwise. Which ones answered is told to Lua once ('screenRoutes'), so a test can read
// it. With neither, the page says so on the screen: nothing can reach the game.
const PROBE_MS = 2500;
const POST_MS = 20000;   // a request the server is slow to answer (a callback) still comes back
const CHANNEL = 'whip_phone';

export function createScreenBridge({ resource = 'whip_phone', onNoRoute = null } = {}) {
  const listeners = new Set();
  const emit = (msg) => { for (const fn of listeners) { try { fn(msg); } catch (e) { console.error('[whip_phone] message handler', e); } } };
  window.addEventListener('message', (e) => {
    let d = e.data;
    if (typeof d === 'string') { try { d = JSON.parse(d); } catch { return; } }
    if (d && typeof d === 'object' && typeof d.type === 'string') emit(d);
  });

  const chan = typeof BroadcastChannel === 'function' ? new BroadcastChannel(CHANNEL) : null;
  const waiting = new Map();
  let seq = 0;
  if (chan) {
    chan.addEventListener('message', (e) => {
      const d = e.data;
      if (!d || d.dir !== 'reply' || !waiting.has(d.id)) return;
      const done = waiting.get(d.id);
      waiting.delete(d.id);
      done(d.body);
    });
  }

  /** Route A: the NUI callback, fetched from here. Rejects on no answer. */
  async function postA(name, data, ms) {
    const ctl = new AbortController();
    const timer = setTimeout(() => ctl.abort(), ms);
    try {
      const r = await fetch(`https://${resource}/${name}`, {
        method: 'POST', headers: { 'Content-Type': 'application/json; charset=UTF-8' }, body: JSON.stringify(data), signal: ctl.signal,
      });
      if (!r.ok) throw new Error(`status ${r.status}`);
      const t = await r.text();
      return t ? JSON.parse(t) : {};
    } finally { clearTimeout(timer); }
  }

  /** Route B: through the NUI page (core/catcher.js forwards it). Rejects on no answer. */
  function postB(name, data, ms) {
    if (!chan) return Promise.reject(new Error('no BroadcastChannel'));
    const id = ++seq;
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => { waiting.delete(id); reject(new Error('no answer')); }, ms);
      waiting.set(id, (body) => { clearTimeout(timer); resolve(body); });
      chan.postMessage({ dir: 'post', id, name, data });
    });
  }

  const answered = (p) => p.then((r) => !!(r && r.ok), () => false);
  let route = null;
  // Both ways at once; A wins when both answer.
  const found = Promise.all([
    answered(postA('screenHello', { route: 'A' }, PROBE_MS)),
    answered(postB('screenHello', { route: 'B' }, PROBE_MS)),
  ]).then(([a, b]) => {
    route = a ? 'A' : b ? 'B' : null;
    if (route) bridge.post('screenRoutes', { A: a, B: b, using: route });
    else if (onNoRoute) onNoRoute({ A: a, B: b });
    return route;
  });

  const bridge = {
    inGame: true, resource,
    get route() { return route; },
    found,
    on(fn) { listeners.add(fn); return () => listeners.delete(fn); },
    emit,
    async post(name, data = {}) {
      const r = route || await found;
      if (!r) return { ok: false, reason: 'no route' };
      try { return await (r === 'A' ? postA(name, data, POST_MS) : postB(name, data, POST_MS)); } catch (e) { return { ok: false, reason: 'no response' }; }
    },
    /** a module / core data request: { ok, data } or { ok: false, reason } */
    request(name, args) { return bridge.post('request', { name, args: args ?? {} }); },
  };
  return bridge;
}
