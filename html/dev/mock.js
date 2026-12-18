// Browser preview only: a stand-in for client/main.lua plus the framework, so the phone can be tried without the game.
// It answers the same requests the framework will (docs/FRAMEWORK.md) from in-memory sample data, and plays the
// pushes the framework would send (call progress, incoming texts and calls, notifications). Never loaded in game.
const S = () => Math.floor(Date.now() / 1000);
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const digits = (n) => String(n ?? '').replace(/\D/g, '');
const pick = (a) => a[Math.floor(Math.random() * a.length)];

// The Skill Check Tester's numbers as the server sends them: whip_core's ring (config.lua section 10) and
// whip_phone's Config.SkillGames, as config.lua has them.
const SKILL_RING = {
  holdMs: 196, mouseSpeed: 1.0, difficulties: {
    easy: { pieces: 4, parts: 6, widest: 3, narrowest: 1, msPerPart: 650 },
    medium: { pieces: 8, parts: 12, widest: 4, narrowest: 1, msPerPart: 600 },
    hard: { pieces: 16, parts: 16, widest: 4, narrowest: 1, msPerPart: 575 },
  },
};
const SKILL_GAMES = [
  { key: 'bruteforce', name: 'Brute Force', goal: 'Lock each reel when its letter is on the line.', enabled: true, levels: {
    easy: { reels: 4, speed: 3.2, letters: 12, window: 0.32, missCost: 2, set: 'clear', lookalikes: false, bothWays: false, seconds: 25 },
    medium: { reels: 6, speed: 4.4, letters: 16, window: 0.27, missCost: 3, set: 'mixed', lookalikes: false, bothWays: false, seconds: 32 },
    hard: { reels: 8, speed: 5.6, letters: 20, window: 0.22, missCost: 4, set: 'all', lookalikes: true, bothWays: true, seconds: 40 } } },
  { key: 'coderecall', name: 'Code Recall', goal: 'Watch the code, then enter it.', enabled: true, levels: {
    easy: { rounds: [3, 4, 5], flashMs: 560, gapMs: 220, mistakes: 2, newCode: false, lastBackwards: false, seconds: 45 },
    medium: { rounds: [4, 5, 6, 7], flashMs: 430, gapMs: 170, mistakes: 1, newCode: false, lastBackwards: false, seconds: 55 },
    hard: { rounds: [5, 6, 7, 8], flashMs: 330, gapMs: 130, mistakes: 0, newCode: true, lastBackwards: true, seconds: 60 } } },
  { key: 'fragmentmatch', name: 'Fragment Match', goal: 'Slide the columns until the middle line matches the code.', enabled: true, levels: {
    easy: { columns: 4, letters: 6, afterWrong: 'columns', lookalikes: false, wrongCost: 3, seconds: 40 },
    medium: { columns: 6, letters: 8, afterWrong: 'count', lookalikes: false, wrongCost: 4, seconds: 45 },
    hard: { columns: 8, letters: 10, afterWrong: 'nothing', lookalikes: true, wrongCost: 5, seconds: 50 } } },
  { key: 'override', name: 'Override', goal: 'Press each arrow as it crosses the line.', enabled: true, levels: {
    easy: { lanes: 3, arrows: 14, fallSeconds: 1.9, windowMs: 140, gapMs: { min: 620, max: 1000 }, misses: 4 },
    medium: { lanes: 4, arrows: 20, fallSeconds: 1.5, windowMs: 110, gapMs: { min: 430, max: 760 }, misses: 3 },
    hard: { lanes: 4, arrows: 26, fallSeconds: 1.15, windowMs: 85, gapMs: { min: 300, max: 560 }, misses: 2 } } },
  { key: 'reroute', name: 'Reroute', goal: 'Turn the tiles until power reaches the exit.', enabled: true, levels: {
    easy: { grid: 4, keepRight: 0.2, decoys: { straight: 4, elbow: 5, tee: 1, dead: 0 }, seconds: 40 },
    medium: { grid: 5, keepRight: 0.15, decoys: { straight: 3, elbow: 5, tee: 2, dead: 1 }, seconds: 50 },
    hard: { grid: 6, keepRight: 0.1, decoys: { straight: 3, elbow: 4, tee: 3, dead: 2 }, seconds: 60 } } },
  { key: 'safecrack', name: 'Safe Crack', goal: 'Turn the dial and set each number on the heavy click.', enabled: true, levels: {
    easy: { numbers: 2, hint: 2, wrongCost: 3, wrongRestarts: false, seconds: 40 },
    medium: { numbers: 3, hint: 1, wrongCost: 4, wrongRestarts: false, seconds: 50 },
    hard: { numbers: 4, hint: 0, wrongCost: 4, wrongRestarts: true, seconds: 60 } } },
  { key: 'stabilise', name: 'Stabilise', goal: 'Keep the needle inside the band until the drill is through.', enabled: true, levels: {
    easy: { band: 0.26, bandSpeed: 0.07, drillSeconds: 7, leaving: 0, overheatSeconds: 1.6, seconds: 25 },
    medium: { band: 0.2, bandSpeed: 0.11, drillSeconds: 9, leaving: 0.25, overheatSeconds: 1.3, seconds: 30 },
    hard: { band: 0.14, bandSpeed: 0.16, drillSeconds: 11, leaving: 0.5, overheatSeconds: 1.0, seconds: 36 } } },
];

