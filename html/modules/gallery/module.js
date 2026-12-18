// Gallery (Royal Phone's): the photos on the SIM (server/photos.lua). Nov 30 look: the grid in days (Today, Yesterday,
// then dates), portrait tiles the photos' own shape; a photo opens full screen on black, fetched on its own (the list
// only carries thumbnails; the thumbnail stands in, soft, until it comes), with the one before / after it and Delete
// (asked in a sheet).
(() => {
  const { kit: K } = window.WhipPhone;
  const esc = K.esc;
  const SHARE = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3v12M7 8l5-5 5 5"/><path d="M5 13v6a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-6"/></svg>';
  const GLYPH = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="4" width="18" height="16" rx="3"/><path d="m3 16 5-5 5 5 3-3 5 5"/><circle cx="16" cy="9" r="1.5"/></svg>';
  const CAM = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"><path d="M4 8h3l2-3h6l2 3h3v11H4z"/><circle cx="12" cy="13" r="3.5"/></svg>';
  const BACK = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="m15 5-7 7 7 7"/></svg>';
  const PREV = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="m14 6-6 6 6 6"/></svg>';
  const NEXT = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="m10 6 6 6-6 6"/></svg>';
  const BIN = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13M10 11v6M14 11v6"/></svg>';

  /** a photo's day: Today, Yesterday, else "Fri 28 Nov" */
  function dayOf(t) {
    const d = new Date(K.toMs(t)), now = new Date();
    const start = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
    if (d.getTime() >= start) return 'Today';
    if (d.getTime() >= start - 864e5) return 'Yesterday';
    return d.toLocaleDateString('en-AU', { weekday: 'short', day: 'numeric', month: 'short', year: d.getFullYear() === now.getFullYear() ? undefined : 'numeric' });
  }

  async function load(app) {
    try { app.state.list = await app.request('list'); app.state.error = null; }
    catch (e) { app.state.error = (e && e.reason) || 'The gallery is not answering'; }
    app.state.loaded = true;
  }
  async function show(app, id) {
    const s = app.state;
    s.open = id; s.confirm = false;
    if (s.full[id]) return;
    try { const r = await app.request('photo', { id }); s.full[id] = r.image; }
    catch (e) { app.toast((e && e.reason) || 'That photo could not be opened'); if (s.open === id) s.open = null; }
  }
  /** the photo `by` places from the open one (+1 older, -1 newer), or nothing at either end */
  function step(app, by) {
    const s = app.state, i = s.list.findIndex((p) => p.id === s.open), p = s.list[i + by];
    if (i >= 0 && p) return show(app, p.id);
  }

  WhipPhone.module({
    id: 'gallery', name: 'Gallery', version: '1.1.0', order: 41, icon: GLYPH,
    state: () => ({ list: [], loaded: false, error: null, open: null, full: {}, confirm: false }),
    css: `
      .gl-sub{padding:10px 20px 2px;font:italic 800 13px/1 var(--font-display);letter-spacing:.08em;text-transform:uppercase;color:var(--text2)}
      .gl-day{padding:16px 20px 8px;font:italic 800 15px/1 var(--font-display);letter-spacing:.06em;text-transform:uppercase;color:var(--text)}
      .gl-day small{margin-left:8px;font-size:12px;color:var(--text3)}
      .gl-grid{display:grid;grid-template-columns:repeat(3,1fr);gap:2px}
      .gl-cell{position:relative;aspect-ratio:3/4;overflow:hidden;padding:0;border:0;background:rgba(255,255,255,.05)}
      .gl-cell img{width:100%;height:100%;object-fit:cover;object-position:50% 30%;display:block;transition:transform .2s ease,filter .2s ease}
      .gl-cell:hover img{transform:scale(1.04)}
      .gl-cell.sel::after{content:'';position:absolute;inset:0;box-shadow:inset 0 0 0 3px var(--yellow,#f2c230)}
      .gl-empty{display:flex;flex-direction:column;align-items:center;justify-content:center;gap:10px;height:100%;padding:0 34px 40px;text-align:center}
      .gl-empty i{width:64px;height:64px;display:grid;place-items:center;border-radius:20px;background:rgba(255,255,255,.07);color:var(--text2)}
      .gl-empty i svg{width:30px;height:30px}
      .gl-empty b{margin-top:6px;font:italic 800 22px/1 var(--font-display);letter-spacing:.02em;text-transform:uppercase}
      .gl-empty span{font-size:13.5px;line-height:1.45;color:var(--text2)}
      .gl-empty .btn{margin-top:10px;padding:0 22px}
      .gl-dark{background:#000!important}
      .gl-view{position:relative;height:100%;background:#000;color:#fff;overflow:hidden}
      .gl-img{position:absolute;inset:0;display:grid;place-items:center}
      .gl-img img{max-width:100%;max-height:100%;object-fit:contain;display:block}
      .gl-img img.soft{filter:blur(8px);transform:scale(1.03)}
      .gl-top,.gl-bot{position:absolute;left:0;right:0;display:flex;align-items:center;justify-content:space-between;z-index:1}
      .gl-top{top:0;padding:calc(var(--safe-top) + 4px) 12px 18px;background:linear-gradient(to bottom,rgba(0,0,0,.7),rgba(0,0,0,0))}
      .gl-bot{bottom:0;padding:22px 22px calc(var(--safe-bottom) + 8px);background:linear-gradient(to top,rgba(0,0,0,.75),rgba(0,0,0,0))}
      .gl-when{flex:1;text-align:center;line-height:1.15}
      .gl-when b{display:block;font:italic 800 16px/1.1 var(--font-display);letter-spacing:.05em;text-transform:uppercase}
      .gl-when span{font-size:11.5px;color:rgba(255,255,255,.6)}
      .gl-ic{width:40px;height:40px;border-radius:50%;display:grid;place-items:center;padding:0;border:0;background:rgba(255,255,255,.12);color:#fff}
      .gl-ic svg{width:20px;height:20px}
      .gl-ad-p{font-size:14px;color:var(--text2);margin:0 2px 16px}
      .gl-ic.off{opacity:.28;pointer-events:none}
      .gl-ic.bin{width:48px;height:48px;background:rgba(211,58,48,.2);color:#ff6b61}
      .gl-n{min-width:40px;text-align:right;font:italic 800 13px/1 var(--font-display);letter-spacing:.06em;color:rgba(255,255,255,.65)}
      .gl-sure{display:flex;flex-direction:column;gap:8px;padding:4px 0 6px}
      .gl-sure p{margin:0 0 6px;font-size:13.5px;color:var(--text2);text-align:center}
      .gl-sure .btn.red{background:var(--red,#d33a30);color:#fff}
      .gl-sure .btn.ghost{background:rgba(255,255,255,.08);color:var(--text)}
      .gl-pick{display:grid;place-items:center;height:100%;color:var(--text3);font:italic 800 15px/1 var(--font-display);letter-spacing:.06em;text-transform:uppercase}
    `,
    route: (app) => (app.state.open ? 'photo' : 'grid'),
    async open(app, args) {
      Object.assign(app.state, { open: null, confirm: false });
      await load(app);
      if (args && args.id) await show(app, args.id);
    },
    back(app) {
      const s = app.state;
      if (s.drop) { s.drop = null; return true; }
      if (s.confirm) { s.confirm = false; return true; }
      if (s.open) { s.open = null; return true; }
      return false;
    },
    render(app, view) {
      const s = app.state, tablet = view.size === 'tablet';
      const grid = () => {
        if (s.error) return `<div class="gl-empty"><i>${GLYPH}</i><b>Gallery</b><span>${esc(s.error)}</span></div>`;
        if (!s.loaded) return '<div class="gl-empty"><span>Loading…</span></div>';
        if (!s.list.length) {
          return `<div class="gl-empty"><i>${CAM}</i><b>No photos yet</b><span>Photos you take with Camera show up here.</span>
            ${K.button({ label: 'Open Camera', act: 'camera', hint: 'Open' })}</div>`;
        }
        const days = [];
        for (const p of s.list) {
          const d = dayOf(p.time), last = days[days.length - 1];
          if (last && last.d === d) last.list.push(p); else days.push({ d, list: [p] });
        }
        return `<div class="gl-sub">${s.list.length} photo${s.list.length === 1 ? '' : 's'}</div>` + days.map((g) =>
          `<div class="gl-day">${esc(g.d)}<small>${g.list.length}</small></div><div class="gl-grid">${g.list.map((p) =>
            `<button class="gl-cell${p.id === s.open ? ' sel' : ''}" data-act="view" data-id="${p.id}" data-hint="View"><img src="${esc(p.thumb)}" alt="" loading="lazy"></button>`).join('')}</div>`).join('');
      };
      const viewer = (withBack) => {
        const i = s.list.findIndex((x) => x.id === s.open), p = s.list[i];
        if (!p) return '<div class="gl-pick">Pick a photo</div>';
        const full = s.full[p.id];
        // AIRDROP (Dec 1, server/airdrop.lua): this photo to someone standing next to you
        const drop = s.drop ? K.sheet({ title: 'AirDrop', close: 'closeDrop', body: s.drop.people === null ? '<p class="gl-ad-p">Looking around…</p>'
          : !s.drop.people.length ? '<p class="gl-ad-p">Nobody near you has a phone out.</p>'
          : K.list(s.drop.people.map((x) => K.row({ av: K.avatar({ name: x.name, size: 36 }), label: x.name, sub: `${x.dist} m away`, act: 'dropTo', d: { src: x.src, id: p.id }, chev: false, hint: 'Send' })), { inset: 14 }) }) : '';
        const sheet = drop || (s.confirm ? K.sheet({ title: 'Delete photo?', close: 'cancelDel', body: `<div class="gl-sure">
            <p>It goes from this SIM's gallery for good.</p>
            ${K.button({ label: 'Delete', act: 'del', d: { id: p.id }, kind: 'red', block: true, hint: 'Delete' })}
            ${K.button({ label: 'Cancel', act: 'cancelDel', kind: 'ghost', block: true, hint: 'Cancel' })}</div>` }) : '');
        return `<div class="gl-view">
          <div class="gl-img"><img class="${full ? '' : 'soft'}" src="${esc(full || p.thumb)}" alt=""></div>
          <div class="gl-top">${withBack ? `<button class="gl-ic" data-act="close" data-hint="Back">${BACK}</button>` : '<span class="gl-n"></span>'}
            <div class="gl-when"><b>${esc(dayOf(p.time))}</b><span>${esc(K.fmtTime(p.time))}</span></div>
            <span class="gl-n">${i + 1} / ${s.list.length}</span></div>
          <div class="gl-bot">
            <button class="gl-ic${i > 0 ? '' : ' off'}" data-act="newer" data-hint="Newer">${PREV}</button>
            <button class="gl-ic" data-act="drop" data-hint="AirDrop">${SHARE}</button>
            <button class="gl-ic bin" data-act="askDel" data-hint="Delete">${BIN}</button>
            <button class="gl-ic${i < s.list.length - 1 ? '' : ' off'}" data-act="older" data-hint="Older">${NEXT}</button>
          </div></div>${sheet}`;
      };
      // the tablet as the phone: a full-width wall of photos (more columns, .gl-grid in the tablet rule), the viewer over it
      if (s.open) return K.screen('gallery-p', viewer(true), { slide: true, cls: 'gl-dark' });
      return K.screen('gallery', K.title('Gallery') + (s.list.length ? K.scroll(grid()) : grid()));
    },
    actions: {
      view(app, d) { return show(app, Number(d.id)); },
      close(app) { Object.assign(app.state, { open: null, confirm: false }); },
      newer(app) { return step(app, -1); },
      older(app) { return step(app, 1); },
      askDel(app) { app.state.confirm = true; },
      async drop(app) {
        const s = app.state;
        s.drop = { people: null };
        try { const r = await app.request('airdropNearby'); if (s.drop) s.drop.people = r.people || []; } catch (e) { if (s.drop) s.drop.people = []; }
      },
      closeDrop(app) { app.state.drop = null; },
      async dropTo(app, d) {
        try { await app.request('airdrop', { src: +d.src, kind: 'photo', id: +d.id }); app.state.drop = null; app.toast('Sent: waiting for them'); }
        catch (e) { app.toast((e && e.reason) || 'Not sent'); }
      },
      cancelDel(app) { app.state.confirm = false; },
      camera(app) { app.open('camera'); },
      async del(app, d) {
        const s = app.state, id = Number(d.id);
        const i = s.list.findIndex((p) => p.id === id);
        try {
          await app.request('delete', { id });
          s.list = s.list.filter((p) => p.id !== id);
          delete s.full[id];
          s.confirm = false;
          // on to the next one (or the one before, at the end); none left: back to the grid
          const next = s.list[Math.min(i, s.list.length - 1)];
          if (next) await show(app, next.id); else s.open = null;
        } catch (e) { app.toast((e && e.reason) || 'That photo could not be deleted'); }
      },
    },
    on: {
      /** a photo arrived (an AirDrop accepted: server/airdrop.lua) */
      async refresh(app) { await load(app); },
    },
  });
})();
