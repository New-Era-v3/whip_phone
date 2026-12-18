// Bank: your accounts, their activity, transfers, sharing an account, opening and closing one. UI only: everything
// comes from whip_phone:bank:* (server/bank.lua), which asks whip_core's bank as the player, so every rule is the
// bank's. Always the character holding the phone, whatever SIM is in it. Money arriving is a push (`changed`, and a
// "Received $X" notification from the server). Delete this folder and the phone has no Bank app.
(() => {
  const { kit: K, icons: I } = window.WhipPhone;
  const GLYPH = '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M12 2.6 2.8 7.4v2.1h18.4V7.4zM4.6 11h2.9v6.6H4.6zm5.95 0h2.9v6.6h-2.9zm5.95 0h2.9v6.6h-2.9zM2.8 19.1h18.4v2.3H2.8z"/></svg>';
  const BRIEF = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linejoin="round"><rect x="3" y="7.5" width="18" height="12" rx="2.2"/><path d="M9 7.5V5.6c0-.6.5-1.1 1.1-1.1h3.8c.6 0 1.1.5 1.1 1.1v1.9M3 12.5h18"/></svg>';
  const PIG = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M5 11.5c0-3 3-5.2 7-5.2s7 2.2 7 5.2c0 1.8-1 3.3-2.6 4.2V19h-2.6v-2.1a9 9 0 0 1-3.6 0V19H7.6v-3.3A4.8 4.8 0 0 1 5 11.5z"/><path d="M19 11h1.6M10 6.6 9 4.4c1.3 0 2.3.6 2.8 1.5"/><circle cx="15.3" cy="10.3" r=".4" fill="currentColor"/></svg>';
  const TYPE = { personal: ['Personal', I.card], savings: ['Savings', PIG], shared: ['Shared', I.share], business: ['Business', BRIEF] };
  const ROLE = { owner: 'Owner', manager: 'Manager', withdraw: 'Withdraw', deposit: 'Deposit only', view: 'View only' };
  const RANK = { view: 1, deposit: 2, withdraw: 3, manager: 4, owner: 5 };
  const ROLE_TEXT = {
    view: 'Sees the balance and the activity.', deposit: 'Can also put money in.',
    withdraw: 'Can also take money out and send it.', manager: 'Can also add and remove people.',
  };
  const QUICK = [100, 500, 1000];

  const money = (n) => '$' + Math.floor(Math.abs(+n || 0)).toLocaleString('en-US');
  const typeName = (a) => (TYPE[a.type] || TYPE.personal)[0];
  const typeIcon = (a) => (TYPE[a.type] || TYPE.personal)[1];
  const acct = (s, id) => s.accounts.find((a) => a.id === +id);
  /** the roles someone with `mine` may hand out: the ones below their own */
  const shareable = (mine) => ['view', 'deposit', 'withdraw', 'manager'].filter((r) => RANK[r] < (RANK[mine] || 0));
  /** what the Add page gives: the role picked there, if this account lets you give it */
  const addRoleOf = (s) => { const a = acct(s, s.open), roles = shareable(a && a.role); return roles.includes(s.addRole) ? s.addRole : roles[0] || 'view'; };
  const tick = `<span class="bk-tick">${I.check}</span>`;

  // ---------------------------------------------------------------- data
  /** LIVE ONLY WHILE IT IS SEEN (audit 9, NEW-3): the server pushes `changed` to a phone watching its accounts, and a
   *  watch used to last until the player disconnected, so every sale on a shop's account made each employee's phone
   *  read the bank again, app open or not. Listing the accounts watches them only while the Bank app is in front of
   *  the player; leaving it (or putting the phone away) unwatches, and coming back reads them again. */
  const seen = (app) => app.active && app.visible;
  async function loadAccounts(app) {
    const s = app.state;
    const watch = seen(app);
    s.watched = watch;                                    // at once: a presence change in the wait sees it
    try { const r = await app.request('accounts', { watch }); s.accounts = Array.isArray(r) ? r : []; s.error = null; }
    catch (e) { s.error = e.reason || 'The bank is not answering'; }
    s.loaded = true;
  }
  async function loadAccount(app, id) {
    const s = app.state;
    try { s.detail[id] = await app.request('account', { id }); }
    catch (e) { if (!s.detail[id]) s.detail[id] = { error: e.reason || 'Could not load that account' }; }
  }
  /** the default account's activity, for the home screen's Recent */
  function loadMain(app) {
    const m = app.state.accounts.find((a) => a.default);
    return m ? loadAccount(app, m.id).then(() => app.render()) : null;
  }
  async function loadAccess(app, id) {
    const s = app.state;
    try { const r = await app.request('access', { id }); s.access[id] = Array.isArray(r) ? r : []; }
    catch (e) { s.access[id] = []; app.toast(e.reason || 'Could not load who shares it'); }
  }
  async function loadNearby(app) {
    const s = app.state;
    s.nearby = null;
    try { const r = await app.request('nearby'); s.nearby = Array.isArray(r) ? r : []; } catch (e) { s.nearby = []; }
  }
  /** INVITES (audit 9, NEW-2): adding someone to an account sends them an invite they accept or decline here, and
   *  nobody is on an account until they say yes. These are the ones waiting for this character's answer. */
  async function loadInvites(app) {
    try { const r = await app.request('invites'); app.state.invites = Array.isArray(r) ? r : []; } catch (e) { /* keep */ }
  }
  /** MONEY REQUESTS (Dec 1): someone asked this character's phone for money (server/bank.lua request) */
  /** BILLS (Dec 1, server/bills.lua): bills to this character (open first), bills they sent, the jobs they may bill for */
  async function loadBills(app) {
    try { const r = await app.request('bills'); const b = app.state.bills; b.mine = r.mine || []; b.sent = r.sent || []; b.jobs = r.jobs || []; b.loaded = true; }
    catch (e) { /* keep */ }
  }
  const billKey = (id) => 'bill-' + id;
  const openBills = (s) => s.bills.mine.filter((b) => b.status === 'open');
  const BILL_ICO = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M6 3h12v18l-2.5-1.6L13 21l-2.5-1.6L8 21l-2-1.3z"/><path d="M9 8h6M9 12h6M9 16h3"/></svg>';
  const STATUS = { open: 'Due', paid: 'Paid', declined: 'Declined', cancelled: 'Cancelled', paying: 'Paying' };
  async function loadRequests(app) {
    try { const r = await app.request('requests'); app.state.requests = Array.isArray(r) ? r : []; } catch (e) { /* keep */ }
  }
  const requestKey = (id) => 'req-' + id;
  function dropRequest(app, id) {
    const s = app.state;
    s.requests = s.requests.filter((x) => x.id !== +id);
    if (s.sheet && s.sheet.kind === 'req' && s.sheet.id === +id) s.sheet = null;
    app.dismiss(requestKey(id));
  }
  const inviteKey = (id) => 'invite-' + id;
  /** what Add says: an invite went (they answer on their phone), or someone already on it got a new role */
  const added = (r) => (r.invited ? `Invite sent${r.name ? ' to ' + r.name : ''}: they answer on their phone` : `${r.name || 'They'} can use it now`);
  function dropInvite(app, id) {
    const s = app.state;
    s.invites = s.invites.filter((x) => x.invite !== +id);
    if (s.sheet && s.sheet.kind === 'invite' && s.sheet.invite === +id) s.sheet = null;
    app.dismiss(inviteKey(id));
  }
  /** a write: one at a time; the answer, or null after telling the player why not */
  async function act(app, name, args, fail) {
    const s = app.state;
    if (s.busy) return null;
    s.busy = true;
    try { return (await app.request(name, args)) ?? true; }
    catch (e) { app.toast(e.reason || fail); return null; }
    finally { s.busy = false; }
  }
  function startPay(app, mode, from) {
    const s = app.state;
    s.pay = { mode: mode === 'request' ? 'request' : 'pay', to: '', q: '', amount: '', message: '', from: from ? +from : null };
    s.page = 'pay'; s.sheet = null;
    app.contacts.load();
  }
  function view(app, id) {
    const s = app.state;
    s.open = +id; s.page = null; s.sheet = null; s.filter = 'all';
    if (!s.detail[s.open]) s.detail[s.open] = null;   // loading
    return loadAccount(app, s.open);
  }
  /** money moved on accounts the page shows: read them again once the burst settles (a shop's sales come in runs) */
  let refreshTimer = null;
  function refreshSoon(app, ids) {
    const s = app.state, want = (ids || []).map(Number);
    s.stale = [...new Set([...(s.stale || []), ...want])];
    clearTimeout(refreshTimer);
    refreshTimer = setTimeout(async () => {
      const stale = s.stale; s.stale = [];
      await loadAccounts(app);
      if (s.open && stale.includes(s.open)) await loadAccount(app, s.open);
      for (const id of Object.keys(s.detail)) if (+id !== s.open && stale.includes(+id)) delete s.detail[id];
      app.render();
    }, 350);
  }

  // ---------------------------------------------------------------- screens
  // (Nov 30: "can we make the bank nicer?") a real bank card: its type's colour, the chip, the contactless mark, the
  // name, the balance big, the number at the foot. The same card heads the account's own page (not pressable there).
  const CHIP = '<span class="bk-emv"><i></i></span>';
  const WAVES = '<svg class="bk-nfc" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M8.5 7.5a6.5 6.5 0 0 1 0 9M12 5a10 10 0 0 1 0 14M15.5 2.8a13 13 0 0 1 0 18.4"/></svg>';
  function cardInner(a) {
    return `<span class="bk-c-top"><span class="bk-c-name">${K.esc(a.label)}</span>${a.frozen ? '<em>Frozen</em>' : WAVES}</span>${CHIP}` +
      `<b>${money(a.balance)}</b><span class="bk-c-num">${K.esc(a.number)}<span>${K.esc(typeName(a))}</span></span>`;
  }
  function card(a, sel) {
    return `<button class="bk-card t-${K.esc(a.type || 'personal')}${sel ? ' sel' : ''}" data-act="view" data-id="${a.id}" data-hint="Open">${cardInner(a)}</button>`;
  }
  /** an account as its own card: the type's colour tile, the name, what you are on it, the balance */
  function accountTile(a, sel) {
    return `<button class="bk-tile${sel ? ' sel' : ''}" data-act="view" data-id="${a.id}" data-hint="Open">` +
      `<i class="bk-ti t-${K.esc(a.type || 'personal')}">${typeIcon(a)}</i>` +
      `<span class="bk-tm"><b>${K.esc(a.label)}</b><span>${K.esc(`${a.job ? a.job + ' · ' : ''}${ROLE[a.role] || a.role}${a.frozen ? ' · Frozen' : ''}`)}</span></span>` +
      `<span class="bk-tv">${money(a.balance)}</span></button>`;
  }
  const qa = (icon, label, act, d = {}) => `<button class="bk-act" data-act="${act}" ${K.data(d)} data-hint="${label}"><i>${icon}</i><span>${label}</span></button>`;
  const REQ_ICO = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 19V5M6 13l6 6 6-6"/></svg>';
  const MOVE_ICO = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 8h14M14 4l4 4-4 4M20 16H6M10 12l-4 4 4 4"/></svg>';
  const SEND_ICO = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 5v14M6 11l6-6 6 6"/></svg>';
  function requestCard(app, r) {
    return `<div class="bk-req"><div class="bk-req-t"><b>${K.esc(app.contacts.name(r.from))}</b><span>requests</span><em>${money(r.amount)}</em></div>` +
      (r.message ? `<div class="bk-req-m">${K.esc(r.message)}</div>` : '') +
      `<div class="bk-req-b">${K.button({ label: 'Decline', act: 'declineRequest', d: { id: r.id }, kind: 'gray' })}${K.button({ label: 'Pay', act: 'showRequest', d: { id: r.id } })}</div></div>`;
  }
  function billCard(b) {
    return `<div class="bk-req"><div class="bk-req-t"><b>${K.esc(b.from)}</b><span>${b.fine ? 'fine' : 'bill'}</span><em>${money(b.amount)}</em></div>` +
      `<div class="bk-req-m">${K.esc(b.reason)}</div>` +
      `<div class="bk-req-b">${b.canDecline ? K.button({ label: 'Decline', act: 'billDecline', d: { id: b.id }, kind: 'gray' }) : ''}${K.button({ label: 'Pay', act: 'billAsk', d: { id: b.id } })}</div></div>`;
  }
  function billTile(b, act) {
    const when = new Date((b.closed || b.time || 0) * 1000).toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
    const tag = `<em class="bk-st s-${K.esc(b.status)}">${STATUS[b.status] || b.status}</em>`;
    const sub = `${b.to ? b.to + ' · ' : ''}${b.reason}`;
    const inner = `<i class="bk-bi">${BILL_ICO}</i><span class="bk-tm"><b>${K.esc(b.to ? b.from : b.from)}</b><span>${K.esc(sub)}</span></span>` +
      `<span class="bk-bv"><b>${money(b.amount)}</b>${tag}<small>${when}</small></span>`;
    return act ? `<button class="bk-tile" data-act="${act}" data-id="${b.id}" data-hint="Open">${inner}</button>` : `<div class="bk-tile">${inner}</div>`;
  }
  function billsPage(app) {
    const s = app.state, b = s.bills, canBill = b.jobs.length > 0 || b.sent.length > 0;
    const tab = canBill ? s.billTab : 'pay';
    let body;
    if (tab === 'pay') {
      const open = openBills(s), done = b.mine.filter((x) => x.status !== 'open');
      body = (open.length ? `<div class="list-h">To pay</div><div class="bk-tiles">${open.map(billCard).join('')}</div>` : '') +
        (done.length ? `<div class="list-h">History</div><div class="bk-tiles">${done.map((x) => billTile(x)).join('')}</div>` : '') +
        (!b.mine.length ? K.empty({ icon: BILL_ICO, title: b.loaded ? 'No bills' : 'Loading…', text: b.loaded ? 'Bills from a mechanic, a doctor or the police show here.' : '' }) : '');
    } else {
      const newBtn = b.jobs.length ? `<div class="bk-go">${K.button({ label: 'New bill', act: 'billNew', block: true, hint: 'New' })}</div>` : '<div class="list-f">Go on duty at a job that bills to send one.</div>';
      body = newBtn + (b.sent.length ? `<div class="list-h">Sent</div><div class="bk-tiles">${b.sent.map((x) => billTile(x, x.status === 'open' ? 'billSent' : '')).join('')}</div>` : '');
    }
    return K.scroll((canBill ? `<div class="bk-filter">${K.seg([['pay', 'My bills'], ['sent', 'Sent']], tab, 'billTab')}</div>` : '') + body);
  }
  function newBillPage(app) {
    const s = app.state, nb = s.nb, b = s.bills;
    const job = b.jobs.find((j) => j.key === nb.job) || b.jobs[0];
    if (!job) return K.empty({ icon: BILL_ICO, title: 'Not on duty', text: 'Go on duty at a job that bills first.' });
    const near = nb.mode === 'near'
      ? (s.nearby === null ? '<div class="list-f">Looking…</div>'
        : s.nearby.length ? `<div class="bk-tiles">${s.nearby.map((p) => `<button class="bk-who${nb.src === p.src ? ' on' : ''}" data-act="nbPick" data-src="${p.src}" data-hint="Pick">${K.avatar({ name: p.name, size: 38 })}` +
          `<span class="bk-tm"><b>${K.esc(p.name)}</b><span>${p.dist} m away</span></span>${nb.src === p.src ? `<span class="bk-tick">${I.check}</span>` : ''}</button>`).join('')}</div>`
          : '<div class="list-f">Nobody near you. Stand next to them, or use their phone number.</div>')
      : K.list([K.field({ label: 'Number', bind: 'nbNumber', value: nb.number, placeholder: 'Their phone number', mode: 'numeric' })], { inset: 14 });
    return K.scroll(
      (b.jobs.length > 1 ? `<div class="list-h">From</div><div class="bk-filter">${K.seg(b.jobs.map((j) => [j.key, j.label]), job.key, 'nbJob')}</div>` : `<div class="bk-from">${BILL_ICO}<span>${K.esc(job.label)}${job.fine ? ' · Fine' : ''}</span></div>`) +
      `<div class="bk-big"><span>$</span><input data-bind="nbAmount" style="width:${Math.max(1, String(nb.amount || '').length) * 0.56 + 0.15}em" value="${K.esc(nb.amount)}" placeholder="0" inputmode="numeric" autocomplete="off"></div>` +
      `<div class="list-f bk-center-t">Up to ${money(job.max)}</div>` +
      `<div class="list-h">Who</div><div class="bk-filter">${K.seg([['near', 'Next to me'], ['number', 'Phone number']], nb.mode, 'nbMode')}</div>` + near +
      K.list([K.field({ label: 'For', bind: 'nbReason', value: nb.reason, placeholder: job.fine ? 'The offence' : 'What it is for', enter: 'nbSend' })], { inset: 14 }) +
      `<div class="bk-go">${K.button({ label: `Send ${job.fine ? 'fine' : 'bill'}${+nb.amount ? ' · ' + money(nb.amount) : ''}`, act: 'nbSend', block: true, hint: 'Send' })}</div>`);
  }
  function home(app, sel) {
    const s = app.state;
    if (!s.loaded) return K.title('Bank') + K.empty({ icon: GLYPH, title: 'Loading…' });
    if (s.error && !s.accounts.length) return K.title('Bank') + K.empty({ icon: GLYPH, title: 'No connection', text: s.error, action: { label: 'Try again', act: 'reload' } });
    const main = s.accounts.find((a) => a.default) || null;
    const rest = s.accounts.filter((a) => a !== main);
    const asked = s.invites.map((x) => K.row({ icon: I.share, label: x.account, sub: `${x.from} · ${ROLE[x.role] || x.role}`,
      value: 'Invite', act: 'invite', d: { invite: x.invite }, hint: 'Answer' }));
    const reqs = (s.requests.length ? `<div class="list-h">Requests</div><div class="bk-tiles">${s.requests.map((r) => requestCard(app, r)).join('')}</div>` : '') +
      (openBills(s).length ? `<div class="list-h">Bills to pay</div><div class="bk-tiles">${openBills(s).map(billCard).join('')}</div>` : '');
    const acts = main ? `<div class="bk-acts">${qa(SEND_ICO, 'Send', 'pay', { mode: 'pay' })}${qa(REQ_ICO, 'Request', 'pay', { mode: 'request' })}` +
      `${rest.length ? qa(MOVE_ICO, 'Move', 'move', { id: main.id }) : ''}${qa(BILL_ICO, 'Bills', 'page', { p: 'bills' })}</div>` : '';
    const d = main && s.detail[main.id];
    const recent = d && d.history && d.history.length
      ? `<div class="list-h bk-h">Recent<button data-act="view" data-id="${main.id}" data-hint="Open">See all</button></div><div class="bk-tiles">${d.history.slice(0, 4).map(historyTile).join('')}</div>` : '';
    return K.title('Bank') + K.scroll(
      reqs + (asked.length ? K.list(asked, { header: 'Invitations', inset: 58 }) : '') +
      (main ? card(main, sel === main.id) : '') + acts +
      (s.accounts.length ? `<div class="list-h">${main ? 'Other accounts' : 'Accounts'}</div><div class="bk-tiles">${rest.map((a) => accountTile(a, sel === a.id)).join('')}` +
        `<button class="bk-tile bk-newacc" data-act="page" data-p="new" data-hint="Open"><i class="bk-ti">${I.plus}</i><span class="bk-tm"><b>Open an account</b><span>Savings or shared</span></span></button></div>` : '') +
      recent +
      (!s.accounts.length ? K.empty({ icon: GLYPH, title: 'No accounts', text: 'You have no bank account yet.', action: { label: 'Open an account', act: 'page', d: { p: 'new' } } }) : ''));
  }
  const ARROW_IN = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M17 7 7 17M7 9v8h8"/></svg>';
  const ARROW_OUT = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M7 17 17 7M9 7h8v8"/></svg>';
  function historyTile(t) {
    const sign = t.dir === 'out' ? '−' : '+';
    // The other side, when the server names it (an account no person owns): "From Big Evil Criminal Boss".
    const party = t.party ? `${t.dir === 'out' ? 'To' : 'From'} ${t.party} · ` : '';
    const time = new Date((+t.time || 0) * 1000).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' });
    return `<div class="bk-tx"><i class="${t.dir}">${t.dir === 'out' ? ARROW_OUT : ARROW_IN}</i>` +
      `<span class="bk-tm"><b>${K.esc(t.text)}</b><span>${K.esc(party + time)}</span></span>` +
      `<span class="bk-amt ${t.dir}">${sign}${money(t.amount)}<small>${t.balance != null ? money(t.balance) : ''}</small></span></div>`;
  }
  const dayOf = (t) => { const d = new Date((+t || 0) * 1000); d.setHours(0, 0, 0, 0); return d.getTime(); };
  function dayLabel(ms) {
    const today = new Date(); today.setHours(0, 0, 0, 0);
    const n = Math.round((today.getTime() - ms) / 86400000);
    return n === 0 ? 'Today' : n === 1 ? 'Yesterday' : new Date(ms).toLocaleDateString('en-US', { weekday: 'long', month: 'short', day: 'numeric' });
  }
  function account(app, id, withBack) {
    const s = app.state, d = s.detail[id], a = (d && d.account) || acct(s, id);
    const nav = K.nav({ back: withBack ? 'Bank' : null, act: 'closeAccount', title: '' });
    if (!a) return nav + K.empty({ title: d && d.error ? d.error : 'Loading…' });
    const can = (d && d.can) || {};
    const live = !a.frozen;
    const acts = (can.transfer && live ? qa(SEND_ICO, 'Send', 'pay', { mode: 'pay', from: a.id }) : '') +
      (a.default ? qa(REQ_ICO, 'Request', 'pay', { mode: 'request' }) : '') +
      (can.transfer && live && s.accounts.length > 1 ? qa(MOVE_ICO, 'Move', 'move', { id: a.id }) : '') +
      (can.share ? qa(I.person, 'Sharing', 'page', { p: 'sharing' }) : '');
    const chips = [a.frozen ? '<em class="frz">Frozen</em>' : '', `<em>${K.esc(ROLE[a.role] || a.role)}</em>`, a.job ? `<em>${K.esc(a.job)}</em>` : '', a.default ? '<em>Default</em>' : ''].join('');
    const head = `<div class="bk-card bk-static t-${K.esc(a.type || 'personal')}">${cardInner(a)}</div><div class="bk-chips">${chips}</div>` +
      (acts ? `<div class="bk-acts">${acts}</div>` : '');
    let hist;
    if (!d) hist = K.empty({ title: 'Loading…' });
    else if (d.error) hist = K.empty({ title: d.error });
    else {
      const week = Date.now() / 1000 - 7 * 86400;
      let tin = 0, tout = 0;
      for (const t of d.history) if (+t.time >= week) { if (t.dir === 'in') tin += +t.amount || 0; else tout += +t.amount || 0; }
      const sum = `<div class="bk-sum"><div><span>In · 7 days</span><b class="in">+${money(tin)}</b></div><div><span>Out · 7 days</span><b>−${money(tout)}</b></div></div>`;
      const f = s.filter || 'all';
      const rows = d.history.filter((t) => f === 'all' || t.dir === f);
      let body = '';
      if (!d.history.length) body = '<div class="list-f">Nothing has moved yet.</div>';
      else if (!rows.length) body = `<div class="list-f">No money ${f === 'in' ? 'in' : 'out'} in the latest activity.</div>`;
      else {
        let day = null, cur = [];
        const flush = () => { if (cur.length) body += `<div class="list-h">${dayLabel(day)}</div><div class="bk-tiles">${cur.join('')}</div>`; cur = []; };
        for (const t of rows) { const k = dayOf(t.time); if (k !== day) { flush(); day = k; } cur.push(historyTile(t)); }
        flush();
      }
      hist = sum + `<div class="bk-filter">${K.seg([['all', 'All'], ['in', 'In'], ['out', 'Out']], f, 'filter')}</div>` + body;
    }
    const close = can.close ? K.list([K.row({ label: 'Close account', act: 'askClose', tone: 'danger', chev: false, hint: 'Close' })]) : '';
    return nav + K.scroll(head + hist + close);
  }
  /** SEND / REQUEST (Dec 1): money to a phone number (their default account) or asked of one */
  function payPage(app) {
    const s = app.state, pp = s.pay, req = pp.mode === 'request';
    const n = K.digits(pp.to), picked = n.length === 10 ? n : '';
    const q = String(pp.q || '').trim().toLowerCase();
    const matches = picked ? [] : app.contacts.sorted.filter((c) => !q || String(c.name).toLowerCase().includes(q) || K.digits(c.number).includes(K.digits(q) || '\u0000')).slice(0, 6);
    const chips = QUICK.map((v) => `<button class="bk-chip" data-act="payAmt" data-v="${v}" data-hint="Set">${money(v)}</button>`).join('');
    const froms = s.accounts.filter((x) => !x.frozen && (RANK[x.role] || 0) >= RANK.withdraw);
    const from = froms.find((x) => x.id === pp.from) || froms.find((x) => x.default) || froms[0];
    const who = picked
      ? `<div class="bk-tiles"><div class="bk-who">${K.avatar({ name: app.contacts.name(picked), size: 38 })}<span class="bk-tm"><b>${K.esc(app.contacts.name(picked))}</b><span>${K.esc(K.fmtNumber(picked))}</span></span>` +
        `<button class="bk-x" data-act="payClear" data-hint="Change">${I.x}</button></div></div>`
      : K.list([K.field({ label: 'Who', bind: 'payQ', value: pp.q, placeholder: 'Name or number' })], { inset: 14 }) +
        (matches.length ? `<div class="bk-tiles">${matches.map((c) => `<button class="bk-who" data-act="payTo" data-n="${K.esc(K.digits(c.number))}" data-hint="Pick">${K.avatar({ name: c.name, size: 38 })}` +
          `<span class="bk-tm"><b>${K.esc(c.name)}</b><span>${K.esc(K.fmtNumber(c.number))}</span></span></button>`).join('')}</div>` : '');
    return K.scroll(
      `<div class="bk-big"><span>$</span><input data-bind="payAmt" style="width:${Math.max(1, String(pp.amount || '').length) * 0.56 + 0.15}em" value="${K.esc(pp.amount)}" placeholder="0" inputmode="numeric" autocomplete="off"></div>` +
      `<div class="bk-chips-row bk-center">${chips}</div>` +
      `<div class="list-h">${req ? 'From' : 'To'}</div>` +
      (req ? who : K.seg([['person', 'Person'], ['account', 'Account']], pp.toKind || 'person', 'payKind') +
        (pp.toKind === 'account' ? K.list([K.field({ label: 'Account', bind: 'payAcct', value: pp.account || '', placeholder: 'WB-123456' })], { inset: 14 }) : who)) +
      (!req && froms.length > 1 ? `<div class="list-h">Pay from</div><div class="bk-froms">${froms.map((x) => `<button class="${x === from ? 'on' : ''}" data-act="payFrom" data-id="${x.id}" data-hint="Use"><b>${K.esc(x.label)}</b><span>${money(x.balance)}</span></button>`).join('')}</div>` : '') +
      K.list([K.field({ label: 'Note', bind: 'payMsg', value: pp.message, placeholder: req ? 'What it is for' : 'What for (optional)' })], { inset: 14 }) +
      `<div class="bk-go">${K.button({ label: (req ? 'Request' : 'Send') + (+pp.amount ? ' ' + money(pp.amount) : ''), act: req ? 'sendRequest' : 'askPay', block: true, hint: req ? 'Request' : 'Send' })}</div>` +
      `<div class="list-f">${req ? 'Their phone asks them to pay. It goes into your default account.'
        : pp.toKind === 'account' ? 'Straight into that account. No names are shown, on either side.' : 'It goes into the default account of whoever owns that number.'}</div>`);
  }
  function transfer(app) {
    const s = app.state, a = acct(s, s.open), tf = s.tf;
    if (!a) return K.empty({ title: 'Loading…' });
    const others = s.accounts.filter((x) => x.id !== a.id && !x.frozen && (RANK[x.role] || 0) >= RANK.deposit);
    const chips = QUICK.map((v) => `<button class="bk-chip" data-act="amt" data-v="${v}" data-hint="Set">${money(v)}</button>`).join('') +
      `<button class="bk-chip" data-act="amt" data-v="${Math.floor(a.balance)}" data-hint="Set">All</button>`;
    const to = tf.mode === 'mine'
      ? (others.length ? K.list(others.map((x) => K.row({ icon: typeIcon(x), label: K.esc(x.label), sub: K.esc(x.number), value: tf.to === x.id ? tick : '',
          html: true, act: 'tfTo', d: { id: x.id }, chev: false, hint: 'Send here' })), { inset: 58 })
        : K.list([], { footer: 'You have no other account to send to. Use an account number.' }))
      : K.list([K.field({ label: 'Number', bind: 'tfNumber', value: tf.number, placeholder: 'WB-000000' })], { inset: 14 });
    return K.scroll(
      K.list([K.row({ icon: typeIcon(a), label: a.label, sub: `${a.number} · ${money(a.balance)}` })], { header: 'From', inset: 58 }) +
      K.list([K.field({ label: 'Amount', bind: 'amount', value: tf.amount, placeholder: '$0', mode: 'numeric' })], { header: 'Amount', inset: 14 }) +
      `<div class="bk-chips-row">${chips}</div>` +
      `<div class="list-h">To</div>` + K.seg([['mine', 'My accounts'], ['number', 'Account number']], tf.mode, 'tfMode') + to +
      K.list([K.field({ label: 'Message', bind: 'tfMsg', value: tf.message, placeholder: 'What for (optional)' })], { inset: 14 }) +
      `<div class="bk-go">${K.button({ label: +tf.amount ? `Send ${money(tf.amount)}` : 'Send', act: 'askSend', block: true, hint: 'Send' })}</div>`);
  }
  function sharing(app) {
    const s = app.state, a = acct(s, s.open), list = s.access[s.open];
    if (!a || !list) return K.empty({ title: 'Loading…' });
    const mine = a.role;
    const rows = list.filter((p) => !p.pending).map((p) => {
      const editable = !p.me && p.role !== 'owner' && RANK[p.role] < RANK[mine];
      return K.row({ av: K.avatar({ name: p.name, size: 34 }), label: p.me ? `${p.name} (you)` : p.name, value: ROLE[p.role] || p.role,
        act: editable ? 'person' : '', d: { charId: p.charId }, hint: 'Change' });
    });
    // invites not answered yet: on the account only once they say yes
    const waiting = list.filter((p) => p.pending).map((p) => K.row({ av: K.avatar({ name: p.name, size: 34 }), label: p.name,
      sub: ROLE[p.role] || p.role, value: 'Waiting', act: 'pending', d: { invite: p.invite }, hint: 'Cancel' }));
    return K.scroll(K.list(rows, { header: a.label, inset: 60 }) +
      (waiting.length ? K.list(waiting, { header: 'Invited', inset: 60, footer: 'They are on the account once they accept on their phone.' }) : '') +
      K.list([K.row({ icon: I.plus, label: 'Add someone', act: 'page', d: { p: 'add' }, hint: 'Add' })], { inset: 58,
        footer: 'You can give people less than you have yourself, and change or remove only those below you.' }));
  }
  function add(app) {
    const s = app.state, a = acct(s, s.open);
    if (!a) return K.empty({ title: 'Loading…' });
    const roles = shareable(a.role), role = addRoleOf(s);
    const near = s.nearby === null ? [K.row({ label: 'Looking…' })]
      : s.nearby.length ? s.nearby.map((p) => K.row({ av: K.avatar({ name: p.name, size: 34 }), label: p.name, sub: `${p.dist} m away`,
          act: 'shareNear', d: { src: p.src }, chev: false, hint: 'Add' }))
        : [K.row({ label: 'Nobody near you', sub: 'Stand next to them, or use their character ID' })];
    near.push(K.row({ icon: I.recent, label: 'Look again', act: 'lookAgain', chev: false, hint: 'Refresh' }));
    return K.scroll(
      `<div class="list-h">They may</div>` + K.seg(roles.map((r) => [r, ROLE[r].replace(' only', '')]), role, 'addRole') +
      `<div class="list-f bk-role-f">${K.esc(ROLE_TEXT[role] || '')}</div>` +
      K.list(near, { header: 'Nearby', inset: 60 }) +
      K.list([K.field({ label: 'ID', bind: 'addId', value: s.addId, placeholder: 'Character ID', mode: 'numeric', enter: 'shareId' })], { header: 'By character ID', inset: 14 }) +
      `<div class="bk-go">${K.button({ label: 'Add', act: 'shareId', block: true, kind: 'gray', hint: 'Add' })}</div>`);
  }
  function opener(app) {
    const s = app.state, nw = s.nw;
    return K.scroll(
      K.list([K.field({ label: 'Name', bind: 'nwLabel', value: nw.label, placeholder: nw.type === 'shared' ? 'House money' : 'Rainy day', enter: 'create' })], { inset: 14 }) +
      K.seg([['savings', 'Savings'], ['shared', 'Shared']], nw.type, 'nwType') +
      `<div class="list-f bk-role-f">${nw.type === 'shared' ? 'Yours, and you can add people to it, each with what they may do.' : 'Just yours. Move money in and out with Transfer.'}</div>` +
      `<div class="bk-go">${K.button({ label: 'Open account', act: 'create', block: true, hint: 'Open' })}</div>`);
  }
  const TITLES = { transfer: 'Move money', sharing: 'Sharing', add: 'Add someone', new: 'New account', pay: 'Send money', request: 'Request money', bills: 'Bills', newbill: 'New bill' };
  function page(app) {
    const s = app.state, p = s.page;
    const backTo = p === 'add' ? 'Sharing' : p === 'newbill' ? 'Bills' : (p === 'new' || p === 'bills' || (p === 'pay' && !s.open)) ? 'Bank' : ((acct(s, s.open) || {}).label || 'Account');
    const body = p === 'transfer' ? transfer(app) : p === 'sharing' ? sharing(app) : p === 'add' ? add(app) : p === 'pay' ? payPage(app)
      : p === 'bills' ? billsPage(app) : p === 'newbill' ? newBillPage(app) : opener(app);
    return K.nav({ back: backTo, act: 'pageBack', title: TITLES[p === 'pay' ? s.pay.mode : p] }) + body;
  }
  function sheet(app) {
    const s = app.state, sh = s.sheet;
    if (!sh) return '';
    const btns = (cancel, go, label, kind = '') => `<div class="bk-sheet-btns">${K.button({ label: cancel, act: 'closeSheet', kind: 'gray' })}${K.button({ label, act: go, kind })}</div>`;
    if (sh.kind === 'send') {
      return K.sheet({ title: `Send ${money(sh.amount)}?`, close: 'closeSheet', body:
        K.list([K.row({ label: 'From', value: sh.from }), K.row({ label: 'To', value: sh.to }), ...(sh.message ? [K.row({ label: 'Message', value: sh.message })] : [])], { inset: 14 }) +
        btns('Cancel', 'send', 'Send') });
    }
    if (sh.kind === 'pay') {
      return K.sheet({ title: `Send ${money(sh.amount)}?`, close: 'closeSheet', body:
        K.list([K.row({ label: 'To', value: sh.to }), K.row({ label: 'From', value: sh.from }), ...(sh.message ? [K.row({ label: 'Note', value: sh.message })] : [])], { inset: 14 }) +
        btns('Cancel', 'pay2', 'Send') });
    }
    if (sh.kind === 'bill') {
      const b = s.bills.mine.find((x) => x.id === sh.id);
      if (!b) return '';
      const froms = s.accounts.filter((x) => !x.frozen && (RANK[x.role] || 0) >= RANK.withdraw);
      const from = froms.find((x) => x.id === sh.from) || froms.find((x) => x.default) || froms[0];
      return K.sheet({ title: `Pay ${money(b.amount)}?`, close: 'closeSheet', body:
        K.list([K.row({ label: 'To', value: b.from }), K.row({ label: 'For', value: b.reason })], { inset: 14 }) +
        (froms.length > 1 ? `<div class="bk-froms bk-froms-s">${froms.map((x) => `<button class="${x === from ? 'on' : ''}" data-act="billFrom" data-id="${x.id}" data-hint="Use"><b>${K.esc(x.label)}</b><span>${money(x.balance)}</span></button>`).join('')}</div>`
          : from ? `<p class="bk-p">From ${K.esc(from.label)} · ${money(from.balance)}</p>` : '<p class="bk-p">You have no account to pay from.</p>') +
        btns('Cancel', 'billPay', 'Pay') });
    }
    if (sh.kind === 'billSent') {
      const b = s.bills.sent.find((x) => x.id === sh.id);
      if (!b) return '';
      return K.sheet({ title: `${money(b.amount)} to ${b.to}`, close: 'closeSheet', body:
        `<p class="bk-p">${K.esc(b.reason)}. Not paid yet.</p>` + btns('Keep it', 'billCancel', 'Cancel bill', 'red') });
    }
    if (sh.kind === 'req') {
      const r = s.requests.find((x) => x.id === sh.id);
      if (!r) return '';
      const main = s.accounts.find((a) => a.default);
      return K.sheet({ title: `Pay ${money(r.amount)}?`, close: 'closeSheet', body:
        K.list([K.row({ label: 'To', value: app.contacts.name(r.from) }), K.row({ label: 'From', value: main ? `${main.label} · ${money(main.balance)}` : 'Your account' }),
          ...(r.message ? [K.row({ label: 'Note', value: r.message })] : [])], { inset: 14 }) +
        `<div class="bk-sheet-btns">${K.button({ label: 'Decline', act: 'declineRequest', d: { id: r.id }, kind: 'gray' })}${K.button({ label: 'Pay', act: 'payRequest', d: { id: r.id } })}</div>` });
    }
    if (sh.kind === 'close') {
      return K.sheet({ title: `Close ${sh.label}?`, close: 'closeSheet', body:
        `<p class="bk-p">Empty it first: the bank only closes an account with nothing in it. Anyone you shared it with loses it too.</p>` + btns('Keep it', 'close', 'Close account', 'red') });
    }
    if (sh.kind === 'invite') {
      const x = s.invites.find((i) => i.invite === sh.invite);
      if (!x) return '';
      return K.sheet({ title: x.account, close: 'closeSheet', body:
        `<p class="bk-p">${K.esc(x.from)} invites you to share this account. You may: ${K.esc((ROLE[x.role] || x.role).toLowerCase())}. ${K.esc(ROLE_TEXT[x.role] || '')} Accept, and the people on it see your name.</p>` +
        `<div class="bk-sheet-btns">${K.button({ label: 'Decline', act: 'declineInvite', kind: 'gray' })}${K.button({ label: 'Accept', act: 'acceptInvite' })}</div>` });
    }
    if (sh.kind === 'pending') {
      const p = (s.access[s.open] || []).find((x) => x.pending && x.invite === sh.invite);
      if (!p) return '';
      return K.sheet({ title: p.name, close: 'closeSheet', body:
        `<p class="bk-p">Invited to ${K.esc((ROLE[p.role] || p.role).toLowerCase())}. They have not answered yet.</p>` + btns('Keep it', 'uninvite', 'Cancel invite', 'red') });
    }
    if (sh.kind === 'person') {
      const a = acct(s, s.open), p = (s.access[s.open] || []).find((x) => !x.pending && x.charId === sh.charId);
      if (!a || !p) return '';
      const roles = shareable(a.role);
      return K.sheet({ title: p.name, close: 'closeSheet', body:
        K.seg(roles.map((r) => [r, ROLE[r].replace(' only', '')]), p.role, 'setRole') +
        `<p class="bk-p">${K.esc(ROLE_TEXT[p.role] || '')}</p>` + btns('Done', 'unshare', 'Remove', 'red') });
    }
    return '';
  }

  WhipPhone.module({
    id: 'bank', name: 'Bank', version: '1.0.0', order: 30, icon: GLYPH,
    css: `
.bk-card{position:relative;overflow:hidden;display:grid;grid-template-rows:auto 1fr auto auto;align-items:start;width:calc(100% - 28px);aspect-ratio:1.586;margin:4px 14px 22px;padding:18px 20px 16px;border-radius:16px;text-align:left;color:#fff;
  --c1:#1fa37f;--c2:#0c5a46;background:linear-gradient(135deg,var(--c1),var(--c2));
  box-shadow:inset 0 1px 0 rgba(255,255,255,.18),0 14px 30px -14px rgba(0,0,0,.8)}
.bk-card::before{content:'';position:absolute;inset:0;pointer-events:none;
  background:radial-gradient(120% 80% at 100% 0%,rgba(255,255,255,.16),transparent 55%),radial-gradient(90% 70% at 0% 110%,rgba(0,0,0,.28),transparent 60%)}
.bk-card::after{content:'';position:absolute;right:-60px;bottom:-90px;width:240px;height:240px;border-radius:50%;border:30px solid rgba(255,255,255,.05);pointer-events:none}
.bk-card.t-savings{--c1:#3b7be0;--c2:#173b7a}
.bk-card.t-shared{--c1:#8b5cf0;--c2:#41237f}
.bk-card.t-business{--c1:#c38b3e;--c2:#5e3f18}
.bk-card>*{position:relative;z-index:1}
.bk-c-top{display:flex;justify-content:space-between;align-items:center;width:100%}
.bk-c-name{font:italic 800 17px/1 var(--font-display);letter-spacing:.06em;text-transform:uppercase;color:rgba(255,255,255,.92)}
.bk-c-top em{font:italic 800 11.5px/1 var(--font-display);letter-spacing:.08em;text-transform:uppercase;padding:5px 7px 4px;border-radius:4px;background:var(--red);color:#fff;font-style:normal}
.bk-nfc{width:22px;height:22px;color:rgba(255,255,255,.75)}
.bk-emv{display:block;width:40px;height:30px;margin-top:14px;border-radius:6px;background:linear-gradient(135deg,#f1d98d,#c79a3d);box-shadow:inset 0 0 0 1px rgba(0,0,0,.18);position:relative}
.bk-emv i{position:absolute;inset:7px 9px;border:1.5px solid rgba(90,60,10,.45);border-radius:3px}
.bk-card b{font:italic 800 44px/1 var(--font-display);letter-spacing:.005em;color:#fff;text-shadow:0 2px 8px rgba(0,0,0,.25);align-self:end}
.bk-c-num{display:flex;justify-content:space-between;width:100%;margin-top:10px;font:600 13px/1 var(--font-ui);letter-spacing:.14em;color:rgba(255,255,255,.78)}
.bk-c-num span{font:italic 800 12px/1 var(--font-display);letter-spacing:.1em;text-transform:uppercase}
.bk-card.sel{box-shadow:inset 0 1px 0 rgba(255,255,255,.18),0 0 0 2px var(--bg,#0f1011),0 0 0 4px #f4f1ea}
.bk-static{margin-bottom:12px}
.bk-chips{display:flex;gap:6px;flex-wrap:wrap;justify-content:center;padding:0 14px 18px}
.bk-chips em{font:italic 800 11.5px/1 var(--font-display);font-style:italic;letter-spacing:.08em;text-transform:uppercase;padding:6px 8px 5px;border-radius:5px;background:#202124;color:var(--text2)}
.bk-chips em.frz{background:var(--red);color:#fff}
.bk-acts{display:flex;justify-content:space-around;gap:8px;padding:0 18px 22px}
.bk-act{display:flex;flex-direction:column;align-items:center;gap:8px;font:600 13px/1 var(--font-ui);color:var(--text2)}
.bk-act i{width:56px;height:56px;border-radius:50%;display:grid;place-items:center;background:rgba(255,255,255,.08);color:var(--text);transition:background .12s}
.bk-act:hover i{background:rgba(255,255,255,.14)}
.bk-act i svg{width:22px;height:22px}
.bk-tiles{display:flex;flex-direction:column;gap:6px;padding:0 14px 20px}
.bk-tile,.bk-tx,.bk-who{display:flex;align-items:center;gap:12px;width:100%;padding:12px 14px;border-radius:12px;background:var(--bg2,#17181a);text-align:left;color:var(--text)}
.bk-tile{transition:background .12s}
.bk-tile:hover,.bk-who:hover{background:#1d1e21}
.bk-tile.sel{background:#232427}
.bk-ti{flex:none;width:38px;height:38px;border-radius:10px;display:grid;place-items:center;color:#fff;background:#1fa37f}
.bk-ti svg{width:20px;height:20px}
.bk-ti.t-savings{background:#3b7be0}.bk-ti.t-shared{background:#8b5cf0}.bk-ti.t-business{background:#c38b3e}
.bk-tm{flex:1;min-width:0;display:flex;flex-direction:column;gap:4px}
.bk-tm b{font:600 15px/1.15 var(--font-ui);color:var(--text);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.bk-tm span{font:400 12.5px/1.2 var(--font-ui);color:var(--text2);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.bk-tv{font:italic 800 17px/1 var(--font-display);letter-spacing:.02em;color:var(--text);font-variant-numeric:tabular-nums}
.bk-tx i{flex:none;width:34px;height:34px;border-radius:50%;display:grid;place-items:center;background:rgba(255,255,255,.07);color:var(--text2)}
.bk-tx i.in{background:rgba(47,174,85,.16);color:var(--green)}
.bk-tx i svg{width:16px;height:16px}
.bk-amt{display:flex;flex-direction:column;align-items:flex-end;gap:4px;font:italic 800 16px/1 var(--font-display);letter-spacing:.02em;font-variant-numeric:tabular-nums}
.bk-amt small{font:400 11.5px/1 var(--font-ui);font-style:normal;letter-spacing:0;color:var(--text3)}
.bk-amt.in{color:var(--green)}
.bk-amt.out{color:var(--text)}
.bk-h{display:flex;justify-content:space-between;align-items:baseline;padding-right:16px}
.bk-h button{font:600 12.5px/1 var(--font-ui);text-transform:none;letter-spacing:0;font-style:normal;color:var(--text2)}
.bk-h button:hover{color:var(--text)}
.bk-sum{display:grid;grid-template-columns:1fr 1fr;gap:6px;padding:0 14px 14px}
.bk-sum div{padding:12px 14px;border-radius:12px;background:var(--bg2,#17181a);display:flex;flex-direction:column;gap:7px}
.bk-sum span{font:italic 800 11.5px/1 var(--font-display);letter-spacing:.08em;text-transform:uppercase;color:var(--text3)}
.bk-sum b{font:italic 800 22px/1 var(--font-display);letter-spacing:.02em;color:var(--text);font-variant-numeric:tabular-nums}
.bk-sum b.in{color:var(--green)}
.bk-filter{padding:0 14px 6px}
.bk-filter .seg{margin:0}
.bk-req{padding:14px;border-radius:12px;background:var(--bg2,#17181a);display:flex;flex-direction:column;gap:10px}
.bk-req-t{display:flex;align-items:baseline;gap:6px;font:400 13.5px/1.2 var(--font-ui);color:var(--text2)}
.bk-req-t b{font-weight:600;color:var(--text);font-size:15px}
.bk-req-t em{margin-left:auto;font:italic 800 20px/1 var(--font-display);color:var(--text);font-variant-numeric:tabular-nums}
.bk-req-m{font:400 13.5px/1.35 var(--font-ui);color:var(--text2)}
.bk-req-b{display:flex;gap:8px}
.bk-req-b .btn{flex:1}
.bk-bi{flex:none;width:38px;height:38px;border-radius:10px;display:grid;place-items:center;background:#26272b;color:var(--text2)}
.bk-bi svg{width:19px;height:19px}
.bk-bv{display:flex;flex-direction:column;align-items:flex-end;gap:4px;flex:none}
.bk-bv b{font:italic 800 16px/1 var(--font-display);letter-spacing:.02em;color:var(--text);font-variant-numeric:tabular-nums}
.bk-bv small{font:400 11px/1 var(--font-ui);color:var(--text3)}
.bk-st{font:italic 800 10.5px/1 var(--font-display);font-style:italic;letter-spacing:.08em;text-transform:uppercase;padding:3px 6px 2px;border-radius:4px;background:#26272b;color:var(--text2)}
.bk-st.s-open{background:rgba(242,183,5,.16);color:var(--yellow,#f2b705)}
.bk-st.s-paid{background:rgba(47,174,85,.16);color:var(--green)}
.bk-st.s-declined{background:rgba(211,58,48,.16);color:#ff6b61}
.bk-newacc .bk-ti{background:#26272b;color:var(--text2)}
.bk-from{display:flex;align-items:center;justify-content:center;gap:8px;padding:6px 14px 0;font:italic 800 14px/1 var(--font-display);letter-spacing:.08em;text-transform:uppercase;color:var(--text2)}
.bk-from svg{width:17px;height:17px}
.bk-center-t{text-align:center;margin-top:-6px}
.bk-who.on{background:#232427}
.bk-froms-s{padding:0 0 14px}
.bk-big{display:flex;justify-content:center;align-items:baseline;gap:2px;padding:18px 14px 14px;margin-left:-14px}
.bk-big span{font:italic 800 34px/1 var(--font-display);color:var(--text3)}
.bk-big input{min-width:0;height:auto!important;padding:0!important;background:none!important;border:0!important;box-shadow:none!important;outline:0;text-align:left;font-family:var(--font-display)!important;font-style:italic!important;font-weight:800!important;font-size:58px!important;line-height:1!important;letter-spacing:.01em;color:var(--text);caret-color:var(--text2)}
.bk-big input::placeholder{color:var(--text3)}
.bk-center{justify-content:center;margin-top:0!important}
.bk-who .avatar{flex:none}
.bk-x{flex:none;width:30px;height:30px;border-radius:50%;display:grid;place-items:center;background:rgba(255,255,255,.08);color:var(--text2)}
.bk-x svg{width:14px;height:14px}
.bk-froms{display:flex;gap:6px;padding:0 14px 20px;overflow-x:auto}
.bk-froms button{flex:none;display:flex;flex-direction:column;gap:5px;padding:11px 14px;border-radius:12px;background:var(--bg2,#17181a);text-align:left;min-width:116px}
.bk-froms button b{font:600 14px/1.1 var(--font-ui);color:var(--text)}
.bk-froms button span{font:italic 800 14px/1 var(--font-display);color:var(--text2);font-variant-numeric:tabular-nums}
.bk-froms button.on{background:#f4f1ea}
.bk-froms button.on b,.bk-froms button.on span{color:#111}
.bk-chips-row{display:flex;gap:6px;padding:0 14px 22px;margin-top:-12px;flex-wrap:wrap}
.bk-chip{font-variant-numeric:tabular-nums;height:34px;padding:0 12px;border-radius:6px;background:#26272b;font:italic 800 15px/1 var(--font-display);letter-spacing:.03em;color:var(--text)}
.bk-chip:hover{background:#2f3034}
.bk-go{padding:0 14px 22px}
.bk-role-f{margin-top:-4px}
.bk-p{font-size:14.5px;color:var(--text2);line-height:1.4;margin:0 2px 16px}
.bk-tick{color:var(--green);width:18px;display:inline-block}
.bk-tick svg{width:18px;height:18px}
.bk-sheet-btns{display:flex;gap:10px}
.bk-sheet-btns .btn{flex:1}
.sheet .seg{margin:0 0 12px}
.sheet .list{margin:0 0 16px}
`,
    state: () => ({
      accounts: [], loaded: false, error: null, open: null, detail: {}, page: null, sheet: null, busy: false, stale: [], watched: false, invites: [], requests: [], filter: 'all',
      bills: { mine: [], sent: [], jobs: [], loaded: false }, billTab: 'pay', nb: { job: null, mode: 'near', src: null, number: '', amount: '', reason: '' },
      pay: { mode: 'pay', to: '', q: '', amount: '', message: '', from: null },
      tf: { amount: '', mode: 'mine', to: null, number: '', message: '' },
      access: {}, addRole: 'view', addId: '', nearby: null, nw: { label: '', type: 'savings' },
    }),

    // A new character (or a new phone session): read everything again.
    session(app) {
      const s = app.state;
      Object.assign(s, { loaded: false, accounts: [], detail: {}, access: {}, open: null, page: null, sheet: null, invites: [], requests: [],
        bills: { mine: [], sent: [], jobs: [], loaded: false } });
      loadAccounts(app).then(() => loadMain(app));
      loadInvites(app);
      loadRequests(app);
      loadBills(app);
    },
    open(app, args = {}) {
      const s = app.state;
      loadInvites(app);
      loadRequests(app);
      loadBills(app).then(() => app.render());
      app.contacts.load();
      if (args.bill) { s.page = null; s.sheet = { kind: 'bill', id: +args.bill }; }   // a tap on a bill's capsule
      if (args.invite) s.sheet = { kind: 'invite', invite: +args.invite };   // a tap on the invite's capsule
      if (args.request) s.sheet = { kind: 'req', id: +args.request };       // a tap on a money request's capsule
      const first = s.loaded ? Promise.resolve() : loadAccounts(app);
      if (args.id) return first.then(() => view(app, args.id));
      if (s.loaded) loadAccounts(app).then(() => loadMain(app));
      if (s.open) loadAccount(app, s.open);
    },
    // In front of the player again (the phone taken back out on this app): read and watch again. Gone from in front of
    // them (another app, home, the phone put away): stop watching (see `seen`).
    presence(app, now) {
      const s = app.state, on = now.visible && now.app === 'bank';
      if (on && !s.watched && s.loaded) {
        for (const id of Object.keys(s.detail)) if (+id !== s.open) delete s.detail[id];   // read again when opened
        loadAccounts(app).then(() => (s.open ? loadAccount(app, s.open) : null)).then(() => app.render());
      } else if (!on && s.watched) {
        s.watched = false;
        app.request('unwatch').catch(() => {});
      }
    },
    route: (app) => { const s = app.state; return s.sheet ? 'sheet-' + s.sheet.kind : s.page || (s.open ? 'account' : 'home'); },
    back(app) {
      const s = app.state;
      if (s.sheet) { s.sheet = null; return true; }
      if (s.page === 'add') { s.page = 'sharing'; return true; }
      if (s.page === 'newbill') { s.page = 'bills'; return true; }
      if (s.page) { s.page = null; return true; }
      if (s.open) { s.open = null; return true; }
      return false;
    },
    x(app) {
      const s = app.state, d = s.open && s.detail[s.open];
      if (s.sheet || s.page) return null;
      if (s.open) return d && d.can && d.can.transfer && !(d.account || {}).frozen ? { label: 'Send', run: () => startPay(app, 'pay', s.open) } : null;
      return { label: 'Send', run: () => startPay(app, 'pay') };
    },
    info(app) {
      const s = app.state, a = s.accounts.find((x) => x.default);
      if (openBills(s).length) return openBills(s).length === 1 ? '1 bill to pay' : `${openBills(s).length} bills to pay`;
      if (s.requests.length) return s.requests.length === 1 ? '1 money request' : `${s.requests.length} money requests`;
      if (s.invites.length) return s.invites.length === 1 ? '1 invitation' : `${s.invites.length} invitations`;
      return a ? `${a.label}: ${money(a.balance)}` : 'Your accounts';
    },
    badge: (app) => app.state.invites.length + app.state.requests.length + openBills(app.state).length,

    render(app, v) {
      const s = app.state, sh = sheet(app);
      if (v.size === 'tablet') {
        const main = s.page ? page(app) : s.open ? account(app, s.open, false)
          : K.empty({ icon: GLYPH, title: s.accounts.length ? 'Pick an account' : 'Bank' });
        return K.screen('split', K.split(home(app, s.page === 'new' ? null : s.open), main, `bk-${s.open || 'none'}-${s.page || ''}`) + sh);
      }
      if (s.page) return K.screen(`p-${s.page}-${s.open || ''}`, page(app) + sh, { slide: true });
      if (s.open) return K.screen('a-' + s.open, account(app, s.open, true) + sh, { slide: true });
      return K.screen('home', home(app, null) + sh);   // (an invite's sheet opens over the list)
    },

    actions: {
      reload(app) { app.state.loaded = false; return loadAccounts(app); },
      view(app, d) { return view(app, d.id); },
      closeAccount(app) { app.state.open = null; },
      page(app, d) {
        const s = app.state;
        s.page = d.p; s.sheet = null;
        if (d.p === 'transfer') s.tf = { amount: '', mode: 'mine', to: null, number: '', message: '' };
        if (d.p === 'sharing') { s.access[s.open] = s.access[s.open] || null; return loadAccess(app, s.open); }
        if (d.p === 'add') { s.addId = ''; s.addRole = 'view'; return loadNearby(app); }   // the least, every time
        if (d.p === 'new') s.nw = { label: '', type: 'savings' };
        if (d.p === 'bills') return loadBills(app);
      },
      pageBack(app) { const s = app.state; s.page = s.page === 'add' ? 'sharing' : s.page === 'newbill' ? 'bills' : null; },
      closeSheet(app) { app.state.sheet = null; },

      // ---- transfer
      amt(app, d) { app.state.tf.amount = String(Math.max(0, Math.floor(+d.v || 0))); },
      tfMode(app, d) { app.state.tf.mode = d.v; },
      tfTo(app, d) { app.state.tf.to = +d.id; },
      askSend(app) {
        const s = app.state, tf = s.tf, a = acct(s, s.open), amount = Math.floor(+tf.amount || 0);
        if (!a) return;
        if (amount < 1) return app.toast('Enter an amount');
        if (amount > a.balance) return app.toast(`${a.label} has ${money(a.balance)}`);
        let to;
        if (tf.mode === 'mine') { const x = acct(s, tf.to); if (!x) return app.toast('Pick an account to send to'); to = `${x.label} · ${x.number}`; }
        else { if (!K.digits(tf.number)) return app.toast('Type the account number'); to = tf.number.toUpperCase(); }
        s.sheet = { kind: 'send', amount, from: a.label, to, message: tf.message.trim() };
      },
      async send(app) {
        const s = app.state, tf = s.tf, sh = s.sheet;
        if (!sh) return;
        const args = { from: s.open, amount: sh.amount, message: sh.message };
        if (tf.mode === 'mine') args.to = tf.to; else args.number = tf.number;
        const ok = await act(app, 'transfer', args, 'The transfer did not go through');
        if (!ok) return;
        s.sheet = null; s.page = null;
        app.toast(`Sent ${money(sh.amount)}`);
        await loadAccounts(app);
        await loadAccount(app, s.open);
      },

      // ---- bills (Dec 1)
      billTab(app, d) { app.state.billTab = d.v; },
      billAsk(app, d) { const s = app.state; s.sheet = { kind: 'bill', id: +d.id, from: null }; },
      showBill(app, d) { if (!app.active) return app.open('bank', { bill: +d.id }); app.state.sheet = { kind: 'bill', id: +d.id, from: null }; },
      billFrom(app, d) { const sh = app.state.sheet; if (sh) sh.from = +d.id; },
      async billPay(app) {
        const s = app.state, sh = s.sheet;
        if (!sh || sh.kind !== 'bill') return;
        const b = s.bills.mine.find((x) => x.id === sh.id);
        const froms = s.accounts.filter((x) => !x.frozen && (RANK[x.role] || 0) >= RANK.withdraw);
        const from = froms.find((x) => x.id === sh.from) || froms.find((x) => x.default) || froms[0];
        if (!b || !from) return app.toast('You have no account to pay from');
        if (b.amount > from.balance) return app.toast(`${from.label} has ${money(from.balance)}`);
        if (!(await act(app, 'billPay', { id: b.id, from: from.id }, 'The payment did not go through'))) return;
        s.sheet = null;
        app.dismiss(billKey(b.id));
        app.toast(`Paid ${money(b.amount)} to ${b.from}`);
        await loadBills(app);
        await loadAccounts(app);
        await loadMain(app);
      },
      async billDecline(app, d) {
        const s = app.state, id = +((d && d.id) || (s.sheet && s.sheet.id));
        if (!(await act(app, 'billDecline', { id }, 'Could not decline it'))) return;
        if (s.sheet && s.sheet.id === id) s.sheet = null;
        app.dismiss(billKey(id));
        app.toast('Declined');
        await loadBills(app);
      },
      billSent(app, d) { app.state.sheet = { kind: 'billSent', id: +d.id }; },
      async billCancel(app) {
        const s = app.state, sh = s.sheet;
        if (!sh) return;
        if (!(await act(app, 'billCancel', { id: sh.id }, 'Could not cancel it'))) return;
        s.sheet = null;
        app.toast('Bill cancelled');
        await loadBills(app);
      },
      billNew(app) {
        const s = app.state;
        s.nb = { job: (s.bills.jobs[0] || {}).key || null, mode: 'near', src: null, number: '', amount: '', reason: '' };
        s.page = 'newbill';
        return loadNearby(app);
      },
      nbJob(app, d) { app.state.nb.job = d.v; },
      nbMode(app, d) { const s = app.state; s.nb.mode = d.v; if (d.v === 'near') return loadNearby(app); },
      nbPick(app, d) { app.state.nb.src = +d.src; },
      async nbSend(app) {
        const s = app.state, nb = s.nb, job = s.bills.jobs.find((j) => j.key === nb.job) || s.bills.jobs[0];
        const amount = Math.floor(+nb.amount || 0);
        if (!job) return;
        if (amount < 1) return app.toast('Enter an amount');
        if (amount > job.max) return app.toast(`A bill is ${money(job.max)} at most`);
        if (!nb.reason.trim()) return app.toast('Say what it is for');
        const args = { job: job.key, amount, reason: nb.reason.trim() };
        if (nb.mode === 'near') { if (!nb.src) return app.toast('Pick who to bill'); args.src = nb.src; }
        else { if (K.digits(nb.number).length !== 10) return app.toast('A phone number is 10 digits'); args.number = K.digits(nb.number); }
        if (!(await act(app, 'billSend', args, 'The bill was not sent'))) return;
        app.toast(`${job.fine ? 'Fine' : 'Bill'} sent: ${money(amount)}`);
        s.page = 'bills'; s.billTab = 'sent';
        await loadBills(app);
      },

      // ---- send / request (Dec 1)
      pay(app, d) { startPay(app, d.mode, d.from); },
      move(app, d) { const s = app.state; if (d.id) s.open = +d.id; s.page = 'transfer'; s.sheet = null; s.tf = { amount: '', mode: 'mine', to: null, number: '', message: '' }; if (!s.detail[s.open]) loadAccount(app, s.open); },
      filter(app, d) { app.state.filter = d.v; },
      payAmt(app, d) { app.state.pay.amount = String(Math.max(0, Math.floor(+d.v || 0))); },
      payTo(app, d) { app.state.pay.to = d.n; app.state.pay.q = ''; },
      payClear(app) { app.state.pay.to = ''; },
      payKind(app, d) { app.state.pay.toKind = d.v === 'account' ? 'account' : 'person'; },
      payFrom(app, d) { app.state.pay.from = +d.id; },
      askPay(app) {
        const s = app.state, pp = s.pay, amount = Math.floor(+pp.amount || 0), n = K.digits(pp.to);
        const froms = s.accounts.filter((x) => !x.frozen && (RANK[x.role] || 0) >= RANK.withdraw);
        const from = froms.find((x) => x.id === pp.from) || froms.find((x) => x.default) || froms[0];
        if (amount < 1) return app.toast('Enter an amount');
        if (pp.toKind === 'account') {
          const digits = String(pp.account || '').toUpperCase().replace(/^\s*WB/, '').replace(/\D/g, '');
          if (digits.length !== 6) return app.toast('An account number is WB- and 6 digits');
          if (!from) return app.toast('You have no account to pay from');
          if (amount > from.balance) return app.toast(`${from.label} has ${money(from.balance)}`);
          s.sheet = { kind: 'pay', amount, account: 'WB-' + digits, fromId: from.id, from: `${from.label} · ${money(from.balance)}`, to: 'Account WB-' + digits, message: pp.message.trim() };
          return;
        }
        if (n.length !== 10) return app.toast('Pick someone, or type a 10-digit number');
        if (!from) return app.toast('You have no account to pay from');
        if (amount > from.balance) return app.toast(`${from.label} has ${money(from.balance)}`);
        s.sheet = { kind: 'pay', amount, number: n, fromId: from.id, from: `${from.label} · ${money(from.balance)}`, to: app.contacts.name(n), message: pp.message.trim() };
      },
      async pay2(app) {
        const s = app.state, sh = s.sheet;
        if (!sh) return;
        const ok = await act(app, 'pay', sh.account ? { from: sh.fromId, account: sh.account, amount: sh.amount, message: sh.message }
          : { from: sh.fromId, number: sh.number, amount: sh.amount, message: sh.message }, 'The payment did not go through');
        if (!ok) return;
        s.sheet = null; s.page = null;
        app.toast(`Sent ${money(sh.amount)} to ${sh.to}`);
        await loadAccounts(app);
        await loadMain(app);
        if (s.open) await loadAccount(app, s.open);
      },
      async sendRequest(app) {
        const s = app.state, pp = s.pay, amount = Math.floor(+pp.amount || 0), n = K.digits(pp.to);
        if (amount < 1) return app.toast('Enter an amount');
        if (n.length !== 10) return app.toast('Pick someone, or type a 10-digit number');
        const ok = await act(app, 'request', { number: n, amount, message: pp.message.trim() }, 'Could not send the request');
        if (!ok) return;
        s.page = null;
        app.toast(`Asked ${app.contacts.name(n)} for ${money(amount)}`);
      },
      showRequest(app, d) {
        const s = app.state;
        if (!app.active) return app.open('bank', { request: +d.id });
        s.sheet = { kind: 'req', id: +d.id };
      },
      async payRequest(app, d) {
        const s = app.state, id = +((d && d.id) || (s.sheet && s.sheet.id));
        const r = s.requests.find((x) => x.id === id);
        const ok = await act(app, 'answerRequest', { id, pay: true }, 'The payment did not go through');
        if (!ok) return;
        dropRequest(app, id);
        app.toast(`Paid ${r ? money(r.amount) : ''}`.trim());
        await loadAccounts(app);
        await loadMain(app);
      },
      async declineRequest(app, d) {
        const s = app.state, id = +((d && d.id) || (s.sheet && s.sheet.id));
        const ok = await act(app, 'answerRequest', { id, pay: false }, 'Could not decline it');
        dropRequest(app, id);
        if (ok) app.toast('Declined');
      },

      // ---- invites (to me)
      invite(app, d) { app.state.sheet = { kind: 'invite', invite: +d.invite }; },
      /** the capsule's own tap: open the app on the invite */
      showInvite(app, d) { app.open('bank', { invite: +d.invite }); },
      async acceptInvite(app, d) {
        const s = app.state, id = +((d && d.invite) || (s.sheet && s.sheet.invite));
        const x = s.invites.find((i) => i.invite === id);
        const r = await act(app, 'answer', { invite: id, accept: true }, 'Could not accept it');
        dropInvite(app, id);
        if (!r) return loadInvites(app);
        app.toast(`${x ? x.account : 'The account'} is shared with you now`);
        await loadAccounts(app);
        if (app.active && r.id) await view(app, r.id);
      },
      async declineInvite(app, d) {
        const s = app.state, id = +((d && d.invite) || (s.sheet && s.sheet.invite));
        const r = await act(app, 'answer', { invite: id, accept: false }, 'Could not decline it');
        dropInvite(app, id);
        if (r) app.toast('Declined');
      },
      // ---- invites (I sent)
      pending(app, d) { app.state.sheet = { kind: 'pending', invite: +d.invite }; },
      async uninvite(app) {
        const s = app.state, sh = s.sheet;
        if (!sh) return;
        if (!(await act(app, 'uninvite', { invite: sh.invite }, 'Could not cancel it'))) return;
        s.sheet = null;
        app.toast('Invite cancelled');
        await loadAccess(app, s.open);
      },

      // ---- sharing
      person(app, d) { app.state.sheet = { kind: 'person', charId: +d.charId }; },
      async setRole(app, d) {
        const s = app.state, sh = s.sheet;
        if (!sh) return;
        if (await act(app, 'share', { id: s.open, charId: sh.charId, role: d.v }, 'Could not change that')) await loadAccess(app, s.open);
      },
      async unshare(app) {
        const s = app.state, sh = s.sheet;
        if (!sh) return;
        if (!(await act(app, 'unshare', { id: s.open, charId: sh.charId }, 'Could not remove them'))) return;
        s.sheet = null;
        app.toast('Removed');
        await loadAccess(app, s.open);
      },
      addRole(app, d) { app.state.addRole = d.v; },
      lookAgain(app) { return loadNearby(app); },
      async shareNear(app, d) {
        const s = app.state;
        const r = await act(app, 'share', { id: s.open, src: +d.src, role: addRoleOf(s) }, 'Could not add them');
        if (!r) return;
        app.toast(added(r));
        s.page = 'sharing';
        await loadAccess(app, s.open);
      },
      async shareId(app) {
        const s = app.state, id = Math.floor(+K.digits(s.addId) || 0);
        if (!id) return app.toast('Type their character ID');
        const r = await act(app, 'share', { id: s.open, charId: id, role: addRoleOf(s) }, 'Could not add them');
        if (!r) return;
        app.toast(added(r));
        s.page = 'sharing';
        await loadAccess(app, s.open);
      },

      // ---- open and close
      nwType(app, d) { app.state.nw.type = d.v; },
      async create(app) {
        const s = app.state, label = s.nw.label.trim();
        if (!label) return app.toast('Give it a name');
        const r = await act(app, 'open', { label, type: s.nw.type }, 'The bank refused');
        if (!r) return;
        app.toast(`Opened ${r.number || label}`);
        s.page = null;
        await loadAccounts(app);
        if (r.id) await view(app, r.id);
      },
      askClose(app) { const a = acct(app.state, app.state.open); if (a) app.state.sheet = { kind: 'close', label: a.label }; },
      async close(app) {
        const s = app.state;
        if (!(await act(app, 'close', { id: s.open }, 'Could not close it'))) return;
        app.toast('Account closed');
        delete s.detail[s.open];
        s.sheet = null; s.open = null;
        await loadAccounts(app);
      },
    },
    bind: {
      amount(app, v) { app.state.tf.amount = K.digits(v).slice(0, 10); },
      tfNumber(app, v) { app.state.tf.number = String(v).slice(0, 12); },
      tfMsg(app, v) { app.state.tf.message = String(v).slice(0, 100); },
      addId(app, v) { app.state.addId = K.digits(v).slice(0, 9); },
      nwLabel(app, v) { app.state.nw.label = String(v).slice(0, 50); },
      payAmt(app, v) { app.state.pay.amount = K.digits(v).slice(0, 10); },
      payAcct(app, v) { app.state.pay.account = String(v).toUpperCase().replace(/[^A-Z0-9-]/g, '').slice(0, 10); },
      payQ(app, v) { const pp = app.state.pay; pp.q = String(v).slice(0, 40); const n = K.digits(pp.q); pp.to = n.length === 10 && /^[\d\s()+-]+$/.test(pp.q) ? n : ''; },
      nbAmount(app, v) { app.state.nb.amount = K.digits(v).slice(0, 9); },
      nbNumber(app, v) { app.state.nb.number = String(v).slice(0, 20); },
      nbReason(app, v) { app.state.nb.reason = String(v).slice(0, 140); },
      payMsg(app, v) { app.state.pay.message = String(v).slice(0, 100); },
    },
    on: {
      /** { ids } money moved on these accounts (server/bank.lua). Not watching (one sent before the unwatch landed):
       *  nothing read now; coming back reads everything. */
      changed(app, d = {}) { if (app.state.watched) refreshSoon(app, d.ids); },
      /** { invite, account, role, from } someone invites this character to share an account: a capsule to answer */
      invite(app, x = {}) {
        const s = app.state;
        if (!x.invite) return;
        s.invites = [...s.invites.filter((i) => i.invite !== x.invite), x];
        app.notify({
          key: inviteKey(x.invite), title: x.account, text: `${x.from} invites you to share it`, kind: 'chat', life: 20000,
          data: { invite: x.invite }, tap: { act: 'showInvite', label: 'Show' },
          actions: [{ act: 'declineInvite', label: 'Decline', tone: 'reject', icon: I.x }, { act: 'acceptInvite', label: 'Accept', tone: 'accept', icon: I.check }],
        });
      },
      /** { id, from, amount, reason, fine, canDecline } a bill arrived: in the list, and a capsule */
      bill(app, b = {}) {
        const s = app.state;
        if (!b.id) return;
        s.bills.mine = [b, ...s.bills.mine.filter((x) => x.id !== b.id)];
        app.notify({
          key: billKey(b.id), title: `${b.from}: ${money(b.amount)}`, text: b.reason || (b.fine ? 'Fine' : 'Bill'), kind: 'warning', life: 30000,
          data: { id: b.id }, tap: { act: 'showBill', label: 'Show' },
          actions: [...(b.canDecline ? [{ act: 'billDecline', label: 'Decline', tone: 'reject', icon: I.x }] : []), { act: 'showBill', label: 'Pay', tone: 'accept', icon: I.check }],
        });
        app.render();
      },
      /** { id } its biller cancelled it */
      billGone(app, d = {}) { const s = app.state; s.bills.mine = s.bills.mine.map((x) => (x.id === +d.id ? { ...x, status: 'cancelled' } : x)); app.dismiss(billKey(d.id)); if (s.sheet && s.sheet.id === +d.id) s.sheet = null; app.render(); },
      /** a bill I sent was paid or declined */
      billsChanged(app) { loadBills(app).then(() => app.render()); },
      /** { id, from, amount, message } a phone number asks this character for money: a capsule to answer */
      request(app, r = {}) {
        const s = app.state;
        if (!r.id) return;
        s.requests = [...s.requests.filter((x) => x.id !== r.id), r];
        app.notify({
          key: requestKey(r.id), title: `${app.contacts.name(r.from)} requests ${money(r.amount)}`, text: r.message || 'Money request', kind: 'chat', life: 30000,
          data: { id: r.id }, tap: { act: 'showRequest', label: 'Show' },
          actions: [{ act: 'declineRequest', label: 'Decline', tone: 'reject', icon: I.x }, { act: 'showRequest', label: 'Pay', tone: 'accept', icon: I.check }],
        });
        app.render();
      },
      /** { invite } its sender took it back */
      inviteGone(app, d = {}) { if (d.invite) dropInvite(app, d.invite); },
      /** { id } an invite I sent was answered: the Sharing list, if it is up, is read again */
      shared(app, d = {}) { const s = app.state; if (s.page === 'sharing' && s.open === +d.id) loadAccess(app, s.open).then(() => app.render()); },
    },
  });
})();
