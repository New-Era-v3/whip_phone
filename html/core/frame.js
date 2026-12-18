// Royal frame: the phone as a flat device (Royal Phone's design), in place of the three.js Duo (duo.js). Folded it sits
// in the bottom-right corner as a slim phone in a thin metal frame; unfolding swings it open on its hinge and it grows
// into the tablet in the middle of the screen. The OS screens (os.js hosts) are laid flat inside the frame with a plain
// translate + scale, so text stays crisp at every size.
//
// It answers exactly what main.js and os.js ask of the Duo: show / hide / toggle / goTo / setPeek / setWallpaper /
// pointer / relayout, ready, hidden, settled, state; and reports onChange(o, state) and onArea(area) the same way, so
// Lua, whip's HUD (which moves out of the device's way) and every app are none the wiser.
import { SIZE } from './os.js';

const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
const lerp = (a, b, t) => a + (b - a) * t;
const ease = (t) => 1 - Math.pow(1 - t, 3);
const easeInOut = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);

const FRAME_CSS = `
.rf-device{position:absolute;left:0;top:0;transform-origin:0 0;pointer-events:none;box-sizing:border-box;padding:var(--rf-bezel,2px);
  background:none;box-shadow:0 40px 90px -20px rgba(0,0,0,.85),0 0 0 1px rgba(255,255,255,.06);will-change:transform}
.rf-device::after{content:'';position:absolute;inset:var(--rf-bezel,2px);background:#000;opacity:0}
/* THE SHELL is painted round the screen only (.rf-hinge, masked to the bezel): behind the screen there is nothing, so
   the camera's see-through screen shows the world, not the body */
.rf-hinge{position:absolute;inset:0;border-radius:inherit;box-sizing:border-box;padding:var(--rf-bezel,2px);
  background:linear-gradient(to bottom,rgba(163,163,163,.7),rgba(64,64,64,.9),rgba(115,115,115,.7));
  -webkit-mask:linear-gradient(#000 0 0) content-box,linear-gradient(#000 0 0);-webkit-mask-composite:xor;mask-composite:exclude}
.rf-device.moving::after{opacity:1}   /* black under the screens only while they cross-fade: still, the screen is see-through for the camera */
.os-host.rf{overflow:hidden}
/* the 'ls' theme: a chunky black shell (a speaker on the brow), a black glass
   edge round rounded screens */
html[data-theme="ls"] .rf-device{border-radius:var(--rf-dr,34px);
  box-shadow:inset 0 0 0 1.5px rgba(255,255,255,.12),inset 0 2px 1px rgba(255,255,255,.1),inset 0 -2px 2px rgba(0,0,0,.5),
    inset 0 0 0 12px rgba(0,0,0,0),0 40px 90px -20px rgba(0,0,0,.85),0 0 0 1px rgba(0,0,0,.7)}
html[data-theme="ls"] .rf-device::after{opacity:1;background:transparent;border-radius:var(--rf-r,0px);inset:var(--rf-bezel);
  box-shadow:0 0 0 var(--rf-glass,9px) #050506}   /* the black glass round the screen, its corners the screen's own (frame.js --rf-r);
     both thinner on the tablet (frame.js #skin) */
html[data-theme="ls"] .rf-device::before{content:'';position:absolute;z-index:1;left:50%;top:5px;width:58px;height:4px;margin-left:-29px;border-radius:3px;
  background:#000;box-shadow:inset 0 1px 1px rgba(0,0,0,.9),0 1px 0 rgba(255,255,255,.08)}
html[data-theme="ls"] .rf-hinge{background:linear-gradient(155deg,#2a2b2e 0%,#141516 18%,#0a0a0b 52%,#060607 78%,#1d1e20 100%)}
html[data-theme="ls"] .rf-device.moving::after{background:#000}   /* black under the screens while they cross-fade, as Royal's */
`;
export class RoyalFrame {
  /** layer: the element the OS hosts live in (#os-layer); the frame is drawn under them */
  constructor({ os, layer, onChange, onArea = null, topBar = null, hidden = false, phoneScale = 0.5 }) {
    this.os = os; this.onChange = onChange; this.onArea = onArea; this.topBar = topBar;
    this.phoneScale = phoneScale; this.wobble = 1; this.tiltAmount = 0;
    this.o = 0; this.aim = 0; this.anim = null; this.settled = null; this.inner = 'tablet';
    this.hidden = !!hidden; this.peekN = 0; this.lift = 0; this.liftAnim = null;
    this.pose = 0; this.poseAnim = null;   // 0 in its corner, 1 held up as a camera (setPose)
    this.scrubbing = false; this.scrubTo = null;
    if (this.hidden) os.setHidden(true);

    const style = document.createElement('style'); style.textContent = FRAME_CSS; document.head.appendChild(style);
    this.el = document.createElement('div'); this.el.className = 'rf-device';
    this.el.innerHTML = '<div class="rf-hinge"></div>';
    layer.insertBefore(this.el, layer.firstChild);
    for (const key of Object.keys(os.hosts)) os.hosts[key].classList.add('rf');
    for (const key of ['phone', 'tablet', 'tabletP']) os.views[key].setScale(1);   // flat: Chromium draws it crisp

    this.view = { w: innerWidth, h: innerHeight };
    addEventListener('resize', () => this.#resize());
    addEventListener('whip-phone:pose', (e) => this.setPose(e.detail));   // the camera app (modules/camera)
    this.#resize();
    this.ready = new Promise((res) => requestAnimationFrame(() => { this.#settle(); res(); }));
    requestAnimationFrame(this.#loop);
  }

  // ---- public (the Duo's surface)
  get mode() { return this.settled; }
  /** 'hidden' | 'peek' | 'phone' | 'tablet' | null (moving) */
  get state() { return this.hidden ? (this.peekN ? 'peek' : 'hidden') : this.settled ? (this.settled === 'phone' ? 'phone' : 'tablet') : null; }
  setWallpaper() {}            // the OS paints its own wallpaper inside each screen
  capture() { return Promise.resolve(); }
  /** something wants to move the device: end a nap so it moves on the next frame */
  wake() {
    if (this.#nap === null) return;
    clearTimeout(this.#nap); this.#nap = null; requestAnimationFrame(this.#loop);
  }
  relayout() { this.#resize(); }
  /** the camera app: 'camera' holds the phone up in the middle of the screen (its screen the viewfinder), else back */
  setPose(pose) {
    const to = pose === 'camera' ? 1 : 0;
    if ((this.poseAnim ? this.poseAnim.to : this.pose) === to) return;
    this.poseAnim = { from: this.pose, to, t0: performance.now(), dur: 380 };
    this.wake();
  }
  pointer() {}
  pointerLeave() {}
  async toggle() { return this.hidden ? this.show('phone') : this.goTo(this.o < 0.5 ? 1 : 0); }

  async hide() {
    if (this.hidden) return;
    this.hidden = true; this.os.setHidden(true); this.#emit(); this.#reportArea();
    if (this.o > 0) this.#fold(0, 0.55);
    this.#liftTo(this.#liftTarget(), 420, this.anim ? this.anim.t0 + this.anim.dur * 0.5 : undefined);
  }
  async show(target = 'phone') {
    const was = this.hidden;
    this.hidden = false; this.os.setHidden(false); this.#emit();
    const to = target === 'tablet' ? 1 : 0;
    this.aim = to; this.#reportArea();
    if (to !== this.o) this.#fold(to, was ? 0.75 : 0.6);
    this.#liftTo(0, was ? 480 : 300);
  }
  setPeek(n) {
    this.peekN = n; this.#emit(); this.#reportArea();
    if (this.hidden && !this.anim) this.#liftTo(this.#liftTarget(), 460);
  }
  async goTo(target, seconds = 0.6) {
    if (this.hidden) { this.hidden = false; this.os.setHidden(false); this.#emit(); this.#liftTo(0, 400); }
    this.#fold(target, seconds);
  }
  scrubStart() { this.scrubbing = true; this.anim = null; this.scrubTo = this.o; this.#leaveRest(); }
  scrub(o) { if (!this.scrubbing) this.scrubStart(); this.scrubTo = clamp(o, 0, 1); }
  scrubEnd() { this.scrubbing = false; }

  // ---- internals
  #emit() { this.onChange?.(this.o, this.state); }

  #fold(target, seconds) {
    target = clamp(target, 0, 1);
    if (!this.hidden) { this.aim = target; this.#reportArea(); }
    if (target === this.o && !this.anim) return;
    this.#leaveRest();
    const from = this.o;
    this.anim = { from, to: target, t0: performance.now(), dur: Math.max(220, seconds * 1000 * Math.max(0.4, Math.abs(target - from))) };
    this.wake();
  }

  /** the phone or the tablet stops being the live screen while the device moves */
  #leaveRest() {
    if (!this.settled) return;
    this.os.endBoot?.();
    this.os.activeKey = null;
    document.activeElement?.blur?.();
    this.settled = null;
    this.onChange?.(this.o, null);
  }

  #settle() {
    const key = this.o >= 1 ? this.inner : 'phone';
    this.settled = key;
    this.os.setMode(key === 'phone' ? 'phone' : 'tablet', key);
    this.os.renderNow();
    if (this.hidden && !this.liftAnim) this.#liftTo(this.#liftTarget(), 460);
    this.#place();
    this.#emit();
  }

  /** THE TABLET'S SKIN (Dec 1, "the tablet view doesn't look that great"): unfolded, the body is slimmer than the
   *  phone's (theme.tabletBezel / tabletScreenRadius / tabletBody), blended along the fold so nothing jumps. Only the
   *  drawing: the screen rectangle (#rect) is laid out with the phone's bezel either way. */
  #skin() {
    const th = this.os.theme, k = ease(clamp(this.o, 0, 1));
    const tb = th.tabletBezel ?? this.bezel, tr = th.tabletScreenRadius ?? this.radius;
    const sk = { b: Math.round(lerp(this.bezel, tb, k) * 10) / 10, r: lerp(this.radius, tr, k) };
    const key = sk.b + '|' + sk.r.toFixed(1);
    if (key !== this.skinKey) {
      this.skinKey = key;
      const st = this.el.style;
      st.setProperty('--rf-bezel', sk.b + 'px');
      st.setProperty('--rf-r', sk.r.toFixed(1) + 'px');
      st.setProperty('--rf-glass', lerp(Math.max(0, this.bezel - 6), Math.max(0, tb - 4), k).toFixed(1) + 'px');
      if (th.tabletBody) st.setProperty('--rf-dr', lerp(34, th.tabletBody, k).toFixed(1) + 'px');
      else st.removeProperty('--rf-dr');
    }
    return sk;
  }

  /** where the device sits for a fold amount o (0 phone, 1 tablet): its screen rectangle and the screen's scale */
  #rect(o) {
    const { w, h } = this.view, m = Math.max(16, 0.04 * Math.min(w, h)), top = this.topBar ? this.topBar.offsetHeight : 0;
    const area = h - top;
    const bezel = this.bezel;
    const [pw0, ph0] = SIZE.phone;
    const phoneH = clamp(this.phoneScale * h, 360, h - 24);
    // a scale within a hair of 1 is made 1 (exactly the size it was laid out at)
    const snap = (v) => (Math.abs(v - 1) < 0.02 ? 1 : v);
    const sp = snap((phoneH - 2 * bezel) / ph0);
    const phoneN = { w: pw0 * sp, h: ph0 * sp, cx: w - m - (pw0 * sp) / 2 - bezel, cy: h - m - (ph0 * sp) / 2 - bezel, s: sp };
    // THE CAMERA POSE (setPose): held up in the middle of the screen, bigger, its screen the viewfinder
    const pz = ease(this.pose);
    let phone = phoneN;
    if (pz > 0) {
      const sc = snap((clamp(0.88 * h, 360, h - 24) - 2 * bezel) / ph0);
      const C = { w: pw0 * sc, h: ph0 * sc, cx: w / 2, cy: h / 2, s: sc };
      phone = { w: lerp(phoneN.w, C.w, pz), h: lerp(phoneN.h, C.h, pz), cx: lerp(phoneN.cx, C.cx, pz), cy: lerp(phoneN.cy, C.cy, pz), s: lerp(phoneN.s, C.s, pz) };
    }
    // Royal's unfold: the same height, wider, across the middle of the screen (a portrait screen rolls it upright)
    const [tw0, th0] = SIZE[this.inner];
    const st = this.inner === 'tabletP'
      ? Math.min((0.86 * area - 2 * bezel) / th0, (0.94 * w - 2 * bezel) / tw0)
      : Math.min(snap(phoneN.h / th0), (w - 2 * m - 2 * bezel) / tw0);
    const tab = { w: tw0 * st, h: th0 * st, cx: w / 2, cy: this.inner === 'tabletP' ? top + area / 2 : phoneN.cy + (phoneN.h - th0 * st) / 2, s: st };
    const t = ease(o);
    return {
      w: lerp(phone.w, tab.w, t), h: lerp(phone.h, tab.h, t), cx: lerp(phone.cx, tab.cx, t), cy: lerp(phone.cy, tab.cy, t),
      phone, tab,
    };
  }

  #liftTarget() {
    if (!this.hidden) return 0;
    const r = this.#rect(0).phone, { h } = this.view, top = r.cy - r.h / 2;
    if (this.peekN > 0) return h - 4 - top - this.os.peekHeight(this.peekN) * r.s;
    return h - top + this.bezel + 40;   // out of sight, shadow included
  }
  #liftTo(to, dur, t0 = performance.now()) {
    if (Math.abs(to - this.lift) < 0.5 && !this.liftAnim) { this.lift = to; return; }
    this.liftAnim = { from: this.lift, to, t0, dur: Math.max(1, dur), down: to > this.lift };
    this.wake();
  }

  #area() {
    if (this.hidden && !this.peekN) return null;
    const { w, h } = this.view, r = this.#rect(this.hidden ? 0 : this.aim), lift = this.#liftTarget(), b = this.bezel;
    const f = (v, of) => Math.round(clamp(v / of, 0, 1) * 10000) / 10000;
    const a = { left: f(r.cx - r.w / 2 - b, w), top: f(r.cy + lift - r.h / 2 - b, h), right: f(r.cx + r.w / 2 + b, w), bottom: f(r.cy + lift + r.h / 2 + b, h) };
    return a.right > a.left && a.bottom > a.top ? a : null;
  }
  #reportArea() { this.onArea?.(this.#area()); }

  #resize() {
    this.view = { w: innerWidth, h: innerHeight };
    this.bezel = this.os.theme.bezel || 2;   // Royal's frame: a 2 px metal edge; a theme may ask for a body (the 'ls' theme's)
    this.el.style.setProperty('--rf-bezel', this.bezel + 'px');
    this.radius = this.os.theme.screenRadius || 0;   // the screen's corners, on screen (px)
    this.el.style.setProperty('--rf-r', this.radius + 'px');
    this.skinKey = null;
    const inner = this.view.w < this.view.h * 0.85 ? 'tabletP' : 'tablet';
    this.os.inner = inner;
    if (inner !== this.inner) {
      this.inner = inner;
      if (this.settled && this.settled !== 'phone') { this.#hideHost(this.settled); this.settled = null; }
    }
    if (!this.liftAnim && !this.anim) this.lift = this.#liftTarget();
    this.#reportArea();
    this.#place();
  }

  #hideHost(key) {
    const s = this.os.hosts[key].style;
    s.visibility = 'hidden'; s.opacity = '0'; s.pointerEvents = 'none';
  }

  /** lay out the frame and the screens for the current fold, lift and hinge swing */
  #place() {
    if ((this.os.theme.bezel || 2) !== this.bezel) { this.#resize(); return; }   // the theme changed
    const r = this.#rect(this.o), sk = this.#skin(), b = sk.b;
    // the hinge: the device turns a little on its vertical axis while it opens or closes (Royal's swing)
    const swing = Math.sin(Math.PI * this.o) * this.wobble * (this.aim > 0.5 ? -8 : 7);
    const cx = r.cx, cy = r.cy + this.lift;
    const turn = swing ? ` perspective(1600px) rotateY(${swing.toFixed(2)}deg)` : '';
    const dw = r.w + 2 * b, dh = r.h + 2 * b;
    Object.assign(this.el.style, {
      width: dw + 'px', height: dh + 'px',
      transform: turn ? `translate(${cx}px,${cy}px)${turn} translate(${-dw / 2}px,${-dh / 2}px)` : `translate(${Math.round(cx - dw / 2)}px,${Math.round(cy - dh / 2)}px)`,
      opacity: this.lift > this.view.h * 0.95 ? '0' : '1',
    });
    this.el.classList.toggle('open', this.o >= 1);
    this.el.classList.toggle('moving', !this.settled);
    // the screens: the phone's fades out over the first half of a fold, the tablet's in over the second; each is
    // scaled to fit the screen as it is at that moment, centred (the black of the screen fills the rest)
    const keys = ['phone', this.inner];
    const other = this.inner === 'tablet' ? 'tabletP' : 'tablet';
    this.#hideHost(other);
    for (const key of keys) {
      const host = this.os.hosts[key], [w0, h0] = SIZE[key];
      const s = Math.min(r.w / w0, r.h / h0);
      const vis = key === 'phone' ? 1 - clamp(this.o * 2, 0, 1) : clamp(this.o * 2 - 1, 0, 1);
      const live = this.settled === key;
      // STILL, the screen is laid out at its size (CSS zoom: the browser sets the text at that size, sharp) on whole
      // pixels; moving or turning on the hinge, it is a scaled picture of itself (soft for that half second only).
      // zoom scales the element's own transform too, so the offset is given in its zoomed pixels.
      const still = !turn && this.settled !== null;
      Object.assign(host.style, {
        zoom: still ? String(s) : '1',
        transform: still ? `translate(${Math.round(cx - (w0 * s) / 2) / s}px,${Math.round(cy - (h0 * s) / 2) / s}px)`
          : `translate(${cx}px,${cy}px)${turn} translate(${(-w0 * s) / 2}px,${(-h0 * s) / 2}px) scale(${s})`,
        borderRadius: sk.r ? (sk.r / s).toFixed(2) + 'px' : '',   // in the host's own (scaled) pixels
        visibility: vis > 0 ? 'visible' : 'hidden',
        opacity: String(vis),
        pointerEvents: live && !this.hidden ? 'auto' : 'none',
        transition: 'none',
      });
    }
  }

  // the frame loop: every display frame while something moves, a quarter-second nap while all is still
  #loop = (now) => {
    let moved = false;
    if (this.anim) {
      const k = clamp((now - this.anim.t0) / this.anim.dur, 0, 1);
      this.o = lerp(this.anim.from, this.anim.to, easeInOut(k));
      if (k >= 1) { this.o = this.anim.to; this.anim = null; }
      moved = true;
    } else if (this.scrubbing && this.scrubTo !== null && this.scrubTo !== this.o) { this.o = this.scrubTo; moved = true; }
    if (this.liftAnim && now >= this.liftAnim.t0) {
      const L = this.liftAnim, k = clamp((now - L.t0) / L.dur, 0, 1);
      this.lift = lerp(L.from, L.to, L.down ? easeInOut(k) : ease(k));
      if (k >= 1) { this.lift = L.to; this.liftAnim = null; }
      moved = true;
    }
    if (this.poseAnim) {
      const P = this.poseAnim, k = clamp((now - P.t0) / P.dur, 0, 1);
      this.pose = lerp(P.from, P.to, easeInOut(k));
      if (k >= 1) { this.pose = P.to; this.poseAnim = null; this.#reportArea(); }
      moved = true;
    }
    if (moved) { this.#place(); if (this.anim) this.onChange?.(this.o, null); }
    if (!this.settled && !this.anim && !this.scrubbing && (this.o === 0 || this.o === 1)) this.#settle();
    const still = this.settled && !this.anim && !this.liftAnim && !this.poseAnim && !this.scrubbing;
    if (still) this.#nap = setTimeout(() => { this.#nap = null; requestAnimationFrame(this.#loop); }, 250);
    else requestAnimationFrame(this.#loop);
  };
  #nap = null;
}
