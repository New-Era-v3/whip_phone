// whip_phone Stage Manager (plan 015 phase 5): the unfolded tablet's windows. Up to STAGE_MAX apps side by side or
// overlapping on the inner display, each in a window (a title strip with three glass dots, drag it to move, the corner
// to resize, size presets), and a strip of recent apps on the left edge. The cover display stays one app at a time.
// Everything lives in the one page: a window holds the same app box the full-screen app had (os.tplApp), so a
// render-mode app draws into it and a mount-mode app's box moves into it, as it moves between displays on a fold.
// os.js only calls in: openApp, back, goHome, command, xAction, tabLabel, scopeFor, tplFront, syncMounts, setSession.
//
// The focused window is os.s.app: everything that follows the open app (Back, the button hints, the status bar,
// presence) follows the focused window. The others are open too (their `open` hook has run), only not focused.
import { esc } from './kit.js';
import { appIcon } from './icons.js';

export const STAGE_MAX = 4;           // windows on a stage; one more minimises the least recently focused
export const WIN_MIN = [320, 360];    // the smallest window a drag makes (a preset can be smaller: a tablet quarter)
export const BAR_H = 30;              // the title strip: the app's box is the window less this
export const NARROW = 520;            // view.size: 'phone' below this box width, else 'tablet' (for apps not yet fluid)
const RECENT_MAX = 8, GAP = 8, STRIP_W = 118, HOLD_MS = 500, SAVE_MS = 400;
const ID_RE = /^[a-z][a-z0-9_-]{0,31}$/;
// Presets as shares of the stage [left, top, width, height]. Upright (tabletP) the halves are top and bottom.
const LAND = { full: [0, 0, 1, 1], left: [0, 0, 0.5, 1], right: [0.5, 0, 0.5, 1], tl: [0, 0, 0.5, 0.5], tr: [0.5, 0, 0.5, 0.5], bl: [0, 0.5, 0.5, 0.5], br: [0.5, 0.5, 0.5, 0.5] };
const UPRIGHT = { ...LAND, left: [0, 0, 1, 0.5], right: [0, 0.5, 1, 0.5] };
export const PRESETS = Object.keys(LAND);
const LABEL = { full: 'Full', left: 'Left half', right: 'Right half', tl: 'Top left', tr: 'Top right', bl: 'Bottom left', br: 'Bottom right' };
const LABEL_UP = { left: 'Top half', right: 'Bottom half' };
// How a stage lays itself out while nobody has moved or sized a window: by how many there are.
const AUTO = [[], ['full'], ['left', 'right'], ['left', 'tr', 'br'], ['tl', 'tr', 'bl', 'br']];
// A thumbnail is a copy of the app's DOM: nothing in it may act, bind, mount or be found by id.
const DEAD_ATTRS = ['data-act', 'data-mod', 'data-mount', 'data-mount-root', 'data-k', 'data-bind', 'data-hold', 'data-drag', 'data-pan', 'data-enter', 'id', 'tabindex', 'autofocus', 'name', 'for'];

