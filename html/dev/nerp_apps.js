// Browser preview only: the phone apps other NERP resources register on whip_phone (client RegisterModule calls), with
// mock answers for their requests, so every app on the server can be seen side by side in preview.html. Never loaded in
// game. The preview is served from the resources root (/[whip]/whip_phone/html/preview.html), so each script path climbs
// to that root and down into the owning resource. Handlers are keyed '<ns>:<action>' like dev/mock.js's own.
const S = () => Math.floor(Date.now() / 1000);
const ROOT = '../../../';
const at = (path) => ROOT + path.replace(/\[/g, '%5B').replace(/\]/g, '%5D');
const CHODE = '[scripts]/[_custom]/nerp_chode_phone/';
const PWP = '[scripts]/[creators]/[pure]/pure-whip-police/';
const PWP_NS = 'pure-whip-police';   // PWP.RES = GetCurrentResourceName()

/** module defs as client/main.lua would send them in 'init' (ns as each resource's RegisterModule gives it) */
export const NERP_APPS = [
  // nerp_chode_phone/client/main.lua: four apps, all ns 'nerp_chode'
  { id: 'chode', script: at(CHODE + 'html/chode.js'), ns: 'nerp_chode', external: true },
  { id: 'camera', script: at(CHODE + 'html/camera_app.js'), ns: 'nerp_chode', external: true },
  { id: 'photos', script: at(CHODE + 'html/photos_app.js'), ns: 'nerp_chode', external: true },
  { id: 'flashlight', script: at(CHODE + 'html/flashlight_app.js'), ns: 'nerp_chode', external: true },
  // nerp_velocity/client/main.lua: ns defaults to the resource name
  { id: 'velocity', script: at('[scripts]/[_custom]/nerp_velocity/html/velocity.js'), ns: 'nerp_velocity', external: true },
  // nerp_rideme/client.lua
  { id: 'rideme', script: at('[scripts]/[_custom]/nerp_rideme/html/rideme.js'), ns: 'nerp_rideme', external: true },
  // pure-whip-police client/mdt.lua (police only: the preview's player is an officer) and client/tow.lua (tow job)
  { id: 'pwpmdt', script: at(PWP + 'html/mdt/module.js'), ns: PWP_NS + ':mdt', external: true },
  { id: 'pwpticket', script: at(PWP + 'html/mdt/ticket.js'), ns: PWP_NS + ':ticket', external: true },
  { id: 'pwptow', script: at(PWP + 'html/mdt/tow.js'), ns: PWP_NS + ':tow', external: true },
];

// Shim: the MDT's live map loads https://cfx-nui-<res>/<path> in game; its own dev hook (window.PWPDevNui) points those
// at the resources here instead, so the 3D map works in the browser too.
const NUI = { whip_media_map: '[assets]/[media]/whip_media_map/', whip_core: '[whip]/whip_core/' };
if (typeof window !== 'undefined' && !window.PWPDevNui) {
  window.PWPDevNui = (res, path) => new URL(at((NUI[res] || res + '/') + path), new URL('./', location.href)).href;
}

// sample pictures and a clip on https hosts with plain paths (kit.picUrl and the apps refuse anything else)
const pic = (id, w = 600, h = 600) => `https://picsum.photos/id/${id}/${w}/${h}`;
const CLIP = 'https://interactive-examples.mdn.mozilla.net/media/cc0-videos/flower.mp4';

