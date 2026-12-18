// Lifeinvader (Royal Phone's app): the city's social network and marketplace (server/lifeinvader.lua). An account per
// character (@handle, name, bio, picture), a feed of everyone or the people you follow, posts with a photo from the
// Gallery, likes, comments and follows; and a marketplace of things for sale with the seller's number to text.
// Screens stack (s.stack): a post with its comments, a profile, a listing, the composer, the sell form, profile edit.
(() => {
  const { kit: K, icons: I } = window.WhipPhone;
  const esc = K.esc;
  const GLYPH = '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M5 3h4v14h9v4H5z"/></svg>';
  const HEART = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"><path d="M12 20s-7.5-4.6-7.5-10A4.3 4.3 0 0 1 12 7.4 4.3 4.3 0 0 1 19.5 10c0 5.4-7.5 10-7.5 10z"/></svg>';
  const HEART_ON = '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M12 20s-7.5-4.6-7.5-10A4.3 4.3 0 0 1 12 7.4 4.3 4.3 0 0 1 19.5 10c0 5.4-7.5 10-7.5 10z"/></svg>';
  const BUBBLE = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"><path d="M4 5h16v11H9l-5 4z"/></svg>';
  const TRASH = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M5 7h14M10 7V4h4v3M7 7l1 13h8l1-13"/></svg>';
  const FEED = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"><path d="M4 4h16v6H4zM4 14h16v6H4z"/></svg>';
  const TAG = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"><path d="M3 12V4h8l10 10-8 8z"/><circle cx="7.5" cy="8.5" r="1.5"/></svg>';
  const USER = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="8" r="4"/><path d="M4 21c0-4.4 3.6-7 8-7s8 2.6 8 7"/></svg>';
  const PICS = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="4" width="18" height="16" rx="3"/><path d="m3 16 5-5 5 5 3-3 5 5"/><circle cx="16" cy="9" r="1.5"/></svg>';
  const SEARCH = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><circle cx="11" cy="11" r="6.5"/><path d="m16 16 4.5 4.5"/></svg>';
  const CLOSE = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><path d="M6 6l12 12M18 6 6 18"/></svg>';
  const PEN = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 20h4L19 9l-4-4L4 16z"/></svg>';
  const money = (n) => '$' + Number(n || 0).toLocaleString('en-US');
  const ago = (t) => {
    const s = Math.max(0, Math.floor(Date.now() / 1000 - (t || 0)));
    if (s < 60) return 'now';
    if (s < 3600) return Math.floor(s / 60) + 'm';
    if (s < 86400) return Math.floor(s / 3600) + 'h';
    if (s < 86400 * 7) return Math.floor(s / 86400) + 'd';
    return K.fmtWhen(t);
  };
  const initials = (n) => String(n || '?').split(/\s+/).map((w) => w[0]).join('').slice(0, 2).toUpperCase();
  const face = (a, size = 40) => `<span class="li-av" style="width:${size}px;height:${size}px;font-size:${Math.round(size * .38)}px">${esc(initials(a && a.name))}${a && a.avatar ? `<img src="${esc(a.avatar)}" alt="" onerror="this.remove()">` : ''}</span>`;
  const top = (s) => s.stack[s.stack.length - 1] || null;

  // ---------------------------------------------------------------- data
  async function loadMe(app) {
    const s = app.state;
    try {
      const r = await app.request('me');
      s.me = r.account || false;
      if (!r.account && !s.join) s.join = { handle: r.suggest || '', name: r.name || '', bio: '', busy: false };
      s.error = null;
    } catch (e) { s.error = (e && e.reason) || 'Lifeinvader is not answering'; }
  }
  function addAuthors(s, authors) { Object.assign(s.authors, authors || {}); }
  async function loadFeed(app, more = false) {
    const s = app.state;
    if (!s.me) return;
    const before = more && s.posts.length ? s.posts[s.posts.length - 1].id : undefined;
    try {
      const r = await app.request('feed', { tab: s.feedTab, before });
      addAuthors(s, r.authors);
      s.posts = more ? s.posts.concat(r.posts) : r.posts;
      s.end = r.posts.length < 30;
    } catch (e) { app.toast((e && e.reason) || 'The feed is not answering'); }
    s.feedLoaded = true;
  }
  async function loadMarket(app) {
    const s = app.state;
    try { const r = await app.request('market', { q: s.mq, mine: s.mMine }); addAuthors(s, r.authors); s.listings = r.listings; }
    catch (e) { app.toast((e && e.reason) || 'The marketplace is not answering'); }
    s.marketLoaded = true;
  }
  async function openProfile(app, charId) {
    const s = app.state;
    s.stack.push({ kind: 'profile', charId: +charId, data: null });
    const v = top(s);
    try { const r = await app.request('profile', { charId: +charId }); addAuthors(s, r.authors); v.data = r; }
    catch (e) { app.toast((e && e.reason) || 'No such account'); s.stack = s.stack.filter((x) => x !== v); }
  }
  async function openPost(app, id) {
    const s = app.state;
    s.stack.push({ kind: 'post', id: +id, comments: null, draft: '', busy: false, del: null });
    const v = top(s);
    try { const r = await app.request('comments', { id: +id }); addAuthors(s, r.authors); v.comments = r.comments; }
    catch (e) { v.comments = []; app.toast((e && e.reason) || 'Comments are not answering'); }
  }
  const findPost = (s, id) => s.posts.find((p) => p.id === id) || s.stack.reduce((f, v) => f || (v.data && v.data.posts && v.data.posts.find((p) => p.id === id)), null);
  /** every copy of a post (the feed and any open profile) */
  function eachPost(s, id, fn) {
    s.posts.filter((p) => p.id === id).forEach(fn);
    s.stack.forEach((v) => v.data && v.data.posts && v.data.posts.filter((p) => p.id === id).forEach(fn));
  }

  // ---------------------------------------------------------------- pieces
  function postCard(app, p, open = true) {
    const s = app.state, a = s.authors[p.author] || { name: 'Someone', handle: '?' };
    const sure = s.delPost === p.id;
    return `<div class="li-post"${open ? ` data-act="post" data-id="${p.id}"` : ''}>` +
      `<button class="li-face" data-act="profile" data-char="${p.author}" data-hint="Profile">${face(a, 42)}</button>` +
      `<div class="li-pm"><div class="li-ph"><b>${esc(a.name)}</b><span>@${esc(a.handle)} · ${esc(ago(p.time))}</span></div>` +
      `${p.text ? `<div class="li-pt">${esc(p.text)}</div>` : ''}` +
      `${p.thumb ? `<button class="li-img" data-act="photo" data-post="${p.id}" data-hint="View"><img src="${esc(p.thumb)}" alt=""></button>` : ''}` +
      `<div class="li-acts"><button class="li-a${p.liked ? ' on' : ''}" data-act="like" data-id="${p.id}" data-hint="${p.liked ? 'Unlike' : 'Like'}">${p.liked ? HEART_ON : HEART}<span>${p.likes || ''}</span></button>` +
      `<button class="li-a" data-act="post" data-id="${p.id}" data-hint="Comments">${BUBBLE}<span>${p.comments || ''}</span></button>` +
      `${p.mine ? `<button class="li-a del${sure ? ' sure' : ''}" data-act="deletePost" data-id="${p.id}" data-hint="Delete">${TRASH}${sure ? '<span>Delete?</span>' : ''}</button>` : ''}</div></div></div>`;
  }
  function header(app, title, back = false) {
    const s = app.state;
    const right = !back && s.tab !== 'me' ? `<button class="li-hb" data-act="search" data-hint="Search">${SEARCH}</button>` : '';
    return `<div class="li-head">${back ? `<button class="li-back" data-act="back" data-hint="Back">${I.back}</button>` : ''}` +
      `${title ? `<span class="li-title">${esc(title)}</span>` : '<span class="li-logo"><i>Li</i>Lifeinvader</span>'}${right}</div>`;
  }
  function tabs(app) {
    const s = app.state;
    return K.tabs([['feed', 'Feed', FEED], ['market', 'Market', TAG], ['me', 'Profile', USER]], s.tab, 'tab');
  }
  function photoPicker(app) {
    const pk = app.state.picker;
    if (!pk) return '';
    const grid = pk.photos === null ? K.empty({ title: 'Loading…' }) : !pk.photos.length ? K.empty({ icon: PICS, title: 'No photos', text: 'Take some with Camera first.' })
      : `<div class="li-pick">${pk.photos.map((p) => `<button data-act="pickPhoto" data-id="${p.id}" data-hint="Pick"><img src="${esc(p.thumb)}" alt=""></button>`).join('')}</div>`;
    return K.sheet({ title: 'Pick a photo', close: 'closePicker', body: grid });
  }
  function viewer(app) {
    const v = app.state.viewer;
    if (!v) return '';
    return `<div class="li-view"><button class="li-x" data-act="closeViewer" data-hint="Close">${CLOSE}</button><div class="li-vimg">${v.image ? `<img src="${esc(v.image)}" alt="">` : '<span>Loading…</span>'}</div></div>`;
  }

  // ---------------------------------------------------------------- screens
  function join(app) {
    const j = app.state.join || { handle: '', name: '', bio: '' };
    return `<div class="li-join"><div class="li-logo big"><i>Li</i>Lifeinvader</div><p>Everybody's business. Make your account to post, follow people and sell things.</p></div>` +
      K.list([
        K.field({ label: 'Handle', bind: 'jHandle', value: j.handle, placeholder: 'yourname' }),
        K.field({ label: 'Name', bind: 'jName', value: j.name, placeholder: 'Shown on your posts' }),
        K.field({ label: 'Bio', bind: 'jBio', value: j.bio, placeholder: 'A line about you' }),
      ], { inset: 14 }) + `<div class="li-pad">${K.button({ label: j.busy ? '…' : 'Join Lifeinvader', act: 'join', block: true })}</div>`;
  }
  function feed(app) {
    const s = app.state;
    const seg = `<div class="li-seg">${K.seg([['all', 'Everyone'], ['following', 'Following']], s.feedTab, 'feedTab')}</div>`;
    const write = `<button class="li-write" data-act="compose" data-hint="Post">${face(s.me, 34)}<span class="li-wt">What's happening?</span><i>${PICS}</i></button>`;
    const body = !s.feedLoaded ? K.empty({ title: 'Loading…' })
      : !s.posts.length ? K.empty({ icon: FEED, title: s.feedTab === 'following' ? 'Nothing from people you follow' : 'Nothing posted yet', text: 'Be the first: post something.' })
      : s.posts.map((p) => postCard(app, p)).join('') + (s.end ? '' : `<div class="li-pad">${K.button({ label: 'Older posts', act: 'more', kind: 'gray', block: true })}</div>`);
    return header(app) + seg + K.scroll(write + body) + tabs(app);
  }
  function market(app) {
    const s = app.state;
    const items = !s.marketLoaded ? K.empty({ title: 'Loading…' })
      : !s.listings.length ? K.empty({ icon: TAG, title: s.mMine ? 'You are not selling anything' : 'Nothing for sale', text: 'List something: it shows here for two weeks.' })
      : `<div class="li-grid">${s.listings.map((l) => `<button class="li-card${l.sold ? ' sold' : ''}" data-act="listing" data-id="${l.id}" data-hint="Open">` +
        `<span class="li-ci">${l.thumb ? `<img src="${esc(l.thumb)}" alt="">` : TAG}${l.sold ? '<em>Sold</em>' : ''}</span>` +
        `<b>${esc(money(l.price))}</b><span>${esc(l.title)}</span></button>`).join('')}</div>`;
    return header(app, 'Marketplace') + K.search({ bind: 'mq', value: s.mq, placeholder: 'Search the marketplace' }) +
      `<div class="li-seg row">${K.seg([['all', 'For sale'], ['mine', 'Mine']], s.mMine ? 'mine' : 'all', 'mineTab')}<button class="li-sell" data-act="sell" data-hint="Sell">+ Sell</button></div>` +
      K.scroll(items) + tabs(app);
  }
  function profileBody(app, data, mine) {
    const s = app.state, a = data.account;
    const btn = mine ? `<button class="li-btn ghost" data-act="editProfile" data-hint="Edit">${PEN} Edit profile</button>`
      : `<button class="li-btn${data.followed ? ' ghost' : ''}" data-act="follow" data-char="${a.charId}" data-hint="${data.followed ? 'Unfollow' : 'Follow'}">${data.followed ? 'Following' : 'Follow'}</button>`;
    const posts = data.posts && data.posts.length ? data.posts.map((p) => postCard(app, p)).join('') : K.empty({ title: 'No posts yet' });
    return `<div class="li-prof"><div class="li-cover"></div>${face(a, 78)}<div class="li-pn">${esc(a.name)}</div><div class="li-hd">@${esc(a.handle)}</div>` +
      `${a.bio ? `<div class="li-bio">${esc(a.bio)}</div>` : ''}<div class="li-stats"><span><b>${data.postCount || 0}</b> posts</span><span><b>${data.followers}</b> followers</span><span><b>${data.following}</b> following</span></div>${btn}</div>` + posts;
  }
  function me(app) {
    const s = app.state;
    const body = s.myProfile ? profileBody(app, s.myProfile, true) : K.empty({ title: 'Loading…' });
    return header(app, '') + K.scroll(body) + tabs(app);
  }
  function stacked(app, v) {
    const s = app.state;
    if (v.kind === 'profile') return header(app, v.data ? '@' + v.data.account.handle : '', true) + K.scroll(v.data ? profileBody(app, v.data, v.data.mine) : K.empty({ title: 'Loading…' }));
    if (v.kind === 'post') {
      const p = findPost(s, v.id);
      const list = v.comments === null ? K.empty({ title: 'Loading…' }) : !v.comments.length ? '<div class="li-none">No comments yet</div>'
        : v.comments.map((c) => { const a = s.authors[c.author] || { name: 'Someone', handle: '?' };
          return `<div class="li-cm"><button class="li-face" data-act="profile" data-char="${c.author}">${face(a, 32)}</button><div><div class="li-ph"><b>${esc(a.name)}</b><span>@${esc(a.handle)} · ${esc(ago(c.time))}</span></div>` +
            `<div class="li-pt">${esc(c.text)}</div>${c.mine ? `<button class="li-cdel${v.del === c.id ? ' sure' : ''}" data-act="deleteComment" data-id="${c.id}">${v.del === c.id ? 'Delete?' : 'Delete'}</button>` : ''}</div></div>`; }).join('');
      return header(app, 'Post', true) + K.scroll((p ? postCard(app, p, false) : '') + `<div class="li-cms">${list}</div>`) +
        K.composer({ bind: 'cDraft', value: v.draft, placeholder: 'Write a comment', send: 'comment' });
    }
    if (v.kind === 'compose') {
      const left = 280 - v.text.length;
      return `<div class="li-head"><button class="li-txt" data-act="back">Cancel</button><span class="li-title">New post</span><button class="li-txt b${v.text.trim() || v.photo ? '' : ' off'}" data-act="publish">${v.busy ? '…' : 'Post'}</button></div>` +
        `<div class="li-comp">${face(s.me, 40)}<textarea data-bind="pText" placeholder="What's happening?" maxlength="280">${esc(v.text)}</textarea></div>` +
        `${v.photo ? `<div class="li-att"><img src="${esc(v.photo.thumb)}" alt=""><button data-act="dropPhoto" data-hint="Remove">${CLOSE}</button></div>` : ''}` +
        `<div class="li-tool"><button data-act="pick" data-for="post" data-hint="Photo">${PICS}</button><span class="${left < 20 ? 'warn' : ''}">${left}</span></div>`;
    }
    if (v.kind === 'sell') {
      return `<div class="li-head"><button class="li-txt" data-act="back">Cancel</button><span class="li-title">Sell something</span><button class="li-txt b" data-act="publishListing">${v.busy ? '…' : 'List'}</button></div>` +
        K.scroll(`<button class="li-photo" data-act="pick" data-for="listing" data-hint="Photo">${v.photo ? `<img src="${esc(v.photo.thumb)}" alt="">` : `${PICS}<span>Add a photo</span>`}</button>` +
        K.list([K.field({ label: 'What', bind: 'lTitle', value: v.title, placeholder: 'e.g. Karin Sultan, low miles' }), K.field({ label: 'Price $', bind: 'lPrice', value: v.price, placeholder: '0', mode: 'numeric' })], { inset: 14 }) +
        `<div class="li-pad"><textarea class="li-desc" data-bind="lDesc" placeholder="Describe it. Buyers text the number in your phone." maxlength="500">${esc(v.desc)}</textarea></div>`);
    }
    if (v.kind === 'listing') {
      const l = s.listings.find((x) => x.id === v.id);
      if (!l) return header(app, '', true) + K.empty({ title: 'That listing is gone' });
      const a = s.authors[l.seller] || { name: 'Someone', handle: '?' };
      const acts = l.mine
        ? `<div class="li-pad li-two">${K.button({ label: l.sold ? 'Not sold' : 'Mark sold', act: 'sold', kind: 'gray' })}${K.button({ label: v.del ? 'Take down?' : 'Take down', act: 'unlist', kind: 'red' })}</div>`
        : l.phone && !l.sold ? `<div class="li-pad">${K.button({ label: 'Text the seller', act: 'textSeller', block: true })}</div>` : '';
      return header(app, 'Listing', true) + K.scroll(`<div class="li-big">${l.thumb ? `<button data-act="photo" data-listing="${l.id}"><img src="${esc(l.thumb)}" alt=""></button>` : TAG}</div>` +
        `<div class="li-ld"><div class="li-price">${esc(money(l.price))}${l.sold ? ' <em>Sold</em>' : ''}</div><h3>${esc(l.title)}</h3><div class="li-when">Listed ${esc(K.fmtWhen(l.time))}</div>` +
        `${l.description ? `<p>${esc(l.description)}</p>` : ''}<button class="li-seller" data-act="profile" data-char="${l.seller}">${face(a, 36)}<span><b>${esc(a.name)}</b><span>@${esc(a.handle)}${l.phone ? ' · ' + esc(K.fmtNumber(l.phone)) : ''}</span></span></button></div>` + acts);
    }
    if (v.kind === 'edit') {
      return `<div class="li-head"><button class="li-txt" data-act="back">Cancel</button><span class="li-title">Edit profile</span><button class="li-txt b" data-act="saveProfile">${v.busy ? '…' : 'Save'}</button></div>` +
        K.scroll(`<div class="li-ed">${face({ name: v.name, avatar: v.photo ? v.photo.thumb : v.clear ? null : s.me.avatar }, 78)}<div class="li-two">${K.button({ label: 'Change picture', act: 'pick', d: { for: 'avatar' }, kind: 'gray' })}` +
        `${(s.me.avatar && !v.clear) || v.photo ? K.button({ label: 'Remove', act: 'clearAvatar', kind: 'gray' }) : ''}</div></div>` +
        K.list([K.field({ label: 'Name', bind: 'eName', value: v.name }), K.field({ label: 'Bio', bind: 'eBio', value: v.bio, placeholder: 'A line about you' })], { inset: 14 }));
    }
    if (v.kind === 'search') {
      const rows = (v.results || []).map((a) => K.row({ av: face(a, 36), label: esc(a.name), sub: '@' + esc(a.handle), html: true, act: 'profile', d: { char: a.charId }, hint: 'Profile' }));
      return header(app, 'Search', true) + K.search({ bind: 'sq', value: v.q, placeholder: 'Find people' }) +
        K.scroll(rows.length ? K.list(rows, { inset: 62 }) : K.empty({ title: v.q.length < 2 ? 'Type a name or @handle' : 'Nobody found' }));
    }
    return '';
  }

  const fresh = () => ({ me: undefined, error: null, join: null, tab: 'feed', feedTab: 'all', posts: [], authors: {}, feedLoaded: false, end: true,
    listings: [], marketLoaded: false, mq: '', mMine: false, myProfile: null, stack: [], picker: null, viewer: null, delPost: null, photos: {} });

  WhipPhone.module({
    id: 'lifeinvader', name: 'Lifeinvader', version: '1.0.0', order: 43, icon: GLYPH,
    state: fresh,
    css: `
.m-lifeinvader{--li:#e5262f}
.li-head{display:flex;align-items:center;gap:8px;padding:6px 14px 8px;min-height:44px;flex:none;position:relative}
.li-logo{display:inline-flex;align-items:center;gap:7px;font:italic 800 24px/1 var(--font-display);letter-spacing:.01em;color:var(--text);text-transform:uppercase}
.li-logo i{display:grid;place-items:center;width:30px;height:26px;background:var(--li);color:#fff;font-style:normal;font-size:19px;letter-spacing:-.02em;transform:skewX(-12deg);border-radius:3px}
.li-logo.big{font-size:40px;gap:10px}
.li-logo.big i{width:50px;height:44px;font-size:32px}
.li-title{font:italic 800 19px/1 var(--font-display);letter-spacing:.03em;text-transform:uppercase;flex:1;text-align:center}
.li-back{color:var(--li);padding:6px;margin-left:-6px}
.li-back svg{width:11px;height:19px}
.li-head .li-title:first-child{text-align:left}
.li-hb{margin-left:auto;width:36px;height:36px;border-radius:50%;display:grid;place-items:center;background:rgba(255,255,255,.09);color:var(--text)}
.li-hb svg{width:18px;height:18px}
.li-txt{font:italic 800 15px/1 var(--font-display);letter-spacing:.05em;text-transform:uppercase;color:var(--text2);padding:8px 2px}
.li-txt.b{color:#fff;background:var(--li);padding:9px 14px 8px;border-radius:8px}
.li-txt.off{opacity:.35}
.li-seg{padding:0 14px 8px;flex:none}
.li-seg.row{display:flex;gap:10px;align-items:center}
.li-seg.row .seg{flex:1}
.li-sell{flex:none;height:34px;padding:0 12px;border-radius:8px;background:var(--li);color:#fff;font:italic 800 14px/1 var(--font-display);letter-spacing:.05em;text-transform:uppercase}
.li-av{flex:none;border-radius:50%;display:grid;place-items:center;overflow:hidden;background:#2a2b2f;color:var(--text);font-family:var(--font-display);font-style:italic;font-weight:800;letter-spacing:.02em}
.li-av{position:relative}
.li-av img{position:absolute;inset:0;width:100%;height:100%;object-fit:cover}
.li-write{display:flex;align-items:center;gap:10px;width:calc(100% - 28px);margin:2px 14px 6px;padding:9px 12px;border-radius:10px;background:var(--bg2,#17181a);box-shadow:inset 0 0 0 1px rgba(255,255,255,.05);color:var(--text3);font-size:14.5px;text-align:left}
.li-write .li-wt{flex:1}
.li-write i{width:20px;height:20px;color:var(--li)}
.li-write i svg{width:100%;height:100%}
.li-post{display:flex;gap:10px;padding:12px 14px;border-bottom:.5px solid var(--sep);cursor:pointer}
.li-face{flex:none;align-self:flex-start}
.li-pm{flex:1;min-width:0}
.li-ph{display:flex;gap:6px;align-items:baseline;min-width:0}
.li-ph b{font:italic 800 16px/1.1 var(--font-display);letter-spacing:.02em;text-transform:uppercase;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;max-width:55%}
.li-ph span{font-size:12.5px;color:var(--text3);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.li-pt{font-size:14.5px;line-height:1.38;margin-top:2px;white-space:pre-wrap;word-wrap:break-word}
.li-img{display:block;margin-top:8px;border-radius:10px;overflow:hidden;width:100%;box-shadow:inset 0 0 0 1px rgba(255,255,255,.06)}
.li-img img{width:100%;max-height:260px;object-fit:cover;display:block}
.li-acts{display:flex;gap:22px;margin-top:8px}
.li-a{display:flex;align-items:center;gap:6px;color:var(--text2);font:italic 800 14px/1 var(--font-display);letter-spacing:.03em;min-width:30px}
.li-a svg{width:18px;height:18px}
.li-a.on{color:var(--li)}
.li-a.del{margin-left:auto}
.li-a.del.sure{color:var(--red)}
.li-cms{padding-bottom:10px}
.li-cm{display:flex;gap:10px;padding:10px 14px 10px 26px;border-bottom:.5px solid var(--sep)}
.li-cm>div{flex:1;min-width:0}
.li-cdel{font:italic 800 12px/1 var(--font-display);letter-spacing:.06em;text-transform:uppercase;color:var(--text3);margin-top:6px}
.li-cdel.sure{color:var(--red);font-weight:700}
.li-none{text-align:center;color:var(--text3);font:italic 800 14px/1 var(--font-display);letter-spacing:.07em;text-transform:uppercase;padding:24px}
.li-comp{display:flex;gap:10px;padding:4px 14px}
.li-comp textarea{flex:1;min-height:150px;resize:none;background:transparent;border:0;outline:0;color:inherit;font:inherit;font-size:17px;line-height:1.4;padding-top:8px}
.li-comp textarea::placeholder,.li-desc::placeholder{color:var(--text3)}
.li-att{position:relative;margin:4px 14px 0 64px;border-radius:10px;overflow:hidden}
.li-att img{width:100%;max-height:220px;object-fit:cover;display:block}
.li-att button{position:absolute;top:8px;right:8px;width:28px;height:28px;border-radius:50%;background:rgba(0,0,0,.65);color:#fff;display:grid;place-items:center}
.li-att button svg{width:13px;height:13px}
.li-tool{display:flex;align-items:center;justify-content:space-between;padding:10px 14px 10px 64px;border-top:.5px solid var(--sep);margin-top:10px}
.li-tool button{width:34px;height:34px;color:var(--li);display:grid;place-items:center}
.li-tool button svg{width:22px;height:22px}
.li-tool span{font:italic 800 13px/1 var(--font-display);letter-spacing:.05em;color:var(--text3)}
.li-tool span.warn{color:var(--red)}
.li-grid{display:grid;grid-template-columns:repeat(2,1fr);gap:10px;padding:2px 14px 16px}
.m-lifeinvader .tablet .li-grid,.li-grid.wide{grid-template-columns:repeat(4,1fr)}
.li-card{display:flex;flex-direction:column;gap:2px;text-align:left}
.li-card .li-ci{position:relative;aspect-ratio:1;border-radius:8px;overflow:hidden;background:var(--bg2,#17181a);display:grid;place-items:center;color:var(--text3);margin-bottom:4px}
.li-card .li-ci svg{width:34px;height:34px}
.li-card .li-ci img{width:100%;height:100%;object-fit:cover}
.li-card em,.li-price em{font:italic 800 11.5px/1 var(--font-display);letter-spacing:.08em;text-transform:uppercase;background:var(--li);color:#fff;padding:5px 7px 4px;border-radius:4px}
.li-card em{position:absolute;top:8px;left:8px}
.li-card b{font:italic 800 20px/1 var(--font-display);color:var(--green);margin-top:2px}
.li-card>span:last-child{font-size:12.5px;color:var(--text2);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.li-card.sold{opacity:.55}
.li-big{margin:0 14px;aspect-ratio:4/3;border-radius:10px;overflow:hidden;background:var(--bg2,#17181a);display:grid;place-items:center;color:var(--text3)}
.li-big>svg{width:48px;height:48px}
.li-big button,.li-big img{width:100%;height:100%;object-fit:cover;display:block}
.li-ld{padding:14px 16px}
.li-price{font-size:38px;line-height:1;color:var(--green);display:flex;align-items:center;gap:10px}
.li-ld h3{margin:8px 0 0;font:italic 800 22px/1.05 var(--font-display);text-transform:uppercase;letter-spacing:.01em}
.li-when{font:italic 800 12.5px/1 var(--font-display);letter-spacing:.07em;text-transform:uppercase;color:var(--text3);margin-top:6px}
.li-ld p{font-size:14.5px;line-height:1.45;color:var(--text2);white-space:pre-wrap;margin:12px 0}
.li-seller{display:flex;align-items:center;gap:10px;width:100%;padding:10px 12px;border-radius:10px;background:var(--bg2,#17181a);text-align:left;margin-top:8px}
.li-seller>span{display:flex;flex-direction:column}
.li-seller>span span{font-size:12px;color:var(--text2)}
.li-photo{display:flex;flex-direction:column;align-items:center;justify-content:center;gap:6px;margin:4px 14px 12px;width:calc(100% - 28px);aspect-ratio:16/9;border-radius:10px;border:1.5px dashed rgba(255,255,255,.16);color:var(--text2);overflow:hidden;font:italic 800 14px/1 var(--font-display);letter-spacing:.07em;text-transform:uppercase}
.li-photo svg{width:30px;height:30px}
.li-photo img{width:100%;height:100%;object-fit:cover}
.li-desc{width:100%;min-height:120px;resize:none;border-radius:10px;background:var(--bg2,#17181a);border:0;outline:0;color:inherit;font:inherit;font-size:14.5px;line-height:1.45;padding:10px 12px}
.li-pad{padding:10px 14px}
.li-two{display:flex;gap:10px}
.li-two .btn{flex:1}
.li-prof{display:flex;flex-direction:column;align-items:center;text-align:center;padding:0 16px 14px;border-bottom:.5px solid var(--sep);position:relative}
.li-cover{position:absolute;left:0;right:0;top:0;height:62px;overflow:hidden;background:linear-gradient(100deg,var(--li) 0 38%,rgba(229,38,47,.3) 38% 44%,rgba(229,38,47,.08) 44%)}
.li-prof .li-av{margin-top:22px;border:3px solid var(--bg,#0f1011);position:relative}
.li-pn{font-size:30px;line-height:1;text-transform:uppercase;margin-top:10px}
.li-hd{font:italic 800 13.5px/1 var(--font-display);letter-spacing:.06em;color:var(--text3);margin-top:5px}
.li-bio{font-size:14px;line-height:1.4;margin-top:8px}
.li-stats{display:flex;gap:18px;align-items:baseline;font:italic 800 12.5px/1 var(--font-display);letter-spacing:.07em;text-transform:uppercase;color:var(--text3);margin:14px 0 14px}
.li-stats b{color:var(--text);font-size:17px;margin-right:3px}
.li-btn{display:flex;align-items:center;gap:7px;height:38px;padding:0 22px;border-radius:8px;background:var(--li);color:#fff;font:italic 800 15px/1 var(--font-display);letter-spacing:.06em;text-transform:uppercase}
.li-btn svg{width:15px;height:15px}
.li-btn.ghost{background:#26272b;color:var(--text)}
.li-ed{display:flex;flex-direction:column;align-items:center;gap:12px;padding:8px 14px 16px}
.li-join{text-align:center;padding:40px 24px 18px}
.li-join p{color:var(--text2);font-size:14.5px;line-height:1.45;margin:16px 0 0}
.li-pick{display:grid;grid-template-columns:repeat(3,1fr);gap:2px;max-height:320px;overflow:auto;border-radius:10px}
.li-pick button{aspect-ratio:1;overflow:hidden;background:rgba(255,255,255,.05)}
.li-pick img{width:100%;height:100%;object-fit:cover;display:block}
.li-view{position:absolute;inset:0;z-index:30;background:rgba(0,0,0,.95);display:flex;flex-direction:column;padding:calc(var(--safe-top,40px) + 4px) 12px calc(var(--safe-bottom,24px) + 8px)}
.li-x{align-self:flex-end;width:36px;height:36px;border-radius:50%;display:grid;place-items:center;background:rgba(255,255,255,.1);color:#fff;flex:none}
.li-x svg{width:16px;height:16px}
.li-vimg{flex:1;min-height:0;display:grid;place-items:center;color:rgba(255,255,255,.5);padding-top:10px}
.li-vimg img{max-width:100%;max-height:100%;object-fit:contain;border-radius:12px}
.m-lifeinvader .tabbar button.on{color:var(--text)}
.m-lifeinvader .tabbar button.on svg{color:var(--li)}
.m-lifeinvader .btn:not(.gray):not(.red):not(.ghost){background:var(--li);color:#fff}
.li-tab .scroll>div,.li-tab .li-seg,.li-tab .search{max-width:680px;width:100%;margin-left:auto;margin-right:auto}
.li-tab .li-grid{grid-template-columns:repeat(4,1fr)}
.li-tab .li-big{max-width:520px;margin:0 auto}
`,
    session(app) { Object.assign(app.state, fresh()); },
    async open(app, args = {}) {
      const s = app.state;
      await loadMe(app);
      if (!s.me) return;
      if (!s.feedLoaded) loadFeed(app);
      if (args.post) openPost(app, args.post);
      else if (args.charId) openProfile(app, args.charId);
    },
    route: (app) => { const v = top(app.state); return v ? v.kind : app.state.tab; },
    back(app) {
      const s = app.state;
      if (s.viewer) { s.viewer = null; return true; }
      if (s.picker) { s.picker = null; return true; }
      if (s.stack.length) { s.stack.pop(); return true; }
      if (s.tab !== 'feed' && s.me) { s.tab = 'feed'; return true; }
      return false;
    },
    render(app, view) {
      const s = app.state;
      let inner;
      if (s.error) inner = header(app) + K.empty({ icon: GLYPH, title: 'Lifeinvader', text: s.error });
      else if (s.me === undefined) inner = header(app) + K.empty({ title: 'Loading…' });
      else if (!s.me) inner = K.scroll(join(app));
      else if (top(s)) inner = stacked(app, top(s));
      else inner = s.tab === 'market' ? market(app) : s.tab === 'me' ? me(app) : feed(app);
      const key = top(s) ? top(s).kind + (top(s).id || top(s).charId || '') + s.stack.length : s.tab;
      return K.screen('li-' + key, inner + photoPicker(app) + viewer(app), { slide: !!top(s), cls: view.size === 'tablet' ? 'li-tab' : '' });
    },
    actions: {
      async join(app) {
        const s = app.state, j = s.join;
        if (!j || j.busy) return;
        j.busy = true;
        try { await app.request('register', { handle: j.handle, name: j.name, bio: j.bio }); await loadMe(app); s.join = null; loadFeed(app); app.toast('Welcome to Lifeinvader'); }
        catch (e) { app.toast((e && e.reason) || 'Could not make the account'); }
        if (s.join) s.join.busy = false;
      },
      tab(app, d) {
        const s = app.state;
        s.tab = d.tab; s.stack = []; s.delPost = null;
        if (d.tab === 'market') loadMarket(app);
        if (d.tab === 'feed') loadFeed(app);
        if (d.tab === 'me') app.request('profile', { charId: s.me.charId }).then((r) => { addAuthors(s, r.authors); s.myProfile = r; }).catch(() => {});
      },
      feedTab(app, d) { app.state.feedTab = d.v; app.state.feedLoaded = false; return loadFeed(app); },
      more(app) { return loadFeed(app, true); },
      back(app) { app.state.stack.pop(); },
      post(app, d) { if (top(app.state) && top(app.state).kind === 'post' && top(app.state).id === +d.id) return; return openPost(app, d.id); },
      profile(app, d) { return openProfile(app, d.char); },
      search(app) { app.state.stack.push({ kind: 'search', q: '', results: [] }); },
      async like(app, d) {
        const s = app.state, id = +d.id, p = findPost(s, id);
        if (!p) return;
        const on = !p.liked;
        eachPost(s, id, (x) => { x.liked = on; x.likes = Math.max(0, (x.likes || 0) + (on ? 1 : -1)); });
        try { const r = await app.request('like', { id, on }); eachPost(s, id, (x) => { x.likes = r.likes; x.liked = r.liked; }); }
        catch (e) { eachPost(s, id, (x) => { x.liked = !on; x.likes = Math.max(0, (x.likes || 0) + (on ? -1 : 1)); }); app.toast((e && e.reason) || 'Not liked'); }
      },
      async deletePost(app, d) {
        const s = app.state, id = +d.id;
        if (s.delPost !== id) { s.delPost = id; return; }
        try {
          await app.request('deletePost', { id });
          s.posts = s.posts.filter((p) => p.id !== id);
          s.stack.forEach((v) => { if (v.data && v.data.posts) v.data.posts = v.data.posts.filter((p) => p.id !== id); });
          if (s.myProfile) s.myProfile.posts = s.myProfile.posts.filter((p) => p.id !== id);
          s.stack = s.stack.filter((v) => !(v.kind === 'post' && v.id === id));
          s.delPost = null;
        } catch (e) { app.toast((e && e.reason) || 'Not deleted'); }
      },
      async comment(app) {
        const s = app.state, v = top(s);
        if (!v || v.kind !== 'post' || v.busy || !v.draft.trim()) return;
        v.busy = true;
        try {
          const c = await app.request('comment', { id: v.id, text: v.draft });
          (v.comments = v.comments || []).push(c); v.draft = '';
          s.authors[s.me.charId] = { charId: s.me.charId, handle: s.me.handle, name: s.me.name, avatar: s.me.avatar };
          eachPost(s, v.id, (x) => { x.comments = (x.comments || 0) + 1; });
        } catch (e) { app.toast((e && e.reason) || 'Not posted'); }
        v.busy = false;
      },
      async deleteComment(app, d) {
        const s = app.state, v = top(s), id = +d.id;
        if (!v || v.kind !== 'post') return;
        if (v.del !== id) { v.del = id; return; }
        try { await app.request('deleteComment', { id }); v.comments = v.comments.filter((c) => c.id !== id); eachPost(s, v.id, (x) => { x.comments = Math.max(0, (x.comments || 1) - 1); }); }
        catch (e) { app.toast((e && e.reason) || 'Not deleted'); }
      },
      async follow(app, d) {
        const s = app.state, v = top(s), id = +d.char;
        if (!v || !v.data) return;
        const on = !v.data.followed;
        try { await app.request('follow', { charId: id, on }); v.data.followed = on; v.data.followers += on ? 1 : -1; }
        catch (e) { app.toast((e && e.reason) || 'Could not change that'); }
      },
      compose(app) { app.state.stack.push({ kind: 'compose', text: '', photo: null, busy: false }); },
      async publish(app) {
        const s = app.state, v = top(s);
        if (!v || v.kind !== 'compose' || v.busy || (!v.text.trim() && !v.photo)) return;
        v.busy = true;
        try {
          const r = await app.request('post', { text: v.text, photo: v.photo ? v.photo.id : undefined });
          addAuthors(s, r.authors);
          s.posts = r.posts.concat(s.posts);
          s.stack.pop(); s.tab = 'feed';
          app.toast('Posted');
        } catch (e) { v.busy = false; app.toast((e && e.reason) || 'Not posted'); }
      },
      dropPhoto(app) { const v = top(app.state); if (v) v.photo = null; },
      async pick(app, d) {
        const s = app.state;
        s.picker = { for: d.for, photos: null };
        try { const r = await app.request('photos'); if (s.picker) s.picker.photos = Array.isArray(r) ? r : []; }
        catch (e) { if (s.picker) s.picker.photos = []; }
      },
      pickPhoto(app, d) {
        const s = app.state, pk = s.picker, v = top(s);
        const p = pk && pk.photos && pk.photos.find((x) => String(x.id) === String(d.id));
        s.picker = null;
        if (p && v) { v.photo = { id: p.id, thumb: p.thumb }; v.clear = false; }
      },
      closePicker(app) { app.state.picker = null; },
      async photo(app, d) {
        const s = app.state, key = d.post ? 'p' + d.post : 'l' + d.listing;
        s.viewer = { image: s.photos[key] || null };
        if (s.viewer.image) return;
        try { const r = await app.request('photo', d.post ? { post: +d.post } : { listing: +d.listing }); s.photos[key] = r.image; if (s.viewer) s.viewer.image = r.image; }
        catch (e) { s.viewer = null; app.toast((e && e.reason) || 'That photo is gone'); }
      },
      closeViewer(app) { app.state.viewer = null; },
      mineTab(app, d) { app.state.mMine = d.v === 'mine'; return loadMarket(app); },
      sell(app) { app.state.stack.push({ kind: 'sell', title: '', price: '', desc: '', photo: null, busy: false }); },
      async publishListing(app) {
        const s = app.state, v = top(s);
        if (!v || v.kind !== 'sell' || v.busy) return;
        if (!v.title.trim()) return app.toast('What are you selling?');
        v.busy = true;
        try {
          await app.request('list', { title: v.title, price: parseInt(v.price || '0', 10), description: v.desc, photo: v.photo ? v.photo.id : undefined });
          s.stack.pop(); s.tab = 'market'; await loadMarket(app);
          app.toast('Listed');
        } catch (e) { v.busy = false; app.toast((e && e.reason) || 'Not listed'); }
      },
      listing(app, d) { app.state.stack.push({ kind: 'listing', id: +d.id, del: false }); },
      async sold(app) {
        const s = app.state, v = top(s), l = v && s.listings.find((x) => x.id === v.id);
        if (!l) return;
        try { await app.request('listing', { id: l.id, sold: !l.sold }); l.sold = !l.sold; }
        catch (e) { app.toast((e && e.reason) || 'Could not change that'); }
      },
      async unlist(app) {
        const s = app.state, v = top(s);
        if (!v) return;
        if (!v.del) { v.del = true; return; }
        try { await app.request('listing', { id: v.id, remove: true }); s.listings = s.listings.filter((x) => x.id !== v.id); s.stack.pop(); app.toast('Taken down'); }
        catch (e) { app.toast((e && e.reason) || 'Could not take it down'); }
      },
      textSeller(app) {
        const s = app.state, v = top(s), l = v && s.listings.find((x) => x.id === v.id);
        if (l && l.phone) app.open('messages', { number: l.phone });
      },
      editProfile(app) { const m = app.state.me; app.state.stack.push({ kind: 'edit', name: m.name, bio: m.bio || '', photo: null, clear: false, busy: false }); },
      clearAvatar(app) { const v = top(app.state); if (v) { v.photo = null; v.clear = true; } },
      async saveProfile(app) {
        const s = app.state, v = top(s);
        if (!v || v.kind !== 'edit' || v.busy) return;
        v.busy = true;
        try {
          await app.request('editProfile', { name: v.name, bio: v.bio, photo: v.photo ? v.photo.id : undefined, clearAvatar: v.clear });
          await loadMe(app);
          s.authors[s.me.charId] = { charId: s.me.charId, handle: s.me.handle, name: s.me.name, avatar: s.me.avatar };
          const r = await app.request('profile', { charId: s.me.charId }); addAuthors(s, r.authors); s.myProfile = r;
          s.stack.pop();
        } catch (e) { v.busy = false; app.toast((e && e.reason) || 'Not saved'); }
      },
    },
    bind: {
      jHandle(app, v) { if (app.state.join) app.state.join.handle = v.replace(/[^A-Za-z0-9_]/g, '').slice(0, 20); },
      jName(app, v) { if (app.state.join) app.state.join.name = v.slice(0, 40); },
      jBio(app, v) { if (app.state.join) app.state.join.bio = v.slice(0, 160); },
      pText(app, v) { const t = top(app.state); if (t && t.kind === 'compose') t.text = v.slice(0, 280); },
      cDraft(app, v) { const t = top(app.state); if (t && t.kind === 'post') t.draft = v.slice(0, 280); },
      lTitle(app, v) { const t = top(app.state); if (t && t.kind === 'sell') t.title = v.slice(0, 60); },
      lPrice(app, v) { const t = top(app.state); if (t && t.kind === 'sell') t.price = v.replace(/\D/g, '').slice(0, 9); },
      lDesc(app, v) { const t = top(app.state); if (t && t.kind === 'sell') t.desc = v.slice(0, 500); },
      eName(app, v) { const t = top(app.state); if (t && t.kind === 'edit') t.name = v.slice(0, 40); },
      eBio(app, v) { const t = top(app.state); if (t && t.kind === 'edit') t.bio = v.slice(0, 160); },
      mq(app, v) {
        const s = app.state;
        s.mq = v.slice(0, 30);
        clearTimeout(s.mqT); s.mqT = setTimeout(() => loadMarket(app), 350);
      },
      sq(app, v) {
        const s = app.state, t = top(s);
        if (!t || t.kind !== 'search') return;
        t.q = v.slice(0, 30);
        clearTimeout(s.sqT);
        s.sqT = setTimeout(async () => { try { const r = await app.request('search', { q: t.q }); t.results = Array.isArray(r) ? r : []; } catch (e) { /* keep */ } }, 300);
      },
    },
  });
})();