export const STAGE_CSS = /* css */`
.app-wrap{container-type:size;container-name:app}
.app-win.stage{background:rgba(0,0,0,.34);overflow:hidden}
.staged .sb{--sb-color:#fff}
.staged .home-bar{background:#fff}
.sm-win{position:absolute;display:flex;flex-direction:column;border-radius:22px;overflow:hidden;background:var(--bg);
  box-shadow:0 0 0 1px var(--g-edge),0 16px 44px rgba(0,0,0,.5);
  transition:left .36s var(--ease),top .36s var(--ease),width .36s var(--ease),height .36s var(--ease),box-shadow .2s;animation:smIn .34s var(--ease) both}
.sm-win.on{box-shadow:0 0 0 1px rgba(255,255,255,.3),0 22px 60px rgba(0,0,0,.62)}
.sm-win:not(.on)::after{content:'';position:absolute;inset:0;background:rgba(0,0,0,.16);pointer-events:none;z-index:7;border-radius:inherit}
.sm-win.drag{transition:box-shadow .2s;animation:none}
@keyframes smIn{from{opacity:0;transform:scale(.92)}to{opacity:1;transform:none}}
.sm-bar{position:relative;flex:none;height:${BAR_H}px;display:flex;align-items:center;justify-content:center;background:var(--g-thick);
  box-shadow:inset 0 -1px 0 var(--g-edge);color:var(--text2);font:600 12.5px/1 var(--font-ui);cursor:grab;z-index:8}
.sm-win.on .sm-bar{color:var(--text)}
.sm-dots{position:absolute;left:11px;top:0;bottom:0;display:flex;gap:7px;align-items:center}
.sm-dot{width:13px;height:13px;border-radius:50%;border:0;padding:0;background:var(--g-bg);box-shadow:inset 0 0 0 1px var(--g-edge),inset 0 1px 0 rgba(255,255,255,.25);cursor:pointer;transition:background .15s}
.sm-dot.c:hover{background:#ff5f57}.sm-dot.m:hover{background:#febc2e}.sm-dot.p:hover{background:#28c840}
.sm-title{display:flex;align-items:center;gap:6px;max-width:calc(100% - 140px);white-space:nowrap;overflow:hidden}
.sm-title .ico{width:16px;height:16px;font-size:16px;flex:none;border-radius:4px}
.sm-title span{overflow:hidden;text-overflow:ellipsis}
.sm-body{position:relative;flex:1;min-height:0;--sb-h:0px;--safe-top:0px;--bot:8px;--safe-bottom:8px}
.sm-grip{position:absolute;right:0;bottom:0;width:24px;height:24px;cursor:nwse-resize;z-index:9}
.sm-grip::after{content:'';position:absolute;right:6px;bottom:6px;width:9px;height:9px;border-right:2.5px solid var(--text3);border-bottom:2.5px solid var(--text3);border-bottom-right-radius:7px}
.sm-catch{position:absolute;inset:0;z-index:400;cursor:grabbing}
.sm-catch.size{cursor:nwse-resize}
.sm-menu{position:absolute;left:8px;top:${BAR_H + 6}px;z-index:20;display:grid;grid-template-columns:1fr 1fr;gap:4px;padding:8px;border-radius:20px;
  background:var(--g-thick);box-shadow:var(--g-sh);backdrop-filter:var(--blur);animation:smIn .2s var(--ease) both}
.sm-pre{display:flex;align-items:center;gap:8px;border:0;background:none;color:var(--text);font:500 13px/1.2 var(--font-ui);padding:7px 10px;border-radius:12px;cursor:pointer;white-space:nowrap}
.sm-pre:hover,.sm-pre.on{background:var(--g-press)}
.sm-pre[data-p=full]{grid-column:1/-1}
.pv{position:relative;flex:none;width:24px;height:17px;border-radius:4px;box-shadow:inset 0 0 0 1.5px currentColor;opacity:.9}
.pv b{position:absolute;background:currentColor;border-radius:2px}
.sm-edge{position:absolute;left:0;top:40px;bottom:24px;width:14px;z-index:199}
.sm-strip{position:absolute;left:8px;top:42px;bottom:26px;width:${STRIP_W - 16}px;z-index:200;display:flex;flex-direction:column;gap:6px;padding:8px 5px;
  overflow-y:auto;scrollbar-width:none;border-radius:22px;background:var(--g-thick);box-shadow:var(--g-sh);
  transform:translateX(calc(-100% - 14px));transition:transform .32s var(--ease)}
.sm-edge:hover+.sm-strip,.sm-strip:hover,.sm-strip.on{transform:none}
.sm-th{flex:none;display:flex;flex-direction:column;align-items:center;gap:4px;border:0;background:none;padding:4px 2px;border-radius:14px;color:var(--text);cursor:pointer;font:500 11px/1.2 var(--font-ui)}
.sm-th:hover{background:var(--g-press)}
.sm-th-pic{position:relative;width:88px;height:60px;border-radius:10px;overflow:hidden;background:var(--bg2);box-shadow:0 0 0 1px var(--g-edge);display:grid;place-items:center}
.sm-th-pic>.ico{width:34px;height:34px;font-size:34px}
.sm-th-pic>.sm-snap{position:absolute;left:0;top:0;transform-origin:0 0;pointer-events:none}
.sm-th>span{max-width:90px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.sm-none{color:var(--text2);font:500 11px/1.3 var(--font-ui);text-align:center;padding:6px 2px}
.sm-pres{flex:none;display:grid;grid-template-columns:1fr 1fr;gap:2px;margin-top:auto;padding-top:6px;border-top:1px solid var(--g-edge)}
.sm-pres .sm-pre{justify-content:center;padding:7px 0}
`;