export function nerpHandlers({ push }) {
  const t0 = S();
  let nextId = 5000;

  // ------------------------------------------------------------------ nerp_chode (Chode, Camera, Photos, Flashlight)
  const people = {
    7: { charId: 7, handle: 'alexc', name: 'Alex Carter', bio: 'Sultan RS owner. Car meets every Friday #delperro', avatar: pic(64, 200, 200) },
    9: { charId: 9, handle: 'sofia.r', name: 'Sofia Reyes', bio: 'Photographer. Golden hour or nothing.', avatar: pic(65, 200, 200) },
    12: { charId: 12, handle: 'marcuslee', name: 'Marcus Lee', bio: '', avatar: null },
    15: { charId: 15, handle: 'jules_p', name: 'Jules Park', bio: 'LS Customs. DM for tunes', avatar: pic(91, 200, 200) },
    21: { charId: 21, handle: 'dante', name: 'Dante Rivera', bio: 'Vinewood nights', avatar: pic(177, 200, 200) },
  };
  const following = new Set([9, 15]);
  const followers = { 7: 3, 9: 128, 12: 14, 15: 56, 21: 9 };
  const gallery = [
    { id: 41, url: pic(1011), kind: 'image', favorite: 1, created: t0 - 600 },
    { id: 40, url: CLIP, kind: 'video', favorite: 0, created: t0 - 4000 },
    { id: 39, url: pic(1015), kind: 'image', favorite: 0, created: t0 - 9000 },
    { id: 38, url: pic(1018), kind: 'image', favorite: 0, created: t0 - 90000 },
    { id: 37, url: pic(1025), kind: 'image', favorite: 1, created: t0 - 95000 },
    { id: 36, url: pic(1039), kind: 'image', favorite: 0, created: t0 - 260000 },
    { id: 35, url: pic(1043), kind: 'image', favorite: 0, created: t0 - 300000 },
  ];
  const post = (id, charId, caption, mins, extra = {}) => ({ id, charId, caption, mediaUrl: null, mediaKind: null, repostOf: null,
    created: t0 - mins * 60, ...people[charId], likes: 0, comments: 0, reposts: 0, liked: false, reposted: false, ...extra });
  const posts = [
    post(108, 9, 'Golden hour over Del Perro. No filter needed 🌅 #delperro', 12, { mediaUrl: pic(1016), mediaKind: 'image', likes: 41, comments: 3, reposts: 2, liked: true }),
    post(107, 15, 'Turbo kit day at LS Customs. Who is next? @alexc', 45, { mediaUrl: pic(111), mediaKind: 'image', likes: 18, comments: 1 }),
    post(106, 21, 'Anyone know who keeps parking a Banshee across two spots on Alta St', 95, { likes: 7, comments: 2 }),
    post(105, 7, 'Car meet is ON tonight, Del Perro Pier, 9pm. Bring something loud 🚗', 180, { likes: 22, comments: 4, reposts: 5 }),
    post(104, 12, '', 240, { repostOf: 108 }),
    post(103, 9, 'Quick clip from the Vinewood sign hike', 600, { mediaUrl: CLIP, mediaKind: 'video', likes: 63, comments: 0 }),
    post(102, 15, 'Hiring an apprentice mechanic. Must love grease.', 1500, { likes: 5 }),
  ];
  const byId = (id) => posts.find((p) => p.id === +id);
  const withOrig = (p) => (p.repostOf ? { ...p, orig: byId(p.repostOf) || false } : p);
  const comments = {
    108: [{ id: 1, parentId: null, charId: 15, text: 'This is unreal', created: t0 - 500, ...people[15] },
      { id: 2, parentId: 1, charId: 9, text: '@jules_p thank you!!', created: t0 - 400, ...people[9] },
      { id: 3, parentId: null, charId: 21, text: 'Where exactly was this?', created: t0 - 200, ...people[21] }],
    105: [{ id: 4, parentId: null, charId: 9, text: 'Bringing the camera 📸', created: t0 - 9000, ...people[9] }],
  };
  const lives = [
    { id: 9, handle: 'sofia.r', name: 'Sofia Reyes', avatar: people[9].avatar, title: 'Sunset shoot at the pier', viewers: 24 },
    { id: 21, handle: 'dante', name: 'Dante Rivera', avatar: people[21].avatar, title: 'Late night cruise', viewers: 6 },
  ];
  let torch = false, liveTimer = null;
  const liveFrame = (title) => {
    try {
      const c = document.createElement('canvas'); c.width = 360; c.height = 640;
      const g = c.getContext('2d'), gr = g.createLinearGradient(0, 0, 0, 640);
      gr.addColorStop(0, '#ff9f0a'); gr.addColorStop(0.55, '#ff375f'); gr.addColorStop(1, '#1b1030');
      g.fillStyle = gr; g.fillRect(0, 0, 360, 640);
      g.fillStyle = 'rgba(255,255,255,.85)'; g.font = '600 22px system-ui'; g.textAlign = 'center'; g.fillText(title, 180, 330);
      return c.toDataURL('image/jpeg', 0.8);
    } catch (e) { return ''; }
  };
  const chodeMine = (handle) => Object.values(people).find((p) => p.handle === handle);
  const chode = {
    profile: () => ({ me: people[7], mod: false, suggestName: 'Alex Carter', live: true, caption: 280, comment: 200, bio: 120 }),
    'profile:save': ({ handle, bio, avatarMedia }) => {
      const h = String(handle || '').toLowerCase();
      if (!/^[a-z0-9_]{3,20}$/.test(h)) throw new Error('Handles are 3-20 letters, numbers or _');
      const m = avatarMedia != null ? gallery.find((x) => x.id === +avatarMedia) : null;
      if (avatarMedia != null && (!m || m.kind !== 'image')) throw new Error('Pick a photo from your gallery');
      Object.assign(people[7], { handle: h, bio: String(bio || '').slice(0, 120) }, m ? { avatar: m.url } : {});
      return { me: people[7] };
    },
    feed: ({ tab, before }) => posts.filter((p) => (tab !== 'following' || p.charId === 7 || following.has(p.charId)) && (!before || p.id < before)).map(withOrig),
    post: ({ id }) => { const p = byId(id); return p ? withOrig(p) : { gone: true }; },
    comments: ({ id }) => comments[id] || [],
    user: ({ handle }) => {
      const u = chodeMine(String(handle || '').toLowerCase());
      if (!u) return { gone: true };
      return { ...u, followers: followers[u.charId] || 0, following: u.charId === 7 ? following.size : 4, isFollowing: following.has(u.charId), isMe: u.charId === 7,
        posts: posts.filter((p) => p.charId === u.charId).map(withOrig) };
    },
    search: ({ q }) => { const s = String(q || '').toLowerCase(); return Object.values(people).filter((p) => p.charId !== 7 && (!s || p.handle.includes(s) || p.name.toLowerCase().includes(s))).map(({ handle, name, avatar }) => ({ handle, name, avatar })); },
    like: ({ id }) => { const p = byId(id); if (!p) throw new Error('That post is gone'); p.liked = !p.liked; p.likes += p.liked ? 1 : -1; return { liked: p.liked, likes: p.likes }; },
    follow: ({ handle }) => { const u = chodeMine(handle); if (!u || u.charId === 7) throw new Error('Nobody to follow'); const on = !following.has(u.charId); if (on) following.add(u.charId); else following.delete(u.charId); return { following: on }; },
    'post:create': ({ caption, mediaId, repostOf }) => {
      const m = mediaId != null ? gallery.find((x) => x.id === +mediaId) : null;
      if (!String(caption || '').trim() && !m && !repostOf) throw new Error('Write something or add a photo');
      const p = post(++nextId, 7, String(caption || '').slice(0, 280), 0, { mediaUrl: m ? m.url : null, mediaKind: m ? m.kind : null, repostOf: repostOf ? +repostOf : null });
      posts.unshift(p);
      return { id: p.id };
    },
    'post:delete': ({ id }) => { const i = posts.findIndex((p) => p.id === +id); if (i >= 0) posts.splice(i, 1); return { ok: true }; },
    'comment:add': ({ postId, parentId, text }) => {
      if (!String(text || '').trim()) throw new Error('Write something first');
      const c = { id: ++nextId, parentId: parentId || null, charId: 7, text: String(text).slice(0, 200), created: S(), handle: people[7].handle, name: people[7].name, avatar: people[7].avatar };
      (comments[postId] = comments[postId] || []).push(c);
      const p = byId(postId); if (p) p.comments += 1;
      return c;
    },
    'comment:delete': () => ({ ok: true }),
    'live:list': () => lives,
    'live:start': () => { throw new Error('Going live opens the camera in game'); },
    'live:join': ({ id }) => {
      const l = lives.find((x) => x.id === +id);
      if (!l) throw new Error('That live has ended');
      clearInterval(liveTimer);
      const lines = ['first!!', 'the colours 😍', 'where is this?', 'turn around', '❤️❤️'];
      let n = 0;
      liveTimer = setInterval(() => {
        push('chode', n % 2 ? 'liveHeart' : 'liveComment', { id: l.id, handle: pick(Object.values(people)).handle, text: lines[n % lines.length] });
        if (++n > 12) clearInterval(liveTimer);
      }, 2200);
      return { ...l, hearts: 112, comments: [{ handle: 'jules_p', text: 'yooo' }, { handle: 'marcuslee', text: 'what camera is this' }], frame: liveFrame(l.title) };
    },
    'live:leave': () => { clearInterval(liveTimer); return { ok: true }; },
    'live:comment': ({ text }) => { push('chode', 'liveComment', { id: lives[0].id, handle: people[7].handle, text }); return { ok: true }; },
    'live:heart': () => ({ ok: true }),
    gallery: () => gallery,
    'gallery:favorite': ({ id }) => { const m = gallery.find((x) => x.id === +id); if (!m) throw new Error('Not found'); m.favorite = m.favorite ? 0 : 1; return { favorite: m.favorite }; },
    'gallery:delete': ({ id }) => { const i = gallery.findIndex((x) => x.id === +id); if (i >= 0) gallery.splice(i, 1); return { ok: true }; },
    // the camera is an in-game viewfinder (client/main.lua + html/camera/): nothing to show in the browser
    'cam:open': () => ({ ok: true }),
    flash: (a) => { if (a && typeof a.on === 'boolean') torch = a.on; return { on: torch }; },
  };

  // ------------------------------------------------------------------ nerp_velocity
  const CLASSES = ['S', 'A', 'B', 'C', 'D'];
  const vme = { alias: 'Carter', picture: pic(64, 200, 200), rating: 1284, races: 23, wins: 6, rank: 4, season: 'Season 3: Neon Nights',
    canBuild: true, canCompete: true, admin: true, manager: true, inRace: 0, notify: true };
  const shape = (n, closed) => Array.from({ length: n }, (_, i) => {
    const a = (i / n) * Math.PI * 2;
    return closed ? [50 + Math.cos(a) * (38 + 8 * Math.sin(a * 3)), 50 + Math.sin(a) * (30 + 6 * Math.cos(a * 2))] : [6 + i * (88 / (n - 1)), 50 + Math.sin(i / 2.2) * 30];
  }).map(([x, y]) => [Math.round(x * 10) / 10, Math.round(y * 10) / 10]);
  const vtracks = [
    { id: 1, name: 'Del Perro Loop', description: 'Tight beach-side circuit around the pier', kind: 'CIRCUIT', length: 3820, verified: true, creator: 'Velocity League', best: 72451, fav: true, points: 18, creatorId: 0 },
    { id: 2, name: 'Vinewood Hills Sprint', description: 'Downhill switchbacks from the sign to Mirror Park', kind: 'SPRINT', length: 6210, verified: true, creator: 'Sofia R', best: 141032, fav: false, points: 24, creatorId: 9 },
    { id: 3, name: 'Port of LS Drift', description: 'Container yard figure eight', kind: 'CIRCUIT', length: 2140, verified: false, creator: 'Carter', best: 51877, fav: true, points: 12, creatorId: 7 },
    { id: 4, name: 'Great Ocean Run', description: 'Paleto to Chumash along the coast', kind: 'SPRINT', length: 14800, verified: false, creator: 'Dante', best: 0, fav: false, points: 31, creatorId: 21 },
  ];
  const race = (id, trackId, o) => {
    const t = vtracks.find((x) => x.id === trackId);
    return { id, trackId, track: t.name, kind: t.kind, length: t.length, laps: t.kind === 'CIRCUIT' ? 3 : 1, class: '', fee: 0, competition: false, phase: 'open',
      prize: 0, racers: 2, maxRacers: 12, startsIn: 240, opensIn: 0, joined: false, mine: false, by: 'Sofia R', firstPerson: false, canCancel: true, ...o };
  };
  const vraces = [
    race(31, 1, { competition: true, class: 'A', fee: 500, prize: 15000, phase: 'scheduled', startsIn: 5400, opensIn: 3600, racers: 0, by: 'Velocity League' }),
    race(32, 2, { fee: 250, prize: 750, racers: 3, startsIn: 180 }),
    race(33, 3, { class: 'C', racers: 1, startsIn: 600, by: 'Carter', firstPerson: true }),
  ];
  const ladder = [['Nyx', 1502, 31, 12, pic(1005, 200, 200)], ['Sofia R', 1433, 27, 9, people[9].avatar], ['Dante', 1390, 19, 7, ''], ['Carter', 1284, 23, 6, vme.picture], ['Jules', 1201, 14, 3, ''], ['Marcus', 1102, 8, 1, '']]
    .map(([alias, rating, races, wins, picture]) => ({ alias, rating, races, wins, picture }));
  const vtrack = (id, cls) => {
    const t = vtracks.find((x) => x.id === +id);
    if (!t) throw new Error('That track is gone');
    const bests = t.best ? ladder.slice(0, 5).map((r, i) => ({ alias: r.alias, best: t.best + i * 913 + (cls ? 400 : 0) })) : [];
    return { id: t.id, name: t.name, description: t.description, kind: t.kind, length: t.length, points: t.points, verified: t.verified, creator: t.creator, fav: t.fav,
      shape: shape(t.points * 2, t.kind === 'CIRCUIT'), bests, class: cls || '', canDelete: true, canEdit: true, canVerify: true, canCompete: true, maxLaps: 10 };
  };
  const vel = {
    home: () => ({ me: { ...vme }, events: [
      { text: 'Nyx won Del Perro Loop (Class A) and took $12,000', at: t0 - 1500 }, { text: 'Sofia R built a new track: Vinewood Hills Sprint', at: t0 - 7200 },
      { text: 'Carter set a lap record on Port of LS Drift: 00:51.877', at: t0 - 20000 }, { text: 'Season 3: Neon Nights has started', at: t0 - 400000 }],
    upcoming: vraces.filter((r) => r.competition), open: vraces.filter((r) => r.phase === 'open').length, classes: CLASSES }),
    races: () => ({ open: vraces, inRace: vme.inRace, history: [
      { id: 29, track: 'Del Perro Loop', competition: true, class: 'A', racers: 9, prize: 12000, at: t0 - 1500, winner: 'Nyx' },
      { id: 28, track: 'Port of LS Drift', competition: false, class: 'C', racers: 4, prize: 400, at: t0 - 20000, winner: 'Carter' },
      { id: 27, track: 'Vinewood Hills Sprint', competition: false, class: '', racers: 2, prize: 0, at: t0 - 90000, winner: null }] }),
    tracks: ({ q, favorites, verified, kind }) => {
      const s = String(q || '').toLowerCase();
      return { more: false, tracks: vtracks.filter((t) => (!s || t.name.toLowerCase().includes(s)) && (!favorites || t.fav) && (!verified || t.verified) && (!kind || t.kind === kind))
        .map(({ id, name, description, kind: k, length, verified: v, creator, best, fav }) => ({ id, name, description, kind: k, length, verified: v, creator, best, fav })) };
    },
    track: ({ trackId, class: cls }) => vtrack(trackId, CLASSES.includes(cls) ? cls : ''),
    leaderboard: () => ({ rows: ladder, me: { ...vme }, season: { id: 3, name: vme.season, days: 30, endsIn: 9 * 86400 + 5 * 3600 } }),
    seasons: ({ id }) => (id ? { id, name: id === 2 ? 'Season 2: Asphalt' : 'Season 1: Opening Lap', rows: ladder.map((r, i) => ({ position: i + 1, ...r })).reverse().map((r, i) => ({ ...r, position: i + 1 })) }
      : { list: [{ id: 2, name: 'Season 2: Asphalt', startedAt: t0 - 5e6, endedAt: t0 - 2.6e6, champion: 'Sofia R' }, { id: 1, name: 'Season 1: Opening Lap', startedAt: t0 - 9e6, endedAt: t0 - 5e6, champion: 'Nyx' }] }),
    profile: () => ({ me: { ...vme }, recent: [
      { track: 'Port of LS Drift', position: 1, prize: 400, ratingGain: 18, vehicle: 'Karin Sultan RS', class: 'C', bestLap: 51877, totalTime: 158000, at: t0 - 20000 },
      { track: 'Del Perro Loop', position: 4, prize: 0, ratingGain: -6, vehicle: 'Pegassi Zentorno', class: 'A', bestLap: 74120, totalTime: 226000, at: t0 - 1500 },
      { track: 'Vinewood Hills Sprint', position: 0, prize: 0, ratingGain: 0, vehicle: 'Bravado Banshee', class: '', bestLap: 0, totalTime: 0, at: t0 - 90000 }] }),
    saveProfile: ({ alias, picture }) => { const a = String(alias || '').trim(); if (a.length < 3) throw new Error('An alias is 3 to 24 characters'); vme.alias = a.slice(0, 24); vme.picture = picture || ''; return { me: { ...vme } }; },
    favorite: ({ trackId }) => { const t = vtracks.find((x) => x.id === +trackId); if (!t) throw new Error('That track is gone'); t.fav = !t.fav; return { fav: t.fav }; },
    createRace: ({ trackId }) => { const r = race(++nextId, +trackId, { by: vme.alias, joined: true, racers: 1, startsIn: 60 }); vraces.push(r); vme.inRace = r.id; return r; },
    createCompetition: ({ trackId, class: cls }) => { const r = race(++nextId, +trackId, { competition: true, class: cls || 'A', phase: 'scheduled', startsIn: 1800, opensIn: 900, racers: 0, by: vme.alias }); vraces.push(r); return r; },
    joinRace: ({ raceId }) => { const r = vraces.find((x) => x.id === +raceId); if (!r) throw new Error('That race is gone'); if (r.phase !== 'open') throw new Error('That race is not open yet'); r.joined = true; r.racers += 1; vme.inRace = r.id; return r; },
    leaveRace: () => { vraces.forEach((r) => { if (r.joined) { r.joined = false; r.racers -= 1; } }); vme.inRace = 0; return true; },
    setWaypoint: () => true,
    startCreator: () => { throw new Error('The track builder runs in game'); },
    editTrack: ({ trackId, name, description }) => { const t = vtracks.find((x) => x.id === +trackId); if (!t) throw new Error('That track is gone'); t.name = name; t.description = description; return { name, description }; },
    cancelRace: ({ raceId }) => { const i = vraces.findIndex((r) => r.id === +raceId); if (i >= 0) vraces.splice(i, 1); return true; },
    setSeason: ({ name }) => { vme.season = name; return true; },
    newSeason: () => true,
    setNotify: ({ on }) => { vme.notify = !!on; return { notify: vme.notify }; },
    verify: ({ trackId, on }) => { const t = vtracks.find((x) => x.id === +trackId); if (t) t.verified = !!on; return { verified: !!on }; },
    deleteTrack: ({ trackId }) => { const i = vtracks.findIndex((x) => x.id === +trackId); if (i >= 0) vtracks.splice(i, 1); return true; },
  };

  // ------------------------------------------------------------------ nerp_rideme (an order steps find -> drive -> drop, then ends)
  let rideOrder = null, rideTimers = [];
  const rideVehicles = [
    { id: 201, name: 'Karin Sultan RS', plate: '4ZX 811', where: 'Out', canCall: true },
    { id: 202, name: 'Pegassi Zentorno', plate: 'WHIP 042', where: 'In garage', canCall: true },
    { id: 203, name: 'Bravado Banshee', plate: '17ROD3', where: 'Impounded', canCall: false },
  ];
  const rideStart = (kind, name, price) => {
    if (rideOrder) throw new Error('You already have a rider on the way.');
    rideOrder = { id: ++nextId, kind, stage: 'find', price, name };
    rideTimers.forEach(clearTimeout);
    rideTimers = ['drive', 'drop', 'leave', null].map((stage, i) => setTimeout(() => {
      if (!rideOrder) return;
      if (stage) rideOrder.stage = stage; else rideOrder = null;
      push('rideme', 'status', { order: rideOrder && { ...rideOrder } });
    }, 6000 * (i + 1)));
    return { ...rideOrder };
  };
  const ride = {
    home: () => ({ order: rideOrder && { ...rideOrder }, prices: { bike: 40, car: 100 }, vehicles: rideVehicles }),
    bike: () => rideStart('bike', 'bike', 40),
    car: ({ vehicleId }) => {
      const v = rideVehicles.find((x) => x.id === +vehicleId);
      if (!v) throw new Error('That vehicle is not yours.');
      if (!v.canCall) throw new Error('That vehicle is impounded.');
      return rideStart('car', v.name, 100);
    },
    cancel: () => {
      if (!rideOrder) throw new Error('You have no rider.');
      if (rideOrder.stage !== 'find' && rideOrder.stage !== 'drive') throw new Error('The rider is already with you.');
      rideTimers.forEach(clearTimeout); rideOrder = null; return true;
    },
  };

  // ------------------------------------------------------------------ pure-whip-police (MDT, Ticket book, Tow)
  const PENAL = [
    ['K101', 'Illegal parking', 'infraction', 150, 0, 1], ['K102', 'Parking in a fire lane', 'infraction', 300, 0, 1], ['K104', 'Parking in a disabled space', 'infraction', 400, 0, 1],
    ['T101', 'Speeding', 'infraction', 250, 0], ['T102', 'Running a red light', 'infraction', 300, 0], ['T103', 'Reckless driving', 'misdemeanor', 750, 0],
    ['T104', 'Driving without a licence', 'misdemeanor', 600, 0], ['T106', 'Driving under the influence', 'misdemeanor', 1500, 5], ['T107', 'Evading police in a vehicle', 'felony', 3000, 15],
    ['P101', 'Disorderly conduct', 'misdemeanor', 500, 0], ['P110', 'Assault', 'misdemeanor', 1200, 6], ['P120', 'Armed robbery', 'felony', 8000, 30],
    ['P130', 'Possession of a firearm without a permit', 'felony', 2500, 10], ['P140', 'Grand theft auto', 'felony', 4000, 20],
  ].map(([code, title, category, fine, months, parking]) => ({ code, title, category, fine, months, parking: !!parking, citation: !parking && category !== 'felony' }));
  const pme = { dept: 'lspd', deptLabel: 'Los Santos Police Department', short: 'LSPD', rank: 'Sergeant', level: 40, name: 'Alex Carter', callsign: '2-ADAM-14', status: 'available',
    perms: { records: true, warrants: true, fine: true, fine_custom: true, jail: true, command: true, prison_staff: true, dispatch: true },
    courts: false, academy: true, forensics: false, tags: ['Armed', 'Violent', 'Gang member', 'Flight risk', 'Officer safety', 'Mental health', 'Informant'],
    templates: [{ name: 'Traffic stop', title: 'Traffic stop: ', body: 'Where:\nVehicle and plate:\nReason for the stop:\nWhat happened:\nOutcome:' },
      { name: 'Arrest', title: 'Arrest: ', body: 'Who:\nWhere and when:\nWhy they were arrested:\nRights read by:\nEvidence taken:\nCharges:' },
      { name: 'Incident', title: 'Incident: ', body: 'Where and when:\nWhat happened:\nPeople involved:\nWhat was done:' }],
    licenceKinds: { driver: 'Driver licence', weapon: 'Weapon permit', hunting: 'Hunting licence' }, judge: false, charId: 7,
    awards: ['Medal of Valor', 'Lifesaving Award', 'Commendation', 'Distinguished Service', 'Officer of the Month'] };
  const units = [
    { callsign: '2-ADAM-14', dept: 'lspd', status: 'available', x: 215, y: -810, h: 90, me: true, kind: 'car', speed: 0, charId: 7, source: 1 },
    { callsign: '1-LINCOLN-3', dept: 'lspd', status: 'enroute', x: 120, y: -990, h: 200, kind: 'car', speed: 62, sirens: true, alert: 902, charId: 9, source: 4 },
    { callsign: '4-MARY-7', dept: 'lspd', status: 'busy', x: -250, y: -890, h: 0, kind: 'bike', speed: 0, charId: 12, source: 6 },
    { callsign: 'BCSO-21', dept: 'bcso', status: 'onscene', x: 1850, y: 3650, h: 30, kind: 'foot', speed: 0, alert: 903, charId: 21, source: 8 },
  ];
  const calls = [
    { id: 901, code: '10-90', title: 'Alarm at Fleeca Bank', info: ['Legion Square', 'Silent alarm, vault'], level: 0, createdAt: t0 - 120, count: 2, responders: [], maxResponders: 6, coords: { x: 150, y: -1040 } },
    { id: 902, code: '10-50', title: 'Vehicle collision', info: ['Strawberry Ave', 'Two cars, one injured'], level: 2, createdAt: t0 - 600, count: 1, responders: [{ callsign: '1-LINCOLN-3' }], maxResponders: 3, coords: { x: -60, y: -1080 } },
    { id: 903, code: '10-31', title: 'Shots fired', info: ['Sandy Shores', 'Caller heard 3 shots'], level: 1, createdAt: t0 - 1500, count: 4, responders: [{ callsign: 'BCSO-21' }], maxResponders: 4, coords: { x: 1850, y: 3650 } },
  ];
  const pdPeople = {
    1042: { charId: 1042, firstName: 'Ava', lastName: 'Chen', dateOfBirth: '1996-04-11', gender: 'Female' },
    21: { charId: 21, firstName: 'Dante', lastName: 'Rivera', dateOfBirth: '1991-09-02', gender: 'Male' },
    12: { charId: 12, firstName: 'Marcus', lastName: 'Lee', dateOfBirth: '1988-12-23', gender: 'Male' },
  };
  const warrants = [{ id: 71, charId: 21, name: 'Dante Rivera', reason: 'Armed robbery, Fleeca Bank Route 68', expiresAt: t0 + 5 * 86400, status: 'active' }];
  const bolos = [{ id: 81, plate: '17ROD3', reason: 'Fled a traffic stop on Alta St', expiresAt: t0 + 86400, stolen: false, x: -250, y: -890 },
    { id: 82, charId: 12, name: 'Marcus Lee', reason: 'Wanted for questioning, Vinewood assault', expiresAt: t0 + 2 * 86400 }];
  const reports = [
    { id: 311, title: 'Arrest: Dante Rivera, Fleeca robbery', dept: 'lspd', createdAt: t0 - 3600, status: 'open' },
    { id: 310, title: 'Traffic stop: 4ZX 811 on Alta St', dept: 'lspd', createdAt: t0 - 20000, status: 'closed' },
    { id: 309, title: 'Incident: fight outside Bahama Mamas', dept: 'bcso', createdAt: t0 - 90000, status: 'closed' },
  ];
  const news = [{ id: 1, text: 'Fleeca Bank robbery suspects still at large. Two males, dark Sultan, plate starts 17R.', by: 'Chief Ortiz', at: t0 - 1800, urgent: true },
    { id: 2, text: 'Range qualification this Friday 6pm at the Pillbox range.', by: 'Lt. Park', at: t0 - 90000 }];
  const boards = [{ id: 51, title: 'Strawberry 24/7 robberies', items: 5, lead: 'Alex Carter', updatedAt: t0 - 3000, status: 'open', createdAt: t0 - 400000 },
    { id: 50, title: 'Vinewood car ring', items: 3, lead: 'Sofia Reyes', updatedAt: t0 - 200000, status: 'closed', createdAt: t0 - 900000 }];
  const pdPerson = (id) => {
    const b = pdPeople[id];
    if (!b) throw new Error('No such person');
    const dante = +id === 21;
    return { ...b, online: dante, mugshot: false, tags: dante ? ['Armed', 'Flight risk'] : [],
      warrants: warrants.filter((w) => w.charId === +id), reports: dante ? [{ id: 311, title: reports[0].title, createdAt: reports[0].createdAt }] : [],
      notes: dante ? [{ text: 'Known to carry a pistol in the glovebox.', author: 'Sofia Reyes', createdAt: t0 - 300000 }] : [],
      fines: [{ id: 601, number: 'LS-48213', reason: 'Speeding', label: 'Citation', plate: '17ROD3', createdAt: t0 - 500000, kind: 'citation', amount: 250, status: 'unpaid', contest: 'none' },
        { id: 600, number: 'LS-47790', reason: 'Illegal parking', label: 'Parking', plate: '17ROD3', createdAt: t0 - 900000, kind: 'parking', amount: 150, status: 'paid', contest: 'none' }],
      sentence: null, licences: [{ kind: 'driver', status: dante ? 'suspended' : 'valid', untilAt: t0 + 3 * 86400, note: dante ? 'Reckless driving' : '' }],
      weapons: dante ? [{ serial: 'PST-88231-K', name: 'Pistol', registeredAt: t0 - 2e6, status: 'stolen' }] : [],
      vehicles: [{ vehicleId: 303, model: 'Bravado Banshee', plate: dante ? '17ROD3' : 'AVA 22', state: dante ? 'impounded' : 'garaged' }],
      samples: dante ? { dna: 'DNA-7F21-9C', print: 'FP-30981', blood: 'O+', takenAt: t0 - 3600 } : null };
  };
  const board = (id) => {
    const b = boards.find((x) => x.id === +id);
    if (!b) throw new Error('No such case');
    return { ...b, officers: [{ charId: 9, name: 'Sofia Reyes' }],
      log: [{ id: 1, text: 'Pulled CCTV from the 24/7, suspect in a grey hoodie', by: 'Alex Carter', at: t0 - 7000 }, { id: 2, text: 'Case opened', by: 'Alex Carter', at: b.createdAt }],
      items: [{ id: 1, kind: 'person', ref: 21, label: 'Dante Rivera', sub: 'ID 21', x: 2, y: 2 }, { id: 2, kind: 'vehicle', ref: '17ROD3', label: '17ROD3', sub: 'Bravado Banshee', x: 20, y: 4 },
        { id: 3, kind: 'report', ref: 311, label: 'Arrest: Dante Rivera', sub: 'Report #311', x: 6, y: 16 }, { id: 4, kind: 'note', label: 'Grey hoodie, left on foot toward Davis', x: 26, y: 18 },
        { id: 5, kind: 'evidence', ref: 'CAS-2231', label: 'Casing 9mm', sub: 'CAS-2231', x: 40, y: 8 }],
      links: [{ a: 1, b: 2 }, { a: 1, b: 3 }, { a: 2, b: 5 }] };
  };
  const ok = () => true;
  const mdt = {
    me: () => ({ ...pme }),
    penal: () => PENAL,
    dashboard: () => ({ calls, units, warrants: warrants.length, bolos: bolos.length, reports: reports.slice(0, 6) }),
    calls: () => ({ calls, units }),
    map: () => ({ calls, units, bolos: bolos.filter((b) => b.plate) }),
    news: () => news,
    feeds: () => ({ cameras: [{ id: 1, label: 'Legion Square', log: [{ text: 'Grey Sultan heading north', at: t0 - 300 }] }, { id: 2, label: 'Fleeca Bank, Route 68', log: [], dark: true }],
      units: units.map((u) => ({ callsign: u.callsign, dept: u.dept, source: u.source, log: [{ text: 'Recording', at: t0 - 60 }] })) }),
    callHistory: () => [{ id: 890, code: '10-16', title: 'Domestic disturbance', count: 1, createdAt: t0 - 7200, units: '2-ADAM-14, 4-MARY-7', note: 'Both parties separated', outcome: 'resolved' },
      { id: 889, code: '10-60', title: 'Suspicious vehicle', count: 2, createdAt: t0 - 14000, units: '1-LINCOLN-3', outcome: 'arrest' },
      { id: 888, code: '10-90', title: 'Alarm at Ammu-Nation', count: 1, createdAt: t0 - 30000, units: '', outcome: 'expired' }],
    lot: () => ({ lots: [{ id: 'mission', label: 'Mission Row' }, { id: 'sandy', label: 'Sandy Shores' }],
      rows: [{ id: 1, plate: '17ROD3', owner: 'Dante Rivera', ownerCharId: 21, reason: 'Evidence hold', at: t0 - 3600, lotLabel: 'Mission Row', held: true, heldUntil: null, paid: false, bill: { total: 1250 } },
        { id: 2, plate: 'AVA 22', owner: 'Ava Chen', ownerCharId: 1042, reason: 'Illegally parked', at: t0 - 50000, lotLabel: 'Mission Row', towState: 'waiting', paid: false, bill: { total: 350 } },
        { id: 3, plate: '8JX 402', owner: 'Marcus Lee', ownerCharId: 12, reason: 'Abandoned', at: t0 - 200000, lotLabel: 'Sandy Shores', paid: true, paidAmount: 500, bill: { total: 500 } }] }),
    reports: ({ q }) => { const s = String(q || '').toLowerCase(); return reports.filter((r) => !s || r.title.toLowerCase().includes(s) || String(r.id) === s); },
    report: ({ id }) => {
      const r = reports.find((x) => x.id === +id);
      if (!r) throw new Error('No such report');
      return { ...r, rev: 1, author: 'Alex Carter', body: 'Where: Fleeca Bank, Legion Square\nWhat happened: Two masked males entered, one armed.\nOutcome: Suspect detained on Strawberry Ave.',
        people: [{ charId: 21, name: 'Dante Rivera', role: 'suspect' }, { charId: 1042, name: 'Ava Chen', role: 'witness' }], plates: ['17ROD3'], charges: [{ code: 'P120', charId: 21, count: 1 }, { code: 'T107', charId: 21, count: 1 }] };
    },
    saveReport: (r) => { if (!r.id) { const n = { id: ++nextId, title: r.title || 'Untitled', dept: 'lspd', createdAt: S(), status: r.status || 'open' }; reports.unshift(n); return { id: n.id, rev: 1 }; } return { id: r.id, rev: (r.rev || 1) + 1 }; },
    warrants: () => warrants,
    bolos: () => bolos,
    people: ({ q }) => { const s = String(q || '').toLowerCase(); return Object.values(pdPeople).filter((p) => String(p.charId) === s || (p.firstName + ' ' + p.lastName).toLowerCase().includes(s))
      .map((p) => ({ ...p, warrant: warrants.some((w) => w.charId === p.charId), tags: p.charId === 21 ? ['Armed', 'Flight risk'] : [] })); },
    person: ({ charId }) => pdPerson(charId),
    vehicles: ({ q }) => [{ vehicleId: 303, ownerCharId: 21, owner: 'Dante Rivera', model: 'Bravado Banshee', plate: '17ROD3', state: 'impounded', bolo: bolos[0], seen: { at: t0 - 400, x: -250, y: -890 }, impound: { lot: 'Mission Row' } },
      { vehicleId: 304, ownerCharId: 1042, owner: 'Ava Chen', model: 'Obey Tailgater', plate: 'AVA 22', state: 'garaged' }].filter((v) => v.plate.replace(/\s/g, '').includes(String(q || '').toUpperCase().replace(/\s/g, ''))),
    evidence: () => ({ rows: [] }),
    weapon: ({ serial }) => (String(serial || '').toUpperCase() === 'PST-88231-K' ? { weapon: { serial: 'PST-88231-K', name: 'Pistol', owner: 'Dante Rivera', ownerCharId: 21, status: 'stolen',
      history: [{ event: 'registered', who: 'Dante Rivera', by: 'Ammu-Nation', at: t0 - 2e6 }, { event: 'stolen', note: 'Reported from his car', at: t0 - 1e6 }] } } : { weapon: null }),
    weaponStatus: ok,
    roster: () => [{ charId: 7, callsign: '2-ADAM-14', name: 'Alex Carter', rank: 'Sergeant', hours: 14, onDuty: true }, { charId: 9, callsign: '1-LINCOLN-3', name: 'Sofia Reyes', rank: 'Officer', hours: 22, onDuty: true },
      { charId: 12, callsign: '4-MARY-7', name: 'Marcus Lee', rank: 'Cadet', hours: 6, onDuty: true }, { charId: 15, callsign: '3-KING-2', name: 'Jules Park', rank: 'Lieutenant', hours: 0, onDuty: false }],
    officer: ({ charId }) => { const id = charId || 7; return { charId: id, name: id === 7 ? 'Alex Carter' : 'Sofia Reyes', rank: id === 7 ? 'Sergeant' : 'Officer', onDuty: true, hours7: 14, hours30: 51, self: id === 7,
      stats: { reports: 31, tickets: 58, arrests: 12, impounds: 9, calls: 44, complaints: 0 }, awards: [{ award: 'Commendation', note: 'Fleeca pursuit', at: t0 - 800000 }],
      sop: { version: 4, text: '1. Body cams on for every stop.\n2. Read rights on arrest.\n3. Log every impound.', acked: false } }; },
    award: ok, ackSop: ok,
    permitApps: () => [{ id: 1, name: 'Ava Chen', label: 'Weapon permit', reason: 'Home defence, no record' }],
    decidePermit: ok,
    complaints: () => [{ id: 12, officer: 'Marcus Lee', from: 'Ava Chen', at: t0 - 100000, status: 'open', text: 'He was rude during a traffic stop and did not give his callsign.' }],
    reviewComplaint: ok,
    sop: () => ({ version: 4, readers: 9, text: '1. Body cams on for every stop.\n2. Read rights on arrest.\n3. Log every impound.' }),
    setSop: ok,
    prisoners: () => [{ charId: 21, name: 'Dante Rivera', reason: 'P120, T107', minutesLeft: 34, online: true }, { charId: 12, name: 'Marcus Lee', reason: 'P110', minutesLeft: 8, online: false }],
    release: ok,
    academy: () => ({ questions: 10, pass: 0.8, last: { right: 7, total: 10, passed: false }, results: [{ name: 'Marcus Lee', charId: 12, at: t0 - 50000, right: 9, total: 10, passed: true }, { name: 'Alex Carter', charId: 7, at: t0 - 90000, right: 7, total: 10, passed: false }] }),
    examStart: () => ({ questions: [{ id: 1, text: 'What is the fine for running a red light?', options: ['$150', '$300', '$750'] }, { id: 2, text: 'Who may sign a warrant?', options: ['Any officer', 'A sergeant', 'A judge'] }] }),
    examSubmit: ({ answers }) => { const right = (answers && answers[1] === 2 ? 1 : 0) + (answers && answers[2] === 3 ? 1 : 0); return { right, total: 2, passed: right === 2 }; },
    boards: () => boards,
    board: ({ id }) => board(id),
    boardNew: ({ title }) => { const b = { id: ++nextId, title: title || 'New case', items: 0, lead: 'Alex Carter', updatedAt: S(), status: 'open', createdAt: S() }; boards.unshift(b); return { id: b.id }; },
    boardLeave: ok, boardAdd: ok, boardMove: ok, boardRemove: ok, boardLink: ok, boardAssign: ok, boardNote: ok, boardStatus: () => ({}),
    caseEvidence: () => ({ on: true, items: [] }), caseLocker: ok, casePhoto: () => ({ data: '' }), uploadable: () => [], fileEvidence: () => ({ filed: 0 }),
    mugshotImage: () => ({ image: null }), mugshot: ok, takeSamples: () => ({ charId: 21 }),
    status: ({ status }) => { pme.status = status; return true; },
    attach: ({ id }) => { const c = calls.find((x) => x.id === +id); if (c && !c.responders.some((r) => r.callsign === pme.callsign)) c.responders.push({ callsign: pme.callsign }); pme.status = 'enroute'; return true; },
    detach: ({ id }) => { const c = calls.find((x) => x.id === +id); if (c) c.responders = c.responders.filter((r) => r.callsign !== pme.callsign); pme.status = 'available'; return true; },
    clearCall: ({ id }) => { const i = calls.findIndex((x) => x.id === +id); if (i >= 0) calls.splice(i, 1); return true; },
    waypoint: ok, watch: () => { throw new Error('Cameras play in game'); },
    announce: ({ text, urgent }) => { news.unshift({ id: ++nextId, text, urgent, by: 'Alex Carter', at: S() }); return true; },
    endNews: ({ id }) => { const i = news.findIndex((n) => n.id === +id); if (i >= 0) news.splice(i, 1); return true; },
    setTag: ({ on }) => ({ on }), licence: ok, addNote: ok,
    addBolo: ({ plate, charId, reason, stolen }) => { bolos.unshift({ id: ++nextId, plate: plate || undefined, charId, name: charId ? (pdPeople[charId] || {}).firstName : undefined, reason, stolen, expiresAt: S() + 86400 }); return true; },
    issueWarrant: () => ({ requested: false }),
    closeWarrant: ({ id }) => { const i = warrants.findIndex((w) => w.id === +id); if (i >= 0) warrants.splice(i, 1); return true; },
    closeBolo: ({ id }) => { const i = bolos.findIndex((b) => b.id === +id); if (i >= 0) bolos.splice(i, 1); return true; },
    fine: ({ charges }) => ({ amount: (charges || []).reduce((a, c) => a + ((PENAL.find((p) => p.code === c.code) || {}).fine || 0) * c.count, 0) }),
    jail: ({ charges }) => ({ months: (charges || []).reduce((a, c) => a + ((PENAL.find((p) => p.code === c.code) || {}).months || 0) * c.count, 0) }),
    book: ok,
    savePenal: (p) => { const i = PENAL.findIndex((x) => x.code === p.code); const row = { ...p, parking: false, citation: p.category !== 'felony' }; if (i >= 0) PENAL[i] = row; else PENAL.push(row); return true; },
    removePenal: ({ code }) => { const i = PENAL.findIndex((x) => x.code === code); if (i >= 0) PENAL.splice(i, 1); return true; },
    impoundPreview: ({ vehicleId }) => ({ vehicleId, plate: 'AVA 22', owner: 1042, ownerName: 'Ava Chen', model: 'Obey Tailgater', times: 1, maxFee: 5000, perDay: 100, maxDays: 7,
      reasons: [{ id: 'parking', label: 'Illegally parked' }, { id: 'evidence', label: 'Evidence', hold: 'officer' }, { id: 'abandoned', label: 'Abandoned' }],
      lots: [{ id: 'mission', label: 'Mission Row' }, { id: 'sandy', label: 'Sandy Shores' }], tow: true }),
    impoundFile: () => ({ filed: true }),
    liftHold: ok, ticketStatement: ok, voidTicket: ok,
  };
  const ticket = {
    nearby: () => ({ people: [{ source: 6, charId: 21, name: 'Dante Rivera' }, { source: 4, charId: 1042, name: 'Ava Chen' }],
      cars: [{ vehicleId: 303, plate: '17ROD3', model: 'Bravado Banshee', owned: true }, { vehicleId: 0, plate: 'X9 UNREG', model: 'Rusty Emperor', owned: false }],
      penal: PENAL, maxAmount: 5000 }),
    write: ({ kind, codes }) => ({ number: 'LS-' + (48300 + (++nextId % 1000)), amount: kind === 'warning' ? 0 : (codes || []).reduce((a, c) => a + ((PENAL.find((p) => p.code === c) || {}).fine || 0), 0) }),
  };
  const tow = {
    jobs: () => [{ id: 2, plate: 'AVA 22', lotLabel: 'Mission Row', model: 'Obey Tailgater', reason: 'Illegally parked', at: t0 - 900, x: 300, y: -590 },
      { id: 4, plate: 'BR4 991', lotLabel: 'Sandy Shores', model: 'Vapid Sadler', reason: 'Abandoned', at: t0 - 5400 }],
    waypoint: ok,
  };

  const out = {};
  const add = (ns, map) => { for (const [k, fn] of Object.entries(map)) out[`${ns}:${k}`] = fn; };
  add('nerp_chode', chode);
  add('nerp_velocity', vel);
  add('nerp_rideme', ride);
  add(PWP_NS + ':mdt', mdt);
  add(PWP_NS + ':ticket', ticket);
  add(PWP_NS + ':tow', tow);
  return out;
}

const pick = (a) => a[Math.floor(Math.random() * a.length)];
