// Messages: threads, chats and new messages. UI only: threads and messages come from the framework
// (whip_phone:messages:*, see docs/FRAMEWORK.md) and new texts arrive as pushes. Contact names come from the shared
// contacts service. Delete this folder and the phone simply has no Messages app.
// BLOCKING (14 Nov 2026): a conversation's info button blocks or unblocks its number (the shared block list,
// app.blocks). The server keeps a blocked number's texts from this SIM, so nothing here hides any; a lore character's
// number (noBlock) and the SIM's own get no button.
// ROYAL PHONE'S EXTRAS (29 Nov 2026, server/groups.lua): group chats (in the same list as the texts, newest first),
// and a photo from the Gallery or the place you stand in any conversation (the + by the composer). A photo opens full
// size; a location sets a waypoint. A group's system messages come as codes (created, renamed:<name>, added:<number>,
// removed:<number>, left) worded here with the contacts' names.
(() => {
  const { kit: K, icons: I } = window.WhipPhone;
  const GLYPH = '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M12 4c4.7 0 8.5 3 8.5 6.8S16.7 17.6 12 17.6c-.9 0-1.8-.1-2.6-.3L5.6 19.4l1.1-3.3C4.8 14.9 3.5 13 3.5 10.8 3.5 7 7.3 4 12 4z"/></svg>';
  const CALL = '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M7.2 3.2c.6-.3 1.3-.1 1.6.5l1.5 3.1c.3.6.1 1.3-.4 1.7l-1.3 1c.9 2.1 2.6 3.8 4.7 4.7l1-1.3c.4-.5 1.1-.7 1.7-.4l3.1 1.5c.6.3.8 1 .5 1.6l-.9 1.9c-.4.8-1.3 1.3-2.2 1.2C9.9 18.3 4.5 12.9 4.1 6.3C4 5.4 4.5 4.5 5.3 4.1z"/></svg>';
  const PLUS = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><path d="M12 5v14M5 12h14"/></svg>';
  const PIN = '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M12 2.5a7 7 0 0 0-7 7c0 5.1 7 12 7 12s7-6.9 7-12a7 7 0 0 0-7-7zm0 9.6a2.6 2.6 0 1 1 0-5.2 2.6 2.6 0 0 1 0 5.2z"/></svg>';
  const PICS = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="4" width="18" height="16" rx="3"/><path d="m3 16 5-5 5 5 3-3 5 5"/><circle cx="16" cy="9" r="1.5"/></svg>';
  const GROUP = '<svg viewBox="0 0 24 24" fill="currentColor"><circle cx="9" cy="8" r="3.4"/><path d="M2.5 19c0-3.4 2.9-5.6 6.5-5.6s6.5 2.2 6.5 5.6z"/><circle cx="17" cy="9" r="2.6"/><path d="M16.2 13.5c3 .1 5.3 2 5.3 4.9V19h-4.4c0-2-.3-3.8-.9-5.5z"/></svg>';
  const CHECK = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><path d="m5 12.5 4.5 4.5L19 7.5"/></svg>';
  const CLOSE = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><path d="M6 6l12 12M18 6 6 18"/></svg>';
  const QUICK = ['On my way \u{1F697}', 'Call you later', '\u{1F44D}'];
  const MIC = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5.5 11a6.5 6.5 0 0 0 13 0M12 17.5V21"/></svg>';
  const PLAY = '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M8 5.5v13a1 1 0 0 0 1.5.9l10.4-6.5a1 1 0 0 0 0-1.8L9.5 4.6A1 1 0 0 0 8 5.5z"/></svg>';
  const PAUSE = '<svg viewBox="0 0 24 24" fill="currentColor"><rect x="6.5" y="5" width="4" height="14" rx="1.2"/><rect x="13.5" y="5" width="4" height="14" rx="1.2"/></svg>';
  const UP = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><path d="M12 19V5M6 11l6-6 6 6"/></svg>';

  // ---------------------------------------------------------------- VOICE NOTES (Dec 1)
  // Hold nothing: tap the mic to record (the browser's microphone, which FiveM asks the player to allow once), tap send
  // to send it, the cross to throw it away. At most VN_MAX seconds; it sends itself then. The recording goes up in
  // pieces first (client/messages.lua voiceUpload) and the message names it. Played: fetched once, then kept here.
  const VN_MAX = 30;
  const fmtS = (n) => { n = Math.max(0, Math.floor(n)); return `${Math.floor(n / 60)}:${String(n % 60).padStart(2, '0')}`; };
  let rec = null;            // { recorder, stream, chunks, start, timer }
  const voiceCache = {};     // [attachId] = data URL
  let player = null;         // the Audio playing
  function stopStream() { if (rec && rec.stream) rec.stream.getTracks().forEach((t) => t.stop()); }
  async function startRec(app) {
    const s = app.state;
    if (s.rec || rec) return;
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia || !window.MediaRecorder) { app.toast('Voice messages need a microphone'); return; }
    s.rec = { start: Date.now(), wait: true };
    let stream;
    try { stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } }); }
    catch (e) { s.rec = null; app.toast('No microphone: allow it for this server, then try again'); app.render(); return; }
    if (!s.rec) { stream.getTracks().forEach((t) => t.stop()); return; }   // cancelled while it was asked for
    const mime = ['audio/webm;codecs=opus', 'audio/ogg;codecs=opus', 'audio/webm'].find((m) => MediaRecorder.isTypeSupported(m)) || '';
    let recorder;
    try { recorder = new MediaRecorder(stream, { ...(mime ? { mimeType: mime } : {}), audioBitsPerSecond: 24000 }); }
    catch (e) { stream.getTracks().forEach((t) => t.stop()); s.rec = null; app.toast('This microphone cannot record'); app.render(); return; }
    rec = { recorder, stream, chunks: [], start: Date.now() };
    recorder.ondataavailable = (e) => { if (e.data && e.data.size && rec) rec.chunks.push(e.data); };
    recorder.start(250);
    s.rec = { start: rec.start };
    rec.timer = setInterval(() => {
      if (!s.rec) return;
      if ((Date.now() - s.rec.start) / 1000 >= VN_MAX) { finishRec(app, true); return; }
      app.render();
    }, 250);
    app.render();
  }
  /** stop recording; send it (true) or throw it away */
  function finishRec(app, keep) {
    const s = app.state, r = rec;
    rec = null;
    if (!r) { s.rec = null; app.render(); return; }
    clearInterval(r.timer);
    const secs = Math.max(0, Math.round((Date.now() - r.start) / 1000));
    r.recorder.onstop = () => {
      r.stream.getTracks().forEach((t) => t.stop());
      if (!keep) return;
      if (secs < 1) { app.toast('Too short: tap the mic, talk, then send'); return; }
      const blob = new Blob(r.chunks, { type: r.recorder.mimeType || 'audio/webm' });
      const fr = new FileReader();
      fr.onload = () => sendVoice(app, String(fr.result), Math.min(secs, VN_MAX));
      fr.readAsDataURL(blob);
    };
    try { r.recorder.stop(); } catch (e) { r.stream.getTracks().forEach((t) => t.stop()); }
    s.rec = keep && secs >= 1 ? { sending: true } : null;
    app.render();
  }
  async function sendVoice(app, audio, secs) {
    const s = app.state;
    let tok;
    try { tok = await app.request('voiceUpload', { audio }); }
    catch (e) { s.rec = null; app.toast((e && e.reason) || 'Voice message not sent'); app.render(); return; }
    s.rec = null;
    await send(app, '', { voice: { token: tok.token, secs } }, { kind: 'voice', secs });
    app.render();
  }
  async function playVoice(app, id) {
    const s = app.state;
    if (player) { player.pause(); player = null; }
    if (s.playing === id) { s.playing = null; return; }
    s.playing = id; s.playPos = 0;
    let url = voiceCache[id];
    if (!url) {
      s.playLoading = true;
      try { const r = await app.request('voice', { id }); url = voiceCache[id] = r.audio; }
      catch (e) { if (s.playing === id) s.playing = null; s.playLoading = false; app.toast((e && e.reason) || 'Could not play it'); app.render(); return; }
      s.playLoading = false;
    }
    if (s.playing !== id) return;
    const a = new Audio(url);
    player = a;
    a.ontimeupdate = () => { if (player === a) { s.playPos = a.currentTime; app.render(); } };
    a.onended = () => { if (player === a) { player = null; s.playing = null; app.render(); } };
    a.play().catch(() => { if (player === a) { player = null; s.playing = null; app.toast('Could not play it'); app.render(); } });
    app.render();
  }
  function stopVoice(app) { if (player) { player.pause(); player = null; } app.state.playing = null; }
  /** a voice message's bubble: play / pause, a waveform that fills as it plays, its time */
  function voiceBubble(app, m, a, side, cls) {
    const s = app.state, playing = a.id != null && s.playing === a.id, secs = +a.secs || 0;
    const pos = playing ? Math.min(secs, s.playPos || 0) : 0, frac = secs ? pos / secs : 0;
    let seed = (+a.id || 7) * 9301 + 49297;
    const bars = Array.from({ length: 26 }, (_, i) => { seed = (seed * 9301 + 49297) % 233280; const h = 28 + Math.round((seed / 233280) * 72); return `<i class="${i / 26 < frac ? 'on' : ''}" style="height:${h}%"></i>`; }).join('');
    const icon = playing && s.playLoading ? '<b class="ms-vspin"></b>' : playing ? PAUSE : PLAY;
    return `<button class="bub ${side} ms-vn${cls}"${a.id != null ? ` data-act="playVoice" data-id="${esc(a.id)}" data-hint="${playing ? 'Pause' : 'Play'}"` : ''}>` +
      `<span class="ms-vplay">${icon}</span><span class="ms-wave">${bars}</span><em>${m.pending ? 'Sending' : fmtS(playing ? pos : secs)}</em></button>`;
  }
  const digits = K.digits;
  const esc = K.esc;
  let tmpId = 0;

  const unread = (s) => s.threads.reduce((a, t) => a + (+t.unread || 0), 0) + s.groups.reduce((a, g) => a + (+g.unread || 0), 0);
  const thread = (s, number) => s.threads.find((t) => digits(t.number) === digits(number));
  const groupOf = (s, id) => s.groups.find((g) => g.id === +id);
  const dayLabel = (t) => {
    const d = new Date(K.toMs(t)), now = new Date(), start = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
    if (d.getTime() >= start) return 'Today';
    if (d.getTime() >= start - 864e5) return 'Yesterday';
    return d.toLocaleDateString('en-AU', { weekday: 'long', day: 'numeric', month: 'short' });
  };
  const first = (name) => String(name || '').split(' ')[0];
  const isMe = (app, n) => !!n && digits(n) === digits(app.session.number);
  const who = (app, n, cap = true) => (isMe(app, n) ? (cap ? 'You' : 'you') : app.contacts.name(n));

  /** a group's system message in words */
  function sysText(app, m) {
    const actor = m.me || isMe(app, m.from) ? 'You' : who(app, m.from);
    const [code, ...rest] = String(m.text || '').split(':'), arg = rest.join(':');
    if (code === 'created') return `${actor} made the group`;
    if (code === 'renamed') return `${actor} named the group “${arg}”`;
    if (code === 'added') return `${actor} added ${who(app, arg, false)}`;
    if (code === 'removed') return `${actor} removed ${who(app, arg, false)}`;
    if (code === 'left') return `${actor} left`;
    return m.text;
  }
  /** a conversation's last line for the list */
  function preview(app, last, group) {
    if (!last) return '';
    if (last.system) return sysText(app, last);
    const by = last.me ? 'You: ' : group && last.from ? `${first(app.contacts.name(last.from))}: ` : '';
    return by + (last.text || '');
  }

  // ---------------------------------------------------------------- loading
  async function loadThreads(app) {
    const s = app.state;
    const [t, g] = await Promise.allSettled([app.request('threads'), app.request('groups')]);
    if (t.status === 'fulfilled' && Array.isArray(t.value)) s.threads = t.value;
    if (g.status === 'fulfilled' && Array.isArray(g.value)) s.groups = g.value;
    s.loaded = true;
  }
  async function loadGroups(app) {
    try { const r = await app.request('groups'); if (Array.isArray(r)) app.state.groups = r; } catch (e) { /* not answering */ }
  }
  /** reload a group's messages without leaving what is on screen */
  async function reloadGroup(app, id) {
    try { const r = await app.request('group', { id }); if (Array.isArray(r)) app.state.gmsgs[id] = r; } catch (e) { /* keep */ }
  }
  function leaveViews(s) { s.compose = null; s.sheet = null; s.gsheet = null; s.attach = null; s.newGroup = null; s.viewer = null; }
  async function openThread(app, number) {
    const s = app.state, n = digits(number);
    if (!n) return;
    leaveViews(s);
    s.group = null; s.open = n; s.draft = s.drafts[n] || '';
    const t = thread(s, n);
    if (t && t.unread) { t.unread = 0; app.request('read', { number: n }).catch(() => {}); }
    if (!s.msgs[n]) {
      s.msgs[n] = null;                       // loading
      try { const r = await app.request('thread', { number: n }); s.msgs[n] = Array.isArray(r) ? r : []; }
      catch (e) { s.msgs[n] = []; app.toast(e.reason || 'Could not load the conversation'); }
    }
  }
  async function openGroup(app, id) {
    const s = app.state, gid = +id;
    if (!gid) return;
    leaveViews(s);
    s.open = null; s.group = gid; s.draft = s.drafts['g' + gid] || '';
    const g = groupOf(s, gid);
    if (g && g.unread) { g.unread = 0; app.request('groupRead', { id: gid }).catch(() => {}); }
    if (!s.gmsgs[gid]) {
      s.gmsgs[gid] = null;
      try { const r = await app.request('group', { id: gid }); s.gmsgs[gid] = Array.isArray(r) ? r : []; }
      catch (e) { s.gmsgs[gid] = []; app.toast(e.reason || 'Could not load the group'); }
    }
  }
  /** put a message on a thread (creating the thread) and move it to the top */
  function touch(s, number, msg) {
    let t = thread(s, number);
    if (!t) { t = { number, unread: 0 }; }
    t.last = { text: msg.text, time: msg.time, me: !!msg.me };
    s.threads = [t, ...s.threads.filter((x) => x !== t)];
    return t;
  }
  function touchGroup(s, id, msg) {
    const g = groupOf(s, id);
    if (!g) return null;
    g.last = { text: msg.text, time: msg.time, me: !!msg.me, from: msg.from, system: !!msg.system };
    s.groups = [g, ...s.groups.filter((x) => x !== g)];
    return g;
  }

  // ---------------------------------------------------------------- sending
  /** the open conversation: its key (drafts), its message list, and the number or the group id */
  function here(s) {
    if (s.group) return { key: 'g' + s.group, group: s.group, list: (s.gmsgs[s.group] = s.gmsgs[s.group] || []) };
    if (s.open) return { key: s.open, number: s.open, list: (s.msgs[s.open] = s.msgs[s.open] || []) };
    return null;
  }
  /** send text and/or an attachment (extra = { photo: id } | { loc: { label } }; shown = the attachment while it sends) */
  async function send(app, text, extra = null, shown = null) {
    const s = app.state, c = here(s);
    text = String(text || '').trim();
    if (!c || (!text && !extra)) return;
    const msg = { id: 'tmp' + (++tmpId), me: true, from: app.session.number, text: text || (extra && extra.photo ? 'Photo' : extra && extra.voice ? 'Voice message' : 'Location'),
      time: Date.now(), pending: true, fresh: true, att: shown || undefined };
    c.list.push(msg);
    if (c.group) touchGroup(s, c.group, msg); else touch(s, c.number, msg);
    if (!extra) { s.draft = ''; s.drafts[c.key] = ''; }
    setTimeout(() => { msg.fresh = false; }, 600);
    try {
      const r = c.group ? await app.request('groupSend', { id: c.group, text, ...(extra || {}) })
        : extra ? await app.request('sendAttach', { number: c.number, text, ...extra })
        : await app.request('send', { number: c.number, text });
      msg.pending = false;
      if (r && r.id != null) msg.id = r.id;
      if (r && r.time) msg.time = r.time;
      if (r && r.att) msg.att = r.att;
    } catch (e) { msg.pending = false; msg.failed = true; app.toast(e.reason || 'Message not sent'); }
  }
  async function sendLocation(app) {
    app.state.attach = null;
    let label = '';
    try { const h = await app.request('here'); label = (h && h.label) || ''; } catch (e) { /* the server names it */ }
    return send(app, '', { loc: { label } }, { kind: 'loc', label: label || 'Shared location' });
  }

  /** a number this phone may block: not the SIM's own, and not a lore character's (the server says which: noBlock) */
  function canBlock(app, number) {
    const n = digits(number), t = thread(app.state, n), c = app.contacts.find(n);
    return !!n && n !== digits(app.session.number) && !(t && t.noBlock) && !(c && c.noBlock);
  }
  /** the info sheet: block the conversation's number, or unblock it */
  function sheet(app) {
    const s = app.state, n = s.sheet && s.sheet.number;
    if (!n) return '';
    const blocked = app.blocks.has(n), busy = s.sheet.busy;
    const text = blocked ? 'Their texts and calls reach this SIM again. What they sent while blocked stays hidden.'
      : 'Their texts and calls stop reaching this SIM. They are not told: to them, texts send and calls ring out.';
    return K.sheet({ title: app.contacts.name(n), close: 'closeSheet', body: `<p class="ms-p">${esc(text)}</p>` +
      `<div class="ms-btns">${K.button({ label: 'Cancel', act: 'closeSheet', kind: 'gray' })}` +
      `${K.button({ label: busy ? '…' : blocked ? 'Unblock' : 'Block', act: blocked ? 'unblock' : 'block', kind: blocked ? '' : 'red', d: { number: n } })}</div>` });
  }
  async function setBlocked(app, number, on) {
    const s = app.state;
    if (!s.sheet || s.sheet.busy) return;
    s.sheet.busy = true;
    try {
      await (on ? app.blocks.add(number) : app.blocks.remove(number));
      app.toast(on ? 'Number blocked' : 'Number unblocked');
      s.sheet = null;
    } catch (e) { app.toast(e.reason || 'Could not change that'); if (s.sheet) s.sheet.busy = false; }
  }

  // ---------------------------------------------------------------- pieces
  const groupAvatar = (size) => `<div class="av ms-gav" style="width:${size}px;height:${size}px">${GROUP}</div>`;
  const tick = (on) => `<span class="ms-tick${on ? ' on' : ''}">${on ? CHECK : ''}</span>`;
  /** one message: a system line, a photo, a location or a text bubble (with the sender's name over a group's) */
  function message(app, m, group, prev) {
    if (m.system) return `<div class="ms-sys">${esc(sysText(app, m))}</div>`;
    const side = m.me ? 'me' : 'them', cls = `${m.fresh ? ' fresh' : ''}${m.failed ? ' failed' : ''}${m.pending ? ' pending' : ''}`;
    const named = group && !m.me && (!prev || prev.system || prev.me || prev.from !== m.from);
    let out = named ? `<div class="ms-from">${esc(app.contacts.name(m.from))}</div>` : '';
    const a = m.att;
    if (a && a.kind === 'photo') {
      out += `<button class="bub ${side} ms-ph${cls}"${a.id ? ` data-act="viewPhoto" data-id="${esc(a.id)}" data-hint="View"` : ''}>` +
        `${a.thumb ? `<img src="${esc(a.thumb)}" alt="">` : `<span class="ms-ph0">${PICS}</span>`}</button>`;
      if (m.text && m.text !== 'Photo') out += K.bubble({ me: !!m.me, text: m.text });
      return out;
    }
    if (a && a.kind === 'voice') return out + voiceBubble(app, m, a, side, cls);
    if (a && a.kind === 'loc') {
      return out + `<button class="bub ${side} ms-loc${cls}"${a.x != null ? ` data-act="waypoint" data-x="${esc(a.x)}" data-y="${esc(a.y)}" data-hint="Set waypoint"` : ''}>` +
        `<span class="ms-map"><i>${PIN}</i></span><span class="ms-lt"><b>${esc(a.label || 'Shared location')}</b>` +
        `<span>${m.pending ? 'Sharing…' : 'Tap to set a waypoint'}</span></span></button>`;
    }
    return out + K.bubble({ me: !!m.me, text: m.text, fresh: !!m.fresh, failed: !!m.failed });
  }
  function body(app, msgs, group, emptyText) {
    if (msgs === null || msgs === undefined) return K.empty({ title: 'Loading…' });
    if (!msgs.length) return K.empty({ title: 'New conversation', text: emptyText });
    let lastDay = '', prev = null;
    const html = msgs.map((m) => {
      const day = dayLabel(m.time), sep = day !== lastDay ? K.day(day) : '';
      if (sep) prev = null;
      lastDay = day;
      const h = sep + message(app, m, group, prev);
      prev = m;
      return h;
    }).join('');
    const l = msgs[msgs.length - 1];
    const read = l && l.me && !l.system ? `<div class="read">${l.failed ? 'Not delivered' : l.pending ? 'Sending…' : group ? 'Sent' : 'Delivered'}</div>` : '';
    return `<div class="msgs">${html}${read}</div>`;
  }
  function composer(app) {
    const r = app.state.rec;
    if (r) {
      const t = r.sending ? 'Sending…' : r.wait ? 'Starting…' : fmtS((Date.now() - r.start) / 1000);
      return `<div class="composer ms-rec"><button class="plus" data-act="recCancel" data-hint="Discard"${r.sending ? ' disabled' : ''}>${CLOSE}</button>` +
        `<div class="ms-rbar"><span class="ms-rdot${r.sending ? ' off' : ''}"></span><b>${t}</b><span>${r.sending ? '' : `Recording · ${VN_MAX - Math.floor((Date.now() - (r.start || Date.now())) / 1000)}s left`}</span></div>` +
        `<button class="ms-rsend" data-act="recSend" data-hint="Send"${r.sending || r.wait ? ' disabled' : ''}>${UP}</button></div>`;
    }
    return K.composer({ bind: 'draft', value: app.state.draft, placeholder: 'Message', send: 'send' })
      .replace('<div class="composer">', `<div class="composer"><button class="plus" data-act="attach" data-hint="Photo or location">${PLUS}</button>`)
      .replace('<button class="send', `<button class="ms-mic${String(app.state.draft || '').trim() ? ' off' : ''}" data-act="recStart" data-hint="Voice message">${MIC}</button><button class="send`);
  }
  function attachSheet(app) {
    const a = app.state.attach;
    if (!a) return '';
    if (a.stage === 'photos') {
      const grid = a.photos === null ? K.empty({ title: 'Loading…' })
        : !a.photos.length ? K.empty({ icon: PICS, title: 'No photos', text: 'Photos you take with Camera can be sent from here.' })
        : `<div class="ms-pick">${a.photos.map((p) => `<button data-act="sendPhoto" data-id="${esc(p.id)}" data-hint="Send"><img src="${esc(p.thumb)}" alt=""></button>`).join('')}</div>`;
      return K.sheet({ title: 'Send a photo', close: 'closeAttach', body: grid + `<div class="ms-btns">${K.button({ label: 'Back', act: 'attach', kind: 'gray' })}</div>` });
    }
    return K.sheet({ title: 'Send', close: 'closeAttach', body: K.list([
      K.row({ icon: PICS, label: 'Photo', sub: 'From your Gallery', act: 'pickPhoto', hint: 'Pick' }),
      K.row({ icon: PIN, label: 'My location', sub: 'Where you are standing now', act: 'sendLocation', hint: 'Share' }),
    ], { inset: 52 }) + `<div class="ms-btns">${K.button({ label: 'Cancel', act: 'closeAttach', kind: 'gray' })}</div>` });
  }
  function viewer(app) {
    const v = app.state.viewer;
    if (!v) return '';
    return `<div class="ms-view"><button class="ms-x" data-act="closeViewer" data-hint="Close">${CLOSE}</button>` +
      `<div class="ms-vimg">${v.image ? `<img src="${esc(v.image)}" alt="">` : '<span>Loading…</span>'}</div></div>`;
  }
  /** contacts to pick numbers from; q = the search, picked = numbers ticked, except = numbers not offered */
  function picker(app, q, picked, act, except = []) {
    const d = digits(q), ql = q.trim().toLowerCase(), skip = new Set(except.map(digits));
    const matches = app.contacts.sorted.filter((c) => !skip.has(digits(c.number)) && !isMe(app, c.number) &&
      (!ql || String(c.name).toLowerCase().includes(ql) || (d && digits(c.number).includes(d)))).slice(0, 40);
    const rows = matches.map((c) => {
      const on = picked.includes(digits(c.number));
      return K.row({ av: K.avatar({ name: c.name, size: 36, pic: c.picture, frame: c.pictureFrame }), label: esc(c.name), sub: esc(K.fmtNumber(c.number)),
        value: tick(on), html: true, act, d: { number: digits(c.number) }, chev: false, hint: on ? 'Remove' : 'Add' });
    });
    // picked numbers that are not contacts stay listed, so they can be taken off again
    for (const n of picked) {
      if (!app.contacts.find(n)) rows.unshift(K.row({ icon: GLYPH, label: esc(K.fmtNumber(n)), sub: 'Added', value: tick(true), html: true, act, d: { number: n }, chev: false, hint: 'Remove' }));
    }
    if (d.length >= 10 && !skip.has(d) && !isMe(app, d) && !picked.includes(d) && !matches.some((c) => digits(c.number) === d)) {
      rows.unshift(K.row({ icon: GLYPH, label: esc(K.fmtNumber(d)), sub: 'Add this number', value: tick(false), html: true, act, d: { number: d }, chev: false, hint: 'Add' }));
    }
    return rows.length ? K.list(rows, { inset: 62 }) : K.empty({ title: app.contacts.loaded ? 'No matching contacts' : 'Loading…', text: 'Type a full number to add it.' });
  }

  // ---------------------------------------------------------------- screens
  function list(app, sel) {
    const s = app.state, q = s.query.trim().toLowerCase();
    const items = [
      ...s.threads.map((t) => ({ t, time: t.last ? K.toMs(t.last.time) : 0 })),
      ...s.groups.map((g) => ({ g, time: g.last ? K.toMs(g.last.time) : 0 })),
    ].sort((a, b) => b.time - a.time);
    const rows = items.filter(({ t, g }) => {
      if (!q) return true;
      if (g) return g.name.toLowerCase().includes(q) || preview(app, g.last, true).toLowerCase().includes(q);
      return app.contacts.name(t.number).toLowerCase().includes(q) || (t.last && String(t.last.text).toLowerCase().includes(q));
    }).map(({ t, g }) => {
      if (g) {
        const last = g.last || {};
        return `<button class="thread${sel === 'g' + g.id ? ' sel' : ''}" data-act="openGroup" data-id="${esc(g.id)}" data-hint="Open">${g.unread ? '<i class="unread"></i>' : ''}` +
          `${groupAvatar(50)}<div class="t-main"><div class="t-top"><span class="t-name">${esc(g.name)}</span>` +
          `<span class="t-time">${last.time ? esc(K.fmtWhen(last.time)) : ''}</span></div><div class="t-prev">${esc(preview(app, g.last, true))}</div></div></button>`;
      }
      const name = app.contacts.name(t.number), last = t.last || {}, c = app.contacts.find(t.number);
      return `<button class="thread${sel && digits(sel) === digits(t.number) ? ' sel' : ''}" data-act="open" data-number="${esc(digits(t.number))}" data-hint="Open">${t.unread ? '<i class="unread"></i>' : ''}` +
        `${K.avatar({ name: c ? name : '', size: 50, pic: c && c.picture, frame: c && c.pictureFrame })}<div class="t-main"><div class="t-top"><span class="t-name">${esc(name)}</span>` +
        `<span class="t-time">${last.time ? esc(K.fmtWhen(last.time)) : ''}</span></div><div class="t-prev">${esc(preview(app, last, false))}</div></div></button>`;
    }).join('');
    const empty = K.empty({ icon: GLYPH, title: s.loaded ? (q ? 'No matches' : 'No messages') : 'Loading…', text: s.loaded && !q ? 'Start a conversation with someone in your contacts or by number.' : '',
      action: s.loaded && !q ? { label: 'New message', act: 'compose' } : null });
    return K.nav({ right: K.navBtn(GROUP, 'newGroup', {}, 'New group') + K.navBtn(I.compose, 'compose', {}, 'New message') }) + K.title('Messages') +
      K.search({ bind: 'query', value: s.query, placeholder: 'Search' }) + (rows ? K.scroll(rows) : empty);
  }
  function quickBar(app) {
    return app.console ? `<div class="quick">${QUICK.map((q) => `<button class="qr" data-act="quick" data-text="${esc(q)}" data-hint="Send">${esc(q)}</button>`).join('')}</div>` : '';
  }
  function chat(app, number, withBack) {
    const s = app.state, msgs = s.msgs[number], c = app.contacts.find(number), name = app.contacts.name(number);
    const hasPhone = app.modules().some((m) => m.id === 'phone');
    let b = body(app, msgs, false, `Send ${c ? first(c.name) : 'them'} a message.`);
    if (app.blocks.has(number)) b += `<div class="ms-blocked">${I.block}You blocked this number</div>`;
    const info = canBlock(app, number) ? `<button class="ch-info" data-act="info" data-number="${esc(number)}" data-hint="Info">${I.info}</button>` : '';
    const head = `<div class="chat-h${info && hasPhone ? ' two' : ''}">${withBack ? `<button class="back" data-act="closeThread" data-hint="Back">${I.back}</button>` : ''}` +
      `${K.avatar({ name: c ? name : '', size: 44, pic: c && c.picture, frame: c && c.pictureFrame })}<div class="ch-n">${esc(name)}</div>${hasPhone ? `<button class="ch-call" data-act="call" data-number="${esc(number)}" data-hint="Call">${CALL}</button>` : ''}${info}</div>`;
    return head + `<div class="scroll" data-scroll data-bottom><div>${b}</div></div>` + quickBar(app) + composer(app);
  }
  function groupChat(app, id, withBack) {
    const s = app.state, g = groupOf(s, id), msgs = s.gmsgs[id];
    if (!g) return K.empty({ title: 'That group is gone' });
    const head = `<div class="chat-h">${withBack ? `<button class="back" data-act="closeThread" data-hint="Back">${I.back}</button>` : ''}` +
      `${groupAvatar(44)}<div class="ch-n">${esc(g.name)}</div><div class="ch-sub">${g.members.length} people</div>` +
      `<button class="ch-info" data-act="groupInfo" data-id="${esc(id)}" data-hint="Group">${I.info}</button></div>`;
    return head + `<div class="scroll" data-scroll data-bottom><div>${body(app, msgs, true, 'Say hello to the group.')}</div></div>` + quickBar(app) + composer(app);
  }
  function groupSheet(app) {
    const s = app.state, gs = s.gsheet, g = gs && groupOf(s, gs.id);
    if (!g) return '';
    const owner = isMe(app, g.owner);
    if (gs.adding) {
      const n = gs.adding.picked.length;
      return K.sheet({ title: 'Add people', close: 'closeGroupSheet', body: K.search({ bind: 'addQ', value: gs.adding.q, placeholder: 'Name or number' }) +
        `<div class="ms-sheet-scroll">${picker(app, gs.adding.q, gs.adding.picked, 'toggleAdd', g.members)}</div>` +
        `<div class="ms-btns">${K.button({ label: 'Back', act: 'cancelAdd', kind: 'gray' })}${K.button({ label: gs.busy ? '…' : n ? `Add ${n}` : 'Add', act: 'confirmAdd' })}</div>` });
    }
    const members = g.members.map((n) => {
      const c = app.contacts.find(n), me = isMe(app, n);
      const right = (g.owner === n ? '<span class="ms-own">Owner</span>' : '') +
        (owner && !me ? `<button class="ms-rm${gs.remove === n ? ' sure' : ''}" data-act="removeMember" data-number="${esc(n)}" data-hint="Remove">${gs.remove === n ? 'Remove?' : 'Remove'}</button>` : '');
      return K.row({ av: K.avatar({ name: c ? c.name : '', size: 34, pic: c && c.picture, frame: c && c.pictureFrame }), label: esc(me ? 'You' : app.contacts.name(n)), sub: esc(K.fmtNumber(n)), value: right, html: true });
    });
    const rename = owner ? K.list([K.field({ label: 'Name', bind: 'groupName', value: gs.name, placeholder: 'Group name', enter: 'renameGroup' })], { inset: 14 }) : '';
    const changedName = owner && gs.name.trim() && gs.name.trim() !== g.name;
    return K.sheet({ title: g.name, close: 'closeGroupSheet', body: rename +
      `<div class="ms-sheet-scroll">${K.list(members, { header: `${g.members.length} people`, inset: 60 })}</div>` +
      `<div class="ms-btns">${changedName ? K.button({ label: 'Save name', act: 'renameGroup' }) : owner ? K.button({ label: 'Add people', act: 'startAdd', kind: 'gray' }) : ''}` +
      `${K.button({ label: gs.leave ? 'Leave for good?' : 'Leave', act: 'leaveGroup', kind: 'red' })}</div>` });
  }
  function compose(app) {
    const s = app.state, to = s.compose.to, q = to.trim().toLowerCase(), d = digits(to);
    const matches = app.contacts.sorted.filter((c) => !q || String(c.name).toLowerCase().includes(q) || (d && digits(c.number).includes(d))).slice(0, 30);
    const rows = matches.map((c) => K.row({ av: K.avatar({ name: c.name, size: 36, pic: c.picture, frame: c.pictureFrame }), label: c.name, sub: K.fmtNumber(c.number), act: 'pick', d: { number: digits(c.number) }, chev: false, hint: 'Message' }));
    if (d.length >= 7 && !matches.some((c) => digits(c.number) === d)) rows.unshift(K.row({ icon: GLYPH, label: `Message ${K.fmtNumber(d)}`, act: 'pick', d: { number: d }, chev: false, hint: 'Message' }));
    return K.nav({ back: 'Cancel', act: 'cancelCompose', title: 'New message' }) +
      K.list([K.field({ label: 'To', bind: 'to', value: to, placeholder: 'Name or number', enter: 'pickTyped' })], { inset: 14 }) +
      K.list([K.row({ icon: GROUP, label: 'New group', act: 'newGroup', hint: 'New group' })], { inset: 52 }) +
      (rows.length ? K.scroll(K.list(rows, { inset: 62 })) : K.empty({ title: app.contacts.loaded ? 'No matching contacts' : 'Loading…', text: 'Type a full number to message it.' }));
  }
  function newGroup(app) {
    const ng = app.state.newGroup;
    const ready = ng.name.trim() && ng.picked.length;
    const create = `<button class="nb ms-txt${ready ? '' : ' off'}" data-act="createGroup" data-hint="Create">${ng.busy ? '…' : 'Create'}</button>`;
    const chips = ng.picked.length ? `<div class="ms-chips">${ng.picked.map((n) => `<button class="ms-chip" data-act="toggleMember" data-number="${esc(n)}" data-hint="Remove">${esc(first(app.contacts.name(n)))}<i>${CLOSE}</i></button>`).join('')}</div>` : '';
    return K.nav({ back: 'Cancel', act: 'cancelGroup', title: 'New group', right: create }) +
      K.list([K.field({ label: 'Name', bind: 'ngName', value: ng.name, placeholder: 'Group name' })], { inset: 14 }) + chips +
      K.search({ bind: 'ngQ', value: ng.q, placeholder: 'Add people: name or number' }) +
      K.scroll(picker(app, ng.q, ng.picked, 'toggleMember'));
  }

  const fresh = () => ({ threads: [], groups: [], loaded: false, open: null, group: null, msgs: {}, gmsgs: {}, photos: {}, draft: '', drafts: {},
    compose: null, newGroup: null, query: '', sheet: null, gsheet: null, attach: null, viewer: null });

  WhipPhone.module({
    id: 'messages', name: 'Messages', version: '1.1.0', order: 20, dock: true, icon: GLYPH,
    css: `
.thread{display:flex;gap:11px;align-items:center;padding:9px 16px 9px 18px;width:100%;position:relative}
.thread+.thread::after{content:'';position:absolute;top:0;left:78px;right:0;border-top:.5px solid var(--sep)}
.thread .t-main{flex:1;min-width:0}
.thread .t-top{display:flex;justify-content:space-between;align-items:baseline;gap:8px}
.thread .t-name{font:italic 800 18px/1.1 var(--font-display);letter-spacing:.02em;text-transform:uppercase;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.thread .t-time{font:italic 800 13px/1 var(--font-display);letter-spacing:.05em;text-transform:uppercase;color:var(--text3);flex:none}
.thread .t-prev{font-size:14px;color:var(--text2);line-height:1.35;margin-top:3px;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden;height:38px}
.thread .unread{position:absolute;left:5px;top:50%;width:9px;height:9px;margin-top:-4.5px;border-radius:1px;background:var(--yellow);transform:skewX(-18deg)}
.thread.sel{background:var(--bg4,#26272b);box-shadow:none}
.thread.sel .t-time,.thread.sel .t-prev{color:var(--text2)}
.thread .unread~.t-main .t-name{color:#fff}
.thread .unread~.t-main .t-time{color:var(--yellow)}
.ms-gav{flex:none;display:grid;place-items:center;background:#2a2b2f;color:var(--text2)}
.ms-gav svg{width:54%;height:54%}
.chat-h .ch-call{position:absolute;right:14px;top:8px;width:34px;height:34px;border-radius:50%;display:grid;place-items:center;background:rgba(255,255,255,.09);color:var(--text)}
.chat-h .ch-call svg{width:18px;height:18px}
.chat-h .ch-info{position:absolute;right:14px;top:8px;width:34px;height:34px;border-radius:50%;display:grid;place-items:center;background:rgba(255,255,255,.09);color:var(--text)}
.chat-h .ch-info svg{width:19px;height:19px}
.chat-h.two .ch-call{right:56px}
.chat-h .ch-sub{font:italic 800 11.5px/1 var(--font-display);letter-spacing:.06em;text-transform:uppercase;color:var(--text3);margin-top:1px}
.ms-blocked{display:flex;align-items:center;justify-content:center;gap:6px;font-size:12.5px;color:var(--text2);padding:2px 16px 12px}
.ms-blocked svg{width:14px;height:14px}
.ms-p{font-size:14.5px;color:var(--text2);line-height:1.4;margin:0 2px 16px}
.ms-btns{display:flex;gap:10px;margin-top:12px}
.ms-btns .btn{flex:1}
.m-messages .split>.main .chat-h{padding-top:6px}
.m-messages .msgs .read{margin-top:2px}
.msgs .ms-sys{align-self:center;font:italic 800 12px/1.3 var(--font-display);letter-spacing:.06em;text-transform:uppercase;color:var(--text3);margin:8px 18px;text-align:center}
.msgs .ms-from{font:italic 800 12px/1 var(--font-display);letter-spacing:.05em;text-transform:uppercase;color:var(--text3);margin:8px 0 3px 12px}
.msgs .bub.pending{opacity:.6}
/* voice notes (Dec 1) */
.composer .ms-mic{width:28px;height:28px;border-radius:50%;display:grid;place-items:center;flex:none;color:var(--text2);transition:transform .2s,opacity .2s}
.composer .ms-mic svg{width:19px;height:19px}
.composer .ms-mic:hover{color:var(--text)}
.composer .ms-mic.off{display:none}
.composer.ms-rec .ms-rbar{flex:1;display:flex;align-items:center;gap:9px;min-height:36px;padding:0 13px;border-radius:19px;background:#1a1b1d}
.ms-rbar b{font:600 15px/1 var(--font-ui);font-variant-numeric:tabular-nums;color:var(--text)}
.ms-rbar span:last-child{font:400 12.5px/1 var(--font-ui);color:var(--text3)}
.ms-rdot{width:9px;height:9px;border-radius:50%;background:var(--red,#d33a30);animation:msblink 1s infinite}
.ms-rdot.off{animation:none;opacity:.3}
@keyframes msblink{50%{opacity:.25}}
.composer .ms-rsend{width:34px;height:34px;border-radius:50%;background:var(--accent,#f4f1ea);color:var(--on-accent,#111113);display:grid;place-items:center;flex:none}
.composer .ms-rsend svg{width:17px;height:17px}
.composer .ms-rsend[disabled],.composer.ms-rec .plus[disabled]{opacity:.4}
.msgs .bub.ms-vn{display:flex!important;align-items:center;gap:10px;width:230px;max-width:78%;padding:9px 13px 9px 9px!important;text-align:left}
.ms-vn .ms-vplay{width:32px;height:32px;border-radius:50%;display:grid;place-items:center;flex:none;background:rgba(255,255,255,.14)}
.ms-vn.me .ms-vplay{background:rgba(0,0,0,.12)}
.ms-vn .ms-vplay svg{width:15px;height:15px}
.ms-vn .ms-wave{flex:1;display:flex;align-items:center;gap:2px;height:26px}
.ms-vn .ms-wave i{flex:1;border-radius:2px;background:currentColor;opacity:.32}
.ms-vn .ms-wave i.on{opacity:1}
.ms-vn em{font:600 12.5px/1 var(--font-ui);font-style:normal;font-variant-numeric:tabular-nums;opacity:.75;min-width:30px;text-align:right}
.ms-vspin{width:14px;height:14px;border-radius:50%;border:2px solid currentColor;border-right-color:transparent;animation:msspin .8s linear infinite}
@keyframes msspin{to{transform:rotate(360deg)}}
/* (Nov 30: "can you make this nicer") a photo is just the photo, rounded; a location is a dark card for either side, a
   small drawn street map across its top with the pin, the place under it */
.msgs .bub.ms-ph{padding:0!important;background:none!important;overflow:hidden;max-width:64%;line-height:0;border-radius:16px;box-shadow:0 0 0 1px rgba(255,255,255,.07)}
.bub.ms-ph img{width:100%;max-height:240px;object-fit:cover;border-radius:16px;display:block}
.bub.ms-ph .ms-ph0{display:grid;place-items:center;width:160px;height:120px;background:#1c1d20;border-radius:16px}
.bub.ms-ph .ms-ph0 svg{width:30px;height:30px;opacity:.6}
.msgs .bub.ms-loc{display:flex!important;flex-direction:column!important;align-items:stretch;padding:0!important;overflow:hidden;width:236px;max-width:78%;text-align:left;
  background:#1c1d20!important;color:var(--text)!important;border-radius:16px;box-shadow:0 0 0 1px rgba(255,255,255,.07)}
.ms-loc .ms-map{display:block;position:relative;width:100%;height:118px;flex:none;
  background:
    linear-gradient(31deg,transparent 47%,#2c2f35 47%,#2c2f35 51.5%,transparent 51.5%),
    linear-gradient(-58deg,transparent 60%,#272a30 60%,#272a30 63%,transparent 63%),
    linear-gradient(90deg,transparent 22%,#23262b 22%,#23262b 24%,transparent 24%,transparent 71%,#23262b 71%,#23262b 73%,transparent 73%),
    linear-gradient(0deg,transparent 30%,#23262b 30%,#23262b 33%,transparent 33%),
    radial-gradient(ellipse 34% 26% at 82% 22%,#1c2b22 0 98%,transparent 100%),
    radial-gradient(ellipse 40% 30% at 6% 98%,#152332 0 98%,transparent 100%),
    #17191c}
.ms-loc .ms-map::after{content:'';position:absolute;left:50%;top:58%;width:22px;height:9px;margin-left:-11px;border-radius:50%;background:rgba(189,41,46,.28);box-shadow:0 0 0 4px rgba(189,41,46,.12)}
.ms-loc .ms-map i{position:absolute;z-index:1;left:50%;top:58%;width:32px;height:32px;margin:-30px 0 0 -16px;color:#e0353b;filter:drop-shadow(0 3px 4px rgba(0,0,0,.6))}
.ms-loc .ms-map svg{width:100%;height:100%}
.ms-loc .ms-lt{display:flex;flex-direction:column;gap:4px;padding:10px 13px 12px}
.ms-loc .ms-lt b{font:italic 800 16px/1.12 var(--font-display);text-transform:uppercase;letter-spacing:.02em;color:var(--text)}
.ms-loc .ms-lt span{font:italic 800 11.5px/1 var(--font-display);letter-spacing:.07em;text-transform:uppercase;color:var(--text3)}
.ms-pick{display:grid;grid-template-columns:repeat(3,1fr);gap:2px;max-height:300px;overflow:auto;border-radius:10px}
.ms-pick button{aspect-ratio:1;overflow:hidden;background:rgba(255,255,255,.05)}
.ms-pick img{width:100%;height:100%;object-fit:cover;display:block}
.ms-view{position:absolute;inset:0;z-index:30;background:rgba(0,0,0,.94);display:flex;flex-direction:column;padding:calc(var(--safe-top,40px) + 4px) 12px calc(var(--safe-bottom,24px) + 8px)}
.ms-view .ms-x{align-self:flex-end;width:36px;height:36px;border-radius:50%;display:grid;place-items:center;background:rgba(255,255,255,.1);color:#fff;flex:none}
.ms-view .ms-x svg{width:16px;height:16px}
.ms-vimg{flex:1;min-height:0;display:grid;place-items:center;color:rgba(255,255,255,.5);padding-top:10px}
.ms-vimg img{max-width:100%;max-height:100%;object-fit:contain;border-radius:12px}
.ms-tick{width:24px;height:24px;border-radius:50%;border:1.5px solid var(--text3);display:grid;place-items:center}
.ms-tick.on{background:var(--ink-red,#bd292e);border-color:var(--ink-red,#bd292e);color:#fff}
.ms-tick svg{width:14px;height:14px}
.ms-chips{display:flex;flex-wrap:wrap;gap:6px;padding:2px 16px 8px}
.ms-chip{display:flex;align-items:center;gap:6px;padding:6px 8px 5px 10px;border-radius:5px;background:#26272b;font:italic 800 13px/1 var(--font-display);letter-spacing:.04em;text-transform:uppercase}
.ms-chip i{display:block;width:12px;height:12px;opacity:.6}
.ms-chip svg{width:100%;height:100%}
.nav .nb.ms-txt{width:auto;padding:0 14px;border-radius:8px;background:#f4f1ea;color:#111113;font:italic 800 15px/1 var(--font-display);letter-spacing:.05em;text-transform:uppercase}
.nav .nb.ms-txt.off{opacity:.35}
.ms-sheet-scroll{max-height:260px;overflow:auto;margin:0 -4px}
.ms-own{font:italic 800 11.5px/1 var(--font-display);letter-spacing:.06em;text-transform:uppercase;color:var(--yellow);margin-right:6px}
.ms-rm{font:italic 800 12px/1 var(--font-display);letter-spacing:.06em;text-transform:uppercase;color:#ff6b61;padding:7px 9px 6px;border-radius:5px;background:rgba(211,58,48,.16)}
.ms-rm.sure{background:var(--red);color:#fff}
`,
    state: fresh,

    // A new character or SIM: everything of the last one goes, as Bank and Business do (audit 16, CLI-1: its
    // conversations showed until the read landed, and its drafts filled in for the same number under the new SIM).
    session(app) {
      Object.assign(app.state, fresh());
      loadThreads(app);
    },
    open(app, args = {}) {
      const s = app.state;
      if (!s.loaded) loadThreads(app);
      app.contacts.load();
      if (args.number) openThread(app, args.number);
      else if (args.group) openGroup(app, args.group);
      else if (args.compose) s.compose = { to: '' };
    },
    // put away or another app: a recording is thrown away, a voice message stops
    presence(app, p) { if (!p.visible || p.app !== 'messages') { if (app.state.rec) finishRec(app, false); if (player) stopVoice(app); } },
    route: (app) => { const s = app.state; return s.newGroup ? 'newGroup' : s.compose ? 'compose' : s.group ? 'group' : s.open ? 'chat' : 'list'; },
    back(app) {
      const s = app.state;
      if (s.viewer) { s.viewer = null; return true; }
      if (s.attach) { s.attach = null; return true; }
      if (s.gsheet) { if (s.gsheet.adding) s.gsheet.adding = null; else s.gsheet = null; return true; }
      if (s.sheet) { s.sheet = null; return true; }
      if (s.newGroup) { s.newGroup = null; return true; }
      if (s.compose) { s.compose = null; return true; }
      if (s.open || s.group) { s.open = null; s.group = null; return true; }
      return false;
    },
    x(app) {
      const s = app.state;
      if ((s.open || s.group) && !s.compose && !s.newGroup) return { label: 'Quick reply', run: () => send(app, QUICK[0]) };
      if (!s.compose && !s.newGroup) return { label: 'New message', run: () => { s.compose = { to: '' }; } };
      return null;
    },
    badge: (app) => unread(app.state),
    info(app) {
      const s = app.state, n = unread(s);
      if (!n) return 'No new messages';
      const names = [...s.threads.filter((t) => t.unread).map((t) => first(app.contacts.name(t.number))), ...s.groups.filter((g) => g.unread).map((g) => g.name)];
      return `${n} unread from ${names.slice(0, 3).join(', ')}`;
    },

    render(app, v) {
      const s = app.state;
      if (s.newGroup) return K.screen('newgroup', newGroup(app), { slide: true });
      if (s.compose) return K.screen('compose', compose(app), { slide: true });
      const inChat = !!(s.open || s.group);
      const over = (s.open && s.sheet && s.sheet.number === s.open ? sheet(app) : '') + (s.group ? groupSheet(app) : '') +
        (inChat ? attachSheet(app) + viewer(app) : '');
      const sel = s.group ? 'g' + s.group : s.open;
      if (v.size === 'tablet') {
        // all displays render at once, so never auto-open: that would open a chat on the phone too
        const main = s.group ? groupChat(app, s.group, false) : s.open ? chat(app, s.open, false)
          : K.empty({ icon: GLYPH, title: s.threads.length || s.groups.length ? 'Pick a conversation' : 'No messages yet', action: { label: 'New message', act: 'compose' } });
        return K.screen('split', K.split(list(app, sel), main, sel ? 'c' + sel : 'none') + over);
      }
      if (s.group) return K.screen('g-' + s.group, groupChat(app, s.group, true) + over, { slide: true });
      if (s.open) return K.screen('c-' + s.open, chat(app, s.open, true) + over, { slide: true });
      return K.screen('list', list(app, null));
    },

    actions: {
      open(app, d) { return openThread(app, d.number); },
      openGroup(app, d) { return openGroup(app, d.id); },
      closeThread(app) { const s = app.state; if (s.rec) finishRec(app, false); stopVoice(app); s.open = null; s.group = null; leaveViews(s); },
      compose(app) { app.state.newGroup = null; app.state.compose = { to: '' }; },
      cancelCompose(app) { app.state.compose = null; },
      pick(app, d) { return openThread(app, d.number); },
      pickTyped(app) {
        const s = app.state, to = s.compose ? s.compose.to : '', d = digits(to);
        const c = app.contacts.sorted.find((x) => String(x.name).toLowerCase() === to.trim().toLowerCase());
        if (c) return openThread(app, c.number);
        if (d.length >= 7) return openThread(app, d);
        app.toast('Pick a contact or type a full number');
      },
      send(app) { return send(app, app.state.draft); },
      quick(app, d) { return send(app, d.text); },
      call(app, d) { app.open('phone', { number: d.number, call: true }); },
      info(app, d) { if (canBlock(app, d.number)) app.state.sheet = { number: digits(d.number), busy: false }; },
      closeSheet(app) { app.state.sheet = null; },
      block(app, d) { return setBlocked(app, d.number, true); },
      unblock(app, d) { return setBlocked(app, d.number, false); },

      // ---- attachments
      attach(app) { app.state.attach = { stage: 'menu' }; },
      closeAttach(app) { app.state.attach = null; },
      async pickPhoto(app) {
        const s = app.state;
        s.attach = { stage: 'photos', photos: null };
        try { const r = await app.request('photos'); if (s.attach) s.attach.photos = Array.isArray(r) ? r : []; }
        catch (e) { if (s.attach) s.attach.photos = []; app.toast(e.reason || 'The gallery is not answering'); }
      },
      sendPhoto(app, d) {
        const s = app.state, p = s.attach && s.attach.photos && s.attach.photos.find((x) => String(x.id) === String(d.id));
        s.attach = null;
        return send(app, '', { photo: +d.id }, { kind: 'photo', thumb: p && p.thumb });
      },
      sendLocation(app) { return sendLocation(app); },
      recStart(app) { return startRec(app); },
      recSend(app) { finishRec(app, true); },
      recCancel(app) { if (app.state.rec && app.state.rec.wait) { app.state.rec = null; return; } finishRec(app, false); },
      playVoice(app, d) { return playVoice(app, +d.id); },
      async viewPhoto(app, d) {
        const s = app.state, id = +d.id;
        if (!id) return;
        s.viewer = { id, image: s.photos[id] || null };
        if (s.viewer.image) return;
        try {
          const r = await app.request('photo', { id });
          s.photos[id] = r.image;
          if (s.viewer && s.viewer.id === id) s.viewer.image = r.image;
        } catch (e) { s.viewer = null; app.toast(e.reason || 'That photo could not be opened'); }
      },
      closeViewer(app) { app.state.viewer = null; },
      async waypoint(app, d) {
        try { await app.request('waypoint', { x: +d.x, y: +d.y }); app.toast('Waypoint set'); }
        catch (e) { app.toast(e.reason || 'No waypoint'); }
      },

      // ---- groups
      newGroup(app) { const s = app.state; s.compose = null; s.newGroup = { name: '', q: '', picked: [], busy: false }; app.contacts.load(); },
      cancelGroup(app) { app.state.newGroup = null; },
      toggleMember(app, d) {
        const ng = app.state.newGroup, n = digits(d.number);
        if (!ng || !n) return;
        ng.picked = ng.picked.includes(n) ? ng.picked.filter((x) => x !== n) : [...ng.picked, n];
        if (digits(ng.q) === n) ng.q = '';
      },
      async createGroup(app) {
        const s = app.state, ng = s.newGroup;
        if (!ng || ng.busy) return;
        if (!ng.name.trim()) return app.toast('Give the group a name');
        if (!ng.picked.length) return app.toast('Add at least one person');
        ng.busy = true;
        try {
          const g = await app.request('groupCreate', { name: ng.name.trim(), members: ng.picked });
          s.groups = [g, ...s.groups.filter((x) => x.id !== g.id)];
          s.newGroup = null;
          return openGroup(app, g.id);
        } catch (e) { ng.busy = false; app.toast(e.reason || 'The group could not be made'); }
      },
      groupInfo(app, d) { const g = groupOf(app.state, d.id); if (g) app.state.gsheet = { id: g.id, name: g.name, busy: false, leave: false, remove: null, adding: null }; },
      closeGroupSheet(app) { app.state.gsheet = null; },
      async renameGroup(app) {
        const s = app.state, gs = s.gsheet, g = gs && groupOf(s, gs.id);
        if (!g || gs.busy || !gs.name.trim() || gs.name.trim() === g.name) return;
        gs.busy = true;
        try { await app.request('groupEdit', { id: g.id, name: gs.name.trim() }); g.name = gs.name.trim(); app.toast('Group renamed'); reloadGroup(app, g.id); }
        catch (e) { app.toast(e.reason || 'Could not rename it'); }
        if (s.gsheet) s.gsheet.busy = false;
      },
      startAdd(app) { const gs = app.state.gsheet; if (gs) gs.adding = { q: '', picked: [] }; },
      cancelAdd(app) { const gs = app.state.gsheet; if (gs) gs.adding = null; },
      toggleAdd(app, d) {
        const a = app.state.gsheet && app.state.gsheet.adding, n = digits(d.number);
        if (!a || !n) return;
        a.picked = a.picked.includes(n) ? a.picked.filter((x) => x !== n) : [...a.picked, n];
        if (digits(a.q) === n) a.q = '';
      },
      async confirmAdd(app) {
        const s = app.state, gs = s.gsheet, g = gs && groupOf(s, gs.id);
        if (!g || gs.busy || !gs.adding || !gs.adding.picked.length) return;
        gs.busy = true;
        try {
          await app.request('groupEdit', { id: g.id, add: gs.adding.picked });
          g.members = [...g.members, ...gs.adding.picked.filter((n) => !g.members.includes(n))];
          gs.adding = null;
          reloadGroup(app, g.id);
        } catch (e) { app.toast(e.reason || 'Could not add them'); }
        if (s.gsheet) s.gsheet.busy = false;
      },
      async removeMember(app, d) {
        const s = app.state, gs = s.gsheet, g = gs && groupOf(s, gs.id), n = digits(d.number);
        if (!g || gs.busy) return;
        if (gs.remove !== n) { gs.remove = n; return; }
        gs.busy = true;
        try {
          await app.request('groupEdit', { id: g.id, remove: n });
          g.members = g.members.filter((x) => x !== n);
          gs.remove = null;
          reloadGroup(app, g.id);
        } catch (e) { app.toast(e.reason || 'Could not remove them'); }
        if (s.gsheet) s.gsheet.busy = false;
      },
      async leaveGroup(app) {
        const s = app.state, gs = s.gsheet;
        if (!gs || gs.busy) return;
        if (!gs.leave) { gs.leave = true; return; }
        gs.busy = true;
        try {
          await app.request('groupLeave', { id: gs.id });
          s.groups = s.groups.filter((g) => g.id !== gs.id);
          delete s.gmsgs[gs.id];
          s.gsheet = null; s.group = null;
          app.toast('You left the group');
        } catch (e) { app.toast(e.reason || 'Could not leave'); if (s.gsheet) s.gsheet.busy = false; }
      },
    },
    bind: {
      draft(app, v) {
        const s = app.state, key = s.group ? 'g' + s.group : s.open;
        s.draft = v.slice(0, 500);
        if (key) s.drafts[key] = s.draft;
      },
      query(app, v) { app.state.query = v; },
      to(app, v) { if (app.state.compose) app.state.compose.to = v.slice(0, 40); },
      ngName(app, v) { if (app.state.newGroup) app.state.newGroup.name = v.slice(0, 40); },
      ngQ(app, v) { if (app.state.newGroup) app.state.newGroup.q = v.slice(0, 40); },
      groupName(app, v) { if (app.state.gsheet) app.state.gsheet.name = v.slice(0, 40); },
      addQ(app, v) { const gs = app.state.gsheet; if (gs && gs.adding) gs.adding.q = v.slice(0, 40); },
    },
    on: {
      /** { id, number, text, time, att } a text arrived */
      incoming(app, d = {}) {
        const s = app.state, n = digits(d.number);
        if (!n || d.text == null) return;
        const msg = { id: d.id, me: false, text: String(d.text), time: d.time || Date.now(), fresh: true, att: d.att || undefined };
        if (Array.isArray(s.msgs[n])) s.msgs[n].push(msg);
        setTimeout(() => { msg.fresh = false; }, 600);
        const t = touch(s, n, msg);
        const viewing = app.active && app.visible && s.open === n && !s.compose && !s.newGroup;
        if (viewing) app.request('read', { number: n }).catch(() => {});
        else { t.unread = (+t.unread || 0) + 1; app.notify({ title: app.contacts.name(n), text: msg.text, kind: 'chat', args: { number: n } }); }
      },
      /** { group, message } a group message arrived */
      group(app, d = {}) {
        const s = app.state, gid = +d.group, m = d.message;
        if (!gid || !m) return;
        if (!groupOf(s, gid)) { loadGroups(app); return; }
        const msg = { ...m, me: false, fresh: true };
        if (Array.isArray(s.gmsgs[gid])) s.gmsgs[gid].push(msg);
        setTimeout(() => { msg.fresh = false; }, 600);
        const g = touchGroup(s, gid, msg);
        if (m.system) loadGroups(app);              // a rename or a member change: the list's names and people
        const viewing = app.active && app.visible && s.group === gid && !s.compose && !s.newGroup;
        if (viewing) app.request('groupRead', { id: gid }).catch(() => {});
        else if (g && !m.system) {
          g.unread = (+g.unread || 0) + 1;
          app.notify({ title: g.name, text: `${first(app.contacts.name(m.from))}: ${m.text}`, kind: 'chat', args: { group: gid } });
        }
      },
      /** { group, gone } a group changed (gone: this SIM was taken out of it) */
      groupChanged(app, d = {}) {
        const s = app.state, gid = +d.group;
        if (d.gone) {
          s.groups = s.groups.filter((g) => g.id !== gid);
          delete s.gmsgs[gid];
          if (s.group === gid) { s.group = null; s.gsheet = null; app.toast('You were taken out of the group'); }
          return;
        }
        loadGroups(app);
      },
      /** the framework replaced the thread list */
      threads(app, d) { if (Array.isArray(d)) { app.state.threads = d; app.state.loaded = true; } },
      /** { number, messages } the framework replaced one conversation */
      thread(app, d = {}) { if (d.number && Array.isArray(d.messages)) app.state.msgs[digits(d.number)] = d.messages; },
    },
  });
})();