export class Stage {
  /** os: the PhoneOS; size: its SIZE table (os.js), the logical size of each display */
  constructor(os, size) {
    this.os = os; this.size = size;
    this.wins = [];          // { app, preset ('full'.. or 'free'), auto, x, y, w, h (free: px from the stage's corner), t, z }
    this.recent = [];        // app ids, newest first: minimised windows and windows a fuller stage pushed out
    this.thumbs = new Map(); // app id -> { node, w, h }: a copy of its window's box from when it last lost focus
    this.menu = null;        // the window whose size menu is open
    this.strip = false;      // the recent-apps strip held open (Menu held on a pad)
    this.dragging = null; this.clock = 0; this.key = null; this.asleep = false; this.holdT = null; this.saveT = null;
    for (const v of Object.values(os.views)) if (v.mode === 'tablet') v.root.addEventListener('pointerdown', (e) => this.pointerDown(v, e), true);
  }

  // ---------------------------------------------------------------- where it applies
  view() { return this.os.views[this.os.activeKey]; }
  /** a display that has Stage Manager: the inner (tablet) one, while no app holds the phone (a skill check game) */
  on(view = this.view()) { return !!(view && view.mode === 'tablet' && !this.os.s.forced && !this.off); }
  /** Control Centre's Stage Manager switch. Off: the tablet runs one app full screen, like the cover display. */
  setEnabled(on) {
    const os = this.os, s = os.s;
    if (on === !this.off) return;
    if (!on) {
      // the focused app stays open full screen; the others go to the strip (they hear close unless home already closed them)
      for (const w of [...this.wins]) if (w.app !== s.app) this.remove(w.app, true, !!s.app && !this.asleep);
      this.wins = []; this.strip = false; this.menu = null; this.asleep = false;
    }
    this.off = !on;
    if (on && s.app) this.adopt(s.app);
    this.save(); os.update();
  }
  /** windows showing on this display: an app is open on it (none: its home screen; the stage waits) */
  shown(view = this.view()) { const s = this.os.s; return this.on(view) && !!s.app && !s.locked; }
  get(id) { return this.wins.find((w) => w.app === id) || null; }
  has(id) { return !!this.get(id); }
  /** an app's window shows on the display in use (app.active is true for it) */
  visible(id) { return this.shown() && this.has(id); }
  winEl(view) { return this.shown(view) ? view.front.querySelector(`.sm-win[data-win="${this.os.s.app}"]`) : null; }

