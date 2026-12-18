// Prop frame: the phone page as the DUI on the tri-fold prop (client/prop.lua), in place of the flat RoyalFrame.
// The page is a fixed atlas the prop's screens sample: the tablet screen (1024 x 722) at the top, the phone's cover
// screen (390 x 809) under it at (0, 722). Nothing moves on the page: the fold, the lift and the pose are the prop's,
// animated in Lua. The page tells Lua where to go ('fold' { to, ms }, 'pose' { pose }) and settles when the fold is done.
// Same surface as RoyalFrame / DuoViewer (show / hide / toggle / goTo / setPeek / pointer / relayout, ready, hidden,
// settled, state), so main.js and every app are none the wiser.
export const ATLAS = { w: 1024, h: 1536, tablet: [0, 0], phone: [0, 722] };
// the DUI is made this many times the atlas (client/prop.lua ?s=): the screens are drawn at that resolution, sharp up close
const SCALE = Math.max(1, Math.min(3, Number(new URLSearchParams(location.search).get('s')) || 1));

const clamp = (x, a, b) => Math.min(b, Math.max(a, x));

export class PropFrame {
  constructor({ os, onChange, onFold, onPose, hidden = false }) {
    this.os = os; this.onChange = onChange; this.onFold = onFold; this.onPose = onPose;
    this.o = 0; this.aim = 0; this.settled = null; this.inner = 'tablet'; this.peekN = 0; this.timer = null;
    this.hidden = !!hidden; this.phoneScale = 1; this.wobble = 1; this.tiltAmount = 0;
    if (this.hidden) os.setHidden(true);
    os.inner = 'tablet';   // the prop opens landscape only
    for (const key of ['phone', 'tablet', 'tabletP']) os.views[key].setScale(1);
    const place = (key, [x, y], on) => Object.assign(os.hosts[key].style, {
      zoom: String(SCALE), transform: `translate(${x}px,${y}px)`,   // zoom scales the translate too: atlas px stay atlas px borderRadius: '0', transition: 'none',
      visibility: on ? 'visible' : 'hidden', opacity: on ? '1' : '0', pointerEvents: 'none',
    });
    place('tablet', ATLAS.tablet, true); place('phone', ATLAS.phone, true); place('tabletP', [0, 0], false);
    addEventListener('whip-phone:pose', (e) => this.setPose(e.detail));   // the camera app (modules/camera)
    this.ready = new Promise((res) => requestAnimationFrame(() => { this.#settle(); res(); }));
  }

  get mode() { return this.settled; }
  get state() { return this.hidden ? (this.peekN ? 'peek' : 'hidden') : this.settled ? (this.settled === 'phone' ? 'phone' : 'tablet') : null; }
  setWallpaper() {}
  capture() { return Promise.resolve(); }
  wake() {}
  relayout() {}
  pointer() {}
  pointerLeave() {}
  scrubStart() {}
  scrub(o) { this.goTo(o >= 0.5 ? 1 : 0); }
  scrubEnd() {}
  setPose(pose) { this.onPose?.(pose === 'camera' ? 'camera' : 'hand'); }
  async toggle() { return this.hidden ? this.show('phone') : this.goTo(this.aim < 0.5 ? 1 : 0); }

  async hide() {
    if (this.hidden) return;
    this.hidden = true; this.os.setHidden(true); this.#pointer(); this.#emit();
    if (this.aim > 0) this.#fold(0, 550);
  }
  async show(target = 'phone') {
    const was = this.hidden;
    this.hidden = false; this.os.setHidden(false); this.#pointer(); this.#emit();
    this.#fold(target === 'tablet' ? 1 : 0, was ? 750 : 600);
  }
  setPeek(n) { this.peekN = n; this.#emit(); }
  async goTo(target, seconds = 0.6) {
    if (this.hidden) { this.hidden = false; this.os.setHidden(false); this.#pointer(); this.#emit(); }
    this.#fold(target, seconds * 1000);
  }

  /** only the live screen takes the mouse: the settled one, while the phone is out */
  #pointer() {
    for (const key of ['phone', 'tablet']) this.os.hosts[key].style.pointerEvents = this.settled === key && !this.hidden ? 'auto' : 'none';
  }

  #emit() { this.onChange?.(this.o, this.state); }

  #fold(target, ms) {
    target = clamp(target, 0, 1) >= 0.5 ? 1 : 0;
    if (target === this.aim && (this.settled || this.timer)) return;
    const from = this.aim;
    this.aim = target;
    ms = from === target ? 0 : Math.max(220, ms);
    // the live screen stops being live while the device moves
    if (this.settled) {
      this.os.endBoot?.(); this.os.activeKey = null; document.activeElement?.blur?.();
      this.settled = null; this.#pointer(); this.onChange?.(this.o, null);
    }
    this.onFold?.(target, ms);
    clearTimeout(this.timer);
    this.timer = setTimeout(() => { this.timer = null; this.o = target; this.#settle(); }, ms);
  }

  #settle() {
    const key = this.o >= 1 ? 'tablet' : 'phone';
    this.settled = key;
    this.os.setMode(key, key);
    this.#pointer();
    this.os.renderNow();
    this.#emit();
  }
}
