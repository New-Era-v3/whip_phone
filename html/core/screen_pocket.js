// THE PHONE IN THE POCKET, seen from its own page (html/screen.html, Config.PhoneMode 'prop', plan 015 phase 4, Q7).
// The page keeps running the OS while the phone is pocketed (Lua wakes it for a call or a text: client/screen.lua), so
// calls, texts and the lock screen's list work exactly as on the phone in the hand. What changes is where they show:
//
//   - THE STACK goes to the HUD. While the page is hidden, the notification stack (os.js notify) is sent to Lua as a
//     list ('pocket'), which hands it to the NUI page's toasts (core/toast.js, client/pocket.lua). A notification that
//     arrives while pocketed locks the phone first, so when the toast runs out it waits in the lock screen's list.
//   - THE SOUNDS play on the NUI page (soundProxy): this page is a DUI, which may be given back, and whose audio is not
//     the game's to rely on. One place for every sound, held or pocketed, so a ringtone that started in the pocket is
//     the one that stops when the call is answered in the hand.
//   - 'call' tells Lua when a call is live (dialing, ringing, connecting, on): the phone goes to the ear (call_ear,
//     client/prop_call.lua). 'accent' is the open app's colour, the glow other players see (client/others.lua).
//   - 'openFromToast' (the open key while a toast is up) opens what a tap on that banner would: its app with its args
//     (a message's thread), or its tap action (a call's capsule: the call screen).
//   - The decline key during a live call, pocketed, ends it (the phone app's own key only declines a call ringing in).
import { iconStyle } from './icons.js';

const REPORT_MS = 30;                 // stack changes in one go (a capsule replaced) are sent as one list
const LOOK_MS = 400;                  // the call and the open app looked at this often
const LIVE_CALL = new Set(['dialing', 'ringing', 'connecting', 'active']);
const HEX = /^#[0-9a-f]{6}$/i;

/** Every sound of the OS sent to the NUI page instead (client/pocket.lua relays it to core/catcher.js). */
function soundProxy(os, bridge) {
  const s = os.sounds;
  const send = (op, extra = {}) => bridge.post('sound', { op, prefs: { ...s.prefs }, ...extra });
  const setPrefs = s.setPrefs.bind(s);
  s.setPrefs = (p) => {
    const was = JSON.stringify(s.prefs);
    setPrefs(p);
    if (JSON.stringify(s.prefs) !== was) send('prefs');
  };
  s.ring = (kind) => {
    const want = kind === 'ring' || kind === 'back' ? kind : null;
    if (want === s.loopKind) return;
    s.loopKind = want;
    send('ring', { kind: want });
  };
  s.stopLoop = () => { if (s.loopKind) { s.loopKind = null; send('ring', { kind: null }); } };
  s.alert = (which) => send('alert', { kind: which === 'message' ? 'message' : 'notify' });
  s.previewTone = (kind, id) => send('preview', { kind, id });
  s.stopPreview = () => send('stopPreview');
  send('stop');   // a new page: nothing of an old one rings on
}

/** The light other players see on the open phone: the app icon's colour, unless it is too dark to glow. */
function accentOf(app) {
  const k = iconStyle(app);
  const lum = (c) => { const n = parseInt(c.slice(1), 16); return (0.2126 * (n >> 16) + 0.7152 * ((n >> 8) & 255) + 0.0722 * (n & 255)) / 255; };
  for (const c of [k.c1, k.c2]) if (HEX.test(c || '') && lum(c) > 0.18) return c.toLowerCase();
  return null;
}

/**
 * st: the screen page's state ({ hidden }). Returns { report() (the page shown or hidden: the HUD list again),
 * openFromToast(id), pocketKey(msg) (true: a message handled here) }.
 */
export function attachPocket(os, bridge, st) {
  soundProxy(os, bridge);
  const phoneCall = () => { const m = os.mods.get('phone'); return m && m.state ? m.state.call : null; };
  const isCallCapsule = (b) => b.app === 'phone' && b.key === 'call' && b.kind === 'call';

  let sent = '[]', timer = null;
  function list() {
    if (!st.hidden) return [];
    const c = phoneCall();
    return os.s.stack.filter((b) => b.st !== 'out').map((b) => ({
      id: b.id, app: b.app, title: b.title, text: b.text, kind: b.kind, persist: !!b.persist, icon: os.bannerIcon(b),
      call: isCallCapsule(b) ? (c && c.state === 'incoming' ? 'incoming' : 'live') : null,
    }));
  }
  function report() {
    clearTimeout(timer);
    timer = setTimeout(() => {
      const l = list(), key = JSON.stringify(l);
      if (key === sent) return;
      sent = key;
      bridge.post('pocket', { list: l });
    }, REPORT_MS);
  }

  // Every change of the stack: a new or updated banner, one dropped (its time up, dismissed, replaced)
  const notify = os.notify.bind(os);
  os.notify = (n = {}) => {
    // Pocketed: the phone locks, so a notification left unread waits in the lock screen's list (os.js toLock)
    if (st.hidden && !os.s.forced && !os.s.locked && !n.persist) { os.goHome(); os.s.cc = false; os.s.locked = true; }
    const id = notify(n);
    report();
    return id;
  };
  const dropBanner = os.dropBanner.bind(os);
  os.dropBanner = (item, quiet) => { dropBanner(item, quiet); report(); };

  // The live call and the open app, for Lua (the ear; the glow others see)
  const was = { call: false, accent: null };
  setInterval(() => {
    const c = phoneCall(), live = !!(c && LIVE_CALL.has(c.state));
    if (live !== was.call) { was.call = live; bridge.post('call', { live }); }
    const a = !st.hidden && os.s.app ? accentOf(os.s.app) : null;
    if (a !== was.accent) { was.accent = a; bridge.post('accent', { a }); }
    if (st.hidden && c) report();   // the capsule's line ("Incoming call" -> the call's time) follows
  }, LOOK_MS);

  /** What a tap on banner `id` would open (it may have left the stack for the lock screen's list meanwhile). */
  function openFromToast(id) {
    const key = String(id);
    const b = os.s.stack.find((x) => String(x.id) === key && x.st !== 'out');
    const n = os.s.notifs.find((x) => String(x.id) === key);
    const app = (b && b.app) || (n && n.app);
    if (!app || !os.mods.has(app) || os.s.forced) return;
    os.s.notifs = os.s.notifs.filter((x) => String(x.id) !== key);
    if (b && b.tap) { os.modAct(os.mods.get(b.app), b.tap.act, { ...(b.data || {}) }); return; }
    if (b) dropBanner(b);
    os.openApp(app, (b && b.args) || (n && n.args) || {});
  }

  /** The decline key, pocketed, on a live call: ends it (the phone app declines only a call ringing in). */
  function hangUp() {
    const m = os.mods.get('phone'), c = phoneCall();
    if (!m || !c || c.state === 'incoming' || c.state === 'ended' || typeof m.def.actions?.hangup !== 'function') return false;
    try { m.def.actions.hangup.call(m.def, m.ctx); } catch (e) { console.error('[whip_phone] hang up', e); }
    os.update();
    return true;
  }

  return {
    report,
    openFromToast,
    /** a message for the pocket: true when handled here */
    take(msg) {
      if (msg.type === 'openFromToast') { openFromToast(msg.id); return true; }
      if (msg.type === 'push' && msg.module === 'phone' && msg.event === 'callKey' && st.hidden &&
        msg.data && msg.data.key === 'decline') return hangUp();
      return false;
    },
  };
}