  // ---------------------------------------------------------------- geometry
  /** the stage's box on a display: under the status bar, over the home bar (and the controller's hint bar) */
  area(view) {
    const [W, H] = this.size[view.key], top = 42, bottom = this.os.isConsole() ? 60 : 26;
    return { x: 10, y: top, w: W - 20, h: H - top - bottom };
  }
  clamp(w, a) {
    const mw = Math.min(WIN_MIN[0], a.w), mh = Math.min(WIN_MIN[1], a.h);
    w.w = Math.round(Math.min(a.w, Math.max(mw, +w.w || 0)));
    w.h = Math.round(Math.min(a.h, Math.max(mh, +w.h || 0)));
    w.x = Math.round(Math.min(a.w - w.w, Math.max(0, +w.x || 0)));
    w.y = Math.round(Math.min(a.h - w.h, Math.max(0, +w.y || 0)));
    return w;
  }
  /** a window's box on a display, in the display's px */
  rect(w, view) {
    const a = this.area(view);
    if (w.preset === 'free') { const c = this.clamp({ x: w.x, y: w.y, w: w.w, h: w.h }, a); return { x: a.x + c.x, y: a.y + c.y, w: c.w, h: c.h }; }
    const [fx, fy, fw, fh] = (view.portrait ? UPRIGHT : LAND)[w.preset] || LAND.full;
    return { x: Math.round(a.x + fx * (a.w + GAP)), y: Math.round(a.y + fy * (a.h + GAP)), w: Math.round(fw * (a.w + GAP) - GAP), h: Math.round(fh * (a.h + GAP) - GAP) };
  }
  /** the view an app in a window is given (docs/MODULES.md "The view"): its box's size, not the display's */
  infoOf(r, view) {
    const width = r.w, height = r.h - BAR_H;
    return { size: width < NARROW ? 'phone' : 'tablet', key: view.key, portrait: view.portrait, console: this.os.isConsole(), width, height, window: true };
  }
  infoFor(id, view) { const w = this.get(id); return w ? this.infoOf(this.rect(w, view), view) : view.info; }

