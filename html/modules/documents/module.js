// Documents (Royal Phone's app): notes and contracts kept by the character (server/documents.lua). Write one, share it
// with someone nearby or by character ID (may read / may edit / must sign), and sign what you are asked to. A signed
// document's text is locked; when everyone asked has signed it is sealed. Resources can hand one over too (a dealer's
// bill of sale: exports.whip_phone:SendDocument), which shows "from" them.
(() => {
  const { kit: K, icons: I } = window.WhipPhone;
  const esc = K.esc;
  const GLYPH = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"><path d="M6 3h8l4 4v14H6z"/><path d="M14 3v4h4M9 12h6M9 16h6"/></svg>';
  const PEN = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 20h4L19 9l-4-4L4 16z"/><path d="m13.5 6.5 4 4"/></svg>';
  const SHARE = '<svg viewBox="0 0 24 24" fill="currentColor"><circle cx="9" cy="8" r="3.4"/><path d="M2.5 19c0-3.4 2.9-5.6 6.5-5.6s6.5 2.2 6.5 5.6z"/><path d="M18 8v6M15 11h6" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>';
  const SEAL = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 2.5 14.6 5l3.5-.4.6 3.5 3 1.9-1.7 3.1 1.7 3.1-3 1.9-.6 3.5-3.5-.4L12 23.5 9.4 21l-3.5.4-.6-3.5-3-1.9 1.7-3.1L2.3 9.9l3-1.9.6-3.5 3.5.4z" transform="scale(.92) translate(1 0)"/><path d="m8.5 12.5 2.4 2.4 4.6-5"/></svg>';
  const SIGN = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 17c3-6 5-9 6-8s-2 7 0 7 3-5 5-5-1 5 1 5 3-2 6-3"/><path d="M3 21h18"/></svg>';
  const when = (t) => (t ? K.fmtWhen(t) : '');

  /** where a document stands, in a word or two, and its tone */
  function status(d) {
    if (d.sealed) return ['Sealed', 'ok'];
    if (d.canSign) return ['Sign', 'ask'];
    if (d.waiting) return [`${d.waiting} to sign`, 'wait'];
    if (d.parties.length) return ['Shared', ''];
    return ['', ''];
  }
  const from = (d) => (d.owner ? (d.parties.filter((p) => p.charId !== d.ownerCharId).length ? `Shared with ${d.parties.filter((p) => p.charId !== d.ownerCharId).length}` : 'Only you')
    : d.issuer ? `From ${d.issuer}` : 'Shared with you');

  async function load(app) {
    try { const r = await app.request('list'); app.state.list = Array.isArray(r) ? r : []; app.state.error = null; }
    catch (e) { app.state.error = (e && e.reason) || 'Documents are not answering'; }
    app.state.loaded = true;
  }
  async function show(app, id) {
    const s = app.state;
    Object.assign(s, { open: +id, edit: null, sheet: null, confirm: false });
    try { const d = await app.request('get', { id: +id }); s.docs[d.id] = d; merge(s, d); }
    catch (e) { app.toast((e && e.reason) || 'That document is gone'); s.open = null; load(app); }
  }
  /** put a fresh copy of a document into the list (without its text) */
  function merge(s, d) {
    const i = s.list.findIndex((x) => x.id === d.id), row = { ...d };
    delete row.body;
    if (i >= 0) s.list[i] = row; else s.list.unshift(row);
  }

  // ---------------------------------------------------------------- screens
  function list(app, sel) {
    const s = app.state;
    if (s.error) return K.title('Documents') + K.empty({ icon: GLYPH, title: 'Documents', text: s.error });
    if (!s.loaded) return K.title('Documents') + K.empty({ title: 'Loading…' });
    const nav = K.nav({ right: K.navBtn(I.compose, 'new', {}, 'New document') });
    if (!s.list.length) return nav + K.title('Documents') + K.empty({ icon: GLYPH, title: 'No documents', text: 'Write notes and contracts, share them and have them signed.', action: { label: 'New document', act: 'new' } });
    const row = (d) => {
      const [st, tone] = status(d);
      return `<button class="dc-row${sel === d.id ? ' sel' : ''}" data-act="view" data-id="${d.id}" data-hint="Open"><span class="dc-ico${d.sealed ? ' ok' : ''}">${d.sealed ? SEAL : GLYPH}</span>` +
        `<span class="dc-main"><span class="dc-t">${esc(d.title)}</span><span class="dc-s">${esc(from(d))} · ${esc(when(d.updatedAt))}</span></span>` +
        `${st ? `<span class="dc-chip ${tone}">${esc(st)}</span>` : ''}</button>`;
    };
    const ask = s.list.filter((d) => d.canSign), rest = s.list.filter((d) => !d.canSign);
    return nav + K.title('Documents') + K.scroll(
      (ask.length ? `<div class="list-h">Waiting for your signature</div><div class="dc-list">${ask.map(row).join('')}</div>` : '') +
      (rest.length ? `${ask.length ? '<div class="list-h">Everything else</div>' : ''}<div class="dc-list">${rest.map(row).join('')}</div>` : ''));
  }
  function viewer(app, id, withBack) {
    const s = app.state, d = s.docs[id] || s.list.find((x) => x.id === id);
    if (!d) return K.empty({ title: 'Loading…' });
    const right = (d.canEdit ? K.navBtn(PEN, 'edit', {}, 'Edit') : '') + (d.owner && !d.sealed ? K.navBtn(SHARE, 'people', {}, 'People') : !d.owner ? K.navBtn(I.info, 'people', {}, 'People') : '');
    const signers = d.parties.filter((p) => p.mustSign);
    const sigs = signers.length ? `<div class="dc-sigs"><div class="dc-sh">Signatures</div>${signers.map((p) =>
      `<div class="dc-sig${p.signedAt ? ' done' : ''}"><div class="dc-line">${p.signedAt ? `<span class="dc-hand">${esc(p.signedName || p.name)}</span>` : ''}</div>` +
      `<div class="dc-who"><b>${esc(p.name)}</b><span>${p.signedAt ? esc(when(p.signedAt)) : 'Not signed yet'}</span></div></div>`).join('')}</div>` : '';
    const seal = d.sealed ? `<div class="dc-sealed">${SEAL}<span>Signed by everyone · ${esc(when(d.sealedAt))}</span></div>` : '';
    const meta = d.issuer ? `From ${d.issuer}` : d.owner ? 'Yours' : 'Shared with you';
    const paper = `<div class="dc-paper"><h2>${esc(d.title)}</h2><div class="dc-meta">${esc(meta)} · ${esc(when(d.updatedAt))}</div>` +
      `<div class="dc-body">${d.body != null ? esc(d.body) || '<i>Empty</i>' : 'Loading…'}</div>${sigs}${seal}</div>`;
    const sign = d.canSign ? `<div class="dc-bar">${s.confirm
      ? `${K.button({ label: 'Cancel', act: 'cancelSign', kind: 'gray' })}${K.button({ label: s.busy ? '…' : 'Sign it', act: 'sign', icon: SIGN })}`
      : K.button({ label: 'Sign', act: 'sign', icon: SIGN, block: true })}</div>` : '';
    return K.nav({ back: withBack ? 'Documents' : null, act: 'close', right }) + K.scroll(paper) + sign;
  }
  function editor(app) {
    const e = app.state.edit;
    return K.nav({ back: 'Cancel', act: 'cancelEdit', title: e.id ? 'Edit' : 'New document',
      right: `<button class="nb dc-txt" data-act="save" data-hint="Save">${e.busy ? '…' : 'Save'}</button>` }) +
      `<div class="dc-edit"><input class="dc-title" data-bind="title" value="${esc(e.title)}" placeholder="Title" maxlength="80" autocomplete="off">` +
      `<textarea class="dc-text" data-bind="body" placeholder="Write here…" maxlength="6000">${esc(e.body)}</textarea>` +
      `<div class="dc-count">${e.body.length} / 6000</div></div>`;
  }
  function peopleSheet(app) {
    const s = app.state, sh = s.sheet, d = sh && s.docs[sh.id];
    if (!d) return '';
    if (sh.adding) {
      const a = sh.adding;
      const near = a.near === null ? K.empty({ title: 'Looking around…' }) : !a.near.length ? `<p class="dc-p">Nobody near you. Type their character ID instead.</p>`
        : K.list(a.near.map((p) => K.row({ icon: SHARE, label: p.name, sub: `${p.dist} m away`, value: a.src === p.src ? '✓' : null, act: 'pickNear', d: { src: p.src }, chev: false, sel: a.src === p.src, hint: 'Pick' })), { header: 'Nearby', inset: 52 });
      return K.sheet({ title: 'Share', close: 'closeSheet', body: near +
        K.list([K.field({ label: 'Character ID', bind: 'charId', value: a.charId, placeholder: 'or type one', mode: 'numeric' })], { inset: 14 }) +
        K.list([K.row({ label: 'May edit', toggle: a.canEdit, act: 'toggleEdit' }), K.row({ label: 'Must sign', toggle: a.mustSign, act: 'toggleSign' })], { inset: 14 }) +
        `<div class="ms-btns dc-btns">${K.button({ label: 'Back', act: 'cancelAdd', kind: 'gray' })}${K.button({ label: sh.busy ? '…' : 'Share', act: 'share' })}</div>` });
    }
    const rows = [];
    if (!d.owner) rows.push(K.row({ label: d.issuer || 'The owner', sub: 'Owner' }));
    for (const p of d.parties) {
      const role = [p.charId === d.ownerCharId ? 'Owner' : '', p.canEdit && p.charId !== d.ownerCharId ? 'May edit' : 'May read', p.mustSign ? (p.signedAt ? 'Signed' : 'Must sign') : ''].filter(Boolean).join(' · ');
      const rm = d.owner && !d.sealed && !p.signedAt && p.charId !== d.ownerCharId
        ? `<button class="dc-rm${sh.remove === p.charId ? ' sure' : ''}" data-act="unshare" data-char="${p.charId}" data-hint="Remove">${sh.remove === p.charId ? 'Remove?' : 'Remove'}</button>` : '';
      rows.push(K.row({ label: esc(p.charId === d.ownerCharId ? 'You' : p.name), sub: esc(role), value: rm, html: true }));
    }
    const mine = d.parties.find((p) => p.charId === d.ownerCharId);
    const self = d.owner && !d.sealed && !(mine && mine.signedAt) ? K.list([K.row({ label: 'I sign it too', toggle: !!(mine && mine.mustSign), act: 'signSelf' })], { inset: 14 }) : '';
    const del = d.owner && !d.sealed ? 'Delete' : 'Remove';
    return K.sheet({ title: d.title, close: 'closeSheet', body: (rows.length ? `<div class="dc-scroll">${K.list(rows, { header: 'People', inset: 14 })}</div>` : `<p class="dc-p">Only you have this document.</p>`) + self +
      `<div class="ms-btns dc-btns">${d.owner && !d.sealed ? K.button({ label: 'Share', act: 'startAdd' }) : ''}` +
      `${K.button({ label: sh.del ? 'Sure?' : del, act: 'del', kind: 'red' })}</div>` });
  }

  WhipPhone.module({
    id: 'documents', name: 'Documents', version: '1.0.0', order: 42, icon: GLYPH,
    state: () => ({ list: [], loaded: false, error: null, open: null, docs: {}, edit: null, sheet: null, confirm: false, busy: false }),
    css: `
.dc-list{margin:0 12px 10px;border-radius:12px;background:var(--bg2,#17181a);box-shadow:inset 0 0 0 1px rgba(255,255,255,.04);overflow:hidden}
.dc-row{display:flex;align-items:center;gap:12px;width:100%;padding:12px 12px;text-align:left;position:relative}
.dc-row+.dc-row::before{content:'';position:absolute;top:0;left:58px;right:0;border-top:1px solid var(--sep)}
.dc-row.sel{background:var(--bg4,#26272b);box-shadow:none}
.mk .dc-row.dc-row.kf,.console .dc-row.dc-row.kf{background:#f4f1ea!important;color:#111113!important;box-shadow:none!important;border-radius:0}
.mk .dc-row.kf .dc-s,.console .dc-row.kf .dc-s{color:rgba(17,17,19,.6)}
.mk .dc-row.kf .dc-ico,.console .dc-row.kf .dc-ico{background:#111113;color:#f4f1ea}
.dc-ico{width:34px;height:34px;border-radius:9px;display:grid;place-items:center;background:var(--bg4,#26272b);color:var(--text2);flex:none}
.dc-ico.ok{color:var(--green)}
.dc-ico svg{width:19px;height:19px}
.dc-main{flex:1;min-width:0;display:flex;flex-direction:column;gap:3px}
.dc-t{font-weight:600;font-size:15px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.dc-s{font-size:12.5px;color:var(--text2);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.dc-chip{flex:none;font:italic 800 11.5px/1 var(--font-display);letter-spacing:.07em;text-transform:uppercase;padding:5px 7px 4px;border-radius:4px;background:rgba(255,255,255,.08);color:var(--text2)}
.dc-chip.ok{background:rgba(47,174,85,.16);color:var(--green)}
.dc-chip.ask{background:var(--ink-red,#bd292e);color:#fff}
.dc-chip.wait{background:rgba(242,194,48,.14);color:var(--yellow)}
.dc-paper{padding:6px 22px 26px}
.dc-paper h2{margin:0;font:400 34px/1.05 var(--font-display);text-transform:uppercase;letter-spacing:.01em;color:var(--text);overflow-wrap:anywhere}
.dc-meta{font:500 13.5px/1.3 var(--font-ui);color:var(--text3);margin:8px 0 22px}
.dc-body{font:400 16px/1.65 var(--font-ui);white-space:pre-wrap;word-wrap:break-word;color:rgba(244,241,234,.9)}
.dc-body i{color:var(--text3)}
.dc-sigs{margin-top:30px}
.dc-sh{font:600 12px/1 var(--font-ui);letter-spacing:.08em;text-transform:uppercase;color:var(--text3);margin-bottom:6px}
.dc-sig{padding:8px 0 12px}
.dc-line{height:42px;border-bottom:1px solid rgba(244,241,234,.28);display:flex;align-items:flex-end;padding:0 2px 4px}
.dc-hand{font-family:'Segoe Script','Brush Script MT','Lucida Handwriting',cursive;font-size:23px;color:#f4f1ea;line-height:1;white-space:nowrap}
.dc-who{display:flex;justify-content:space-between;align-items:baseline;margin-top:7px}
.dc-who b{font:600 14px/1 var(--font-ui);color:var(--text)}
.dc-who span{font:500 12.5px/1 var(--font-ui);color:var(--text3)}
.dc-sig:not(.done) .dc-who span{color:var(--yellow)}
.dc-sealed{display:flex;align-items:center;gap:8px;margin-top:22px;font:600 13.5px/1.2 var(--font-ui);color:var(--green)}
.dc-sealed svg{width:18px;height:18px;flex:none}
.dc-bar{display:flex;gap:10px;padding:10px 14px calc(var(--bot, 10px) + 6px);flex:none;background:linear-gradient(to bottom,rgba(15,16,17,0),var(--bg,#0f1011) 30%)}
.dc-bar .btn{flex:1}
.dc-bar .btn svg{width:18px;height:18px;margin-right:6px;vertical-align:-4px}
.dc-edit{flex:1;min-height:0;display:flex;flex-direction:column;padding:4px 16px calc(var(--bot, 10px) + 8px);gap:8px}
.dc-title{font:italic 800 26px/1.1 var(--font-display);text-transform:uppercase;letter-spacing:.01em;padding:8px 2px 10px;border-bottom:2px solid var(--ink-red,#bd292e)}
.dc-text{flex:1;min-height:0;resize:none;font:inherit;font-size:15px;line-height:1.55;color:inherit;background:transparent;border:0;outline:0;padding:6px 2px}
.dc-text::placeholder,.dc-title::placeholder{color:var(--text3)}
.dc-count{font:italic 800 12px/1 var(--font-display);letter-spacing:.06em;color:var(--text3);text-align:right}
.nav .nb.dc-txt{width:auto;padding:0 14px;border-radius:8px;background:#f4f1ea;color:#111113;font:italic 800 15px/1 var(--font-display);letter-spacing:.05em;text-transform:uppercase}
.dc-p{font-size:14px;color:var(--text2);line-height:1.4;margin:0 2px 12px}
.dc-scroll{max-height:240px;overflow:auto}
.dc-btns{display:flex;gap:10px;margin-top:12px}
.dc-btns .btn{flex:1}
.dc-rm{font:italic 800 12px/1 var(--font-display);letter-spacing:.06em;text-transform:uppercase;color:#ff6b61;padding:7px 9px 6px;border-radius:5px;background:rgba(211,58,48,.16)}
.dc-rm.sure{background:var(--red);color:#fff}
`,
    session(app) { Object.assign(app.state, { list: [], loaded: false, error: null, open: null, docs: {}, edit: null, sheet: null, confirm: false }); },
    async open(app, args = {}) {
      await load(app);
      if (args.id) await show(app, args.id);
    },
    route: (app) => { const s = app.state; return s.edit ? 'edit' : s.open ? 'doc' : 'list'; },
    back(app) {
      const s = app.state;
      if (s.sheet) { if (s.sheet.adding) s.sheet.adding = null; else s.sheet = null; return true; }
      if (s.confirm) { s.confirm = false; return true; }
      if (s.edit) { s.edit = null; return true; }
      if (s.open) { s.open = null; return true; }
      return false;
    },
    badge: (app) => app.state.list.filter((d) => d.canSign).length,
    render(app, v) {
      const s = app.state;
      if (s.edit) return K.screen('dc-edit', editor(app), { slide: true });
      const sheet = s.open ? peopleSheet(app) : '';
      if (v.size === 'tablet') {
        const main = s.open ? viewer(app, s.open, false) : K.empty({ icon: GLYPH, title: s.list.length ? 'Pick a document' : 'No documents yet', action: { label: 'New document', act: 'new' } });
        return K.screen('dc-split', K.split(list(app, s.open), main, s.open ? 'd' + s.open : 'none') + sheet);
      }
      if (s.open) return K.screen('dc-' + s.open, viewer(app, s.open, true) + sheet, { slide: true });
      return K.screen('dc-list', list(app, null));
    },
    actions: {
      view(app, d) { return show(app, d.id); },
      close(app) { Object.assign(app.state, { open: null, sheet: null, confirm: false }); },
      new(app) { app.state.edit = { id: null, title: '', body: '', busy: false }; },
      edit(app) { const d = app.state.docs[app.state.open]; if (d && d.canEdit) app.state.edit = { id: d.id, title: d.title, body: d.body || '', busy: false }; },
      cancelEdit(app) { app.state.edit = null; },
      async save(app) {
        const s = app.state, e = s.edit;
        if (!e || e.busy) return;
        if (!e.title.trim() && !e.body.trim()) { s.edit = null; return; }
        e.busy = true;
        try {
          const d = await app.request('save', { id: e.id, title: e.title, body: e.body });
          s.docs[d.id] = d; merge(s, d);
          s.edit = null; s.open = d.id;
          app.toast('Saved');
        } catch (err) { e.busy = false; app.toast((err && err.reason) || 'Not saved'); }
      },
      async sign(app) {
        const s = app.state;
        if (!s.confirm) { s.confirm = true; return; }
        if (s.busy) return;
        s.busy = true;
        try {
          const d = await app.request('sign', { id: s.open });
          s.docs[d.id] = d; merge(s, d); s.confirm = false;
          app.toast(d.sealed ? 'Signed and sealed' : 'Signed');
        } catch (e) { app.toast((e && e.reason) || 'Not signed'); }
        s.busy = false;
      },
      cancelSign(app) { app.state.confirm = false; },
      people(app) { app.state.sheet = { id: app.state.open, adding: null, busy: false, remove: null, del: false }; },
      closeSheet(app) { app.state.sheet = null; },
      async startAdd(app) {
        const sh = app.state.sheet;
        if (!sh) return;
        sh.adding = { near: null, src: null, charId: '', canEdit: false, mustSign: true };
        try { const r = await app.request('nearby'); if (sh.adding) sh.adding.near = Array.isArray(r) ? r : []; }
        catch (e) { if (sh.adding) sh.adding.near = []; }
      },
      cancelAdd(app) { if (app.state.sheet) app.state.sheet.adding = null; },
      pickNear(app, d) { const a = app.state.sheet && app.state.sheet.adding; if (a) { a.src = a.src === +d.src ? null : +d.src; a.charId = ''; } },
      toggleEdit(app) { const a = app.state.sheet && app.state.sheet.adding; if (a) a.canEdit = !a.canEdit; },
      toggleSign(app) { const a = app.state.sheet && app.state.sheet.adding; if (a) a.mustSign = !a.mustSign; },
      async share(app) {
        const s = app.state, sh = s.sheet, a = sh && sh.adding;
        if (!a || sh.busy) return;
        const charId = parseInt(a.charId, 10);
        if (!a.src && !charId) return app.toast('Pick someone nearby, or type a character ID');
        sh.busy = true;
        try {
          const d = await app.request('share', { id: sh.id, src: a.src || undefined, charId: a.src ? undefined : charId, canEdit: a.canEdit, mustSign: a.mustSign });
          if (d && d.id) { s.docs[d.id] = d; merge(s, d); }
          sh.adding = null;
          app.toast('Shared');
        } catch (e) { app.toast((e && e.reason) || 'Not shared'); }
        sh.busy = false;
      },
      async unshare(app, dd) {
        const s = app.state, sh = s.sheet, charId = +dd.char;
        if (!sh || sh.busy) return;
        if (sh.remove !== charId) { sh.remove = charId; return; }
        sh.busy = true;
        try { const d = await app.request('unshare', { id: sh.id, charId }); if (d && d.id) { s.docs[d.id] = d; merge(s, d); } sh.remove = null; }
        catch (e) { app.toast((e && e.reason) || 'Could not remove them'); }
        sh.busy = false;
      },
      async signSelf(app) {
        const s = app.state, sh = s.sheet, d0 = sh && s.docs[sh.id];
        if (!d0 || sh.busy) return;
        const mine = d0.parties.find((p) => p.charId === d0.ownerCharId);
        sh.busy = true;
        try { const d = await app.request('signSelf', { id: sh.id, on: !(mine && mine.mustSign) }); if (d && d.id) { s.docs[d.id] = d; merge(s, d); } }
        catch (e) { app.toast((e && e.reason) || 'Could not change that'); }
        sh.busy = false;
      },
      async del(app) {
        const s = app.state, sh = s.sheet;
        if (!sh || sh.busy) return;
        if (!sh.del) { sh.del = true; return; }
        sh.busy = true;
        try {
          await app.request('delete', { id: sh.id });
          s.list = s.list.filter((x) => x.id !== sh.id);
          delete s.docs[sh.id];
          Object.assign(s, { sheet: null, open: null });
          app.toast('Removed');
        } catch (e) { app.toast((e && e.reason) || 'Could not remove it'); sh.busy = false; }
      },
    },
    bind: {
      title(app, v) { if (app.state.edit) app.state.edit.title = v.slice(0, 80); },
      body(app, v) { if (app.state.edit) app.state.edit.body = v.slice(0, 6000); },
      charId(app, v) { const a = app.state.sheet && app.state.sheet.adding; if (a) { a.charId = v.replace(/\D/g, '').slice(0, 9); if (a.charId) a.src = null; } },
    },
    on: {
      /** { id } a document changed (shared with you, signed, edited, deleted) */
      async changed(app, d = {}) {
        const s = app.state;
        await load(app);
        if (d.id && s.open === +d.id && !s.edit) {
          try { const doc = await app.request('get', { id: +d.id }); s.docs[doc.id] = doc; }
          catch (e) { s.open = null; s.sheet = null; }
        }
      },
    },
  });
})();
