// Underground (Nov 30): the hidden criminal hub. Shown only to characters with access (server/underground.lua: the
// Encrypted USB, or another resource's UndergroundUnlock). Five tabs: Jobs (contracts other resources post), Market
// (the black market: paid in cash, picked up at a dead drop only you see), Listings (players sell to each other under
// their alias, answered by message), Chat (rooms, and alias-to-alias messages) and More (other resources' sections:
// racing, boosting, chopping... drawn here from their lists, no page of their own). Everyone is an alias.
(() => {
  const { kit: K, icons: I } = window.WhipPhone;
  const esc = K.esc;
  // a money bag (the home icon's, html/ls/icons/underground.svg): the sack, its tie, the $
  const GLYPH = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M9 7.2C5.8 9.2 4 12.4 4.4 15.6 4.8 19 7.6 21 12 21s7.2-2 7.6-5.4c.4-3.2-1.4-6.4-4.6-8.4"/><path d="M8.6 7.2h6.8M9.6 6.8 8.4 3.4l2.4 1.2L12 3l1.2 1.6 2.4-1.2-1.2 3.4"/><path d="M14 12.4c-.4-.7-1.2-1-2-1-1.1 0-1.9.6-1.9 1.4 0 2 4 1 4 3.1 0 .9-.9 1.5-2.1 1.5-.9 0-1.7-.4-2.1-1.1M12 10.4v1M12 17.4v1" stroke-width="1.5"/></svg>';
  const JOBS = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="7" width="18" height="13" rx="2"/><path d="M9 7V5h6v2M3 12h18"/></svg>';
  const CART = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 4h2l2.4 11h11L21 8H6.2"/><circle cx="9" cy="19.5" r="1.5"/><circle cx="17" cy="19.5" r="1.5"/></svg>';
  const TAG = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 12V4h8l10 10-8 8z"/><circle cx="7.5" cy="8.5" r="1.5"/></svg>';
  const CHAT = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 5h16v11H9l-5 4z"/></svg>';
  const MORE = '<svg viewBox="0 0 24 24" fill="currentColor"><circle cx="5" cy="12" r="2"/><circle cx="12" cy="12" r="2"/><circle cx="19" cy="12" r="2"/></svg>';
  const PIN = '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M12 2.5a7 7 0 0 0-7 7c0 5.1 7 12 7 12s7-6.9 7-12a7 7 0 0 0-7-7zm0 9.6a2.6 2.6 0 1 1 0-5.2 2.6 2.6 0 0 1 0 5.2z"/></svg>';
  const HASH = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M5 9h15M4 15h15M10 3 8 21M16 3l-2 18"/></svg>';
  const TABS = [['jobs', 'Jobs', JOBS], ['market', 'Market', CART], ['listings', 'Listings', TAG], ['chat', 'Chat', CHAT], ['more', 'More', MORE]];
  const money = (n) => '$' + Math.round(+n || 0).toLocaleString('en-US');
  const ago = (t) => (t ? K.fmtWhen(t) : '');
  const fail = (app, e, fallback) => app.toast((e && e.reason) || fallback);

  async function load(app, what) {
    const s = app.state;
    try {
      if (!what || what === 'me') { const r = await app.request('me'); Object.assign(s, { alias: r.alias, rooms: r.rooms || [], sections: r.sections || [] }); }
      if (!what || what === 'contracts' || what === 'board') { const r = await app.request('contracts'); s.contracts = r.contracts || []; }
      if (what === 'board') { const r = await app.request('me'); s.sections = r.sections || []; }
      if (what === 'market') { const [m, o] = await Promise.all([app.request('market'), app.request('orders')]); s.items = m.items || []; s.orders = o.orders || []; }
      if (what === 'orders') { const o = await app.request('orders'); s.orders = o.orders || []; }
      if (what === 'listings') { const r = await app.request('listings'); s.listings = r.listings || []; }
      if (what === 'chat') { const [r, me] = await Promise.all([app.request('threads'), app.request('me')]); s.threads = r.threads || []; s.rooms = me.rooms || s.rooms; }
      s.error = null;
    } catch (e) { s.error = (e && e.reason) || 'No signal'; }
    s.loaded = true;
  }
  async function openChat(app, chat) {
    const s = app.state;
    s.chat = chat; s.msgs = null; s.draft = '';
    try { const r = await app.request('messages', chat.room ? { room: chat.room } : { with: chat.with }); s.msgs = r.messages || []; }
    catch (e) { s.msgs = []; fail(app, e, 'No signal'); }
  }
  async function openSection(app, sec) {
    const s = app.state;
    s.section = { ...sec, entries: null, text: sec.text };
    try { const r = await app.request('section', { id: sec.id }); s.section.entries = r.entries || []; if (r.text) s.section.text = r.text; }
    catch (e) { s.section.entries = []; fail(app, e, 'No signal'); }
  }

  // ---------------------------------------------------------------- screens
  // (Dec 1: "it doesn't feel that criminal") AN ENCRYPTED TERMINAL: near black, the icon's purple, monospace, a short
  // secure-link sequence when it opens, titles and messages that unscramble the first time they show, ||words|| in a
  // job's text as a redaction bar (shown on hover), and a WIPE button (the panic wipe: server/underground.lua wipe).
  const red = (t) => esc(t).replace(/\|\|(.+?)\|\|/g, '<span class="ug-red">$1</span>');
  /** text that unscrambles the first time it is shown (key: what it is, so a re-render does not run it again) */
  const dec = (t, key) => `<span class="ug-dec" data-dec="${esc(key)}">${esc(t)}</span>`;
  const seenDec = new Set();
  const GLYPHS = '#$%&*+=/\\<>?!@0123456789ABCDEFX';
  function runDecode() {
    document.querySelectorAll('.m-underground .ug-dec[data-dec]:not([data-run])').forEach((el) => {
      const key = el.dataset.dec;
      el.dataset.run = '1';
      if (seenDec.has(key)) return;               // shown before: as it is
      seenDec.add(key);
      const final = el.textContent, n = final.length, t0 = performance.now(), dur = Math.min(700, 220 + n * 14);
      const step = (now) => {
        if (!el.isConnected || el.dataset.run !== '1') return;
        const k = Math.min(1, (now - t0) / dur), shown = Math.floor(k * n);
        let out = final.slice(0, shown);
        for (let q = shown; q < n; q++) out += final[q] === ' ' ? ' ' : GLYPHS[(Math.random() * GLYPHS.length) | 0];
        el.textContent = out;
        if (k < 1) requestAnimationFrame(step); else el.textContent = final;
      };
      requestAnimationFrame(step);
    });
  }
  const WIPE = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3c1 3.2 4.8 5 4.8 9.4A4.8 4.8 0 0 1 12 17.2a4.8 4.8 0 0 1-4.8-4.8c0-2 .9-3.3 2-4.4.3 1.6 1.2 2.4 2 2.6C11 8.4 11.4 5.4 12 3z"/><path d="M5 21h14"/></svg>';
  function head(app) {
    const s = app.state;
    return `<div class="ug-head"><div class="ug-h-l"><b class="ug-logo">UNDERGROUND<i>_</i></b>` +
      `<span class="ug-stat"><i></i>ENC · 3 HOPS${s.alias ? ` · <em>${esc(s.alias)}</em>` : ''}</span></div>` +
      `<button class="ug-wipe" data-act="wipe" data-hint="Panic wipe">${WIPE}<span>WIPE</span></button></div>`;
  }
  /** the secure-link sequence, over the app for a moment each time it is opened */
  function boot(app) {
    const s = app.state;
    if (!s.boot || Date.now() - s.boot > 1900) return '';
    const node = (s.alias || 'x').split('').reduce((a, c) => (a * 31 + c.charCodeAt(0)) % 65536, 7).toString(16).padStart(4, '0');
    const lines = ['> establishing secure link', `> routing via node ${node}…`, '> handshake ok', '> tunnel encrypted · 3 hops', '> connected'];
    return `<div class="ug-boot">${lines.map((l, i) => `<div style="animation-delay:${i * 260}ms">${esc(l)}</div>`).join('')}<span class="ug-cur" style="animation-delay:${lines.length * 260}ms"></span></div>`;
  }
  function jobs(app) {
    const s = app.state;
    if (!s.contracts.length) return `<div class="ug-empty">// no work right now<br>jobs show up here when somebody needs something done.</div>`;
    return `<div class="ug-cards">${s.contracts.map((c) => `<div class="ug-card${c.gone ? ' gone' : ''}">` +
      `<div class="ug-c-top">${c.tag ? `<span class="ug-tag">[${esc(c.tag)}]</span>` : '<span></span>'}${c.reward ? `<span class="ug-pay">${esc(c.reward)}</span>` : ''}</div>` +
      `<div class="ug-c-t">${dec(c.title, 'c' + c.id)}</div>${c.text ? `<div class="ug-c-x">${red(c.text)}</div>` : ''}` +
      `<div class="ug-c-foot"><span class="ug-dim">client: anonymous${c.until ? ` · until ${esc(K.fmtTime(c.until))}` : ''}</span>` +
      (c.taken ? '<span class="ug-done">// taken</span>' : c.gone ? '<span class="ug-dim">// gone</span>' : `<button class="ug-btn" data-act="accept" data-id="${c.id}" data-hint="Take">Take</button>`) +
      `</div></div>`).join('')}</div>`;
  }
  function market(app) {
    const s = app.state;
    if (!s.items) return `<div class="ug-empty">// loading…</div>`;
    const drops = (s.orders || []).length ? `<div class="ug-h">// your drops</div><div class="ug-cards">${s.orders.map((o) => `<button class="ug-drop" data-act="waypoint" data-x="${esc(o.x)}" data-y="${esc(o.y)}" data-hint="Waypoint">` +
      `<i>${PIN}</i><span><b>${esc(o.label)}</b><em>waiting at ${esc(o.where)}</em></span><span class="ug-go">GPS</span></button>`).join('')}</div>` : '';
    const goods = s.items.length ? `<div class="ug-h">// for sale · cash only · no refunds</div><div class="ug-cards">${s.items.map((m) => `<div class="ug-item">` +
      `<div class="ug-i-main"><b>${dec(m.label, 'i' + m.id)}</b>${m.note ? `<span>${esc(m.note)}</span>` : ''}</div>` +
      `<div class="ug-i-side"><span class="ug-pay">${money(m.price)}</span><button class="ug-btn" data-act="askBuy" data-id="${esc(m.id)}" data-hint="Buy">Buy</button></div></div>`).join('')}</div>`
      : `<div class="ug-empty">// shelves are empty<br>try later.</div>`;
    return drops + goods;
  }
  function listings(app) {
    const s = app.state;
    if (!s.listings) return `<div class="ug-empty">// loading…</div>`;
    const post = `<div class="ug-pad"><button class="ug-btn wide ghost" data-act="newListing" data-hint="Post">+ post a listing</button></div>`;
    if (!s.listings.length) return post + `<div class="ug-empty">// nothing listed<br>buyers message your alias, never your number.</div>`;
    return post + `<div class="ug-cards">${s.listings.map((l) => `<div class="ug-card">` +
      `<div class="ug-c-top"><span class="ug-alias">@${esc(l.seller)}</span><span class="ug-pay">${money(l.price)}</span></div>` +
      `<div class="ug-c-t">${dec(l.title, 'l' + l.id)}</div>${l.text ? `<div class="ug-c-x">${red(l.text)}</div>` : ''}` +
      `<div class="ug-c-foot"><span class="ug-dim">${esc(ago(l.time))}</span>` +
      (l.mine ? `<button class="ug-btn ghost" data-act="unlist" data-id="${l.id}" data-hint="Take down">Take down</button>`
        : `<button class="ug-btn" data-act="dm" data-with="${esc(l.seller)}" data-hint="Message">Message</button>`) +
      `</div></div>`).join('')}</div>`;
  }
  function chatList(app) {
    const s = app.state;
    const rooms = `<div class="ug-h">// rooms</div><div class="ug-cards">${(s.rooms || []).map((r) => `<button class="ug-room" data-act="room" data-room="${esc(r.id)}" data-hint="Open">` +
      `<span class="ug-r-main"><b>#${esc(String(r.label).replace(/^#\s*/, '').toLowerCase())}</b>` +
      `<span>${r.last ? `<em>${esc(r.last.from)}:</em> ${esc(r.last.text)}` : esc(r.text || '')}</span></span>` +
      `${r.last ? `<span class="ug-r-time">${esc(ago(r.last.time))}</span>` : ''}</button>`).join('')}</div>`;
    const dms = (s.threads || []).length ? `<div class="ug-h">// direct · encrypted</div><div class="ug-cards">${s.threads.map((t) => `<button class="ug-room" data-act="dm" data-with="${esc(t.with)}" data-hint="Open">` +
      `<span class="ug-r-main"><b>@${esc(t.with)}</b><span>${esc(t.last || '')}</span></span><span class="ug-r-time">${esc(ago(t.time))}</span></button>`).join('')}</div>`
      : `<div class="ug-h">// direct · encrypted</div><div class="ug-empty left">nobody yet. message a seller from listings, or someone from a room.</div>`;
    return rooms + dms;
  }
  function more(app) {
    const s = app.state;
    if (!(s.sections || []).length) return `<div class="ug-empty">// nothing else here yet<br>racing, boosting, chop shops and more show up here as the city gets them.</div>`;
    return `<div class="ug-cards">${s.sections.map((x) => `<button class="ug-room" data-act="section" data-id="${esc(x.id)}" data-hint="Open">` +
      `<i class="ug-sec-i">${x.icon || GLYPH}</i><span class="ug-r-main"><b>${esc(x.label)}</b><span>${esc(x.text || '')}</span></span></button>`).join('')}</div>`;
  }

  function chatScreen(app) {
    const s = app.state, c = s.chat;
    const title = c.room ? (s.rooms.find((r) => r.id === c.room) || { label: c.room }).label : c.with;
    let body;
    if (!s.msgs) body = K.empty({ title: 'Loading…' });
    else if (!s.msgs.length) body = `<div class="ug-empty">${c.room ? '// quiet in here. say something.' : '// end-to-end encrypted.<br>they only ever see your alias.'}</div>`;
    else body = s.msgs.map((m, i) => {
      const who = !m.mine && c.room && (i === 0 || s.msgs[i - 1].from !== m.from) ? `<div class="ug-from" data-act="dm" data-with="${esc(m.from)}">${esc(m.from)}</div>` : '';
      return who + `<div class="bub ${m.mine ? 'me' : 'them'} ug-b">${dec(m.text, 'm' + (m.id || i))}</div>`;
    }).join('');
    return K.nav({ back: 'Chat', act: 'closeChat', title: (c.room ? '#' + String(title).replace(/^#\s*/, '').toLowerCase() : '@' + title) }) +
      K.scroll(`<div class="msgs ug-msgs">${body}</div>`, { bottom: true, pad: false }) + K.composer({ bind: 'draft', value: s.draft, placeholder: 'Message', send: 'send' });
  }
  function sectionScreen(app) {
    const s = app.state, x = s.section;
    let body;
    if (!x.entries) body = K.empty({ title: 'Loading…' });
    else if (!x.entries.length) body = K.empty({ title: 'Nothing right now', text: 'Check back later.' });
    else body = `<div class="ug-cards">${x.entries.map((e) => `<div class="ug-card">` +
      `<div class="ug-c-top">${e.tag ? `<span class="ug-tag">${esc(e.tag)}</span>` : '<span></span>'}${e.value != null ? `<span class="ug-pay">${esc(e.value)}</span>` : ''}</div>` +
      `<div class="ug-c-t">${esc(e.title || '')}</div>${e.sub ? `<div class="ug-c-x">${esc(e.sub)}</div>` : ''}` +
      ((e.actions || []).length ? `<div class="ug-c-foot"><span></span><span class="ug-acts">${e.actions.map((a) => `<button class="ug-btn${a.tone === 'danger' ? ' danger' : a.tone === 'go' || !a.tone ? '' : ' ghost'}" data-act="sectionAct" data-entry="${esc(e.id)}" data-a="${esc(a.id)}" data-hint="${esc(a.label)}">${esc(a.label)}</button>`).join('')}</span></div>` : '') +
      `</div>`).join('')}</div>`;
    return K.nav({ back: 'More', act: 'closeSection', title: x.label }) + K.scroll((x.text ? `<div class="ug-note">${esc(x.text)}</div>` : '') + body);
  }
  function newListing(app) {
    const f = app.state.form;
    return K.nav({ back: 'Cancel', act: 'cancelListing', title: 'New listing', right: `<button class="nb ug-txt" data-act="postListing" data-hint="Post">${f.busy ? '…' : 'Post'}</button>` }) +
      K.scroll(K.list([K.field({ label: 'Item', bind: 'fTitle', value: f.title, placeholder: 'What is it' }), K.field({ label: 'Price', bind: 'fPrice', value: f.price, placeholder: '$', mode: 'numeric' })], { inset: 14 }) +
        `<div class="ug-pad"><textarea class="ug-area" data-bind="fText" maxlength="400" placeholder="Details. Buyers message your alias.">${esc(f.text)}</textarea></div>`);
  }
  function buySheet(app) {
    const s = app.state, m = (s.items || []).find((x) => x.id === s.buying);
    if (!m) return '';
    return K.sheet({ title: m.label, close: 'cancelBuy', body: `<p class="ug-p">Pay <b>${money(m.price)}</b> in cash. The goods are left at a drop; you get the spot, nobody else does.</p>` +
      `<div class="ug-sheet-btns">${K.button({ label: 'Not now', act: 'cancelBuy', kind: 'gray' })}${K.button({ label: s.busy ? '…' : `Pay ${money(m.price)}`, act: 'buy' })}</div>` });
  }

  /** forget everything shown (the panic wipe: the button, or the key in client/main.lua) */
  function wipeState(app) {
    Object.assign(app.state, { tab: 'jobs', loaded: false, error: null, alias: '', rooms: [], sections: [], contracts: [], items: null, orders: [], listings: null,
      threads: [], chat: null, msgs: null, draft: '', section: null, form: null, buying: null, busy: false, wiping: false, boot: 0 });
    seenDec.clear();
  }

  WhipPhone.module({
    id: 'underground', name: 'Underground', version: '1.0.0', order: 70, icon: GLYPH,
    state: () => ({ tab: 'jobs', loaded: false, error: null, alias: '', rooms: [], sections: [], contracts: [], items: null, orders: [], listings: null,
      threads: [], chat: null, msgs: null, draft: '', section: null, form: null, buying: null, busy: false }),
    css: `
.m-underground{--ug:#a374ff;--ug-dim:rgba(163,116,255,.14);--ug-bg:#050407;--ug-card:#16131d;--ug-card2:#1e1a27;--mono:'Cascadia Mono',Consolas,'Courier New',ui-monospace,monospace;
  background:var(--ug-bg) repeating-linear-gradient(0deg,rgba(255,255,255,.018) 0 1px,transparent 1px 3px)!important}
.m-underground .app,.m-underground .screen,.m-underground .scroll,.m-underground .tabbar{background:transparent!important}
.m-underground .ug-i-main b,.m-underground .ug-c-t,.m-underground .ug-r-main b,.m-underground .ug-drop b{color:#f2f0f7!important}
.ug-head{display:flex;align-items:center;justify-content:space-between;gap:10px;padding:6px 16px 14px;flex:none}
.ug-h-l{display:flex;flex-direction:column;gap:6px;min-width:0}
.ug-logo{font:700 19px/1 var(--mono);letter-spacing:.12em;color:var(--text)}
.ug-logo i{font-style:normal;color:var(--ug);animation:ugblink 1s steps(1) infinite}
@keyframes ugblink{50%{opacity:0}}
.ug-stat{display:flex;align-items:center;gap:6px;font:500 11px/1 var(--mono);letter-spacing:.06em;color:var(--text3);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.ug-stat i{width:6px;height:6px;border-radius:50%;background:#3ddc84;box-shadow:0 0 6px #3ddc84;flex:none}
.ug-stat em{font-style:normal;color:var(--ug)}
.ug-wipe{flex:none;display:flex;align-items:center;gap:5px;height:32px;padding:0 11px;border-radius:8px;background:rgba(211,58,48,.16);color:#ff6b61;font:700 12px/1 var(--mono);letter-spacing:.1em}
.ug-wipe svg{width:15px;height:15px}
.ug-wipe:hover{background:rgba(211,58,48,.28)}
.ug-h{padding:4px 18px 8px;font:600 11.5px/1 var(--mono);letter-spacing:.06em;color:var(--text3);text-transform:lowercase}
.ug-cards{display:flex;flex-direction:column;gap:7px;padding:0 14px 16px}
.ug-card{border-radius:10px;background:var(--ug-card);padding:13px 14px 12px}
.ug-card.gone{opacity:.45}
.ug-c-top{display:flex;justify-content:space-between;align-items:center;gap:8px;margin-bottom:9px}
.ug-tag{font:700 11.5px/1 var(--mono);letter-spacing:.06em;text-transform:uppercase;color:var(--ug)}
.ug-pay{font:700 16px/1 var(--mono);color:var(--text)}
.ug-alias{font:600 12px/1 var(--mono);color:var(--ug)}
.ug-c-t{font:700 15.5px/1.25 var(--mono);text-transform:uppercase;letter-spacing:.02em;color:var(--text)}
.ug-c-x{font:400 13px/1.5 var(--mono);color:var(--text2);margin-top:7px}
.ug-red{background:#000;color:transparent;border-radius:2px;padding:0 2px;transition:color .15s,background .15s;box-shadow:inset 0 0 0 1px rgba(255,255,255,.05)}
.ug-red:hover{background:rgba(163,116,255,.18);color:var(--text)}
.ug-c-foot{display:flex;justify-content:space-between;align-items:center;margin-top:13px;gap:8px}
.ug-acts{display:flex;gap:6px}
.ug-dim{font:400 11.5px/1.3 var(--mono);color:var(--text3)}
.ug-done{font:700 12px/1 var(--mono);color:var(--ug)}
.ug-btn{height:32px;padding:0 14px;border-radius:7px;background:var(--ug);color:#0d0716;font:700 12.5px/1 var(--mono);letter-spacing:.1em;text-transform:uppercase}
.ug-btn:hover{filter:brightness(1.1)}
.ug-btn.ghost{background:var(--ug-card2);color:var(--text)}
.ug-btn.danger{background:rgba(211,58,48,.18);color:#ff6b61}
.ug-btn.wide{width:100%;height:40px;text-transform:lowercase;letter-spacing:.04em}
.ug-item{display:flex;align-items:center;gap:12px;border-radius:10px;background:var(--ug-card);padding:12px 12px 12px 14px}
.ug-i-main{flex:1;min-width:0;display:flex;flex-direction:column;gap:5px}
.ug-i-main b{font:700 14.5px/1.2 var(--mono);text-transform:uppercase;color:var(--text)}
.ug-i-main span{font:400 12px/1.3 var(--mono);color:var(--text3)}
.ug-i-side{display:flex;flex-direction:column;align-items:flex-end;gap:7px}
.ug-drop{display:flex;align-items:center;gap:12px;width:100%;border-radius:10px;background:var(--ug-card);padding:11px 12px;text-align:left}
.ug-drop>i{width:34px;height:34px;border-radius:8px;display:grid;place-items:center;background:var(--ug-dim);color:var(--ug);flex:none}
.ug-drop>i svg{width:17px;height:17px}
.ug-drop>span:not(.ug-go){flex:1;min-width:0;display:flex;flex-direction:column;gap:4px}
.ug-drop b{font:700 13.5px/1.2 var(--mono);text-transform:uppercase;color:var(--text)}
.ug-drop em{font:400 11.5px/1.3 var(--mono);font-style:normal;color:var(--text3)}
.ug-go{font:700 11px/1 var(--mono);letter-spacing:.1em;color:var(--ug)}
.ug-empty{padding:34px 26px;text-align:center;font:400 12.5px/1.6 var(--mono);color:var(--text3)}
.ug-empty.left{text-align:left;padding:2px 18px 16px}
.ug-note{padding:4px 18px 14px;font:400 12.5px/1.5 var(--mono);color:var(--text3)}
.ug-note.center{text-align:center;padding:40px 30px}
.ug-pad{padding:0 14px 12px}
.ug-p{font:400 13.5px/1.5 var(--mono);color:var(--text2);margin:0 2px 16px}
.ug-p b{color:var(--ug)}
.ug-sheet-btns{display:flex;gap:10px}
.ug-sheet-btns .btn{flex:1}
.ug-area{width:100%;min-height:130px;resize:none;border-radius:10px;background:var(--ug-card);border:0;outline:0;color:inherit;font:400 13.5px/1.5 var(--mono);padding:12px}
.ug-area::placeholder{color:var(--text3)}
.ug-from{font:600 11.5px/1 var(--mono);color:var(--ug);margin:10px 0 4px 12px;cursor:pointer}
.ug-from::before{content:'@'}
.nav .nb.ug-txt{width:auto;padding:0 14px;border-radius:8px;background:var(--ug);color:#0d0716;font:700 13px/1 var(--mono);letter-spacing:.08em;text-transform:uppercase}
.m-underground .nav .n-title{font-family:var(--mono)!important;font-style:normal!important;font-weight:700!important;letter-spacing:.04em!important;text-transform:none!important}

.m-underground .tabbar button{font-family:var(--mono)!important;font-style:normal!important;font-weight:600!important;letter-spacing:.04em!important;text-transform:lowercase!important}
.m-underground .tabbar button.on{color:var(--ug)}
.ug-room{display:flex;align-items:center;gap:12px;width:100%;padding:12px 14px;border-radius:10px;background:var(--ug-card);text-align:left;transition:background .12s}
.ug-room:hover{background:var(--ug-card2)}
.ug-r-main{flex:1;min-width:0;display:flex;flex-direction:column;gap:5px}
.ug-r-main b{font:700 14.5px/1 var(--mono);color:var(--text)}
.ug-r-main span{font:400 12px/1.3 var(--mono);color:var(--text2);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.ug-r-main em{font-style:normal!important;color:var(--ug)}
.ug-r-time{flex:none;align-self:flex-start;margin-top:2px;font:400 11px/1 var(--mono);color:var(--text3)}
.ug-sec-i{width:34px;height:34px;border-radius:8px;display:grid;place-items:center;background:var(--ug-dim);color:var(--ug);flex:none}
.ug-sec-i svg{width:18px;height:18px}
.mk .ug-room.kf,.console .ug-room.kf,.mk .ug-drop.kf,.console .ug-drop.kf{background:#f4f1ea!important;box-shadow:none!important}
.mk .ug-room.kf *,.console .ug-room.kf *,.mk .ug-drop.kf *,.console .ug-drop.kf *{color:#111113!important}
.m-underground .ug-msgs .bub{font:400 13.5px/1.45 var(--mono)!important;border-radius:10px!important}
.m-underground .ug-msgs .bub.them{background:var(--ug-card2)!important;color:var(--text)!important}
.m-underground .ug-msgs .bub.me{background:var(--ug)!important;color:#0d0716!important}
.m-underground .composer{background:transparent!important}
.m-underground .composer input{font-family:var(--mono)!important;font-size:14px!important}
.m-underground .ug-sheet-btns .btn:not(.gray){background:var(--ug)!important;color:#0d0716!important}
.m-underground .sheet{font-family:var(--mono)}
.ug-boot{position:absolute;inset:0;z-index:50;background:var(--ug-bg);padding:calc(var(--sb-h, 40px) + 60px) 26px 0;display:flex;flex-direction:column;gap:9px;
  font:500 12.5px/1.3 var(--mono);color:var(--ug);animation:ugbootout .35s ease 1.55s forwards;pointer-events:none}
.ug-boot div{opacity:0;animation:ugline .01s forwards}
.ug-boot div:last-of-type{color:#3ddc84}
.ug-cur{display:block;width:8px;height:14px;background:var(--ug);opacity:0;animation:ugline .01s forwards,ugblink 1s steps(1) infinite}
@keyframes ugline{to{opacity:1}}
@keyframes ugbootout{to{opacity:0;visibility:hidden}}
`,
    async open(app, args = {}) {
      app.state.boot = Date.now();
      setTimeout(() => app.render(), 2000);
      await load(app, 'me');
      await load(app, 'contracts');
      if (args.dm) { app.state.tab = 'chat'; await openChat(app, { with: args.dm }); }
    },
    route: (app) => { const s = app.state; return s.form ? 'form' : s.chat ? 'chat' : s.section ? 'section' : s.tab; },
    back(app) {
      const s = app.state;
      if (s.buying) { s.buying = null; return true; }
      if (s.form) { s.form = null; return true; }
      if (s.chat) { s.chat = null; return true; }
      if (s.section) { s.section = null; return true; }
      return false;
    },
    render(app) {
      const s = app.state;
      if (s.form) return K.screen('ug-form', newListing(app), { slide: true });
      if (s.chat) { setTimeout(runDecode, 0); return K.screen('ug-chat-' + (s.chat.room || s.chat.with), chatScreen(app), { slide: true }); }
      if (s.section) return K.screen('ug-sec-' + s.section.id, sectionScreen(app), { slide: true });
      let body;
      if (!s.loaded) body = `<div class="ug-empty">// connecting…</div>`;
      else if (s.error && !s.alias) body = K.empty({ icon: GLYPH, title: 'No signal', text: s.error, action: { label: 'Try again', act: 'reload' } });
      else body = { jobs, market, listings, chat: chatList, more }[s.tab](app);
      setTimeout(runDecode, 0);
      return K.screen('ug-' + s.tab, head(app) + K.scroll(body) + K.tabs(TABS, s.tab, 'setTab') + (s.buying ? buySheet(app) : '') + boot(app));
    },
    actions: {
      async setTab(app, d) {
        const s = app.state;
        s.tab = d.tab;
        if (d.tab === 'market') await load(app, 'market');
        else if (d.tab === 'listings') await load(app, 'listings');
        else if (d.tab === 'chat') await load(app, 'chat');
        else if (d.tab === 'jobs') await load(app, 'contracts');
        else if (d.tab === 'more') await load(app, 'board');
      },
      async reload(app) { await load(app); },
      /** PANIC WIPE: gone from this phone now; the server keeps it hidden until another Encrypted USB */
      async wipe(app) {
        const s = app.state;
        if (s.wiping) return;
        s.wiping = true;
        try { await app.request('wipe'); } catch (e) { s.wiping = false; fail(app, e, 'No signal'); return; }
        wipeState(app);
        app.close();
      },
      // jobs
      async accept(app, d) {
        try { const r = await app.request('accept', { id: +d.id }); app.toast(r && r.message ? r.message : 'You\'re on it'); }
        catch (e) { fail(app, e, 'Not now'); }
        await load(app, 'contracts');
      },
      // market
      askBuy(app, d) { app.state.buying = d.id; },
      cancelBuy(app) { app.state.buying = null; },
      async buy(app) {
        const s = app.state;
        if (s.busy) return;
        s.busy = true;
        try {
          const r = await app.request('buy', { id: s.buying });
          s.buying = null;
          app.toast(`Paid. It\'s waiting at ${r.order.where}`);
          try { await app.request('waypoint', { x: r.order.x, y: r.order.y }); } catch (e) { /* the preview has no map */ }
          await load(app, 'orders');
        } catch (e) { fail(app, e, 'No deal'); }
        s.busy = false;
      },
      async waypoint(app, d) {
        try { await app.request('waypoint', { x: +d.x, y: +d.y }); app.toast('Waypoint set'); } catch (e) { fail(app, e, 'No map'); }
      },
      // listings
      newListing(app) { app.state.form = { title: '', price: '', text: '', busy: false }; },
      cancelListing(app) { app.state.form = null; },
      async postListing(app) {
        const s = app.state, f = s.form;
        if (!f || f.busy) return;
        f.busy = true;
        try { await app.request('list', { title: f.title, price: +String(f.price).replace(/\D/g, ''), text: f.text }); s.form = null; app.toast('Listed'); await load(app, 'listings'); }
        catch (e) { f.busy = false; fail(app, e, 'Not listed'); }
      },
      async unlist(app, d) {
        try { await app.request('unlist', { id: +d.id }); } catch (e) { fail(app, e, 'Could not take it down'); }
        await load(app, 'listings');
      },
      // chat
      async room(app, d) { await openChat(app, { room: d.room }); },
      async dm(app, d) {
        if (!d.with || d.with === app.state.alias) return;
        app.state.section = null; app.state.tab = 'chat';
        await openChat(app, { with: d.with });
      },
      closeChat(app) { app.state.chat = null; load(app, 'chat').then(() => app.render()); },
      async send(app) {
        const s = app.state, c = s.chat, text = (s.draft || '').trim();
        if (!c || !text) return;
        s.draft = '';
        try {
          const m = await app.request('send', c.room ? { room: c.room, text } : { with: c.with, text });
          if (s.chat === c && s.msgs && !s.msgs.some((x) => x.id === m.id)) s.msgs.push({ id: m.id, from: m.from, mine: true, text: m.text, time: m.time });
        } catch (e) { s.draft = text; fail(app, e, 'Not sent'); }
      },
      // more (other resources' sections)
      async section(app, d) { const x = (app.state.sections || []).find((y) => y.id === d.id); if (x) await openSection(app, x); },
      closeSection(app) { app.state.section = null; },
      async sectionAct(app, d) {
        const x = app.state.section;
        if (!x) return;
        try { const r = await app.request('act', { id: x.id, entry: d.entry, action: d.a }); if (r && r.message) app.toast(r.message); }
        catch (e) { fail(app, e, 'Not now'); }
        await openSection(app, x);
      },
    },
    bind: {
      draft(app, v) { app.state.draft = v.slice(0, 400); },
      fTitle(app, v) { if (app.state.form) app.state.form.title = v.slice(0, 60); },
      fPrice(app, v) { if (app.state.form) app.state.form.price = v.replace(/\D/g, '').slice(0, 9); },
      fText(app, v) { if (app.state.form) app.state.form.text = v.slice(0, 400); },
    },
    on: {
      /** the panic wipe key (client/main.lua): forget it all */
      wiped(app) { wipeState(app); },
      /** a room message (everyone with access) */
      message(app, m = {}) {
        const s = app.state;
        if (s.chat && s.chat.room === m.room && s.msgs && !s.msgs.some((x) => x.id === m.id)) s.msgs.push({ id: m.id, from: m.from, mine: m.from === s.alias, text: m.text, time: m.time });
        const room = (s.rooms || []).find((r) => r.id === m.room);
        if (room) room.last = { from: m.from, text: m.text, time: m.time };
      },
      /** a message to me from an alias */
      async dm(app, m = {}) {
        const s = app.state;
        if (s.chat && s.chat.with === m.with && s.msgs) s.msgs.push({ id: m.id, from: m.from, mine: false, text: m.text, time: m.time });
        else if (s.tab === 'chat' && !s.chat) await load(app, 'chat');
      },
      /** something changed: contracts, the board's sections, my drops, a section's entries */
      async refresh(app, d = {}) {
        const s = app.state;
        if (d.what === 'contracts' || d.what === 'board') await load(app, d.what);
        else if (d.what === 'orders') await load(app, 'orders');
        else if (d.what === 'section' && s.section && (!d.id || d.id === s.section.id)) await openSection(app, s.section);
      },
    },
  });
})();