  // ---------------------------------------------------------------- windows
  raise(w) {
    if (!w) return;
    w.t = ++this.clock;
    [...this.wins].sort((a, b) => a.t - b.t).forEach((x, i) => { x.z = i + 1; });
  }
  /** while nobody has placed a window by hand, the stage lays itself out by how many windows it has */
  retile() { if (this.wins.every((w) => w.auto)) AUTO[this.wins.length].forEach((p, i) => { this.wins[i].preset = p; }); }
  /** a new window. A full stage first minimises its least recently focused one (quiet: no close hook, it has had one). */
  add(id, quiet = false) {
    while (this.wins.length >= STAGE_MAX) this.remove(this.wins.reduce((p, q) => (q.t < p.t ? q : p)).app, true, !quiet);
    const n = this.wins.length, v = this.on() ? this.view() : this.os.views.tablet, a = this.area(v);
    const w = { app: id, preset: 'free', auto: this.wins.every((x) => x.auto), x: 40 + n * 36, y: 18 + n * 30, w: Math.round(a.w * 0.56), h: Math.round(a.h * 0.74), t: 0, z: 0 };
    this.wins.push(w);
    this.retile();
    this.raise(w);
    return w;
  }
  /** take a window off the stage: to the recent-apps strip (minimise) or gone (close). hook: the app hears close. */
  remove(id, toRecent, hook = true) {
    const w = this.get(id), os = this.os;
    if (!w) return;
    this.snap(id);
    this.wins = this.wins.filter((x) => x !== w);
    if (this.menu === id) this.menu = null;
    if (toRecent) this.recent = [id, ...this.recent.filter((x) => x !== id)].slice(0, RECENT_MAX);
    else { this.recent = this.recent.filter((x) => x !== id); this.thumbs.delete(id); }
    // inside a render (a stage that grew past four while it was drawn) the hook waits: hooks never run during one
    if (hook) { const m = os.mods.get(id); if (os._rendering) queueMicrotask(() => os.call(m, 'close')); else os.call(m, 'close'); }
    this.retile();
    if (os.s.app === id) {
      const next = this.wins.reduce((p, q) => (!p || q.t > p.t ? q : p), null);
      os.s.app = next ? next.app : null;
      this.raise(next);
    }
    this.save(); os.update();
  }
  /** os.openApp on a display with Stage Manager: the app's window comes to the front (made if it has none) */
  open(id, args = {}) {
    const os = this.os, s = os.s, fromHome = !s.app || this.asleep;
    this.wins = this.wins.filter((w) => os.mods.has(w.app));
    if (!this.has(id)) this.add(id, fromHome);
    else if (s.app && s.app !== id) this.snap(s.app);
    if (fromHome) for (const w of this.wins) if (w.app !== id && w.app !== s.app) os.call(os.mods.get(w.app), 'open', {});   // the stage comes back: its apps open again
    this.asleep = false;
    this.raise(this.get(id));
    this.recent = this.recent.filter((x) => x !== id);
    this.strip = false; this.menu = null;
    s.locked = false; s.cc = false; s.app = id; s.moving = null;
    os.call(os.mods.get(id), 'open', args || {});
    this.save(); os.update();
    return true;
  }
  /** an app opened while the stage was not drawn (on the cover display, or let go by a held app) joins it */
  adopt(id) {
    if (!id || this.has(id) || !this.os.mods.has(id)) return;
    if (this.asleep) {
      this.asleep = false;
      const others = this.wins.map((w) => w.app);
      queueMicrotask(() => { for (const a of others) if (this.has(a)) this.os.call(this.os.mods.get(a), 'open', {}); });
    }
    this.add(id, false);
    this.save();
  }
  /** os.goHome: the stage is put aside (its apps hear close; the focused one hears it from the OS). It comes back
   *  with the next app opened. */
  home() {
    const s = this.os.s;
    this.strip = false; this.menu = null;
    if (!s.app || this.asleep) return;
    if (this.visible(s.app)) this.snap(s.app);
    for (const w of this.wins) if (w.app !== s.app) this.os.call(this.os.mods.get(w.app), 'close');
    this.asleep = true;
  }
  /** os.openApp on the cover display: the app it replaces leaves the stage for the strip (the OS closed it) */
  drop(id) { if (this.has(id)) this.remove(id, true, false); }
  focusWin(id) {
    const w = this.get(id), s = this.os.s;
    if (!w) return;
    if (s.app && s.app !== id) this.snap(s.app);
    s.app = id;
    this.raise(w);
    this.save(); this.os.update();
  }
  cycle(dir) {
    const list = this.wins.filter((w) => this.os.mods.has(w.app)), i = list.findIndex((w) => w.app === this.os.s.app);
    if (list.length < 2) return;
    this.focusWin(list[(i + dir + list.length) % list.length].app);
  }
  preset(id, p) {
    const w = this.get(id);
    if (!w || !LAND[p]) return;
    w.preset = p;
    for (const x of this.wins) x.auto = false;      // placed by hand: the stage stops laying itself out
    this.menu = null;
    this.focusWin(id);
  }
  toggleMenu(id) {
    if (!this.has(id)) return;
    this.menu = this.menu === id ? null : id;
    this.strip = false;
    this.focusWin(id);
  }
  openStrip() { this.strip = true; this.menu = null; this.os.update(); }

