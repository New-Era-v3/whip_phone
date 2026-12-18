// Camera (Royal Phone's): opening it holds the phone up in the middle of the screen (frame.js setPose) and turns its
// screen into the viewfinder (see-through: globalCss below), with the game's camera where the phone is
// (client/camera.lua). A shot is the game's own picture at full size (no page in it, the phone's own included); the
// photo is cut out of it along the phone's screen, so it is exactly what the viewfinder showed, and kept on the SIM
// (server/photos.lua: a ticket from whip_phone:camera:begin, then the photo sent in pieces) for Gallery.
(() => {
  const { kit: K } = window.WhipPhone;
  const esc = K.esc;
  const GLYPH = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"><path d="M4 8h3l2-3h6l2 3h3v11H4z"/><circle cx="12" cy="13" r="3.5"/></svg>';
  const FLASH = '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M13 2 4 14h7l-1 8 9-12h-7z"/></svg>';
  const FLIP = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 9a8 8 0 0 1 14-3l2 2M20 15a8 8 0 0 1-14 3l-2-2"/><path d="M20 4v4h-4M4 20v-4h4"/></svg>';
  const PICS = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="4" width="18" height="16" rx="3"/><path d="m3 16 5-5 5 5 3-3 5 5"/></svg>';
  // the photo goes to the server in pieces (client/camera.lua upload), so it may be a good size: the server keeps up to 450 kB
  // QUALITY (Nov 30, "make it look high quality"): photos were WebP 0.82 and came out ~16 kB, smeared by the encoder.
  // Now 0.95, stepped down only if a photo would pass the server's limit (server/photos.lua MAX_IMAGE 450000 chars),
  // up to 1440 tall; thumbnails 300 wide at 0.82 (kept small: the gallery's list carries every one of them at once).
  const PHOTO_MAX_H = 1440, THUMB_W = 300, MAX_CHARS = 440000, THUMB_CHARS = 24000;
  const PHOTO_Q = [0.95, 0.92, 0.88, 0.84, 0.78, 0.7, 0.6], THUMB_Q = [0.82, 0.74, 0.64, 0.54];
  const SHARPEN = 0.35;                  // a light unsharp mask: the game's anti-aliasing leaves every frame soft
  let live = null;                       // the app while the camera is open (the wheel zooms it)

  // THE KEYS BESIDE THE PHONE (Nov 30, asked for): the phone's prompt column (core/sidehints.js), the camera's keys
  // in it while the camera is open; rows [key, label, lit]
  const SideKeys = {
    show(rows) { const sh = window.WhipPhone.sideHints; if (sh) sh.set(rows.map(([key, label, lit]) => ({ key, label, lit }))); },
    hide() { const sh = window.WhipPhone.sideHints; if (sh) sh.clear(); },
  };
  const pose = (p) => window.dispatchEvent(new CustomEvent('whip-phone:pose', { detail: p }));
  const loadImage = (src) => new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = () => rej(new Error('bad picture')); i.src = src; });

  // THE GAME'S PICTURE, READ HERE (Nov 30): whip_core's TakeScreenshot binds the game-view texture in a new WebGL
  // context for every shot and throws it away after; on GTA V Enhanced only the first binding stays live, so every
  // later photo was the first one again (even a day picture at night). This binds once, the way screenshot-basic
  // does, and keeps it for the page's life (same bind as whip_core html/js/screenshot.js openTexture: three wrap
  // modes in a row).
  // THE VIEWFINDER (Nov 30): the phone stays in its corner while the camera is open, so a see-through screen showed
  // the corner of the view, not what the lens points at. Instead its screen shows the MIDDLE of the game's picture,
  // live (a canvas under the phone's screen, drawn from that one texture every frame while the camera is open, at
  // the screen's size), and the photo is that same middle at full size: what the phone shows is what is kept.
  const GameShot = (() => {
    const SPOTS = [[0.5, 0.5], [0.25, 0.25], [0.75, 0.25], [0.25, 0.75], [0.75, 0.75]];
    const BIND_FRAMES = 30, BIND_SIZE = 64;
    const frame = () => new Promise((r) => requestAnimationFrame(r));
    let g = null, binding = null, liveOn = false, looping = false;

    function make() {
      const c = document.createElement('canvas');
      c.className = 'whip-cam-view';
      c.width = BIND_SIZE; c.height = BIND_SIZE;
      Object.assign(c.style, { position: 'absolute', left: '0', top: '0', display: 'none', pointerEvents: 'none' });
      const gl = c.getContext('webgl', { antialias: false, depth: false, alpha: false });
      if (!gl) throw new Error('no WebGL');
      c.addEventListener('webglcontextlost', () => { if (g && g.c === c) { g = null; c.remove(); } });
      gl.activeTexture(gl.TEXTURE0);
      const tex = gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D, tex);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([0, 0, 255, 255]));
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameterf(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      gl.texParameterf(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.MIRRORED_REPEAT);
      gl.texParameterf(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.REPEAT);
      const sh = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); return s; };
      const prog = gl.createProgram();
      // crop: the part of the game's picture drawn (x, y, w, h as fractions of the screen, y down). The game's top is
      // the texture's v = 1 (whip_core's read draws it that way up). rb = 1: drawn to be read back (readPixels' first
      // row is the picture's top), 0: drawn to be seen on the page (the canvas' top is the picture's top).
      gl.attachShader(prog, sh(gl.VERTEX_SHADER, `attribute vec2 p; uniform vec4 crop; uniform float rb; varying vec2 uv;
        void main() { float fx = (p.x + 1.0) * 0.5; float fy = rb > 0.5 ? (p.y + 1.0) * 0.5 : 1.0 - (p.y + 1.0) * 0.5;
          vec2 s = crop.xy + vec2(fx, fy) * crop.zw; uv = vec2(s.x, 1.0 - s.y); gl_Position = vec4(p, 0.0, 1.0); }`));
      gl.attachShader(prog, sh(gl.FRAGMENT_SHADER,
        'precision highp float; varying vec2 uv; uniform sampler2D t; void main() { gl_FragColor = vec4(texture2D(t, uv).rgb, 1.0); }'));
      gl.linkProgram(prog);
      gl.useProgram(prog);
      const buf = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, buf);
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
      const at = gl.getAttribLocation(prog, 'p');
      gl.enableVertexAttribArray(at);
      gl.vertexAttribPointer(at, 2, gl.FLOAT, false, 0, 0);
      gl.uniform1i(gl.getUniformLocation(prog, 't'), 0);
      return { c, gl, uCrop: gl.getUniformLocation(prog, 'crop'), uRb: gl.getUniformLocation(prog, 'rb') };
    }
    function draw(s, crop, rb, w, h) {
      const { gl } = s;
      gl.uniform4f(s.uCrop, crop.x, crop.y, crop.w, crop.h);
      gl.uniform1f(s.uRb, rb);
      gl.viewport(0, 0, w, h);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    }
    const WHOLE = { x: 0, y: 0, w: 1, h: 1 };
    /** what the frame shows at SPOTS: 'blue' (not bound), 'black' (nothing yet) or 'game' */
    function seen(s) {
      const px = new Uint8Array(4);
      let blue = true, black = true;
      for (const [fx, fy] of SPOTS) {
        s.gl.readPixels(Math.floor(BIND_SIZE * fx), Math.floor(BIND_SIZE * fy), 1, 1, s.gl.RGBA, s.gl.UNSIGNED_BYTE, px);
        if (!(px[0] < 8 && px[1] < 8 && px[2] > 247)) blue = false;
        if (!(px[0] < 2 && px[1] < 2 && px[2] < 2)) black = false;
      }
      return blue ? 'blue' : (black ? 'black' : 'game');
    }
    /** bound once (a few frames), then kept */
    function ready() {
      if (g) return Promise.resolve(g);
      if (binding) return binding;
      binding = (async () => {
        const s = make();
        let last = 'blue';
        for (let i = 0; i < BIND_FRAMES; i++) {
          await frame();
          draw(s, WHOLE, 1, BIND_SIZE, BIND_SIZE);
          last = seen(s);
          if (i >= 2 && last === 'game') { g = s; return s; }
        }
        const lose = s.gl.getExtension('WEBGL_lose_context');
        if (lose) lose.loseContext();
        throw new Error(last === 'blue' ? 'the game view never bound' : 'the game picture stayed black');
      })().finally(() => { binding = null; });
      return binding;
    }

    /** the viewfinder, every frame while the camera is open: the middle of the game's picture under the phone's screen */
    function tick() {
      const s = g;
      if (!liveOn || !s) { looping = false; if (s) s.c.style.display = 'none'; return; }
      const dev = document.querySelector('.rf-device');
      const v = viewfinder(), host = dev && dev.parentElement;
      if (host && v.w > 4 && v.h > 4) {
        if (s.c.parentElement !== host) host.insertBefore(s.c, dev);   // under the phone's screens (later siblings)
        const hr = host.getBoundingClientRect(), dpr = devicePixelRatio || 1;
        const w = Math.round(v.w * dpr), h = Math.round(v.h * dpr);
        if (s.c.width !== w || s.c.height !== h) { s.c.width = w; s.c.height = h; }
        const r = getComputedStyle(dev).getPropertyValue('--rf-r') || '0px';
        Object.assign(s.c.style, { display: 'block', left: (v.x - hr.left) + 'px', top: (v.y - hr.top) + 'px',
          width: v.w + 'px', height: v.h + 'px', borderRadius: r.trim() || '0px' });
        draw(s, cropFor(v), 0, w, h);
      } else {
        s.c.style.display = 'none';
      }
      requestAnimationFrame(tick);
    }
    /** the live viewfinder on (the camera opened) or off */
    function setLive(on) {
      liveOn = !!on;
      if (!liveOn) { if (g) g.c.style.display = 'none'; return; }
      ready().then(() => { if (liveOn && !looping) { looping = true; requestAnimationFrame(tick); } }).catch(() => {});
    }

    /** CYAN SHOTS (Dec 3, a tester: "sometimes takes cyan pictures"): now and then the game's picture comes back with
     *  its red channel empty. True when the frame is that: red near nothing across it while green and blue are not. */
    function cyanCast(px) {
      let r = 0, gb = 0, n = 0;
      for (let i = 0; i < px.length; i += 4 * 97) { r += px[i]; gb += px[i + 1] + px[i + 2]; n++; }
      return n > 0 && r / n < 6 && gb / (2 * n) > 30;
    }
    /** the photo: the viewfinder's part of the game's picture now, at full size (up to PHOTO_MAX_H tall), a canvas.
     *  A cyan frame is taken again two frames later; still cyan, it throws (the caller falls back to a screenshot). */
    async function photo(again) {
      const s = await ready();
      await frame();
      const crop = cropFor(viewfinder()), dpr = devicePixelRatio || 1;
      const h = Math.max(2, Math.min(PHOTO_MAX_H, Math.round(innerHeight * dpr * crop.h)));
      const w = Math.max(2, Math.round(h * (crop.w * innerWidth) / (crop.h * innerHeight)));
      const { gl } = s;
      // drawn into a texture of its own (on unit 1: the game's stays bound on unit 0, never touched again)
      gl.activeTexture(gl.TEXTURE1);
      const tex = gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D, tex);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
      gl.activeTexture(gl.TEXTURE0);
      const fb = gl.createFramebuffer();
      gl.bindFramebuffer(gl.FRAMEBUFFER, fb);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);
      const px = new Uint8Array(w * h * 4);
      try {
        if (gl.checkFramebufferStatus(gl.FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE) throw new Error('no framebuffer');
        draw(s, crop, 1, w, h);
        gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, px);
      } finally {
        gl.bindFramebuffer(gl.FRAMEBUFFER, null);
        gl.deleteFramebuffer(fb);
        gl.deleteTexture(tex);
      }
      if (cyanCast(px)) {
        if (again) throw new Error('the game picture came back cyan');
        await frame(); await frame();
        return photo(true);
      }
      const out = document.createElement('canvas');
      out.width = w; out.height = h;
      out.getContext('2d').putImageData(new ImageData(sharpen(px, w, h, SHARPEN), w, h), 0, 0);
      return out;
    }
    return { ready, setLive, photo };
  })();

  /** a light unsharp mask (the pixel less its four neighbours' average, `amount` of it added back), RGBA in a row;
   *  the edge pixels are left as they are. Answers the pixels as a Uint8ClampedArray. */
  function sharpen(px, w, h, amount) {
    const src = new Uint8ClampedArray(px.buffer);
    if (!(amount > 0) || w < 3 || h < 3) return src;
    const out = new Uint8ClampedArray(src), row = w * 4;
    for (let y = 1; y < h - 1; y++) {
      for (let x = 1; x < w - 1; x++) {
        const i = y * row + x * 4;
        for (let c = 0; c < 3; c++) {
          const v = src[i + c];
          const blur = (src[i + c - 4] + src[i + c + 4] + src[i + c - row] + src[i + c + row]) * 0.25;
          out[i + c] = v + (v - blur) * amount * 2;
        }
      }
    }
    return out;
  }

  /** the phone's screen on the page, in CSS pixels: the device less its bezel (frame.js), else the middle of the screen */
  function viewfinder() {
    const dev = document.querySelector('.rf-device');
    if (dev) {
      const r = dev.getBoundingClientRect(), b = parseFloat(getComputedStyle(dev).getPropertyValue('--rf-bezel')) || 0;
      return { x: r.left + b, y: r.top + b, w: r.width - 2 * b, h: r.height - 2 * b };
    }
    const h = innerHeight * 0.9, w = h * 390 / 809;
    return { x: (innerWidth - w) / 2, y: (innerHeight - h) / 2, w, h };
  }

  /** the part of the game's picture the viewfinder shows (fractions of the screen, y down): the middle, the phone
   *  screen's shape, as tall as the screen (or as wide, for a screen wider than the game's) */
  function cropFor(v) {
    const a = v.w / v.h, cw = a * innerHeight / innerWidth;
    if (cw <= 1) return { x: (1 - cw) / 2, y: 0, w: cw, h: 1 };
    const ch = 1 / cw;
    return { x: 0, y: (1 - ch) / 2, w: 1, h: ch };
  }

  /** the photo and its thumbnail: `shot` is the photo already (GameShot.photo), or whip_core's whole screen (a data
   *  URL, the fallback) that the viewfinder's part is cut out of */
  async function cut(shot, whole) {
    const img = typeof shot === 'string' ? await loadImage(shot) : shot;
    const iw = img.naturalWidth || img.width, ih = img.naturalHeight || img.height;
    const crop = whole ? cropFor(viewfinder()) : { x: 0, y: 0, w: 1, h: 1 };
    const sx = crop.x * iw, sy = crop.y * ih, sw = crop.w * iw, sh = crop.h * ih;
    const scale = Math.min(1, PHOTO_MAX_H / sh);
    const c = document.createElement('canvas');
    c.width = Math.round(sw * scale); c.height = Math.round(sh * scale);
    const g = c.getContext('2d');
    g.imageSmoothingQuality = 'high';
    g.drawImage(img, sx, sy, sw, sh, 0, 0, c.width, c.height);
    // the best quality that fits (the encoder smears texture below ~0.85: skin goes plastic, walls go mushy)
    let image = '';
    for (const q of PHOTO_Q) { image = c.toDataURL('image/webp', q); if (image.length <= MAX_CHARS) break; }
    if (image.length > MAX_CHARS) throw new Error('That picture is too big to keep');
    // the thumbnail: halved in steps (one big step down aliases), then the best quality under THUMB_CHARS
    let src = c;
    while (src.width / 2 >= THUMB_W * 1.4) {
      const half = document.createElement('canvas');
      half.width = Math.round(src.width / 2); half.height = Math.round(src.height / 2);
      const hg = half.getContext('2d'); hg.imageSmoothingQuality = 'high';
      hg.drawImage(src, 0, 0, half.width, half.height);
      src = half;
    }
    const t = document.createElement('canvas');
    t.width = Math.min(THUMB_W, c.width); t.height = Math.round(t.width * c.height / c.width);
    const tg = t.getContext('2d');
    tg.imageSmoothingQuality = 'high';
    tg.drawImage(src, 0, 0, t.width, t.height);
    let thumb = '';
    for (const q of THUMB_Q) { thumb = t.toDataURL('image/webp', q); if (thumb.length <= THUMB_CHARS) break; }
    return { image, thumb };
  }

  async function shoot(app) {
    const s = app.state;
    if (s.taking) return;
    s.taking = true;
    try {
      await app.request('shoot');                     // the flash and the shutter (client/camera.lua)
      let pic, whole = false;
      try { pic = await GameShot.photo(); }           // the viewfinder's picture, read here (see GameShot)
      catch (e) {
        console.warn('[whip_phone camera] own capture failed, using whip_core\'s:', e && e.message);
        pic = (await app.request('shoot', { fallback: true })).shot;
        whole = true;
      }
      s.snap++;                                       // the white flash on screen, after the shot
      const photo = await cut(pic, whole);
      const saved = await app.request('upload', photo);   // answered by the player's own game (client/camera.lua)
      s.last = saved.thumb || photo.thumb;
    } catch (e) {
      console.error('[whip_phone camera] the photo failed:', e && (e.reason || e.message || e));
      app.toast((e && e.reason) || (e && e.message) || 'No photo was taken');
    }
    s.taking = false;
  }

  addEventListener('wheel', (e) => {
    if (!live || !live.state.on) return;
    live.request('set', { zoomBy: e.deltaY < 0 ? 0.1 : -0.1 }).catch(() => {});
  }, { passive: true });

  WhipPhone.module({
    id: 'camera', name: 'Camera', version: '1.1.0', order: 40, icon: GLYPH, statusBar: 'light',
    state: () => ({ on: false, front: false, zoom: 0, flash: false, cursor: false, busy: false, taking: false, last: null, error: null, snap: 0 }),
    globalCss: `
      .os-screen.app-camera,.os-screen.app-camera .app-win,.os-screen.app-camera .app-win .app{background:transparent!important}
      .os-screen.app-camera .wp{opacity:0}
    `,
    // The look (Nov 30): nothing over the picture but the flash and, for a few seconds, the keys; below it a dark fade
    // holding the zoom stops, the PHOTO / SELFIE switch and the shutter row, in the phone's condensed italic caps.
    css: `
      .cam{position:absolute;inset:0;padding:var(--safe-top) 0 var(--safe-bottom);display:flex;flex-direction:column;color:#fff;
        --cy:var(--yellow,#f2c230);--cd:var(--font-display,'Barlow Condensed',sans-serif)}
      .cam-top{position:relative;display:flex;align-items:flex-start;justify-content:space-between;padding:6px 16px 0}
      .glass{display:grid;place-items:center;border:0;color:#fff;background:rgba(10,10,12,.55)}   /* no backdrop-filter: over the see-through screen it drew black in game */
      .ic{width:36px;height:36px;border-radius:50%}
      .ic svg{width:17px;height:17px}
      .ic.on{background:var(--cy);color:#111}
      .cam-mid{position:relative;flex:1;min-height:0}
      .flashfx{position:absolute;inset:0;background:#fff;animation:camflash .35s ease-out forwards;pointer-events:none}
      @keyframes camflash{from{opacity:.9}to{opacity:0}}
      .cam-bot{margin:0 0 calc(-1 * var(--safe-bottom));padding:34px 0 calc(var(--safe-bottom) + 4px);
        background:linear-gradient(to bottom,rgba(0,0,0,0),rgba(0,0,0,.5) 34%,rgba(0,0,0,.78))}
      .err{width:max-content;max-width:86%;margin:0 auto 12px;padding:6px 12px;border-radius:8px;background:rgba(189,41,46,.92);
        font:italic 800 12.5px/1.2 var(--cd);letter-spacing:.04em;text-transform:uppercase;text-align:center}
      .zread{position:absolute;left:0;right:0;bottom:14px;text-align:center;font:italic 800 22px/1 var(--cd);letter-spacing:.02em;color:var(--cy);
        text-shadow:0 1px 6px rgba(0,0,0,.75);opacity:0;transform:translateY(4px);transition:opacity .25s ease,transform .25s ease;pointer-events:none}
      .zread.on{opacity:1;transform:none}
      .modes{display:flex;justify-content:center;gap:26px;margin-bottom:16px}
      .modes button{position:relative;padding:3px 2px;border:0;background:none;color:rgba(255,255,255,.55);
        font:italic 800 15px/1 var(--cd);letter-spacing:.12em;text-transform:uppercase;transition:color .15s}
      .modes button.on{color:var(--cy)}
      .modes button.on::after{content:'';position:absolute;left:50%;bottom:-7px;width:4px;height:4px;margin-left:-2px;border-radius:50%;background:var(--cy)}
      .ctl{display:grid;grid-template-columns:1fr auto 1fr;align-items:center;padding:0 28px 8px}
      .thumb{justify-self:start;width:46px;height:46px;border-radius:10px;overflow:hidden;border:2px solid rgba(255,255,255,.92);padding:0;color:rgba(255,255,255,.75)}
      .thumb svg{width:20px;height:20px}
      .thumb img{width:100%;height:100%;object-fit:cover;display:block;animation:thumbin .35s cubic-bezier(.2,.9,.3,1.3)}
      @keyframes thumbin{from{transform:scale(.6);opacity:0}}
      .shutter{width:76px;height:76px;border-radius:50%;border:4px solid #fff;padding:4px;background:none;display:grid}
      .shutter span{display:block;width:100%;height:100%;border-radius:50%;background:#fff;transition:transform .12s ease,opacity .12s ease}
      .shutter:active span,.shutter.busy span{transform:scale(.84);opacity:.72}
      .flip{justify-self:end;width:46px;height:46px;border-radius:50%}
      .flip svg{width:20px;height:20px;transition:transform .35s ease}
      .flip.front svg{transform:rotate(180deg)}
    `,
    async open(app) {
      const s = app.state;
      s.error = null; live = app;
      // the phone stays where it is held (Nov 30, asked for): no pose('camera') to the middle of the screen any more;
      // its screen shows the middle of the lens' picture instead (GameShot's live viewfinder)
      GameShot.setLive(true);
      try { await app.request('start', { front: s.front }); } catch (e) { s.error = (e && e.reason) || 'The camera could not start'; }
    },
    close(app) { if (live === app) live = null; GameShot.setLive(false); SideKeys.hide(); pose('phone'); app.request('stop').catch(() => {}); },
    on: {
      state(app, d) { Object.assign(app.state, d || {}); },
      trigger(app) { return shoot(app); },             // the game's shutter key (left click / RT)
      left(app) { app.close(); },
    },
    render(app) {
      const s = app.state;
      // the zoom as a magnification (the rear lens 1x to 6x, the selfie lens 1x to 1.8x: client/camera.lua FOVs), shown
      // over the picture only while it is zoomed in (Nov 30: no zoom chips; the wheel / D-pad zoom)
      const mag = 1 + s.zoom * (s.front ? 0.8 : 5), zoomed = mag > 1.04;
      // the keys, beside the phone (SideKeys): the most used at the bottom, by the hand
      const keys = s.cursor ? [['Alt', 'Back to camera'], ['Bksp', 'Leave']]
        : app.console ? [['Y', s.flash ? 'Flash on' : 'Flash', s.flash], ['↑↓', 'Zoom'], ['RB', 'Flip'], ['RT', 'Shoot'], ['B', 'Leave']]
        : [['Alt', 'Buttons'], ['F', s.flash ? 'Flash on' : 'Flash', s.flash], ['Scroll', 'Zoom'], ['Q', 'Flip'], ['Click', 'Shoot'], ['Bksp', 'Leave']];
      if (live === app) SideKeys.show(keys);
      return K.screen('camera', `<div class="cam">
        <div class="cam-top">
          <button class="glass ic${s.flash ? ' on' : ''}" data-act="flash" data-hint="Flash">${FLASH}</button>
        </div>
        <div class="cam-mid">${s.snap ? `<div class="flashfx" data-k="f${s.snap}"></div>` : ''}
          <div class="zread${zoomed ? ' on' : ''}">${mag.toFixed(1)}×</div></div>
        <div class="cam-bot">${s.error ? `<div class="err">${esc(s.error)}</div>` : ''}
          <div class="modes">
            <button class="${s.front ? '' : 'on'}" data-act="lens" data-front="0" data-hint="Photo">Photo</button>
            <button class="${s.front ? 'on' : ''}" data-act="lens" data-front="1" data-hint="Selfie">Selfie</button>
          </div>
          <div class="ctl">
            <button class="glass thumb" data-act="gallery" data-hint="Gallery">${s.last ? `<img src="${esc(s.last)}" alt="">` : PICS}</button>
            <button class="shutter${s.busy || s.taking ? ' busy' : ''}" data-act="shoot" data-hint="Take photo"><span></span></button>
            <button class="glass flip${s.front ? ' front' : ''}" data-act="flip" data-hint="Flip">${FLIP}</button>
          </div></div></div>`);
    },
    actions: {
      shoot(app) { return shoot(app); },
      flash(app) { app.state.flash = !app.state.flash; app.request('set', { flash: app.state.flash }).catch(() => {}); },
      flip(app) { app.state.front = !app.state.front; app.request('set', { front: app.state.front }).catch(() => {}); },
      lens(app, d) {
        const front = d.front === '1';
        if (front === app.state.front) return;
        app.state.front = front; app.request('set', { front }).catch(() => {});
      },
      gallery(app) { app.open('gallery'); },
    },
  });
})();
