// Garage (Royal Phone's): the character's own cars (whip_core), where each is, its condition, and Track: a waypoint
// to it. Answered by server/garage.lua (whip_phone:garage:list / :track).
(() => {
  const { kit: K } = window.WhipPhone;
  const esc = K.esc;
  const GLYPH = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 21V9l9-6 9 6v12"/><path d="M7 21v-6h10v6M7 18h10"/></svg>';
  const PIN = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M12 21s-7-6.2-7-11.5A7 7 0 0 1 19 9.5C19 14.8 12 21 12 21z"/><circle cx="12" cy="9.5" r="2.5"/></svg>';
  const CAR = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M3 16v-4l2-5h14l2 5v4"/><path d="M3 16h18v2H3z"/><circle cx="7.5" cy="16" r="1.5"/><circle cx="16.5" cy="16" r="1.5"/></svg>';
  const STATE = { out: 'Out', garaged: 'Garaged', impounded: 'Impounded' };

  const shot = (v, h) => v.image
    ? `<div class="g-shot" style="height:${h}px">${CAR}<img src="${esc(v.image)}" alt="" onerror="this.remove()"></div>`
    : `<div class="g-shot none" style="height:${h}px">${CAR}</div>`;
  const stat = (label, value) => value == null ? '' : `<div class="g-stat"><span>${esc(label)}</span><b>${value}%</b>
    <i><em style="width:${value}%;background:${value < 35 ? 'var(--red)' : value < 65 ? 'var(--orange)' : 'var(--green)'}"></em></i></div>`;

  function card(v, sel) {
    return `<div class="g-card${sel ? ' sel' : ''}">
      <div class="g-top"><span class="g-tag ${esc(v.state || '')}">${esc(STATE[v.state] || v.state || '')}</span><span class="g-plate">${esc(v.plate)}</span></div>
      ${shot(v, 112)}
      <div class="g-name">${esc(v.name)}</div>
      <div class="g-where">${PIN}<span>${esc(v.where || 'Unknown location')}</span></div>
      <div class="g-btns">
        <button class="g-btn ghost" data-act="details" data-id="${v.id}" data-hint="Details">Details</button>
        <button class="g-btn${v.trackable ? '' : ' off'}" data-act="track" data-id="${v.id}" data-hint="Track">Track</button>
      </div></div>`;
  }

  function details(v) {
    if (!v) return '<div class="g-pick">Pick a car</div>';
    return `<div class="g-det">
      <div class="g-plate-big">${shot(v, 150)}</div>
      <h2>${esc(v.name)}</h2>
      <div class="g-where">${PIN}<span>${esc(v.where || 'Unknown location')}</span></div>
      <button class="g-btn wide${v.trackable ? '' : ' off'}" data-act="track" data-id="${v.id}" data-hint="Track">Track</button>
      <div class="g-field"><span>Plate</span><b>${esc(v.plate || '——')}</b></div>
      <div class="g-stats">${stat('Engine', v.engine)}${stat('Body', v.body)}${stat('Fuel', v.fuel)}</div>
      ${v.locked ? '<div class="g-note">Locked</div>' : ''}
    </div>`;
  }

  async function load(app) {
    try {
      app.state.list = await app.request('list');
      app.state.error = null;
    } catch (e) {
      app.state.error = (e && e.reason) || 'The garage is not answering';
    }
    app.state.loaded = true;
  }

  WhipPhone.module({
    id: 'garage', name: 'Garage', version: '1.0.0', order: 45, icon: GLYPH,
    state: () => ({ list: [], loaded: false, error: null, open: null }),
    css: `
      .g-wrap{padding:2px 14px 16px}
      .g-card{position:relative;border-radius:12px;background:var(--bg2,#17181a);box-shadow:inset 0 0 0 1px rgba(255,255,255,.05);padding:14px 14px 12px;margin-bottom:10px;overflow:hidden}
      .g-card.sel{background:#212226;box-shadow:inset 0 0 0 1px rgba(255,255,255,.09)}
      .g-top{display:flex;justify-content:space-between;align-items:center;gap:8px}
      .g-tag{font:italic 800 11.5px/1 var(--font-display);letter-spacing:.08em;text-transform:uppercase;padding:5px 7px 4px;border-radius:4px;background:rgba(255,255,255,.08);color:var(--text2)}
      .g-tag.out{background:rgba(47,174,85,.16);color:var(--green)}
      .g-tag.impounded{background:rgba(211,58,48,.18);color:#ff6b61}
      .g-plate{font:italic 800 13px/1 var(--font-display);letter-spacing:.1em;text-transform:uppercase;padding:5px 8px 4px;border-radius:4px;background:#f4f1ea;color:#1d3f8f;box-shadow:inset 0 0 0 1.5px rgba(29,63,143,.35)}
      .g-shot{position:relative;display:grid;place-items:center;margin:6px -14px 4px;background:radial-gradient(60% 46% at 50% 82%,rgba(255,255,255,.07),rgba(255,255,255,0) 70%)}
      .g-shot img{position:absolute;inset:0;width:100%;height:100%;object-fit:contain}
      .g-shot svg{width:70px;height:70px;color:rgba(244,241,234,.16)}
      .g-name{font:italic 800 23px/1 var(--font-display);text-transform:uppercase;letter-spacing:.01em;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
      .g-where{display:flex;align-items:center;gap:6px;font-size:13px;color:var(--text2);margin-top:5px}
      .g-where svg{width:14px;height:14px;flex:none;color:var(--ink-red,#bd292e)}
      .g-btns{display:flex;gap:8px;margin-top:12px}
      .g-btn{flex:1;height:40px;border-radius:8px;background:#f4f1ea;color:#111113;text-align:center;font:italic 800 15px/1 var(--font-display);letter-spacing:.05em;text-transform:uppercase}
      .g-btn.ghost{background:#26272b;color:var(--text)}
      .g-btn.off{opacity:.35}
      .g-btn.wide{display:block;width:100%;height:46px;margin:14px 0}
      .g-det{padding:0 16px 18px}
      .g-plate-big{border-radius:12px;background:var(--bg2,#17181a);box-shadow:inset 0 0 0 1px rgba(255,255,255,.05);padding:10px 14px;overflow:hidden}
      .g-det h2{margin:16px 0 0;font:italic 800 32px/1 var(--font-display);text-transform:uppercase;letter-spacing:.01em}
      .g-det .g-where{margin-top:10px}
      .g-field{display:flex;justify-content:space-between;align-items:center;border-radius:12px;background:var(--bg2,#17181a);padding:12px 14px;margin-bottom:8px}
      .g-field span,.g-stat span{font:italic 800 12px/1 var(--font-display);letter-spacing:.1em;text-transform:uppercase;color:var(--text3)}
      .g-field b{font:italic 800 15px/1 var(--font-display);letter-spacing:.1em;padding:5px 8px 4px;border-radius:4px;background:#f4f1ea;color:#1d3f8f}
      .g-stats{display:grid;grid-template-columns:repeat(3,1fr);gap:8px}
      .g-stat{border-radius:12px;background:var(--bg2,#17181a);padding:11px 12px 12px}
      .g-stat b{display:block;font:italic 800 24px/1 var(--font-display);margin-top:7px}
      .g-stat i{display:block;height:4px;background:rgba(255,255,255,.08);margin-top:9px;overflow:hidden;transform:skewX(-18deg)}
      .g-stat em{display:block;height:100%}
      .g-note{margin-top:12px;font:italic 800 12.5px/1 var(--font-display);letter-spacing:.08em;text-transform:uppercase;color:var(--yellow)}
      .g-pick{display:grid;place-items:center;height:100%;font:italic 800 18px/1 var(--font-display);letter-spacing:.06em;text-transform:uppercase;color:var(--text3)}
    `,
    route: (app) => (app.state.open ? 'details' : 'list'),
    async open(app) {
      app.state.open = null;
      await load(app);
    },
    back(app) { if (app.state.open) { app.state.open = null; return true; } return false; },
    render(app, view) {
      const s = app.state, tablet = view.size === 'tablet';
      const find = (id) => s.list.find((v) => v.id === id);
      let body;
      if (s.error) body = K.empty({ icon: GLYPH, title: 'Garage', text: s.error });
      else if (!s.loaded) body = K.empty({ title: 'Loading…' });
      else if (!s.list.length) body = K.empty({ icon: CAR, title: 'No cars', text: 'Cars you own show up here.' });
      if (tablet) {
        const side = K.title('Garage') + K.scroll(body || `<div class="g-wrap">${s.list.map((v) => card(v, v.id === s.open)).join('')}</div>`);
        return K.screen('garage', K.split(side, K.scroll(details(find(s.open) || s.list[0])), 'garage'));
      }
      if (s.open && find(s.open)) {
        return K.screen('garage-d', K.nav({ back: 'Garage', title: '' }) + K.scroll(details(find(s.open))), { slide: true });
      }
      return K.screen('garage', K.title('Garage') + K.scroll(body || `<div class="g-wrap">${s.list.map((v) => card(v)).join('')}</div>`));
    },
    actions: {
      details(app, d) { app.state.open = Number(d.id); },
      async track(app, d) {
        try {
          const r = await app.request('track', { id: Number(d.id) });
          app.toast(`Waypoint set: ${r && r.where ? r.where : 'your car'}`);
        } catch (e) {
          app.toast((e && e.reason) || 'No waypoint could be set');
        }
      },
    },
  });
})();