  // ---------------------------------------------------------------- input
  /** a controller / keyboard command before the OS sees it; true: taken. LB / RB cycle the windows, Menu held opens
   *  the strip (a tap still toggles the Control Centre, on its release), and the strip and the size menu own the D-pad. */
  command(cmd, down) {
    const os = this.os, v = this.view();
    if (!this.shown(v) || os.overlays().length) { clearTimeout(this.holdT); this.holdT = null; return false; }
    if (cmd === 'menu') {
      if (down) {
        if (this.strip) { this.strip = false; os.update(); return true; }
        if (os.s.cc) return false;
        clearTimeout(this.holdT);
        this.holdT = setTimeout(() => { this.holdT = null; this.openStrip(); }, HOLD_MS);
      } else if (this.holdT) { clearTimeout(this.holdT); this.holdT = null; os.s.cc = !os.s.cc; os.update(); }
      return true;
    }
    if (os.s.cc) return false;
    if (this.strip || this.menu) {
      if (cmd === 'a') return v.focus.press(down);
      if (!down) return true;
      if (cmd === 'up' || cmd === 'down' || cmd === 'left' || cmd === 'right') { v.focus.move(cmd); return true; }
      if (cmd === 'b' || cmd === 'x') { this.strip = false; this.menu = null; os.update(); }
      return true;
    }
    if ((cmd === 'lb' || cmd === 'rb') && this.wins.length > 1) { if (down) this.cycle(cmd === 'lb' ? -1 : 1); return true; }
    return false;
  }
  /** X in a window whose app has no X of its own: the size menu */
  xAction() {
    if (!this.shown()) return null;
    const id = this.os.s.app;
    return { label: 'Size', run: () => this.toggleMenu(id) };
  }
  tabLabel(view) { return this.shown(view) && this.wins.length > 1 ? 'Windows' : null; }
  /** the strip or a size menu takes the D-pad's highlight */
  scope(view) {
    if (!this.shown(view)) return null;
    const pick = (sel, name) => { const el = view.front.querySelector(sel); return el ? { el, name } : null; };
    return (this.menu && pick('.sm-menu', 'stage:menu')) || (this.strip && pick('.sm-strip', 'stage:strip')) || null;
  }
  /** data-act="os:stage" (the dots, the strip, the size menu) */
  act(d) {
    const id = d.app;
    switch (d.op) {
      case 'open': if (id) this.os.openApp(id); return;
      case 'close': this.remove(id, false); return;
      case 'min': this.remove(id, true); return;
      case 'menu': this.toggleMenu(id); return;
      case 'preset': this.preset(id, d.p); return;
      default: return;
    }
  }
  pointerDown(view, e) {
    if (!this.shown(view)) return;
    const os = this.os;
    if (this.menu && !e.target.closest('.sm-menu, .sm-dot.p')) { this.menu = null; os.update(); }
    if (this.strip && !e.target.closest('.sm-strip')) { this.strip = false; os.update(); }
    const win = e.target.closest('.sm-win');
    if (!win || !view.root.contains(win)) return;
    const id = win.dataset.win;
    if (id !== os.s.app) this.focusWin(id);
    const h = e.target.closest('[data-smdrag]');
    if (h && e.button === 0 && !e.target.closest('.sm-dot')) this.drag(view, id, h.dataset.smdrag, e);
  }
  /**
   * Drag a window's title (move) or its corner (size). Once the pointer has moved, a see-through layer covers the
   * display and the pointer is read on it with offsetX / offsetY: those are in the layer's own px, through whatever
   * the display is drawn with (the overlay's leaning 3D Duo, the prop page's 2x atlas), so the window follows exactly.
   */
  drag(view, id, kind, e) {
    const w = this.get(id);
    if (!w) return;
    const os = this.os, a = this.area(view), r0 = this.rect(w, view), sx = e.clientX, sy = e.clientY;
    let layer = null, p0 = null, p = null, raf = 0;
    const apply = () => {
      raf = 0;
      if (!p0 || !p) return;
      const dx = p.x - p0.x, dy = p.y - p0.y;
      w.preset = 'free';
      for (const x of this.wins) x.auto = false;
      Object.assign(w, kind === 'size' ? { x: r0.x - a.x, y: r0.y - a.y, w: r0.w + dx, h: r0.h + dy } : { x: r0.x - a.x + dx, y: r0.y - a.y + dy, w: r0.w, h: r0.h });
      this.clamp(w, a);
      os.update();                                   // one render per frame: an app's update(changed) follows a resize per frame at most
    };
    const move = (ev) => {
      if (!layer) {
        if (Math.hypot(ev.clientX - sx, ev.clientY - sy) < 5) return;
        layer = document.createElement('div');
        layer.className = 'sm-catch' + (kind === 'size' ? ' size' : '');
        view.root.appendChild(layer);
        this.dragging = id; os.update();
        return;
      }
      if (ev.target !== layer) return;
      const q = { x: ev.offsetX, y: ev.offsetY };
      if (!p0) { p0 = q; return; }
      p = q;
      if (!raf) raf = requestAnimationFrame(apply);
    };
    const up = () => {
      removeEventListener('pointermove', move); removeEventListener('pointerup', up);
      if (!layer) return;
      cancelAnimationFrame(raf); apply();
      layer.remove();
      this.dragging = null;
      os._noClickUntil = performance.now() + 250;   // the drag's release is not a click
      this.save(); os.update();
    };
    addEventListener('pointermove', move); addEventListener('pointerup', up);
  }

