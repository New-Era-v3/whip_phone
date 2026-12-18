// Calculator (Royal Phone's): a four-function calculator with percent, sign, backspace on the display, and a history
// of the last results. Nothing leaves the phone. Keys are data-act buttons, so the controller reaches every one.
(() => {
  const { kit: K, icons: I } = window.WhipPhone;
  const esc = K.esc;
  const OPS = { '+': (a, b) => a + b, '-': (a, b) => a - b, '*': (a, b) => a * b, '/': (a, b) => (b === 0 ? NaN : a / b) };
  const SIGN = { '+': '+', '-': '−', '*': '×', '/': '÷' };
  const KEYS = [
    ['clear', 'AC', 'accent'], ['sign', '+/−', 'accent'], ['percent', '%', 'accent'], ['/', '÷', 'op'],
    ['7', '7'], ['8', '8'], ['9', '9'], ['*', '×', 'op'],
    ['4', '4'], ['5', '5'], ['6', '6'], ['-', '−', 'op'],
    ['1', '1'], ['2', '2'], ['3', '3'], ['+', '+', 'op'],
    ['0', '0', 'digit', true], ['.', '.'], ['equals', '=', 'eq'],
  ];
  const HISTORY_MAX = 25;
  const GLYPH = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><rect x="5" y="2.5" width="14" height="19" rx="3"/><path d="M8.5 6.5h7M8.5 11h.01M12 11h.01M15.5 11h.01M8.5 14.5h.01M12 14.5h.01M15.5 14.5h.01M8.5 18h.01M12 18h3.5"/></svg>';
  const CLOCK = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></svg>';

  /** a number as the display shows it: grouped thousands, at most 12 significant digits, exponent when huge */
  function show(n) {
    if (typeof n === 'string') {
      if (n === 'Error') return n;
      const neg = n.startsWith('-'), [whole, frac] = (neg ? n.slice(1) : n).split('.');
      return (neg ? '−' : '') + Number(whole || 0).toLocaleString('en-US') + (frac !== undefined ? '.' + frac : '');
    }
    if (!Number.isFinite(n)) return 'Error';
    if (Math.abs(n) >= 1e12 || (n !== 0 && Math.abs(n) < 1e-9)) return n.toExponential(5).replace('-', '−');
    const s = String(parseFloat(n.toPrecision(12)));
    return show(s);
  }
  const value = (entry) => parseFloat(entry) || 0;

  WhipPhone.module({
    id: 'calculator', name: 'Calculator', version: '1.0.0', order: 60, icon: GLYPH,
    state: () => ({ entry: '0', acc: null, op: null, fresh: false, history: [], showHistory: false }),
    css: `
      .calc{position:absolute;inset:var(--safe-top) 0 var(--safe-bottom);display:flex;flex-direction:column}
      .c-head{display:flex;align-items:flex-start;padding:0 16px 0 0}
      .c-head .big-title{flex:1}
      .c-hbtn{width:36px;height:36px;margin-top:14px;border-radius:50%;display:grid;place-items:center;background:rgba(255,255,255,.09);color:var(--text2)}
      .c-hbtn.on{background:#f4f1ea;color:#111113}
      .c-hbtn svg{width:18px;height:18px}
      .c-disp{flex:1;min-height:0;display:flex;flex-direction:column;justify-content:flex-end;padding:0 20px 14px;text-align:right}
      .c-pend{height:20px;font:italic 800 16px/20px var(--font-display);letter-spacing:.06em;color:var(--ink-red,#bd292e)}
      .c-num{font-family:var(--font-display);font-style:italic;font-weight:800;line-height:1;color:var(--text);font-variant-numeric:tabular-nums;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;padding-right:4px}
      .c-keys{display:grid;grid-template-columns:repeat(4,1fr);gap:6px;padding:0 14px 8px}
      .c-key{height:56px;border-radius:8px;display:grid;place-items:center;font:italic 800 27px/1 var(--font-display);background:var(--bg3,#1e1f22);color:var(--text);box-shadow:inset 0 -2px 0 rgba(0,0,0,.25);transition:transform .1s,background .15s}
      .c-key:hover{background:var(--bg4,#26272b)}
      .c-key:active{transform:translateY(1px)}
      .c-key.accent{background:#2c2d31;color:var(--text2);font-size:21px;letter-spacing:.04em}
      .c-key.op{background:rgba(189,41,46,.16);color:#ff5a52;font-size:30px}
      .c-key.op.on{background:var(--ink-red,#bd292e);color:#fff}
      .c-key.eq{background:#f4f1ea;color:#111113;font-size:30px}
      .c-key.wide{grid-column:span 2;justify-items:start;padding-left:26px}
      .tablet .calc{flex-direction:row}
      .tablet .c-main{flex:1;display:flex;flex-direction:column;min-width:0}
      .tablet .c-keys{grid-template-columns:repeat(4,1fr);padding:0 24px 12px}
      .tablet .c-key{height:60px}
      .c-hist{position:absolute;inset:72px 0 0;background:var(--bg,#0f1011);display:flex;flex-direction:column;z-index:2}
      .tablet .c-hist{position:static;width:300px;border-left:1px solid rgba(255,255,255,.06);background:var(--pane,#141517)}
      .c-hist h2{margin:0;padding:18px 20px 10px;font:italic 800 15px/1 var(--font-display);letter-spacing:.1em;text-transform:uppercase;color:var(--text2);display:flex;justify-content:space-between;align-items:center}
      .c-hist h2 button{font:italic 800 12px/1 var(--font-display);letter-spacing:.08em;text-transform:uppercase;padding:6px 9px 5px;border-radius:5px;background:rgba(211,58,48,.16);color:#ff6b61}
      .c-row{display:block;width:100%;text-align:right;padding:10px 20px;border-bottom:1px solid rgba(255,255,255,.05)}
      .c-row:hover{background:rgba(255,255,255,.04)}
      .c-row .e{font:italic 800 13px/1.2 var(--font-display);letter-spacing:.05em;color:var(--text3)}
      .c-row .r{font:italic 800 24px/1.1 var(--font-display);color:var(--text)}
      .c-none{padding:60px 20px;text-align:center;font:italic 800 16px/1.2 var(--font-display);letter-spacing:.06em;text-transform:uppercase;color:var(--text3)}
    `,
    route: (app) => (app.state.showHistory ? 'history' : 'keys'),
    back(app) { if (app.state.showHistory) { app.state.showHistory = false; return true; } return false; },
    render(app, view) {
      const s = app.state, tablet = view.size === 'tablet';
      const shown = s.entry === 'Error' ? 'Error' : show(s.entry);
      const size = shown.length > 11 ? 40 : shown.length > 8 ? 56 : 78;
      const pending = s.op !== null && s.acc !== null ? `${show(s.acc)} ${SIGN[s.op]}` : '';
      const keys = KEYS.map(([id, label, tone = 'digit', wide]) =>
        `<button class="c-key ${tone}${wide ? ' wide' : ''}${tone === 'op' && s.op === id && s.fresh ? ' on' : ''}" data-act="key" data-k="${esc(id)}" data-hint="${esc(label)}">${esc(id === 'clear' && s.entry !== '0' && !s.fresh ? 'C' : label)}</button>`).join('');
      const hist = s.history.length
        ? s.history.map((h, i) => `<button class="c-row" data-act="recall" data-i="${i}" data-hint="Use"><div class="e">${esc(h.expr)}</div><div class="r">${esc(h.result)}</div></button>`).join('')
        : '<div class="c-none">Nothing worked out yet</div>';
      const histPanel = (tablet || s.showHistory)
        ? `<div class="c-hist"><h2>History${s.history.length ? '<button data-act="wipe" data-hint="Clear">Clear</button>' : ''}</h2><div data-scroll style="flex:1;min-height:0">${hist}</div></div>` : '';
      const main = `<div class="c-main" style="display:flex;flex-direction:column;flex:1;min-height:0">
        <div class="c-head">${K.title('Calculator')}${tablet ? '' : `<button class="c-hbtn${s.showHistory ? ' on' : ''}" data-act="history" data-hint="History">${CLOCK}</button>`}</div>
        <div class="c-disp"><div class="c-pend">${esc(pending)}</div><div class="c-num" style="font-size:${size}px" data-act="backspace" data-hint="Delete">${esc(shown)}</div></div>
        <div class="c-keys">${keys}</div></div>`;
      return K.screen('calc', `<div class="calc">${main}${histPanel}</div>`);
    },
    actions: {
      history(app) { app.state.showHistory = !app.state.showHistory; },
      wipe(app) { app.state.history = []; },
      recall(app, d) {
        const h = app.state.history[Number(d.i)];
        if (!h) return;
        Object.assign(app.state, { entry: String(h.value), fresh: true, showHistory: false });
      },
      backspace(app) {
        const s = app.state;
        if (s.fresh || s.entry === 'Error') return;
        s.entry = s.entry.length <= 1 || (s.entry.length === 2 && s.entry.startsWith('-')) ? '0' : s.entry.slice(0, -1);
      },
      key(app, d) {
        const s = app.state, k = d.k;
        if (/^[0-9]$/.test(k)) {
          if (s.fresh || s.entry === '0' || s.entry === 'Error') { s.entry = k; s.fresh = false; return; }
          if (s.entry.replace('-', '').replace('.', '').length >= 12) return;
          s.entry += k;
          return;
        }
        if (k === '.') {
          if (s.fresh || s.entry === 'Error') { s.entry = '0.'; s.fresh = false; return; }
          if (!s.entry.includes('.')) s.entry += '.';
          return;
        }
        if (k === 'clear') {
          if (s.entry !== '0' && !s.fresh) { s.entry = '0'; return; }
          Object.assign(s, { entry: '0', acc: null, op: null, fresh: false });
          return;
        }
        if (k === 'sign') {
          if (s.entry === '0' || s.entry === 'Error') return;
          s.entry = s.entry.startsWith('-') ? s.entry.slice(1) : '-' + s.entry;
          return;
        }
        if (k === 'percent') {
          // on a sum or a difference, a percent of the running total (100 + 10% = 110); otherwise a hundredth
          const base = s.acc !== null && (s.op === '+' || s.op === '-') ? s.acc : 1;
          s.entry = String(parseFloat((value(s.entry) * base / 100).toPrecision(12)));
          return;
        }
        const run = () => {
          if (s.op === null || s.acc === null) return value(s.entry);
          return OPS[s.op](s.acc, value(s.entry));
        };
        if (OPS[k]) {
          if (s.entry === 'Error') return;
          if (s.op !== null && s.acc !== null && !s.fresh) {
            const r = run();
            if (!Number.isFinite(r)) { Object.assign(s, { entry: 'Error', acc: null, op: null, fresh: true }); return; }
            s.acc = r; s.entry = String(parseFloat(r.toPrecision(12)));
          } else if (!s.fresh || s.acc === null) {
            s.acc = value(s.entry);
          }
          s.op = k; s.fresh = true;
          return;
        }
        if (k === 'equals') {
          if (s.op === null || s.acc === null) return;
          const expr = `${show(s.acc)} ${SIGN[s.op]} ${show(s.entry)}`;
          const r = run();
          if (!Number.isFinite(r)) { Object.assign(s, { entry: 'Error', acc: null, op: null, fresh: true }); return; }
          const out = parseFloat(r.toPrecision(12));
          s.history.unshift({ expr, result: show(out), value: out });
          s.history.length = Math.min(s.history.length, HISTORY_MAX);
          Object.assign(s, { entry: String(out), acc: null, op: null, fresh: true });
        }
      },
    },
  });
})();
