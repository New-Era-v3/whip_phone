// THE BUTTON PROMPTS BESIDE THE PHONE (Nov 30): a column of GTA-style prompts to the left of the device, its bottom
// level with the phone's, scaled with it and kept in place every frame while it shows (the phone moves, folds, hides).
// Two sources: the phone's own controller prompts (os.js paintHints: A Select, B Back, LB RB Page, Y Unfold) and an
// app's (WhipPhone.sideHints.set: the camera's keys), which take the column while they are set. Rows with a command
// are buttons (a click runs it, as the old in-screen bar's did).
const REF_H = 734;   // the device's height the column is drawn for (1080p, Config.PhoneSize .68): it scales from there

const CSS = `
.whip-side{position:absolute;z-index:5;display:none;flex-direction:column;align-items:flex-end;gap:6px;pointer-events:none;
  transform-origin:100% 100%;font-family:'LS Display','Barlow Condensed',system-ui,sans-serif}
.whip-side .sh{display:flex;align-items:center;gap:9px;height:32px;padding:0 14px 0 5px;border:0;border-radius:6px;
  background:rgba(8,8,9,.8);box-shadow:0 8px 20px -10px rgba(0,0,0,.9),inset 0 0 0 1px rgba(255,255,255,.07);
  color:#f4f1ea;font-family:inherit;font-style:italic;font-weight:800;font-size:15px;letter-spacing:.06em;text-transform:uppercase;white-space:nowrap}
button.sh{pointer-events:auto;cursor:pointer;transition:background .12s}
button.sh:hover{background:rgba(30,30,33,.92)}
.whip-side.fresh .sh{animation:whipshin .32s cubic-bezier(.2,.8,.3,1) both;animation-delay:calc(var(--i) * 35ms)}
.whip-side .sh .kg,.whip-side .sh b{min-width:24px;height:22px;padding:0 7px;display:inline-grid;place-items:center;border-radius:4px;flex:none;
  background:#f4f1ea;color:#0d0d0e;box-shadow:inset 0 -2px 0 rgba(0,0,0,.18);font-family:system-ui,'Segoe UI',sans-serif;
  font-style:normal;font-weight:800;font-size:11.5px;letter-spacing:.03em}
.whip-side .sh .kg.k-pad{border-radius:11px;min-width:22px;padding:0 6px}
.whip-side .sh .kg+.kg{margin-left:-4px}
.whip-side .sh.on{color:#f2c230}
.whip-side .sh.on .kg,.whip-side .sh.on b{background:#f2c230}
@keyframes whipshin{from{opacity:0;transform:translateX(10px)}}`;

const esc = (t) => String(t).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

export class SideHints {
  /** layer: the element the device and the screens live in (#os-layer); onCmd(c): a prompt clicked */
  constructor(layer, onCmd) {
    this.layer = layer; this.onCmd = onCmd;
    this.base = '';          // the phone's own prompts (html), '' for none
    this.over = null;        // an app's, while it has the column (html)
    this.html = ''; this.on = false; this.looping = false; this.freshT = 0;
    const st = document.createElement('style'); st.textContent = CSS; document.head.appendChild(st);
    this.el = document.createElement('div'); this.el.className = 'whip-side';
    this.el.addEventListener('click', (e) => {
      const b = e.target.closest('button.sh[data-c]');
      if (b) { e.stopPropagation(); this.onCmd?.(b.dataset.c); }
    });
  }
  /** rows: [{ key: html (a glyph) | text, label, c: command or '', lit }] -> html */
  static rows(rows) {
    return rows.map((r, i) => {
      const key = r.keyHtml != null ? r.keyHtml : `<b>${esc(r.key)}</b>`;
      const cls = `sh${r.lit ? ' on' : ''}`, st = `style="--i:${rows.length - 1 - i}"`;
      return r.c ? `<button class="${cls}" data-c="${esc(r.c)}" ${st}>${key}${esc(r.label)}</button>` : `<div class="${cls}" ${st}>${key}${esc(r.label)}</div>`;
    }).join('');
  }
  /** the phone's own prompts ('' to clear) */
  setBase(html) { this.base = html || ''; this.#update(); }
  /** an app's prompts (null to give the column back) */
  setOver(html) { this.over = html == null ? null : String(html); this.#update(); }

  #update() {
    const html = this.over != null ? this.over : this.base;
    const show = !!html;
    if (show && !this.on) {                      // coming in: the rows slide in once, not on every change after
      this.el.classList.add('fresh');
      clearTimeout(this.freshT); this.freshT = setTimeout(() => this.el.classList.remove('fresh'), 700);
    }
    this.html = html; this.on = show;
    if (this.on && !this.looping) { this.looping = true; requestAnimationFrame(this.#place); }
    if (!this.on) this.el.style.display = 'none';
  }
  #place = () => {
    if (!this.on) { this.looping = false; this.el.style.display = 'none'; return; }
    const dev = this.layer.querySelector('.rf-device');
    if (dev) {
      if (this.el.parentElement !== this.layer) this.layer.appendChild(this.el);
      const r = dev.getBoundingClientRect(), hr = this.layer.getBoundingClientRect();
      const k = Math.max(0.7, Math.min(1.5, r.height / REF_H));
      const gone = r.top > innerHeight - 40 || dev.style.opacity === '0';   // put away: the column goes with it
      Object.assign(this.el.style, {
        display: gone ? 'none' : 'flex', right: (hr.right - r.left + 16 * k) + 'px', bottom: (hr.bottom - r.bottom + 12 * k) + 'px',
        transform: `scale(${k.toFixed(3)})`,
      });
      if (this.el.innerHTML !== this.html) this.el.innerHTML = this.html;
    }
    requestAnimationFrame(this.#place);
  };
}