  // ---------------------------------------------------------------- drawing
  glyph(p, up) {
    const [x, y, w, h] = (up ? UPRIGHT : LAND)[p];
    return `<i class="pv"><b style="left:${x * 100 + 8}%;top:${y * 100 + 10}%;width:${w * 100 - 16}%;height:${h * 100 - 20}%"></b></i>`;
  }
  presetBtn(id, p, view, label = true) {
    const w = this.get(id), name = (view.portrait && LABEL_UP[p]) || LABEL[p];
    return `<button class="sm-pre${w && w.preset === p ? ' on' : ''}" data-act="os:stage" data-op="preset" data-p="${p}" data-app="${id}" data-hint="${name}" aria-label="${name}">` +
      `${this.glyph(p, view.portrait)}${label ? `<span>${name}</span>` : ''}</button>`;
  }
  /** the stage on a display (os.tplFront, in place of the one app's window). style: the app window's zoom origin. */
  tpl(view, style) {
    const os = this.os, s = os.s;
    this.adopt(s.app);
    const dot = (op, c, label, id) => `<button class="sm-dot ${c}" data-act="os:stage" data-op="${op}" data-app="${id}" data-nofocus aria-label="${label}" title="${label}"></button>`;
    let html = '', covered = false;
    for (const w of this.wins) {
      const m = os.mods.get(w.app);
      if (!m) continue;
      const id = w.app, r = this.rect(w, view), name = esc(m.def.name || id);
      if (r.x < STRIP_W + 10) covered = true;
      html += `<div class="sm-win${id === s.app ? ' on' : ''}${this.dragging === id ? ' drag' : ''}" data-k="w-${id}" data-win="${id}" ` +
        `style="left:${r.x}px;top:${r.y}px;width:${r.w}px;height:${r.h}px;z-index:${w.z}">` +
        `<div class="sm-bar" data-smdrag="move"><div class="sm-dots">${dot('close', 'c', 'Close', id)}${dot('min', 'm', 'Minimise', id)}${dot('menu', 'p', 'Window size', id)}</div>` +
        `<div class="sm-title">${appIcon(id, m.def.icon)}<span>${name}</span></div></div>` +
        `<div class="sm-body">${os.tplApp(id, this.infoOf(r, view))}</div>` +
        (this.menu === id ? `<div class="sm-menu" data-k="sm-menu">${PRESETS.map((p) => this.presetBtn(id, p, view)).join('')}</div>` : '') +
        `<div class="sm-grip" data-smdrag="size" data-nofocus></div></div>`;
    }
    const recent = this.recent.filter((id) => os.mods.has(id) && !this.has(id));
    let strip = '';
    if (recent.length || this.strip) {
      const th = recent.map((id) => {
        const m = os.mods.get(id), name = esc(m.def.name || id);
        return `<button class="sm-th" data-k="th-${id}" data-act="os:stage" data-op="open" data-app="${id}" data-hint="Open" aria-label="${name}">` +
          `<div class="sm-th-pic" data-mount="@thumb:${id}" data-nofocus>${appIcon(id, m.def.icon)}</div><span>${name}</span></button>`;
      }).join('');
      const pres = this.strip && s.app ? `<div class="sm-pres">${PRESETS.map((p) => this.presetBtn(s.app, p, view, false)).join('')}</div>` : '';
      strip = `<div class="sm-edge" data-nofocus></div><div class="sm-strip${this.strip || !covered ? ' on' : ''}" data-k="sm-strip" data-scroll>` +
        `${th || '<div class="sm-none">No recent apps</div>'}${pres}</div>`;
    }
    return `<div class="app-win stage" style="${style}">${html}${strip}</div>`;
  }
  /** after a render: the strip's thumbnails get their pictures (outside the morph: data-mount keeps it out) */
  paint() {
    const v = this.view();
    if (!this.shown(v)) return;
    for (const box of v.front.querySelectorAll('.sm-th-pic')) {
      const t = this.thumbs.get(box.dataset.mount.slice(7));
      if (!t || box._t === t) continue;
      box._t = t;
      const k = Math.min(box.clientWidth / t.w, box.clientHeight / t.h) || 0.1;
      Object.assign(t.node.style, { width: t.w + 'px', height: t.h + 'px', transform: `scale(${k})` });
      box.replaceChildren(t.node);
    }
  }
  /** keep a picture of a window's box for the strip: a dead copy of its DOM (canvases copied by hand) */
  snap(id) {
    const v = this.view(), body = v && this.on(v) && v.front.querySelector(`.sm-win[data-win="${id}"] .sm-body`);
    if (!body || !body.clientWidth) return;
    const node = body.cloneNode(true);
    for (const el of [node, ...node.querySelectorAll('*')]) for (const a of DEAD_ATTRS) if (el.hasAttribute(a)) el.removeAttribute(a);
    node.className = 'sm-body sm-snap';
    node.setAttribute('inert', '');
    const from = body.querySelectorAll('canvas'), to = node.querySelectorAll('canvas');
    to.forEach((c, i) => { try { c.getContext('2d').drawImage(from[i], 0, 0); } catch { /* a WebGL or tainted canvas: left blank */ } });
    this.thumbs.set(id, { node, w: body.clientWidth, h: body.clientHeight });
  }