export function createMock({ modules = ['phone', 'messages', 'bank', 'business', 'settings'] } = {}) {
  // a sample character, on their own SIM (mine: they may change its card, Settings > My card)
  const me = { number: '6895550142', name: 'Alex Carter', mine: true, card: null };
  // the numbers Alex owns (Settings > SIM): this one, and an old SIM they locked
  const myNumbers = [{ number: '6895550142', locked: false }, { number: '0415550177', locked: true }];
  let nextId = 100, bridge = null;
  const contacts = [
    // Sofia put a picture on her card (server/card.lua): it shows here, framed as she framed it
    { id: 1, name: 'Sofia Reyes', number: '6895550148', picture: 'https://r2.fivemanage.com/preview/sofia.jpg', pictureFrame: { x: 50, y: 35, z: 1.4 } },
    { id: 2, name: 'Ray (Mechanic)', number: '6895550192' },
    { id: 3, name: 'Mom', number: '2275550101' }, { id: 4, name: 'Marcus Lee', number: '0415550177' },
    { id: 5, name: 'Ava Chen', number: '8695550125' }, { id: 6, name: 'Jules Park', number: '9155550164' },
  ];
  const t0 = S();
  const msgs = {      // number -> [{ id, me, text, time }]
    '6895550148': [{ id: 1, me: false, text: 'Car meet is still on for tonight 🚗', time: t0 - 3600 }, { id: 2, me: false, text: 'Del Perro Pier, 9pm. Bring the Sultan!', time: t0 - 3500 }],
    '6895550192': [{ id: 3, me: true, text: 'Hey, how’s the Sultan looking?', time: t0 - 7200 }, { id: 4, me: false, text: 'Engine and brakes are done. She’s ready when you are 🔧', time: t0 - 7000 }],
    '2275550101': [{ id: 5, me: false, text: 'Call me when you’re free x', time: t0 - 90000 }],
    '0415550177': [{ id: 6, me: false, text: 'did you see that pile-up on the Del Perro freeway', time: t0 - 95000 }, { id: 7, me: true, text: 'Haha yeah, wild', time: t0 - 94800 }],
    '7175550199': [{ id: 8, me: false, text: 'Your parking permit for Pillbox Hill expires tomorrow.', time: t0 - 200000 }],
  };
  const unread = { '6895550148': 2, '6895550192': 1 };
  const cars = [
    { plate: 'WHIP 042', name: 'Pegassi Zentorno', fuel: 72, state: 'garage', where: 'Alta St garage', hue: 0 },
    { plate: '4ZX 811', name: 'Karin Sultan RS', fuel: 38, state: 'out', where: 'Pillbox Hill', hue: 200 },
    { plate: '17ROD3', name: 'Bravado Banshee', fuel: 9, state: 'impound', where: 'LSPD Impound', hue: 110 },
  ];
  // 'example' in the module list = the example app another resource would register (mount mode, its own style)
  const EXAMPLE = { id: 'garage', script: 'dev/example/app.js', ns: 'example_garage', external: true };
  // 'example3d' = the 3D map app (dev/example_3d/app.js, ns example_atlas). Places in GTA world coordinates (metres)
  const EXAMPLE_3D = { id: 'atlas', script: 'dev/example_3d/app.js', ns: 'example_atlas', external: true };
  const PLACES = [
    { id: 'fleeca', name: 'Fleeca Bank', kind: 'bank', x: 150, y: -1040 },
    { id: 'pillbox', name: 'Pillbox Medical', kind: 'medical', x: 300, y: -590 },
    { id: 'lsc', name: 'LS Customs', kind: 'garage', x: -365, y: -130 },
    { id: 'pier', name: 'Del Perro Pier', kind: 'landmark', x: -1850, y: -1230 },
    { id: 'lsia', name: 'LS International', kind: 'airport', x: -1240, y: -2700 },
    { id: 'sign', name: 'Vinewood Sign', kind: 'landmark', x: 710, y: 1200 },
    { id: 'sandy', name: 'Sandy Shores', kind: 'town', x: 1850, y: 3650 },
    { id: 'chiliad', name: 'Mount Chiliad', kind: 'landmark', x: 450, y: 5560 },
    { id: 'paleto', name: 'Paleto Bay', kind: 'town', x: -150, y: 6300 },
  ];
  const WALK = [[215, -810, 'Pillbox Hill'], [120, -990, 'Legion Square'], [-60, -1080, 'Strawberry Ave'], [-250, -890, 'Alta St'], [40, -690, 'Pillbox Hill']];
  let walk = 0;
  const me3d = () => ({ x: WALK[walk][0], y: WALK[walk][1], street: WALK[walk][2] });
  const recents = [
    { id: 1, number: '2275550101', dir: 'missed', time: t0 - 5000 }, { id: 2, number: '6895550192', dir: 'out', time: t0 - 20000, duration: 151 },
    { id: 3, number: '6895550148', dir: 'in', time: t0 - 90000, duration: 47 }, { id: 4, number: '0415550177', dir: 'missed', time: t0 - 180000 },
    { id: 5, number: '9155550164', dir: 'out', time: t0 - 260000, duration: 12 },
  ];
  const REPLIES = { '6895550148': ['Yesss, see you there 🙌', 'Don’t be late this time 😂'], '6895550192': ['Bring it by anytime 👍', 'Turbo’s in too, go easy on her'],
    '2275550101': ['Love you! x', 'Did you eat today?'], '0415550177': ['lmao', 'facts', 'pull up later?'], '8695550125': ['😍', 'Ok! sending more'], '9155550164': ['On my way', '👍'] };
  const TEXTS = ['yo you pulling up to the meet later? 🚗', 'Where you at?', 'Got a minute? Need a hand with something', 'lol check the news', 'Running 10 late, sorry!'];
  // ---- the bank (server/bank.lua answers these from whip_core's bank, as the player): Alex's accounts, with the bank's
  // own rules (withdraw to send, managers share, you give only roles below your own, 5 savings / shared accounts)
  const RANKS = { view: 1, deposit: 2, withdraw: 3, manager: 4, owner: 5 };
  const bank = {
    accounts: [
      { id: 11, number: 'WB-104233', label: 'Personal Account', type: 'personal', balance: 4820, role: 'owner', default: true, frozen: false },
      { id: 12, number: 'WB-551902', label: 'Rainy Day', type: 'savings', balance: 12500, role: 'owner', default: false, frozen: false },
      { id: 13, number: 'WB-330147', label: 'House Money', type: 'shared', balance: 860, role: 'owner', default: false, frozen: false },
      { id: 14, number: 'WB-778210', label: 'LS Customs', type: 'business', balance: 48315, role: 'manager', default: false, frozen: false, job: 'Los Santos Customs' },
    ],
    access: {
      13: [{ charId: 7, name: 'Alex Carter', role: 'owner' }, { charId: 9, name: 'Sofia Reyes', role: 'withdraw' }, { charId: 12, name: 'Marcus Lee', role: 'view' }],
      14: [{ charId: 3, name: 'Benny Ortiz', role: 'owner' }, { charId: 7, name: 'Alex Carter', role: 'manager' }, { charId: 15, name: 'Jules Park', role: 'deposit' }],
    },
    nearby: [{ src: 4, name: 'Sofia Reyes', dist: 2 }, { src: 6, name: 'Dante Rivera', dist: 7 }],
    srcChar: { 4: 9, 6: 21 },
    chars: { 9: 'Sofia Reyes', 12: 'Marcus Lee', 15: 'Jules Park', 21: 'Dante Rivera', 1042: 'Ava Chen' },
    elsewhere: { 'WB-900417': 'Sofia Reyes', 'WB-612090': 'Ray (Mechanic)' },
    tx: {},
    next: 500,
    bills: {
      mine: [
        { id: 71, job: 'police', from: 'LSPD', amount: 1500, reason: 'Speeding, 142 km/h on the Del Perro Fwy', fine: true, status: 'open', time: Math.floor(Date.now() / 1000) - 600 },
        { id: 72, job: 'mechanic', from: 'Road Service', amount: 450, reason: 'Tow and tyre change', status: 'open', canDecline: true, time: Math.floor(Date.now() / 1000) - 120 },
        { id: 60, job: 'ems', from: 'Los Santos EMS', amount: 800, reason: 'Treatment at Pillbox', status: 'paid', time: Math.floor(Date.now() / 1000) - 90000, closed: Math.floor(Date.now() / 1000) - 86000 },
      ],
      sent: [{ id: 81, job: 'mechanic', from: 'Road Service', amount: 300, reason: 'Jump start', status: 'paid', to: 'Sofia Reyes', time: Math.floor(Date.now() / 1000) - 7200, closed: Math.floor(Date.now() / 1000) - 7000 }],
    },
    requests: [{ id: 1, from: '2275550123', amount: 250, message: 'Pizza and gas', time: Math.floor(Date.now() / 1000) - 300 }],
  };
  const BANK_TX = {
    11: [['Paycheck · LS Customs', 1850, 'in', 26], ['Ray (Mechanic) · brakes', 640, 'out', 50], ['Cluckin\' Bell', 23, 'out', 75], ['Transfer to Rainy Day', 500, 'out', 120], ['Starting balance', 1000, 'in', 1900]],
    12: [['Transfer from Personal', 500, 'in', 120], ['Interest', 38, 'in', 400], ['Transfer from Personal', 2000, 'in', 700]],
    13: [['Rent · Sofia', 425, 'in', 30], ['Power bill', 112, 'out', 90], ['Rent · Alex', 425, 'in', 200]],
    14: [['Sale · respray', 1200, 'in', 3], ['Sale · turbo kit', 8500, 'in', 9], ['Parts order', 3920, 'out', 30], ['Paycheck · Alex', 1850, 'out', 26]],
  };
  for (const [id, rows] of Object.entries(BANK_TX)) {
    let bal = bank.accounts.find((a) => a.id === +id).balance;
    bank.tx[id] = rows.map(([text, amount, dir, minsAgo]) => {
      const row = { id: ++bank.next, amount, dir, text, time: t0 - minsAgo * 60, balance: bal };
      bal += dir === 'in' ? -amount : amount;
      return row;
    });
  }
  // ---- jobs (server/business.lua answers these from whip_core's jobs, with the player as `by`): Alex manages LS Customs,
  // cooks at Cluckin' Bell, and is an officer at a job that puts people on duty itself. The jobs system's rules: the
  // permissions, and nothing at or above your own level (level 100 does anything).
  const jobs = {
    7: { id: 7, name: 'Los Santos Customs', owner: 3, selfClock: true, declared: { tune: 'Tune customer cars' },
      roles: [{ roleId: 71, name: 'Owner', level: 100, permissions: {} },
        { roleId: 72, name: 'Manager', level: 50, permissions: { canHire: true, canFire: true, canDemote: true, canManage: true, tune: true, bankAccess: 'withdraw' } },
        { roleId: 73, name: 'Mechanic', level: 20, permissions: { tune: true, bankAccess: 'deposit' } },
        { roleId: 75, name: 'Accountant', level: 10, permissions: { bankAccess: 'manager' } },   // more than Alex: he can't give it
        { roleId: 74, name: 'Apprentice', level: 1, permissions: {} }],
      staff: { 7: { roleId: 72, onDuty: true }, 15: { roleId: 73, onDuty: true }, 12: { roleId: 73, onDuty: false }, 21: { roleId: 74, onDuty: false } } },
    8: { id: 8, name: 'Cluckin\' Bell', owner: null, selfClock: true, declared: {},
      roles: [{ roleId: 81, name: 'Boss', level: 100, permissions: {} }, { roleId: 82, name: 'Cook', level: 1, permissions: {} }],
      staff: { 7: { roleId: 82, onDuty: false }, 9: { roleId: 81, onDuty: true } } },
    9: { id: 9, name: 'LSPD', owner: null, selfClock: false, declared: { cuff: 'Cuff suspects' },
      roles: [{ roleId: 91, name: 'Chief', level: 100, permissions: {} }, { roleId: 92, name: 'Officer', level: 20, permissions: { cuff: true } }],
      staff: { 7: { roleId: 92, onDuty: false } } },
  };
  const jobNames = { 3: 'Benny Ortiz', 7: me.name, 9: 'Sofia Reyes', 12: 'Marcus Lee', 15: 'Jules Park', 21: 'Dante Rivera', 1042: 'Ava Chen' };
  const jrole = (j, id) => j.roles.find((r) => r.roleId === +id);
  const jmine = (id) => { const j = jobs[id]; const e = j && j.staff[7]; if (!e) throw new Error('You do not work there'); return { j, r: jrole(j, e.roleId), e }; };
  const jcan = (r, p) => r.level >= 100 || !!(r.permissions && r.permissions[p]);
  const joutranks = (r, level) => r.level >= 100 || level < r.level;
  const jsorted = (j) => [...j.roles].sort((a, b) => b.level - a.level);
  // never more than you have (whip_core's actorCovers): what Alex's rank holds, and may he hand out `role`
  const JBANK = { none: 0, view: 1, deposit: 2, withdraw: 3, manager: 4 };
  const jknown = (j) => ['canHire', 'canFire', 'canPromote', 'canDemote', 'canManage', ...Object.keys(j.declared)];
  const jholds = (j, r) => ({ perms: Object.fromEntries(jknown(j).filter((k) => jcan(r, k)).map((k) => [k, true])),
    bank: r.level >= 100 ? 'manager' : (r.permissions.bankAccess || 'none') });
  const jcovers = (j, r, perms, before = {}) => {
    if (r.level >= 100) return true;
    const h = jholds(j, r);
    if (jknown(j).some((k) => perms[k] === true && before[k] !== true && !h.perms[k])) return false;
    const give = JBANK[perms.bankAccess] || 0;
    return !(give > (JBANK[before.bankAccess] || 0) && give > JBANK[h.bank]);
  };
  const POWER = 'That rank can do more than yours: you cannot give more than you have';
  const bacct = (id) => bank.accounts.find((a) => a.id === +id);
  const bankLog = (a, dir, amount, text) => { (bank.tx[a.id] = bank.tx[a.id] || []).unshift({ id: ++bank.next, amount, dir, text, time: S(), balance: a.balance }); };
  const bankMine = (id) => { const a = bacct(id); if (!a) throw new Error('That account is not yours'); return a; };
  let settings = null;
  try { settings = JSON.parse(localStorage.getItem('whip_phone_preview_settings') || 'null'); } catch (e) { settings = null; }
  // the home screen's arrangement (the SIM's, in game: whip_phone:home:save)
  let home = null;
  try { home = JSON.parse(localStorage.getItem('whip_phone_preview_home') || 'null'); } catch (e) { home = null; }
  const calls = {};
  // the SIM's block list (server/blocks.lua): a blocked number's texts and calls never reach the page
  let blocks = [];
  const isBlocked = (n) => blocks.some((b) => b.number === digits(n));

  const voiceUp = {}, voiceStore = {};
  const push = (module, event, data) => bridge && bridge.emit({ type: 'push', module, event, data });
  let skillTest = null;   // the Skill Check Tester's phone game playing now (whip_phone:skilltest:run)
  let shown = 'hidden';   // what the page says is showing ('state'): a held game folds back to it, as Lua does
  const threadList = () => Object.entries(msgs).map(([number, list]) => {
    const l = list[list.length - 1];
    return { number, unread: unread[number] || 0, last: l ? { text: l.text, time: l.time, me: l.me } : null };
  }).sort((a, b) => (b.last ? b.last.time : 0) - (a.last ? a.last.time : 0));
  const addRecent = (number, dir, duration = 0) => { recents.unshift({ id: ++nextId, number, dir, time: S(), duration }); };
  const endCall = (id, state, reason) => {
    const c = calls[id];
    if (!c || c.done) return;
    c.done = true;
    if (c.dir === 'in' && state === 'missed') addRecent(c.number, 'missed');
    else addRecent(c.number, c.dir, c.start ? S() - c.start : 0);
    push('phone', 'state', { callId: id, state, reason });
  };

  // Gallery photos for the preview: little drawn scenes (a sky, a sun, hills) as SVG data URLs
  const mockPhoto = (i) => {
    const skies = [['#1e3a8a', '#f97316'], ['#0f172a', '#38bdf8'], ['#4c1d95', '#f472b6'], ['#064e3b', '#facc15'], ['#7c2d12', '#fde68a']];
    const [a, b] = skies[i % skies.length];
    const svg = `<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 720 405'><defs><linearGradient id='g' x1='0' y1='0' x2='0' y2='1'><stop offset='0' stop-color='${a}'/><stop offset='1' stop-color='${b}'/></linearGradient></defs><rect width='720' height='405' fill='url(#g)'/><circle cx='${160 + i * 90 % 400}' cy='150' r='48' fill='#fff7' /><path d='M0 330 Q180 250 360 320 T720 300 V405 H0z' fill='#0008'/><path d='M0 370 Q240 320 480 360 T720 350 V405 H0z' fill='#000a'/></svg>`;
    return 'data:image/svg+xml;base64,' + btoa(svg);
  };
  let photos = [0, 1, 2, 3].map((i) => ({ id: 100 + i, thumb: mockPhoto(i + 1), image: mockPhoto(i + 1), time: Math.floor(Date.now() / 1000) - i * 5400 }));
  // group chats (server/groups.lua): one made by Sofia, with a photo and a shared location in it
  const atts = {};
  let attId = 900;
  const mockAtt = (photo, loc) => {
    if (photo) { const p = photos.find((x) => x.id === +photo); if (!p) throw new Error('That photo is gone'); const id = ++attId; atts[id] = p; return { id, kind: 'photo', thumb: p.thumb }; }
    if (loc) return { id: ++attId, kind: 'loc', x: 215.4, y: -810.2, label: (loc.label || 'Shared location') };
    return undefined;
  };
  const gT = Math.floor(Date.now() / 1000);
  atts[800] = photos[2];
  let groups = [{ id: 501, name: 'Saturday Crew', owner: '6895550148', members: ['6895550148', '6895550142', '6895550192', '0415550177'], read: 3, msgs: [
    { id: 1, from: '6895550148', text: 'created', system: true, time: gT - 7200 },
    { id: 2, from: '6895550148', text: 'added:6895550142', system: true, time: gT - 7190 },
    { id: 3, from: '6895550148', text: 'Who is in for the meet tonight?', time: gT - 3600 },
    { id: 4, from: '6895550192', text: 'Me, if the Sultan is done by then', time: gT - 3400 },
    { id: 41, from: '6895550192', text: 'Photo', time: gT - 3350, att: { id: 800, kind: 'photo', thumb: photos[2].thumb } },
    { id: 5, from: '6895550142', text: 'Count me in', time: gT - 3300 },
    { id: 6, from: '0415550177', text: 'Location', time: gT - 900, att: { id: 801, kind: 'loc', x: -1612.4, y: -1046.1, label: 'Del Perro Pier, Del Perro' } },
    { id: 7, from: '0415550177', text: 'Here at 10', time: gT - 880 },
  ]}];
  const groupOut = (g) => {
    const l = g.msgs[g.msgs.length - 1];
    return { id: g.id, name: g.name, owner: g.owner, members: g.members, unread: g.msgs.slice(g.read).filter((m) => !m.system && m.from !== me.number).length,
      last: l && { text: l.text, time: l.time, me: l.from === me.number, from: l.from, system: !!l.system } };
  };

  // documents (server/documents.lua): a dealer's bill of sale to sign, a lease signed by both, a note of mine
  const dT = Math.floor(Date.now() / 1000);
  let docs = [
    { id: 701, ownerCharId: 0, issuer: 'Premium Deluxe Motorsport', title: 'Bill of Sale: Karin Sultan', updatedAt: dT - 600,
      body: 'Seller: Premium Deluxe Motorsport, Rockford Hills\nBuyer: Alex Carter\n\nVehicle: Karin Sultan\nPlate: 84KQR213\nPrice: $42,500 (paid in full)\n\nThe vehicle is sold as seen. The buyer has had a test drive and accepts its condition. Registration passes to the buyer when this bill is signed.',
      parties: [{ charId: 7, name: 'Alex Carter', canEdit: false, mustSign: true }] },
    { id: 702, ownerCharId: 12, title: 'Apartment lease: Alta St 4B', updatedAt: dT - 86400 * 2, sealedAt: dT - 86400 * 2,
      body: 'Landlord: Sofia Reyes\nTenant: Alex Carter\n\nRent: $1,200 a week, due Mondays.\nNo pets bigger than a cat. No parties after 2am.',
      parties: [{ charId: 12, name: 'Sofia Reyes', mustSign: true, signedName: 'Sofia Reyes', signedAt: dT - 86400 * 2 - 3600 }, { charId: 7, name: 'Alex Carter', mustSign: true, signedName: 'Alex Carter', signedAt: dT - 86400 * 2 }] },
    { id: 703, ownerCharId: 7, title: 'Shopping list', updatedAt: dT - 3600 * 5, body: 'Repair kit\nTwo burgers\nGas for the Bison', parties: [] },
  ];
  const docOut = (d, full) => {
    const signed = d.parties.some((p) => p.signedAt), waiting = d.parties.filter((p) => p.mustSign && !p.signedAt).length, me7 = d.parties.find((p) => p.charId === 7);
    const owner = d.ownerCharId === 7, sealed = !!d.sealedAt;
    const o = { id: d.id, title: d.title, issuer: d.issuer, owner, ownerCharId: d.ownerCharId, updatedAt: d.updatedAt, sealed, sealedAt: d.sealedAt, waiting, signedAny: signed,
      canEdit: !sealed && !signed && (owner || !!(me7 && me7.canEdit)), canSign: !sealed && !!me7 && !!me7.mustSign && !me7.signedAt,
      parties: d.parties.map((p) => ({ ...p })), preview: d.body.slice(0, 90) };
    if (full) o.body = d.body;
    return o;
  };

  // lifeinvader (server/lifeinvader.lua)
  const lT = Math.floor(Date.now() / 1000);
  let liMe = { charId: 7, handle: 'alexc', name: 'Alex Carter', bio: 'Drives too fast. Pays on time.', avatar: null };
  const liAccounts = { 7: liMe, 12: { charId: 12, handle: 'sofiar', name: 'Sofia Reyes', bio: 'Landlord. Alta St.', avatar: 'https://r2.fivemanage.com/preview/sofia.jpg' },
    19: { charId: 19, handle: 'marcus_lee', name: 'Marcus Lee', bio: '', avatar: null }, 23: { charId: 23, handle: 'raysgarage', name: "Ray's Garage", bio: 'Repairs, tuning, no questions. Strawberry Ave.', avatar: null } };
  const liFollows = new Set([12]);
  let liPosts = [
    { id: 601, author: 23, text: 'Sultan rebuild done. Engine, brakes, the lot. Who is next?', thumb: photos[1].thumb, time: lT - 1800, likes: 14, liked: false, comments: 2 },
    { id: 602, author: 12, text: 'Apartment 4B on Alta St is taken, thanks everyone. 2C opens next month: text me.', thumb: null, time: lT - 5400, likes: 6, liked: true, comments: 0 },
    { id: 603, author: 19, text: 'Del Perro Pier at 10 tonight. Bring something fast.', thumb: null, time: lT - 9000, likes: 22, liked: false, comments: 1 },
    { id: 604, author: 7, text: 'Finally signed for the Sultan \u{1F697}', thumb: null, time: lT - 86400, likes: 9, liked: false, comments: 0 },
  ];
  const liComments = { 601: [{ id: 1, author: 19, text: 'Mine is next, the Bison is dying', time: lT - 1500 }, { id: 2, author: 7, text: 'Runs like new, thanks Ray', time: lT - 1200 }], 603: [{ id: 3, author: 12, text: 'Not on a school night', time: lT - 8000 }] };
  let liListings = [
    { id: 651, seller: 23, title: 'Set of sport rims, 18"', price: 2400, description: 'Off a Sultan. A small scratch on one, otherwise perfect.', phone: '6895550192', thumb: photos[2].thumb, sold: false, time: lT - 7200 },
    { id: 652, seller: 19, title: 'Bravado Bison, runs', price: 6500, description: 'Needs brakes. Cheap because I need the space.', phone: '0415550177', thumb: null, sold: false, time: lT - 86400 * 2 },
    { id: 653, seller: 12, title: 'Sofa, barely used', price: 300, description: 'Pick it up from Alta St.', phone: '6895550148', thumb: photos[0].thumb, sold: false, time: lT - 86400 * 3 },
  ];
  const liOut = (ps) => ({ posts: ps.map((p) => ({ ...p, mine: p.author === 7 })), authors: liAccounts });

  // ---- underground (server/underground.lua): an alias, two contracts, the market, a listing, a room, a plug-in section
  const ug = {
    alias: 'ghost_viper214',
    rooms: [{ id: 'general', label: 'General', text: 'Anything goes', last: { from: 'night_fox9', text: 'meet at the pier, 11', time: Math.floor(Date.now() / 1000) - 300 } },
      { id: 'market', label: 'Buy & Sell', text: 'Trades, deals and meets', last: { from: 'cold_raven77', text: 'who has a scanner? paying well', time: Math.floor(Date.now() / 1000) - 3600 } },
      { id: 'crews', label: 'Crews', text: 'Find a crew, or fill yours' }],
    sections: [{ id: 'racing', label: 'Street Racing', text: 'Meets, buy-ins and pink slips' }],
    contracts: [
      { id: 2, title: 'Boost a Sultan RS', text: 'Clean, no scratches. Drop it at the ||Elysian Island docks|| by the old crane. No trackers.', reward: '$6,500', tag: 'Boosting', until: Math.floor(Date.now() / 1000) + 3600 },
      { id: 1, title: 'Package to Sandy Shores', text: 'Do not open it. Do not get stopped.', reward: '$2,200', tag: 'Courier' },
    ],
    items: [{ id: 'lockpick', label: 'Lockpicks (3)', price: 450, note: 'For locks that are not yours' }, { id: 'armour', label: 'Body armour', price: 1800, note: 'No questions' },
      { id: 'bandage', label: 'Field bandages (5)', price: 300, note: 'Off the books' }, { id: 'duffle', label: 'Duffle bag', price: 350, note: 'Carries what you take' }],
    orders: [], listings: [{ id: 5, seller: 'cold_raven77', title: 'Police scanner', price: 4000, text: 'Hears everything on Mission Row. Cash only, meet in person.', time: Math.floor(Date.now() / 1000) - 5400, mine: false }],
    msgs: { 'room:general': [{ id: 1, from: 'cold_raven77', mine: false, text: 'anyone running tonight?', time: Math.floor(Date.now() / 1000) - 600 }, { id: 2, from: 'night_fox9', mine: false, text: 'meet at the pier, 11', time: Math.floor(Date.now() / 1000) - 300 }] },
    races: [{ id: 'r1', title: 'Vinewood Hills sprint', sub: '4 racers · tonight 23:00', value: '$5,000 buy-in', tag: 'Sprint', actions: [{ id: 'join', label: 'Join' }] },
      { id: 'r2', title: 'Pink slip: Zentorno vs ?', sub: 'Winner keeps the car', value: 'Pink slip', tag: 'Pink slip', actions: [{ id: 'join', label: 'Challenge' }] }],
  };
  const handlers = {
    // ---- 911 (server/emergency.lua): this preview is on duty at the police, with one open call
    'whip_phone:emergency:me': () => ({ services: [{ id: 'police', label: 'Police', text: 'Crime, danger, a threat' }, { id: 'ems', label: 'EMS', text: 'Someone is hurt' }, { id: 'mechanic', label: 'Mechanic', text: 'A breakdown, a tow' }], duty: { id: 'police', label: 'Police' }, track: true }),
    'whip_phone:emergency:track': ({ number }) => (number === '2275550101' ? { found: true, x: 200, y: -900 } : { found: false }),
    'whip_phone:emergency:waypoint': () => true,
    'whip_phone:emergency:here': () => ({ label: 'Vespucci Blvd & San Andreas Ave, Pillbox Hill' }),
    'whip_phone:emergency:call': ({ service, text }) => { if (!service) throw new Error('Pick who you need'); return { id: 9, units: 2 }; },
    'whip_phone:emergency:calls': () => ({ calls: [{ id: 8, service: 'police', label: 'Police', text: 'Two guys breaking into a car outside the bank', place: 'Alta St, Pillbox Hill', number: '2275550101', time: Math.floor(Date.now() / 1000) - 120, responders: 1, mine: false }] }),
    'whip_phone:emergency:respond': () => ({ ok: true }),
    'whip_phone:emergency:ring': () => new Promise((r) => setTimeout(() => r(true), 3500)),
    // ---- AirDrop (server/airdrop.lua): two people near; sending one shows, a moment later, an offer coming the other way
    'whip_phone:gallery:airdropNearby': () => ({ people: [{ src: 2, name: 'Sofia Reyes', dist: 2 }, { src: 3, name: 'Ray Torres', dist: 4 }] }),
    'whip_phone:phone:airdropNearby': () => ({ people: [{ src: 2, name: 'Sofia Reyes', dist: 2 }, { src: 3, name: 'Ray Torres', dist: 4 }] }),
    'whip_phone:gallery:airdrop': () => { setTimeout(() => bridge && bridge.emit({ type: 'notify', notification: { app: 'airdrop', key: 'offer7', kind: 'command', persist: true, title: 'AirDrop',
      text: 'Sofia Reyes wants to share a photo', data: { offer: 7 }, actions: [{ act: 'decline', label: 'Decline', tone: 'reject', icon: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round"><path d="M6 6l12 12M18 6 6 18"/></svg>' }, { act: 'accept', label: 'Accept', tone: 'accept', icon: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12.5l4.5 4.5L19 7"/></svg>' }] } }), 1200); return { sent: true }; },
    'whip_phone:phone:airdrop': () => ({ sent: true }),
    'whip_phone:airdrop:accept': () => ({ kind: 'photo' }),
    'whip_phone:airdrop:decline': () => true,
    // ---- the PIN lock (server/pin.lua): ?pin=1 in the preview opens a stranger's locked phone; its PIN is 1234
    'whip_phone:settings:pin:state': () => ({ owner: true, set: mockPin != null }),
    'whip_phone:settings:pin:set': ({ pin, old }) => { if (mockPin != null && old !== mockPin) throw new Error('The old PIN is wrong'); mockPin = pin; return true; },
    'whip_phone:settings:pin:clear': ({ old }) => { if (old !== mockPin) throw new Error('The PIN is wrong'); mockPin = null; return true; },
    'whip_phone:pin:unlock': ({ pin }) => { if (pin !== '1234') throw new Error('Wrong PIN (4 left)'); pinLocked = false; setTimeout(() => bridge && bridge.emit({ type: 'session', session: sessionNow() }), 50); return true; },
    // ---- underground
    'whip_phone:underground:access': () => ({ on: true }),
    'whip_phone:underground:wipe': () => true,
    'whip_phone:underground:me': () => ({ alias: ug.alias, rooms: ug.rooms, sections: ug.sections }),
    'whip_phone:underground:contracts': () => ({ contracts: ug.contracts }),
    'whip_phone:underground:accept': ({ id }) => { const c = ug.contracts.find((x) => x.id === +id); if (!c) throw new Error('That job is gone'); c.taken = true; return { ok: true, message: 'Check your messages for the details' }; },
    'whip_phone:underground:market': () => ({ items: ug.items }),
    'whip_phone:underground:orders': () => ({ orders: ug.orders }),
    'whip_phone:underground:buy': ({ id }) => { const m = ug.items.find((x) => x.id === id); if (!m) throw new Error('Not for sale');
      const o = { id: ug.orders.length + 1, label: m.label, price: m.price, where: 'Popular St & Olympic Fwy', x: 810, y: -1352, time: Math.floor(Date.now() / 1000) }; ug.orders.unshift(o); return { order: o }; },
    'whip_phone:underground:waypoint': () => true,
    'whip_phone:underground:listings': () => ({ listings: ug.listings }),
    'whip_phone:underground:list': ({ title, price, text }) => { if (!title) throw new Error('What are you selling?'); const l = { id: Date.now(), seller: ug.alias, title, price: +price || 0, text, time: Math.floor(Date.now() / 1000), mine: true }; ug.listings.unshift(l); return l; },
    'whip_phone:underground:unlist': ({ id }) => { ug.listings = ug.listings.filter((l) => l.id !== +id); return true; },
    'whip_phone:underground:threads': () => ({ threads: Object.keys(ug.msgs).filter((k) => k.startsWith('dm:')).map((k) => { const m = ug.msgs[k][ug.msgs[k].length - 1]; return { with: k.slice(3), last: m.text, time: m.time }; }) }),
    'whip_phone:underground:messages': ({ room, with: w }) => ({ messages: ug.msgs[room ? 'room:' + room : 'dm:' + w] || [] }),
    'whip_phone:underground:send': ({ room, with: w, text }) => { const k = room ? 'room:' + room : 'dm:' + w; const m = { id: Date.now(), from: ug.alias, mine: true, text, time: Math.floor(Date.now() / 1000) };
      (ug.msgs[k] = ug.msgs[k] || []).push(m); return { ...m, room, with: w }; },
    'whip_phone:underground:section': () => ({ entries: ug.races, text: 'Races posted by the crews. Buy-ins are held until the finish.' }),
    'whip_phone:underground:act': ({ entry }) => ({ ok: true, message: entry === 'r1' ? 'In. Be at the start by 22:55' : 'Challenge sent' }),
    // ---- core
    'whip_phone:contacts:list': () => contacts,
    'whip_phone:contacts:save': (c) => {
      const number = digits(c.number);
      if (!c.name || number.length < 3) throw new Error('Name and number are required');
      const ex = c.id != null ? contacts.find((x) => String(x.id) === String(c.id)) : null;
      if (ex) Object.assign(ex, { name: c.name, number }); else contacts.push({ id: ++nextId, name: c.name, number });
      push('contacts', 'changed');
      return ex || contacts[contacts.length - 1];
    },
    'whip_phone:contacts:delete': ({ id }) => { const i = contacts.findIndex((x) => String(x.id) === String(id)); if (i >= 0) contacts.splice(i, 1); return true; },
    'whip_phone:settings:save': (s) => { settings = s; try { localStorage.setItem('whip_phone_preview_settings', JSON.stringify(s)); } catch (e) { /* private window */ } return true; },
    'whip_phone:home:save': ({ home: h }) => { home = h; try { localStorage.setItem('whip_phone_preview_home', JSON.stringify(h)); } catch (e) { /* private window */ } return true; },
    // My card (server/card.lua): a name and a picture link with its framing; the real server takes only accepted sites
    'whip_phone:settings:card': ({ name, picture, frame }) => {
      name = String(name || '').trim(); picture = String(picture || '').trim();
      if (picture && !/^https:\/\/[A-Za-z0-9.-]+\/[A-Za-z0-9\-._/]+$/.test(picture)) throw new Error('That link is not a picture\'s address');
      me.card = name || picture ? { name: name || undefined, picture: picture || undefined, frame: picture ? frame : undefined } : null;
      return me.card || {};
    },
    // the SIM page (Settings > SIM): the character's numbers, lockable (server/contract.lua)
    'whip_phone:settings:numbers': () => {
      const mine = myNumbers.find((x) => x.number === me.number);
      return { current: me.number, state: mine && mine.locked ? 'locked' : 'ok', currentMine: !!mine, currentLocked: !!(mine && mine.locked), numbers: myNumbers };
    },
    'whip_phone:settings:lock': ({ number, locked }) => {
      const n = myNumbers.find((x) => x.number === number);
      if (!n) throw new Error('That is not your number');
      n.locked = !!locked;
      return true;
    },
    // the block list (server/blocks.lua), the latest first
    'whip_phone:blocks:list': () => blocks,
    'whip_phone:blocks:add': ({ number }) => {
      const n = digits(number);
      if (n.length !== 10) throw new Error('A phone number is 10 digits');
      if (n === me.number) throw new Error('You cannot block your own number');
      if (!isBlocked(n)) blocks.unshift({ number: n, time: S() });
      return true;
    },
    'whip_phone:blocks:remove': ({ number }) => { const n = digits(number); blocks = blocks.filter((b) => b.number !== n); return true; },
    // ---- the Skill Check Tester (server/skilltest.lua; a developer app): config.lua's numbers, and a test played as
    // Lua plays it (client/main.lua): a phone game held on the phone, the ring answered after a moment
    'whip_phone:skilltest:settings': () => ({ ring: SKILL_RING, games: SKILL_GAMES }),
    'whip_phone:skilltest:run': ({ game, level, settings }) => {
      if (game === 'ring') {
        setTimeout(() => push('skilltest', 'result', { game, level, passed: Math.random() < 0.6, why: 'failed', ms: 2400 + Math.round(Math.random() * 3000) }), 1200);
        return true;
      }
      const g = SKILL_GAMES.find((x) => x.key === game);
      if (!g) throw new Error('There is no such skill check');
      skillTest = { game, level, was: shown };
      bridge && bridge.emit({ type: 'force', app: 'skillcheck', args: { game, level, cfg: settings, label: g.name, goal: g.goal } });
      return true;
    },
    // ---- phone
    'whip_phone:phone:recents': () => recents,
    'whip_phone:phone:dial': ({ number }) => {
      const n = digits(number);
      if (n.length < 7) throw new Error('Number not in service');
      if (n === me.number) throw new Error('You can’t call yourself');
      const id = ++nextId;
      calls[id] = { number: n, dir: 'out' };
      setTimeout(() => !calls[id].done && push('phone', 'state', { callId: id, state: 'ringing' }), 500);
      if (n === '6895550192') setTimeout(() => endCall(id, 'missed', 'No answer'), 7000);                 // Ray never picks up
      else setTimeout(() => { if (!calls[id].done) { calls[id].start = S(); push('phone', 'state', { callId: id, state: 'active', startedAt: calls[id].start }); } }, 2800);
      return { callId: id, state: 'dialing' };
    },
    'whip_phone:phone:answer': ({ callId }) => { const c = calls[callId]; if (!c || c.done) throw new Error('The call ended'); c.start = S(); return { state: 'active', startedAt: c.start }; },
    'whip_phone:phone:decline': ({ callId }) => { endCall(callId, 'declined'); return true; },
    'whip_phone:phone:end': ({ callId }) => { endCall(callId, 'ended'); return true; },
    'whip_phone:phone:addToCall': ({ callId, number }) => {
      const c = calls[callId]; if (!c || c.done) throw new Error('Not in a call');
      const n = digits(number);
      c.extra = c.extra || [];
      c.extra.push({ number: n, state: 'ringing' });
      const send = () => push('phone', 'members', { callId, members: [{ number: c.number, state: 'active' }, ...c.extra] });
      send();
      setTimeout(() => { const x = c.extra.find((e) => e.number === n); if (x && !c.done) { x.state = 'active'; send(); } }, 2500);
      return true;
    },
    'whip_phone:phone:mute': () => true,
    'whip_phone:phone:speaker': () => true,
    'whip_phone:phone:dtmf': () => true,
    // ---- messages
    'whip_phone:messages:threads': () => threadList(),
    'whip_phone:messages:thread': ({ number }) => msgs[digits(number)] || [],
    'whip_phone:messages:read': ({ number }) => { unread[digits(number)] = 0; return true; },
    'whip_phone:messages:send': ({ number, text }) => {
      const n = digits(number);
      if (!String(text || '').trim()) throw new Error('Empty message');
      const m = { id: ++nextId, me: true, text: String(text).slice(0, 500), time: S() };
      (msgs[n] = msgs[n] || []).push(m);
      const pool = REPLIES[n];
      if (pool) setTimeout(() => receive(n, pick(pool)), 2400);   // contacts write back in the preview
      return { id: m.id, time: m.time };
    },
    // ---- group chats + attachments (Royal Phone's extras, server/groups.lua)
    'whip_phone:messages:groups': () => groups.map(groupOut),
    'whip_phone:messages:group': ({ id }) => { const g = groups.find((x) => x.id === +id); if (!g) throw new Error('You are not in that group'); return g.msgs.map((m) => ({ ...m, me: m.from === me.number })); },
    'whip_phone:messages:groupRead': ({ id }) => { const g = groups.find((x) => x.id === +id); if (g) g.read = g.msgs.length; return true; },
    'whip_phone:messages:groupSend': ({ id, text, photo, loc }) => {
      const g = groups.find((x) => x.id === +id);
      if (!g) throw new Error('You are not in that group');
      const m = { id: ++nextId, from: me.number, text: String(text || '').trim() || (photo ? 'Photo' : 'Location'), time: S(), att: mockAtt(photo, loc) };
      g.msgs.push(m); g.read = g.msgs.length;
      if (!photo && !loc) setTimeout(() => { const r = { id: ++nextId, from: '6895550148', text: 'Haha nice', time: S() }; g.msgs.push(r); push('messages', 'group', { group: g.id, message: r }); }, 2600);
      return { ...m, me: true };
    },
    'whip_phone:messages:groupCreate': ({ name, members }) => {
      if (!String(name || '').trim()) throw new Error('Give the group a name');
      if (!members || !members.length) throw new Error('Add at least one other number');
      const g = { id: ++nextId, name: String(name).slice(0, 40), owner: me.number, members: [me.number, ...members], read: 1, msgs: [{ id: ++nextId, from: me.number, text: 'created', system: true, time: S() }] };
      groups.unshift(g);
      return groupOut(g);
    },
    'whip_phone:messages:groupEdit': ({ id, name, add, remove }) => {
      const g = groups.find((x) => x.id === +id);
      if (!g) throw new Error('You are not in that group');
      if (g.owner !== me.number) throw new Error('Only the one who made the group can change it');
      if (name) { g.name = name; g.msgs.push({ id: ++nextId, from: me.number, text: 'renamed:' + name, system: true, time: S() }); }
      for (const n of add || []) if (!g.members.includes(n)) { g.members.push(n); g.msgs.push({ id: ++nextId, from: me.number, text: 'added:' + n, system: true, time: S() }); }
      if (remove) { g.members = g.members.filter((n) => n !== remove); g.msgs.push({ id: ++nextId, from: me.number, text: 'removed:' + remove, system: true, time: S() }); }
      return true;
    },
    'whip_phone:messages:groupLeave': ({ id }) => { groups = groups.filter((x) => x.id !== +id); return true; },
    'whip_phone:messages:voiceUpload': ({ audio }) => { if (!/^data:audio\//.test(String(audio))) throw new Error('No recording'); const t = 'v' + (++nextId); voiceUp[t] = audio; return { token: t }; },
    'whip_phone:messages:voice': ({ id }) => { const a = voiceStore[+id]; if (!a) throw new Error('That recording is gone'); return { id, audio: a }; },
    'whip_phone:messages:sendAttach': ({ number, text, photo, loc, voice }) => {
      const n = digits(number);
      if (voice) {
        const audio = voiceUp[voice.token]; if (!audio) throw new Error('That recording did not arrive, record it again');
        const vid = ++nextId; voiceStore[vid] = audio;
        const m = { id: ++nextId, me: true, text: 'Voice message', time: S(), att: { id: vid, kind: 'voice', secs: voice.secs } };
        (msgs[n] = msgs[n] || []).push(m);
        return { id: m.id, time: m.time, att: m.att };
      }
      const m = { id: ++nextId, me: true, text: String(text || '').trim() || (photo ? 'Photo' : 'Location'), time: S(), att: mockAtt(photo, loc) };
      (msgs[n] = msgs[n] || []).push(m);
      return { id: m.id, time: m.time, att: m.att };
    },
    'whip_phone:messages:photo': ({ id }) => { const a = atts[+id]; if (!a) throw new Error('That photo is gone'); return { id, image: a.image }; },
    'whip_phone:messages:photos': () => photos.map(({ id, thumb }) => ({ id, thumb })),
    'whip_phone:messages:here': () => ({ label: 'Vespucci Blvd & San Andreas Ave, Pillbox Hill' }),
    'whip_phone:messages:waypoint': () => true,
    // ---- documents (Royal Phone's app, server/documents.lua); I am charId 7
    'whip_phone:documents:list': () => docs.map((d) => docOut(d, false)),
    'whip_phone:documents:get': ({ id }) => { const d = docs.find((x) => x.id === +id); if (!d) throw new Error('That document is gone'); return docOut(d, true); },
    'whip_phone:documents:save': ({ id, title, body }) => {
      let d = id && docs.find((x) => x.id === +id);
      if (d) { if (d.parties.some((p) => p.signedAt)) throw new Error('Someone has signed it: the text cannot change now'); Object.assign(d, { title: title || 'Untitled', body, updatedAt: S() }); }
      else { d = { id: ++nextId, ownerCharId: 7, title: title || 'Untitled', body, updatedAt: S(), parties: [] }; docs.unshift(d); }
      return docOut(d, true);
    },
    'whip_phone:documents:delete': ({ id }) => { docs = docs.filter((x) => x.id !== +id); return true; },
    'whip_phone:documents:nearby': () => [{ src: 12, name: 'Sofia Reyes', dist: 3 }, { src: 19, name: 'Marcus Lee', dist: 9 }],
    'whip_phone:documents:share': ({ id, src, charId, canEdit, mustSign }) => {
      const d = docs.find((x) => x.id === +id);
      const who = src === 12 ? { charId: 12, name: 'Sofia Reyes' } : src === 19 ? { charId: 19, name: 'Marcus Lee' } : charId ? { charId, name: 'Character #' + charId } : null;
      if (!who) throw new Error('Pick someone nearby, or type a character ID');
      d.parties = d.parties.filter((p) => p.charId !== who.charId).concat([{ ...who, canEdit: !!canEdit, mustSign: !!mustSign }]);
      return docOut(d, true);
    },
    'whip_phone:documents:unshare': ({ id, charId }) => { const d = docs.find((x) => x.id === +id); d.parties = d.parties.filter((p) => p.charId !== +charId); return docOut(d, true); },
    'whip_phone:documents:signSelf': ({ id, on }) => {
      const d = docs.find((x) => x.id === +id);
      d.parties = d.parties.filter((p) => p.charId !== 7);
      if (on) d.parties.unshift({ charId: 7, name: 'Alex Carter', canEdit: true, mustSign: true });
      return docOut(d, true);
    },
    'whip_phone:documents:sign': ({ id }) => {
      const d = docs.find((x) => x.id === +id), p = d.parties.find((x) => x.charId === 7);
      if (!p || !p.mustSign || p.signedAt) throw new Error('You are not asked to sign this');
      Object.assign(p, { signedName: 'Alex Carter', signedAt: S() });
      if (d.parties.every((x) => !x.mustSign || x.signedAt)) d.sealedAt = S();
      return docOut(d, true);
    },
    // ---- lifeinvader (Royal Phone's app, server/lifeinvader.lua); I am charId 7
    'whip_phone:lifeinvader:me': () => (liMe ? { account: { ...liMe, followers: 2, following: liFollows.size } } : { account: false, suggest: 'AlexCarter', name: 'Alex Carter' }),
    'whip_phone:lifeinvader:register': ({ handle, name, bio }) => { liMe = { charId: 7, handle, name, bio, avatar: null }; liAccounts[7] = liMe; return true; },
    'whip_phone:lifeinvader:editProfile': ({ name, bio, photo, clearAvatar }) => { Object.assign(liMe, { name, bio }); if (photo) liMe.avatar = photos.find((x) => x.id === +photo).thumb; if (clearAvatar) liMe.avatar = null; return true; },
    'whip_phone:lifeinvader:feed': ({ tab }) => liOut(liPosts.filter((p) => tab !== 'following' || p.author === 7 || liFollows.has(p.author))),
    'whip_phone:lifeinvader:profile': ({ charId }) => {
      const a = liAccounts[+charId]; if (!a) throw new Error('No such account');
      const ps = liPosts.filter((p) => p.author === +charId);
      return { ...liOut(ps), account: a, followers: 3 + (liFollows.has(+charId) ? 1 : 0), following: 4, followed: liFollows.has(+charId), postCount: ps.length, mine: +charId === 7 };
    },
    'whip_phone:lifeinvader:search': ({ q }) => Object.values(liAccounts).filter((a) => (a.handle + a.name).toLowerCase().includes(String(q).toLowerCase())),
    'whip_phone:lifeinvader:post': ({ text, photo }) => {
      const ph = photo && photos.find((x) => x.id === +photo);
      const p = { id: ++nextId, author: 7, text: text || '', thumb: ph ? ph.thumb : null, time: S(), likes: 0, liked: false, comments: 0 };
      liPosts.unshift(p); return liOut([p]);
    },
    'whip_phone:lifeinvader:deletePost': ({ id }) => { liPosts = liPosts.filter((p) => p.id !== +id); return true; },
    'whip_phone:lifeinvader:like': ({ id, on }) => { const p = liPosts.find((x) => x.id === +id); p.liked = on; p.likes += on ? 1 : -1; return { likes: p.likes, liked: on }; },
    'whip_phone:lifeinvader:comments': ({ id }) => ({ comments: (liComments[+id] || []).map((c) => ({ ...c, mine: c.author === 7 })), authors: liAccounts }),
    'whip_phone:lifeinvader:comment': ({ id, text }) => { const c = { id: ++nextId, author: 7, text, time: S() }; (liComments[+id] = liComments[+id] || []).push(c); const p = liPosts.find((x) => x.id === +id); if (p) p.comments++; return { ...c, mine: true }; },
    'whip_phone:lifeinvader:deleteComment': () => true,
    'whip_phone:lifeinvader:follow': ({ charId, on }) => { if (on) liFollows.add(+charId); else liFollows.delete(+charId); return true; },
    'whip_phone:lifeinvader:photo': ({ post, listing }) => { const t = post ? liPosts.find((p) => p.id === +post) : liListings.find((l) => l.id === +listing); return { image: t.thumb }; },
    'whip_phone:lifeinvader:photos': () => photos.map(({ id, thumb }) => ({ id, thumb })),
    'whip_phone:lifeinvader:market': ({ q, mine }) => ({ listings: liListings.filter((l) => (mine ? l.seller === 7 : !l.sold) && (!q || l.title.toLowerCase().includes(q.toLowerCase()))).map((l) => ({ ...l, mine: l.seller === 7 })), authors: liAccounts }),
    'whip_phone:lifeinvader:list': ({ title, price, description, photo }) => { const ph = photo && photos.find((x) => x.id === +photo); const l = { id: ++nextId, seller: 7, title, price, description, phone: me.number, thumb: ph ? ph.thumb : null, sold: false, time: S() }; liListings.unshift(l); return l; },
    'whip_phone:lifeinvader:listing': ({ id, sold, remove }) => { if (remove) liListings = liListings.filter((l) => l.id !== +id); else liListings.find((l) => l.id === +id).sold = !!sold; return true; },
    // ---- camera + gallery (Royal Phone's apps; in game the camera is client/camera.lua and the shot a real picture)
    'whip_phone:camera:start': () => true,
    'whip_phone:camera:stop': () => true,
    'whip_phone:camera:set': () => true,
    // the game's whole picture (here a drawn stand-in with a grid, so the cut-out can be checked), as TakeScreenshot gives it
    'whip_phone:camera:shoot': () => {
      const c = document.createElement('canvas'); c.width = innerWidth; c.height = innerHeight;
      const g = c.getContext('2d'), lg = g.createLinearGradient(0, 0, 0, c.height);
      lg.addColorStop(0, '#5d7a91'); lg.addColorStop(1, '#6b4f3a'); g.fillStyle = lg; g.fillRect(0, 0, c.width, c.height);
      g.strokeStyle = 'rgba(255,255,255,.35)'; g.lineWidth = 2;
      for (let x = 0; x < c.width; x += 100) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, c.height); g.stroke(); }
      for (let y = 0; y < c.height; y += 100) { g.beginPath(); g.moveTo(0, y); g.lineTo(c.width, y); g.stroke(); }
      g.fillStyle = '#ffd36b'; g.beginPath(); g.arc(c.width / 2, c.height / 2, 60, 0, 7); g.fill();
      return { shot: c.toDataURL('image/jpeg', 0.94) };
    },
    'whip_phone:camera:upload': ({ image, thumb }) => {
      if (!image || !thumb) throw new Error('That picture could not be kept');
      const p = { id: 100 + photos.length + 1, thumb, image, time: Math.floor(Date.now() / 1000) };
      photos.unshift(p);
      return { id: p.id, thumb: p.thumb, time: p.time };
    },
    'whip_phone:gallery:list': () => photos.map(({ id, thumb, time }) => ({ id, thumb, time })),
    'whip_phone:gallery:photo': ({ id }) => { const p = photos.find((x) => x.id === id); if (!p) throw new Error('That photo is gone'); return p; },
    'whip_phone:gallery:delete': ({ id }) => { photos = photos.filter((x) => x.id !== id); return true; },
    // ---- garage (Royal Phone's app; images are whip_media_previews', which only load in game)
    'whip_phone:garage:list': () => [
      { id: 11, name: 'Pegassi Zentorno', model: 'zentorno', plate: 'WHIP 042', state: 'out', where: 'Out on the street', trackable: true, image: 'https://cfx-nui-whip_media_previews/img/vehicles/zentorno.webp', fuel: 64, engine: 96, body: 88 },
      { id: 12, name: 'Karin Sultan', model: 'sultan', plate: '84KQR213', state: 'garaged', where: 'Legion Square Garage', trackable: true, image: null, fuel: 100, engine: 100, body: 100, locked: true },
      { id: 13, name: 'Bravado Bison', model: 'bison', plate: '22FFG801', state: 'impounded', where: 'Impounded', trackable: false, image: null, fuel: 18, engine: 31, body: 42 },
    ],
    'whip_phone:garage:track': ({ id }) => { if (id === 13) throw new Error('Its location is unknown'); return { where: id === 11 ? 'Out on the street' : 'Legion Square Garage' }; },
    // ---- bank
    'whip_phone:bank:accounts': () => bank.accounts,
    'whip_phone:bank:requests': () => bank.requests,
    'whip_phone:bank:bills': () => ({ mine: bank.bills.mine, sent: bank.bills.sent, jobs: [{ key: 'mechanic', label: 'Road Service', max: 50000, fine: false }] }),
    'whip_phone:bank:billPay': ({ id, from }) => {
      const b = bank.bills.mine.find((x) => x.id === +id); if (!b || b.status !== 'open') throw new Error('That bill is closed');
      const a = bankMine(from); if (b.amount > a.balance) throw new Error('Insufficient funds');
      a.balance -= b.amount; bankLog(a, 'out', b.amount, `${b.from} bill: ${b.reason}`); b.status = 'paid'; b.closed = S(); return true;
    },
    'whip_phone:bank:billDecline': ({ id }) => { const b = bank.bills.mine.find((x) => x.id === +id); if (!b || !b.canDecline) throw new Error('This one has to be paid'); b.status = 'declined'; b.closed = S(); return true; },
    'whip_phone:bank:billCancel': ({ id }) => { const b = bank.bills.sent.find((x) => x.id === +id); if (b) { b.status = 'cancelled'; b.closed = S(); } return true; },
    'whip_phone:bank:billSend': ({ job, src, number, amount, reason }) => {
      const to = src ? (bank.nearby.find((p) => p.src === +src) || {}).name : 'Person #88';
      const b = { id: ++bank.next, job, from: 'Road Service', amount: +amount, reason, status: 'open', time: S(), to: to || 'Someone' };
      bank.bills.sent.unshift(b); return { id: b.id };
    },
    'whip_phone:bank:pay': ({ from, number, amount, message }) => {
      const a = bankMine(from), n = Math.floor(+amount);
      if (!(n >= 1)) throw new Error('Enter a whole number of dollars');
      if (String(number).replace(/\D/g, '').length !== 10) throw new Error('A phone number is 10 digits');
      if (n > a.balance) throw new Error('Insufficient funds');
      a.balance -= n; bankLog(a, 'out', n, message || 'Phone payment');
      return true;
    },
    'whip_phone:bank:request': ({ amount }) => { if (!(+amount >= 1)) throw new Error('Enter a whole number of dollars'); return true; },
    'whip_phone:bank:answerRequest': ({ id, pay }) => {
      const r = bank.requests.find((x) => x.id === +id);
      if (!r) throw new Error('That request is gone');
      bank.requests = bank.requests.filter((x) => x !== r);
      if (pay) { const a = bank.accounts[0]; a.balance -= r.amount; bankLog(a, 'out', r.amount, r.message || 'Payment request'); }
      return true;
    },
    'whip_phone:bank:account': ({ id }) => {
      const a = bankMine(id), r = RANKS[a.role];
      return { account: a, history: (bank.tx[a.id] || []).slice(0, 30),
        can: { transfer: r >= 3, share: r >= 4, close: a.role === 'owner' && !a.default && (a.type === 'savings' || a.type === 'shared') } };
    },
    'whip_phone:bank:transfer': ({ from, to, number, amount, message }) => {
      const a = bankMine(from), n = Math.floor(+amount);
      if (!(n >= 1)) throw new Error('Enter a whole number of dollars');
      if (RANKS[a.role] < 3) throw new Error('No withdraw permission on source account');
      let dest = null, destName;
      if (number != null) {
        let num = String(number).toUpperCase().replace(/\s/g, '');
        if (/^\d{6}$/.test(num)) num = 'WB-' + num;
        if (!/^WB-\d{6}$/.test(num)) throw new Error('An account number looks like WB-000000');
        dest = bank.accounts.find((x) => x.number === num);
        destName = dest ? dest.label : bank.elsewhere[num];
        if (!destName) throw new Error(`There is no account ${num}`);
      } else { dest = bank.accounts.find((x) => x.id === +to); if (!dest) throw new Error('Pick one of your accounts'); destName = dest.label; }
      if (dest && dest.id === a.id) throw new Error('That is the same account');
      if (n > a.balance) throw new Error('Insufficient funds');
      a.balance -= n; bankLog(a, 'out', n, message || `Transfer to ${destName}`);
      if (dest) { dest.balance += n; bankLog(dest, 'in', n, message || `Transfer from ${a.label}`); }
      return true;
    },
    'whip_phone:bank:access': ({ id }) => {
      const a = bankMine(id);
      if (RANKS[a.role] < 4) throw new Error('Only the owner and managers see who shares it');
      return (bank.access[a.id] || [{ charId: 7, name: me.name, role: a.role }]).map((p) => ({ ...p, me: p.charId === 7 }));
    },
    'whip_phone:bank:share': ({ id, role, src, charId }) => {
      const a = bankMine(id), list = bank.access[a.id] = bank.access[a.id] || [{ charId: 7, name: me.name, role: a.role }];
      if (!RANKS[role] || role === 'owner') throw new Error('Pick what they may do');
      const cid = src != null ? bank.srcChar[src] : +charId;
      if (src != null && !cid) throw new Error('They are not here any more');
      const name = bank.chars[cid];
      if (!name) throw new Error(`No character has the ID ${charId}`);
      if (RANKS[role] >= RANKS[a.role]) throw new Error('Cannot grant a role equal to or higher than your own');
      const ex = list.find((p) => p.charId === cid);
      if (ex && RANKS[ex.role] >= RANKS[a.role]) throw new Error('Cannot change the access of someone at or above your own level');
      if (ex) ex.role = role; else list.push({ charId: cid, name, role });
      return { name };
    },
    'whip_phone:bank:unshare': ({ id, charId }) => {
      const a = bankMine(id), list = bank.access[a.id] || [], i = list.findIndex((p) => p.charId === +charId);
      if (i < 0) throw new Error('They have no access');
      if (RANKS[list[i].role] >= RANKS[a.role]) throw new Error('Cannot revoke someone at or above your own level');
      list.splice(i, 1);
      return true;
    },
    'whip_phone:bank:nearby': () => bank.nearby,
    'whip_phone:bank:open': ({ label, type }) => {
      if (!String(label || '').trim()) throw new Error('Give the account a name');
      if (type !== 'savings' && type !== 'shared') throw new Error('Pick savings or shared');
      if (bank.accounts.filter((a) => a.role === 'owner' && (a.type === 'savings' || a.type === 'shared')).length >= 5) throw new Error('A character may have at most 5 savings and shared accounts');
      const a = { id: ++bank.next, number: 'WB-' + String(100000 + Math.floor(Math.random() * 899999)), label: String(label).slice(0, 50), type, balance: 0, role: 'owner', default: false, frozen: false };
      bank.accounts.push(a);
      return { id: a.id, number: a.number };
    },
    'whip_phone:bank:close': ({ id }) => {
      const a = bankMine(id);
      if (a.role !== 'owner') throw new Error('Only the owner can close this account');
      if (a.default) throw new Error('Cannot close default account');
      if (a.type !== 'savings' && a.type !== 'shared') throw new Error('Only a savings or shared account can be closed');
      if (a.balance > 0) throw new Error('Account must have zero balance');
      bank.accounts.splice(bank.accounts.indexOf(a), 1);
      return true;
    },
    // ---- business
    'whip_phone:business:jobs': () => Object.values(jobs).filter((j) => j.staff[7]).map((j) => { const r = jrole(j, j.staff[7].roleId);
      return { id: j.id, name: j.name, role: r.name, level: r.level, onDuty: j.staff[7].onDuty }; }).sort((a, b) => a.name.localeCompare(b.name)),
    'whip_phone:business:job': ({ id }) => {
      const { j, r, e } = jmine(id);
      const can = { hire: jcan(r, 'canHire'), fire: jcan(r, 'canFire'), promote: jcan(r, 'canPromote'), demote: jcan(r, 'canDemote'), manage: jcan(r, 'canManage') };
      const out = { job: { id: j.id, name: j.name, role: r.name, level: r.level, onDuty: e.onDuty, selfClock: j.selfClock }, can };
      if (!Object.values(can).some(Boolean)) return out;
      out.roles = jsorted(j).map((x) => ({ roleId: x.roleId, name: x.name, level: x.level, give: joutranks(r, x.level) && jcovers(j, r, x.permissions) }));
      out.staff = Object.entries(j.staff).map(([c, x]) => { const rr = jrole(j, x.roleId);
        return { charId: +c, name: jobNames[c] || 'Character #' + c, roleId: rr.roleId, role: rr.name, level: rr.level, onDuty: x.onDuty, me: +c === 7, owner: +c === j.owner }; });
      if (j.owner && !j.staff[j.owner]) out.staff.push({ charId: j.owner, name: jobNames[j.owner], role: out.roles[0].name, level: out.roles[0].level, owner: true, unhired: true, onDuty: false });
      out.staff.sort((a, b) => b.level - a.level || a.name.localeCompare(b.name));
      return out;
    },
    'whip_phone:business:clockOn': ({ id }) => { const { j, e } = jmine(id); if (!j.selfClock) throw new Error('This job puts people on duty itself'); if (e.onDuty) throw new Error('Already on duty'); e.onDuty = true; return true; },
    'whip_phone:business:clockOff': ({ id }) => { const { e } = jmine(id); if (!e.onDuty) throw new Error('They are not on duty'); e.onDuty = false; return true; },
    'whip_phone:business:setRole': ({ id, charId, roleId }) => {
      const { j, r } = jmine(id), t = j.staff[charId], to = jrole(j, roleId);
      if (!t) throw new Error('They do not work there'); if (!to) throw new Error('No such role at that job');
      const from = jrole(j, t.roleId), up = to.level > from.level;
      if (!jcan(r, up ? 'canPromote' : 'canDemote')) throw new Error('Your role is not allowed to do that');
      if (+charId === 7 || !joutranks(r, from.level) || !joutranks(r, to.level)) throw new Error('They (or that role) outrank you');
      if (!jcovers(j, r, to.permissions, from.permissions)) throw new Error(POWER);
      t.roleId = to.roleId; return true;
    },
    'whip_phone:business:fire': ({ id, charId }) => {
      const { j, r } = jmine(id), t = j.staff[charId];
      if (!t) throw new Error('They do not work there');
      if (!jcan(r, 'canFire')) throw new Error('Your role is not allowed to do that');
      if (!joutranks(r, jrole(j, t.roleId).level)) throw new Error('They (or that role) outrank you');
      delete j.staff[charId]; return true;
    },
    'whip_phone:business:hire': ({ id, roleId, src, charId }) => {
      const { j, r } = jmine(id), to = jrole(j, roleId);
      const cid = src != null ? bank.srcChar[src] : +charId;
      if (src != null && !cid) throw new Error('They are not here any more');
      if (!jobNames[cid] && !bank.chars[cid]) throw new Error(`No character has the ID ${charId}`);
      if (!to) throw new Error('No such role at that job');
      if (!jcan(r, 'canHire')) throw new Error('Your role is not allowed to do that');
      if (!joutranks(r, to.level)) throw new Error('They (or that role) outrank you');
      if (!jcovers(j, r, to.permissions)) throw new Error(POWER);
      if (j.staff[cid]) throw new Error('They already work there');
      j.staff[cid] = { roleId: to.roleId, onDuty: false }; jobNames[cid] = jobNames[cid] || bank.chars[cid];
      return { name: jobNames[cid] };
    },
    'whip_phone:business:nearby': () => bank.nearby,
    'whip_phone:business:roles': ({ id }) => {
      const { j, r } = jmine(id);
      if (!jcan(r, 'canManage')) throw new Error('Your rank does not manage the business');
      const perms = [['canHire', 'Hire'], ['canFire', 'Fire'], ['canPromote', 'Promote'], ['canDemote', 'Demote'], ['canManage', 'Manage the business']].map(([key, label]) => ({ key, label }))
        .concat(Object.entries(j.declared).map(([key, label]) => ({ key, label, custom: true })));
      const h = jholds(j, r);
      return { roles: jsorted(j).map((x) => structuredClone(x)), perms, level: r.level, have: { perms: h.perms, bank: h.bank } };
    },
    'whip_phone:business:saveRole': ({ id, roleId, name, level, permissions }) => {
      const { j, r } = jmine(id);
      if (!jcan(r, 'canManage')) throw new Error('Your role is not allowed to do that');
      name = String(name || '').trim(); level = Math.floor(+level);
      if (!name || name.length > 60) throw new Error('A role name is 1 to 60 characters');
      if (!(level >= 1 && level <= 100)) throw new Error('A role\'s level is a whole number from 1 to 100');
      const same = j.roles.find((x) => x.name.toLowerCase() === name.toLowerCase());
      if (same && same.roleId !== +roleId) throw new Error(`There is already a role called ${same.name}`);
      const clean = {};
      for (const [k, v] of Object.entries(permissions || {})) if (k === 'bankAccess') { if (v !== 'none') clean.bankAccess = v; } else if (v === true) clean[k] = true;
      if (roleId) {
        const role = jrole(j, roleId);
        if (!role) throw new Error('No such role at that job');
        if (!joutranks(r, role.level) || !joutranks(r, level)) throw new Error('They (or that role) outrank you');
        if (role.level >= 100 && level < 100 && !j.roles.some((x) => x !== role && x.level >= 100)) throw new Error('The job needs a level 100 role: its owner holds it');
        if (!jcovers(j, r, clean, role.permissions)) throw new Error(POWER);
        Object.assign(role, { name, level, permissions: clean });
        return { roleId: role.roleId };
      }
      if (!joutranks(r, level)) throw new Error('They (or that role) outrank you');
      if (!jcovers(j, r, clean)) throw new Error(POWER);
      const role = { roleId: ++nextId, name, level, permissions: clean };
      j.roles.push(role);
      return { roleId: role.roleId };
    },
    'whip_phone:business:deleteRole': ({ id, roleId }) => {
      const { j, r } = jmine(id), role = jrole(j, roleId);
      if (!role) throw new Error('No such role at that job');
      if (!jcan(r, 'canManage')) throw new Error('Your role is not allowed to do that');
      if (!joutranks(r, role.level)) throw new Error('They (or that role) outrank you');
      if (Object.values(j.staff).some((x) => x.roleId === role.roleId)) throw new Error('Move the people in that role to another role first');
      j.roles.splice(j.roles.indexOf(role), 1);
      return true;
    },
    // the example app from another resource (dev/example/app.js, ns example_garage)
    'example_atlas:places': () => PLACES,
    'example_atlas:me': () => me3d(),
    'example_atlas:waypoint': ({ id }) => { const p = PLACES.find((x) => x.id === id); if (!p) throw new Error('Unknown place'); return { x: p.x, y: p.y }; },
    'example_garage:cars': () => cars,
    'example_garage:toggle': ({ plate }) => {
      const c = cars.find((x) => x.plate === plate);
      if (!c) throw new Error('Not your car');
      if (c.state === 'impound') throw new Error('Pay the release fee at the LSPD impound first');
      c.state = c.state === 'garage' ? 'out' : 'garage';
      c.where = c.state === 'out' ? 'Pillbox Hill' : 'Alta St garage';
      return c;
    },
  };

  function receive(number, text) {
    if (isBlocked(number)) return;   // kept from this SIM, as the server does
    const m = { id: ++nextId, me: false, text, time: S() };
    (msgs[number] = msgs[number] || []).push(m);
    unread[number] = (unread[number] || 0) + 1;
    push('messages', 'incoming', { id: m.id, number, text, time: m.time });
  }

  let callVolume = 100;
  // the PIN lock: ?pin=1 opens the preview as someone holding a stranger's locked phone (its PIN: 1234)
  let mockPin = null, pinLocked = typeof location !== 'undefined' && new URLSearchParams(location.search).get('pin') === '1';
  const sessionNow = () => (pinLocked ? { sim: 'pin', name: 'Sofia Reyes', settings, home } : { ...me, settings, home });
  return {
    async post(name, data, b) {
      bridge = b;
      if (name === 'ready') {
        setTimeout(() => {
          b.emit({ type: 'init', config: {}, modules: modules.map((id) => (id === 'example' ? EXAMPLE : id === 'example3d' ? EXAMPLE_3D : { id, script: `modules/${id}/module.js` })) });
          if (modules.includes('example3d')) setInterval(() => { walk = (walk + 1) % WALK.length; push('atlas', 'moved', me3d()); }, 6000);
          b.emit({ type: 'session', session: sessionNow() });
        }, 0);
        return {};
      }
      if (name === 'request') {
        const h = handlers[data.name];
        await wait(90 + Math.random() * 160);                // a little network-ish latency
        if (!h) return { ok: false, reason: `No framework handler for ${data.name}` };
        try { return { ok: true, data: structuredClone(await h(data.args || {})) }; } catch (e) { return { ok: false, reason: e.message }; }
      }
      if (name === 'state' && data && typeof data.state === 'string') shown = data.state;
      if (name === 'forcedDone' && skillTest && data && data.app === 'skillcheck') {   // a tester's game ended: Lua lets go
        const t = skillTest, r = data.result || {};
        skillTest = null;
        b.emit({ type: 'unforce' });
        if (t.was === 'phone') b.emit({ type: 'open', mode: 'phone' });
        push('skilltest', 'result', { game: t.game, level: t.level, passed: r.passed === true, why: r.passed ? null : r.why, ms: r.ms, reason: r.reason });
        return {};
      }
      if (name === 'callVolume') {                            // the voice system's "Phone call volume" (Lua: client/main.lua)
        if (typeof data.value === 'number') callVolume = Math.max(0, Math.min(100, Math.round(data.value)));
        return { value: callVolume };
      }
      return {};                                              // close, state, typing: nothing to do without Lua
    },
    // ---- dev panel helpers: what the framework would push
    incomingText() { const c = pick(contacts); receive(c.number, pick(TEXTS)); },
    /** Sofia sends Alex $250: the bank's event refreshes an open Bank app, and the owner's phone says so */
    incomingMoney() {
      const a = bacct(11);
      a.balance += 250; bankLog(a, 'in', 250, 'Pizza money');
      push('bank', 'changed', { ids: [11] });
      bridge && bridge.emit({ type: 'notify', notification: { app: 'bank', title: a.label, text: 'Received $250 · Pizza money', kind: 'success', args: { id: 11 } } });
    },
    incomingCall() {
      const c = pick(contacts.filter((x) => x.number !== '6895550192' && !isBlocked(x.number))), id = ++nextId;
      if (!c) return;
      calls[id] = { number: c.number, dir: 'in' };
      push('phone', 'incoming', { callId: id, number: c.number });
      setTimeout(() => { if (calls[id] && !calls[id].start) endCall(id, 'missed', 'Missed call'); }, 20000);
    },
    frameworkNotify() {
      bridge && bridge.emit({ type: 'notify', notification: pick([
        { app: 'bank', title: 'Fleeca', text: '+$2,500.00 from Los Santos Customs', kind: 'success' },
        { app: 'garage', title: 'LSPD Impound', text: 'Your Pegassi Zentorno was towed from Vinewood Blvd.', kind: 'warning' },
        { app: 'jobs', title: 'Dispatch', text: 'New job: tow request on Route 68.', kind: 'command' },
        { app: 'system', title: 'Battery', text: '15% battery remaining.', kind: 'warning' },
      ]) });
    },
  };
}
