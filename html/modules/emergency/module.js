// 911 (Dec 1, server/emergency.lua): call the police, EMS or a mechanic. Pick who, say what is happening, call: the
// server sends it (with the caller's own position) to everyone on duty at that service. Whoever is on duty at one
// gets a Dispatch tab too: the open calls, Respond on each (a waypoint, and the caller is told).
(() => {
  const { kit: K } = window.WhipPhone;
  const esc = K.esc;
  const GLYPH = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 2.8 4.5 6v5.6c0 4.5 3.2 8.4 7.5 9.6 4.3-1.2 7.5-5.1 7.5-9.6V6z"/><path d="M12 8v4.6M12 15.6v.2"/></svg>';
  const ICONS = {
    police: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"><path d="M12 2.6l2.4 4.9 5.4.8-3.9 3.8.9 5.4L12 15l-4.8 2.5.9-5.4-3.9-3.8 5.4-.8z"/></svg>',
    ems: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M9.3 3h5.4v6.3H21v5.4h-6.3V21H9.3v-6.3H3V9.3h6.3z"/></svg>',
    mechanic: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M20.8 6.6a4.6 4.6 0 0 1-6.3 4.3l-7.7 7.7a2 2 0 0 1-2.8-2.8l7.7-7.7a4.6 4.6 0 0 1 4.3-6.3l-2.6 2.6.6 2.5 2.5.6z"/></svg>',
  };
  const fail = (app, e, t) => app.toast((e && e.reason) || t);

  async function load(app) {
    const s = app.state;
    try { const r = await app.request('me'); s.services = r.services || []; s.duty = r.duty || null; s.track = r.track === true; s.error = null; }
    catch (e) { s.error = (e && e.reason) || 'No signal'; }
    if (s.duty) await loadCalls(app);
    s.loaded = true;
  }
  async function loadCalls(app) { try { const r = await app.request('calls'); app.state.calls = r.calls || []; } catch (e) { app.state.calls = []; } }

  function callView(app) {
    const s = app.state;
    if (s.sent) {
      const svc = s.services.find((x) => x.id === s.sent.service) || { label: '' };
      return `<div class="em-sent"><i>${ICONS[s.sent.service] || GLYPH}</i><b>Calling ${esc(svc.label)}</b>` +
        `<span>${s.sent.units ? `${s.sent.units} unit${s.sent.units === 1 ? '' : 's'} on duty got your call. Stay where you are.` : 'Nobody is on duty right now. Your call is logged.'}</span>` +
        `${K.button({ label: 'New call', act: 'reset', kind: 'gray' })}</div>`;
    }
    return `<div class="list-h">Who do you need?</div><div class="em-svcs">${s.services.map((x) => `<button class="em-svc${s.pick === x.id ? ' on' : ''}" data-act="pick" data-id="${esc(x.id)}" data-hint="Pick">` +
      `<i class="t-${esc(x.id)}">${ICONS[x.id] || GLYPH}</i><span><b>${esc(x.label)}</b><em>${esc(x.text || '')}</em></span></button>`).join('')}</div>` +
      `<div class="list-h">What's happening?</div><div class="em-pad"><textarea class="em-area" data-bind="text" maxlength="200" placeholder="Where you are, what you see">${esc(s.text)}</textarea></div>` +
      `<div class="em-pad">${K.button({ label: s.busy ? 'Calling…' : 'Call 911', act: 'call', kind: 'red', block: true })}</div>`;
  }
  function dispatchView(app) {
    const s = app.state;
    if (!s.calls.length) return K.empty({ icon: GLYPH, title: 'No open calls', text: `You're on duty at ${s.duty.label}. Calls show up here and on your phone.` });
    return `<div class="em-calls">${s.calls.map((c) => `<div class="em-call"><div class="em-c-top"><span class="em-tag t-${esc(c.service)}">${esc(c.label)}</span><span class="em-dim">${esc(K.fmtWhen(c.time))}</span></div>` +
      `<div class="em-c-x">${esc(c.text)}</div><div class="em-c-foot"><span class="em-dim">${esc(c.place || 'Unknown place')}${c.number ? ' · ' + esc(K.fmtNumber(c.number)) : ''}${c.responders ? ` · ${c.responders} responding` : ''}</span>` +
      (c.mine ? '<span class="em-on">Responding</span>' : `<button class="em-btn" data-act="respond" data-id="${c.id}" data-hint="Respond">Respond</button>`) + `</div></div>`).join('')}</div>`;
  }

  // PHONE TRACKING (an on-duty officer with the permission): a number, where its phone is now
  const PIN = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="10" r="3"/><path d="M12 21s-7-6.2-7-11.5a7 7 0 0 1 14 0C19 14.8 12 21 12 21z"/></svg>';
  function trackView(app) {
    const s = app.state, t = s.trace || {};
    const res = t.result ? (t.result.found
      ? `<div class="em-res ok"><i>${PIN}</i><span><b>Found</b><em>${esc(K.fmtNumber(t.number))} is on your map for two minutes</em></span>${K.button({ label: 'Waypoint', act: 'traceWay', kind: 'gray' })}</div>`
      : `<div class="em-res"><i>${PIN}</i><span><b>No signal</b><em>That phone is off, or nobody carries it</em></span></div>`) : '';
    return `<div class="list-h">Trace a phone</div>` + K.list([K.field({ label: 'Number', bind: 'traceNum', value: t.number || '', placeholder: '10 digits', mode: 'numeric' })], { inset: 14 }) +
      `<div class="em-pad">${K.button({ label: t.busy ? 'Tracing…' : 'Trace', act: 'trace', block: true })}</div>` + res +
      `<div class="list-f" style="padding:0 20px">Needs a warrant. Every trace is logged.</div>`;
  }

  WhipPhone.module({
    id: 'emergency', name: '911', version: '1.0.0', order: 15, icon: GLYPH,
    state: () => ({ loaded: false, error: null, services: [], duty: null, track: false, trace: null, calls: [], tab: 'call', pick: null, text: '', busy: false, sent: null }),
    css: `
.em-svcs{display:flex;flex-direction:column;gap:7px;padding:0 14px 16px}
.em-svc{display:flex;align-items:center;gap:13px;width:100%;padding:13px 14px;border-radius:14px;background:var(--bg2,#17181a);text-align:left;transition:background .12s}
.em-svc.on{background:#26272b;box-shadow:inset 0 0 0 2px var(--text)}
.em-svc i{flex:none;width:40px;height:40px;border-radius:12px;display:grid;place-items:center;color:#fff}
.em-svc i svg{width:21px;height:21px}
.t-police{background:#2f6fd6}.t-ems{background:#d33a30}.t-mechanic{background:#d58a1d}
.em-svc span{display:flex;flex-direction:column;gap:3px;min-width:0}
.em-svc b{font:400 21px/1 'LS Title','Bebas Neue',var(--font-display);letter-spacing:.02em;text-transform:uppercase}
.em-svc em{font:400 13.5px/1.2 var(--font-ui);font-style:normal!important;color:var(--text2)}
.em-pad{padding:0 14px 14px}
.em-area{width:100%;min-height:96px;resize:none;border-radius:12px;background:var(--bg2,#17181a);border:0;outline:0;color:inherit;font:400 15px/1.45 var(--font-ui);padding:12px 13px}
.em-area::placeholder{color:var(--text3)}
.em-sent{display:flex;flex-direction:column;align-items:center;text-align:center;gap:10px;padding:40px 26px}
.em-sent i{width:64px;height:64px;border-radius:18px;display:grid;place-items:center;background:var(--bg2,#17181a);color:var(--text)}
.em-sent i svg{width:30px;height:30px}
.em-sent b{font:400 28px/1 'LS Title','Bebas Neue',var(--font-display);text-transform:uppercase;letter-spacing:.02em}
.em-sent span{font:400 14.5px/1.45 var(--font-ui);color:var(--text2);margin-bottom:8px}
.em-calls{display:flex;flex-direction:column;gap:8px;padding:0 14px 16px}
.em-call{border-radius:14px;background:var(--bg2,#17181a);padding:13px 14px 12px}
.em-c-top{display:flex;justify-content:space-between;align-items:center;margin-bottom:8px}
.em-tag{font:600 11.5px/1 var(--font-ui);letter-spacing:.06em;text-transform:uppercase;padding:5px 8px;border-radius:5px;color:#fff}
.em-dim{font:400 12.5px/1.3 var(--font-ui);color:var(--text3)}
.em-c-x{font:400 15px/1.4 var(--font-ui)}
.em-c-foot{display:flex;justify-content:space-between;align-items:center;gap:10px;margin-top:12px}
.em-btn{height:34px;padding:0 14px;border-radius:8px;background:var(--green);color:#fff;font:600 14px/1 var(--font-ui)}
.em-on{font:600 13px/1 var(--font-ui);color:var(--green)}
.em-res{display:flex;align-items:center;gap:12px;margin:0 14px 14px;padding:13px 14px;border-radius:14px;background:var(--bg2,#17181a)}
.em-res i{flex:none;width:40px;height:40px;border-radius:12px;display:grid;place-items:center;background:#26272b;color:var(--text2)}
.em-res.ok i{background:rgba(242,194,48,.16);color:var(--yellow)}
.em-res i svg{width:21px;height:21px}
.em-res span{flex:1;display:flex;flex-direction:column;gap:3px}
.em-res b{font:400 20px/1 'LS Title','Bebas Neue',var(--font-display);text-transform:uppercase;letter-spacing:.02em}
.em-res em{font:400 13px/1.3 var(--font-ui);font-style:normal!important;color:var(--text2)}
`,
    async open(app) { app.state.sent = null; await load(app); },
    route: (app) => app.state.tab,
    render(app) {
      const s = app.state;
      let body;
      if (!s.loaded) body = K.empty({ title: 'Connecting…' });
      else if (s.error) body = K.empty({ icon: GLYPH, title: 'No signal', text: s.error });
      else body = s.duty && s.tab === 'dispatch' ? dispatchView(app) : s.track && s.tab === 'track' ? trackView(app) : callView(app);
      const tabs = s.duty ? K.tabs([['call', 'Call', GLYPH], ['dispatch', `Dispatch${s.calls.length ? ` (${s.calls.length})` : ''}`, ICONS[s.duty.id] || GLYPH],
        ...(s.track ? [['track', 'Track', PIN]] : [])], s.tab, 'setTab') : '';
      return K.screen('em-' + s.tab, K.title('911') + K.scroll(body) + tabs);
    },
    actions: {
      async setTab(app, d) { app.state.tab = d.tab; if (d.tab === 'dispatch') await loadCalls(app); },
      pick(app, d) { app.state.pick = d.id; },
      reset(app) { Object.assign(app.state, { sent: null, text: '', pick: null }); },
      async call(app) {
        const s = app.state;
        if (s.busy) return;
        if (!s.pick) { app.toast('Pick who you need'); return; }
        if (!s.text.trim()) { app.toast('Say what is happening'); return; }
        s.busy = true;
        // whip_core's progress bar "Calling Police..." with the phone at the ear (client/main.lua); cancelled = no call
        const svc = s.services.find((x) => x.id === s.pick) || { label: '911' };
        try { await app.request('ring', { label: svc.label }); } catch (e) { s.busy = false; fail(app, e, 'Call cancelled'); return; }
        let place = '';
        try { const h = await app.request('here'); place = (h && h.label) || ''; } catch (e) { /* no street: the server has the place */ }
        try { const r = await app.request('call', { service: s.pick, text: s.text, place }); s.sent = { service: s.pick, units: r.units || 0 }; }
        catch (e) { fail(app, e, 'The call did not go through'); }
        s.busy = false;
      },
      async trace(app) {
        const s = app.state, t = s.trace = s.trace || {};
        if (t.busy) return;
        t.busy = true; t.result = null;
        try { t.result = await app.request('track', { number: t.number || '' }); } catch (e) { fail(app, e, 'The trace failed'); }
        t.busy = false;
      },
      async traceWay(app) {
        const r = app.state.trace && app.state.trace.result;
        if (r && r.found) { try { await app.request('waypoint', { x: r.x, y: r.y }); app.toast('Waypoint set'); } catch (e) { fail(app, e, 'No map'); } }
      },
      async respond(app, d) {
        app.dismiss('call' + d.id);
        try { await app.request('respond', { id: +d.id }); app.toast('Waypoint set: the caller knows you are coming'); } catch (e) { fail(app, e, 'Not now'); }
        if (app.state.duty) await loadCalls(app);
      },
    },
    bind: {
      text(app, v) { app.state.text = v.slice(0, 200); },
      traceNum(app, v) { const t = app.state.trace = app.state.trace || {}; t.number = String(v).replace(/\D/g, '').slice(0, 10); },
    },
    on: {
      /** a new call for my service came in */
      async calls(app) { if (app.state.duty) await loadCalls(app); },
    },
  });
})();