  // ---------------------------------------------------------------- kept per SIM
  // In the page's own storage (shared by the overlay page and the prop's screen: one origin), keyed by the SIM's
  // number. Nothing goes to the server: its settings are a fixed list (server/contract.lua cleanSettings).
  load(sess = {}) {
    const key = 'whip_phone:stage:' + String(sess.number || sess.sim || '').replace(/[^\w-]/g, '').slice(0, 32);
    if (key === this.key) return;
    this.key = key;
    this.wins = []; this.recent = []; this.thumbs.clear(); this.menu = null; this.strip = false; this.asleep = !!this.os.s.app; this.off = false;
    let o = null;
    try { o = JSON.parse(localStorage.getItem(key) || 'null'); } catch { o = null; }
    if (!o || typeof o !== 'object') return;
    this.off = o.off === true;
    const num = (v, d) => (Number.isFinite(+v) ? Math.round(+v) : d);
    for (const w of Array.isArray(o.wins) ? o.wins.slice(0, STAGE_MAX) : []) {
      if (!w || typeof w.app !== 'string' || !ID_RE.test(w.app) || this.has(w.app)) continue;
      const preset = w.preset === 'free' || LAND[w.preset] ? w.preset : 'full';
      this.wins.push({ app: w.app, preset, auto: !!w.auto, x: num(w.x, 0), y: num(w.y, 0), w: num(w.w, 600), h: num(w.h, 480), t: 0, z: 0 });
      this.raise(this.wins[this.wins.length - 1]);
    }
    this.recent = (Array.isArray(o.recent) ? o.recent : []).filter((id) => typeof id === 'string' && ID_RE.test(id) && !this.has(id)).slice(0, RECENT_MAX);
  }
  save() {
    if (!this.key) return;
    clearTimeout(this.saveT);
    this.saveT = setTimeout(() => {
      const wins = this.wins.map(({ app, preset, auto, x, y, w, h }) => ({ app, preset, auto, x, y, w, h }));
      try { localStorage.setItem(this.key, JSON.stringify({ wins, recent: this.recent, off: !!this.off })); } catch { /* no storage: the stage lasts the session */ }
    }, SAVE_MS);
  }
}
