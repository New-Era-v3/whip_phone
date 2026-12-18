// The phone's look: CSS layered over the base stylesheet (variables + structural overrides), a default wallpaper and the
// OS name. It follows whip_core's design language: Night Glass surfaces with no blur and no gradients, Signal Blue only for "interactive / needs you", the white selection pill for "this one",
// Plus Jakarta Sans, soft-but-never-bubbly radii (20 panel / 12 pop / 11 row / 8 field / 6 button), dark only.
import { WHIP_FONTS } from './fonts.js';
import { ROYAL_FONTS } from './royal_fonts.js';
import { LS_FONTS } from './ls_fonts.js';

// ---- the whip wordmark (from whip_loadingscreen, pixel-traced). Holes are cut with even-odd so the world shows through.
const LETTERS = 'M62 83A33 33 0 0 1 128 83L128 211L169 211L169 50L235 50L235 211L276 211L276 50L342 50L342 277L117 277A55 55 0 0 1 62 222Z' +
  'M369 50H435V157H583V50H649V277H583V223H435V277H369Z' +
  'M710 50A33 33 0 0 1 743 83V244A33 33 0 0 1 677 244V83A33 33 0 0 1 710 50Z' +
  'M771 50H1001A50 50 0 0 1 1051 100V173A50 50 0 0 1 1001 223H897A33 33 0 0 1 897 157H985V116H837V277H771Z';
const I_LIGHTS = [83, 136.67, 190.33, 244];
const hole = (cx, cy, r) => `M${cx - r} ${cy}a${r} ${r} 0 1 0 ${2 * r} 0a${r} ${r} 0 1 0 ${-2 * r} 0Z`;
const LOGO_D = LETTERS + hole(95, 83, 26.5) + hole(897, 190, 26.5) + I_LIGHTS.map((y) => hole(710, y, 20)).join('');
/** WHIP wordmark: lit lights in the W and P; lights: true steps the I's four lights like the loading screen. */
export function whipLogo(cls = 'whip-logo', lights = false) {
  return `<svg class="${cls}" viewBox="58 46 997 235" role="img" aria-label="whip"><path fill="currentColor" fill-rule="evenodd" d="${LOGO_D}"/>` +
    `<circle cx="95" cy="83" r="20.5" fill="currentColor"/><circle cx="897" cy="190" r="20.5" fill="currentColor"/>` +
    (lights ? I_LIGHTS.map((y, i) => `<circle class="ilight" style="animation-delay:${(i * 0.45).toFixed(2)}s" cx="710" cy="${y}" r="20" fill="currentColor"/>`).join('') : '') + '</svg>';
}

// ---- shared whip rules
const INK = 'rgb(10,12,18)';
const WHIP = `
.os-screen,.os-screen.light{
  --font-ui:'Plus Jakarta Sans','Segoe UI',system-ui,sans-serif;--font-display:'Plus Jakarta Sans','Segoe UI',sans-serif;
  --font-head:'Plus Jakarta Sans','Segoe UI',sans-serif;--font-mono:'Plus Jakarta Sans','Segoe UI',sans-serif;
  --r-icon:16%;--r-card:12px;--r-tile:12px;--r-btn:8px;--r-dock:20px;--r-sheet:20px;--r-field:8px;
  --bg:${INK};--bg2:rgba(255,255,255,.04);--bg3:rgba(255,255,255,.07);--bg4:rgba(255,255,255,.12);
  --fill:rgba(255,255,255,.05);--fill2:rgba(255,255,255,.1);
  --text:rgba(255,255,255,.93);--text2:rgba(255,255,255,.5);--text3:rgba(255,255,255,.25);--sep:rgba(255,255,255,.08);
  --accent:#60a5fa;--green:#4ade80;--red:#f87171;--orange:#fbbf24;--yellow:#fbbf24;--purple:#a78bfa;--pink:#f472b6;--teal:#2dd4bf;--indigo:#818cf8;
  --bubble-them:rgba(255,255,255,.07);--glass:rgba(10,12,18,.9);--sb-color:rgba(255,255,255,.93);
  --pane:rgba(10,12,18,.75);--pane-raised:rgba(10,12,18,.9);--scrim:rgba(10,12,18,.78);--edge:rgba(255,255,255,.08);
  --lift:inset 0 1px 0 rgba(255,255,255,.05);--sh:0 4px 20px rgba(0,0,0,.4),inset 0 1px 0 rgba(255,255,255,.05);
  --sh-lg:0 8px 32px rgba(0,0,0,.5),inset 0 1px 0 rgba(255,255,255,.05);--sh-modal:0 20px 60px rgba(0,0,0,.6);
  --ease:cubic-bezier(.16,1,.3,1);--bounce:cubic-bezier(.34,1.4,.64,1);
  font-weight:500;
}
.os-screen .big-title{font-size:28px;font-weight:700;letter-spacing:-.3px}
.os-screen .list-h{font-size:10.5px;font-weight:700;letter-spacing:.9px;color:var(--text2)}
.os-screen .nav .back,.os-screen .nav .n-act{font-weight:600}
.os-screen .nav .n-title{font-weight:700;letter-spacing:-.2px}
/* surfaces: night glass, no blur, no gradients */
.os-screen .app,.os-screen .split>.side,.os-screen .split>.main,.os-screen .chat-h,.os-screen .composer,.os-screen .br{background:transparent}
.os-screen .tabbar,.os-screen .br-bar{background:rgba(10,12,18,.6);border-top:1px solid var(--edge)}
.os-screen .split>.side{border-right:1px solid var(--edge)}
.os-screen .list{background:rgba(255,255,255,.04);box-shadow:var(--lift)}
.os-screen .row:active{background:rgba(255,255,255,.05)}
.os-screen .row.sel,.os-screen .thread.sel,.os-screen .mail-row.sel{background:rgba(255,255,255,.93);color:${INK}}
.os-screen .row.sel .r-sub,.os-screen .row.sel .r-val,.os-screen .thread.sel .t-time,.os-screen .thread.sel .t-prev,.os-screen .mail-row.sel .mr-time,.os-screen .mail-row.sel .mr-p{color:rgba(10,12,18,.62)}
.os-screen .sw{background:rgba(255,255,255,.12);width:46px;height:28px;border-radius:9px}
.os-screen .sw::after{width:22px;height:22px;top:3px;left:3px;border-radius:7px;transition:transform .18s var(--bounce)}
.os-screen .sw.on{background:var(--accent)}
.os-screen .sw.on::after{transform:translateX(18px)}
.os-screen .row .r-ico{background:rgba(255,255,255,.07)!important;box-shadow:inset 0 0 0 1px rgba(255,255,255,.1);color:rgba(255,255,255,.93);border-radius:8px}
.os-screen .row.sel .r-ico{background:rgba(10,12,18,.08)!important;color:${INK}}
.os-screen .btn{height:40px;font-size:14.5px;font-weight:600;transition:opacity .1s}
.os-screen .btn:hover{opacity:.9}
.os-screen .btn.gray{background:rgba(255,255,255,.05);color:var(--text);box-shadow:inset 0 0 0 1px var(--edge)}
.os-screen .btn.red{background:rgba(248,113,113,.12);color:#f87171;box-shadow:inset 0 0 0 1px rgba(248,113,113,.5)}
.os-screen .btn.green{background:var(--green);color:${INK}}
.os-screen .seg{background:rgba(255,255,255,.05);border-radius:11px}
.os-screen .seg button{border-radius:9px;font-weight:600}
.os-screen .seg button.on{background:rgba(255,255,255,.93);color:${INK};box-shadow:none}
.os-screen .search{background:rgba(255,255,255,.05);font-size:15px}
.os-screen .bub.me{background:rgba(255,255,255,.93);color:${INK}}
.os-screen .bub.them{background:rgba(255,255,255,.07)}
.os-screen .composer .field{border-color:var(--edge);background:rgba(255,255,255,.03)}
.os-screen .notif{background:var(--pane);backdrop-filter:none;-webkit-backdrop-filter:none;box-shadow:var(--sh);border:1px solid var(--edge)}
.os-screen .notif .n-title{font-weight:700}
/* notifications = the capsule in its notification mode (whip_core capsule.js, 2026-10-07): the app's gauge in
   the first slot fills with the state colour as the capsule pops in and its glyph turns ink at 55% of the gauge; the
   text sits beside it. A stack of up to 3 (oldest on top); each pops in at its slot on the capsule's reveal curve,
   slides up a slot when the one above leaves, and the leaving one rises out. Always the full width of the phone screen
   (12px each side); the tablet uses that same phone width, centred. */
.os-screen .banner{--g:50px;--u:calc(var(--g) / 67);--state:rgba(255,255,255,.93);
  left:50%;right:auto;width:calc(100% - 24px);max-width:none;margin-left:0;
  gap:calc(var(--u) * 10);padding:calc(var(--u) * 4) calc(var(--u) * 26) calc(var(--u) * 4) calc(var(--u) * 8);border-radius:999px;
  background:rgba(10,12,18,.92);border:1px solid rgba(255,255,255,.08);box-shadow:0 4px 20px rgba(0,0,0,.4),inset 0 1px 0 rgba(255,255,255,.05);
  backdrop-filter:none;-webkit-backdrop-filter:none;     /* .92, not the HUD's .75: it sits over busy UI, not the world */
  --top:60px;--pitch:66px;top:calc(var(--top) + var(--i, 0) * var(--pitch));
  transform:translate(-50%,6px) scale(.5);opacity:0;
  transition:transform .6s cubic-bezier(.34,1.56,.64,1),opacity .25s,top .45s cubic-bezier(.16,1,.3,1)}
.os-screen .banner.on{transform:translate(-50%,0) scale(1);opacity:1}
.os-screen .banner.out{transform:translate(-50%,-6px) scale(.92);opacity:0;pointer-events:none;
  transition:transform .3s cubic-bezier(.4,0,1,1),opacity .25s,top .45s cubic-bezier(.16,1,.3,1)}
.os-screen.tablet .banner{--g:54px;--top:38px;--pitch:70px;width:366px}   /* = the phone's 390px screen less 24 */
.os-screen .banner::before{content:'';position:absolute;top:0;left:16%;right:16%;height:1px;pointer-events:none;
  background:linear-gradient(90deg,transparent,rgba(255,255,255,.1),transparent)}
.os-screen .banner[data-kind="command"]{--state:#60a5fa}
.os-screen .banner[data-kind="success"]{--state:#4ade80}
.os-screen .banner[data-kind="error"]{--state:#f87171}
.os-screen .banner[data-kind="warning"]{--state:#fbbf24}
.os-screen .banner[data-kind="call"]{--state:#4ade80}
.os-screen .banner .ico{width:var(--g);height:var(--g);font-size:var(--g);border-radius:50%;overflow:visible;background:none;box-shadow:none;
  color:#fff;transition:color .2s .25s}
.os-screen .banner .ico::before{content:'';position:absolute;inset:calc(6.5em / 67);border-radius:50%;
  background:linear-gradient(var(--state),var(--state)) bottom/100% 0% no-repeat,linear-gradient(160deg,#040508 0%,#070b14 48%,#14294a 100%);
  box-shadow:inset 0 0 0 calc(3em / 67) rgba(0,0,0,.55);transition:background-size .45s cubic-bezier(.16,1,.3,1) .15s}
.os-screen .banner .ico::after{display:block;content:'';position:absolute;inset:calc(4em / 67);border-radius:50%;background:none;
  border:calc(4em / 67) solid rgba(255,255,255,.55);box-shadow:0 0 0 calc(3em / 67) rgba(0,0,0,.9),0 0 calc(6em / 67) rgba(0,0,0,.85)}
.os-screen .banner .ico svg{position:relative;z-index:1;width:calc(34em / 67);height:calc(34em / 67);margin:0;transition:width .35s cubic-bezier(.16,1,.3,1) .15s,height .35s cubic-bezier(.16,1,.3,1) .15s}
.os-screen .banner:is(.on,.out) .ico{color:${INK}}
.os-screen .banner:is(.on,.out) .ico::before{background-size:100% 100%,auto}
.os-screen .banner:is(.on,.out) .ico svg{width:calc(36.85em / 67);height:calc(36.85em / 67)}
.os-screen .banner .b-main{flex:1 1 auto;min-width:0;text-shadow:0 1px 6px rgba(0,0,0,.8)}
.os-screen .banner .b-t{justify-content:flex-start;align-items:baseline;gap:8px;font-size:calc(var(--u) * 18);font-weight:700;line-height:1.25}
.os-screen .banner .b-t span{font-size:calc(var(--u) * 16);font-weight:500;opacity:1;color:var(--text2)}
.os-screen .banner .b-x{font-size:calc(var(--u) * 19.5);font-weight:500;line-height:1.3;opacity:1}
/* capsule buttons (notify actions, e.g. Decline / Answer on an incoming call): discs at the capsule's right end,
   gauge-sized, so the capsule reads gauge - text - buttons */
.os-screen .banner.has-acts{padding-right:calc(var(--u) * 8)}
.os-screen .banner .b-acts{display:flex;gap:calc(var(--u) * 10);margin-left:calc(var(--u) * 14);flex:none}
.os-screen .banner .b-act{width:calc(var(--u) * 56);height:calc(var(--u) * 56);border-radius:50%;display:grid;place-items:center;flex:none;
  background:rgba(255,255,255,.14);color:#fff;box-shadow:inset 0 0 0 1px rgba(255,255,255,.1);transition:transform .15s,filter .15s}
.os-screen .banner .b-act svg{width:46%;height:46%}
.os-screen .banner .b-act:hover{transform:scale(1.07);filter:brightness(1.08)}
.os-screen .banner .b-act:active{transform:scale(.94)}
.os-screen .banner .b-act.t-accept{background:#4ade80;color:${INK}}
.os-screen .banner .b-act.t-reject{background:#f87171;color:#fff}
.os-screen .banner .b-act.t-on{background:#fff;color:${INK}}
/* dock = whip's player stats capsule (whip_core status-hud.css, specs from Main McClaude 2026-10-07): a night-glass
   pill of gauge discs. All sizes come from the gauge unit: one gauge = 67, --g sets it per screen, --u = 1/67 of it. */
.os-screen .home .dock{--u:calc(var(--g) / 67);height:auto;left:50%;right:auto;transform:translateX(-50%);justify-content:flex-start;
  gap:calc(var(--u) * 4);padding:calc(var(--u) * 4) calc(var(--u) * 8);border-radius:999px;
  background:rgba(10,12,18,.75);border:1px solid rgba(255,255,255,.08);box-shadow:0 4px 20px rgba(0,0,0,.4),inset 0 1px 0 rgba(255,255,255,.05);
  backdrop-filter:none;-webkit-backdrop-filter:none}
.os-screen.phone .home .dock{--g:60px}
.os-screen.tablet .home .dock{--g:66px}
.os-screen.tablet.portrait .home .dock{--g:56px}
/* mouse & keyboard: the icons are 15% bigger (2026-10-07) */
.os-screen.mk.phone .home .dock{--g:69px}
.os-screen.mk.tablet .home .dock{--g:76px}
.os-screen.mk.tablet.portrait .home .dock{--g:64px}
.os-screen .home .dock::before{content:'';position:absolute;top:0;left:16%;right:16%;height:1px;pointer-events:none;
  background:linear-gradient(90deg,transparent,rgba(255,255,255,.1),transparent)}
/* a gauge: white ring with a black outline round a dark disc; the disc wears the icons' black-to-blue. Glyphs are
   34/67 of the gauge (the HUD's 25/67 read too small on app icons, 2026-10-07) */
.os-screen .home .dock .ico{width:var(--g);height:var(--g);font-size:var(--g);border-radius:50%;overflow:visible;background:none;box-shadow:none;
  color:#fff;transform:none;transition:color .25s}
.os-screen .home .dock .ico::before{content:'';position:absolute;inset:calc(var(--u) * 6.5);border-radius:50%;
  background:linear-gradient(#fff,#fff) bottom/100% 0% no-repeat,linear-gradient(160deg,#040508 0%,#070b14 48%,#14294a 100%);
  box-shadow:inset 0 0 0 calc(var(--u) * 3) rgba(0,0,0,.55);transition:background-size .45s cubic-bezier(.16,1,.3,1)}
.os-screen .home .dock .ico::after{display:block;content:'';position:absolute;inset:calc(var(--u) * 4);border-radius:50%;background:none;
  border:calc(var(--u) * 4) solid rgba(255,255,255,.55);box-shadow:0 0 0 calc(var(--u) * 3) rgba(0,0,0,.9),0 0 calc(var(--u) * 6) rgba(0,0,0,.85)}
.os-screen .home .dock .ico svg{position:relative;z-index:1;width:calc(var(--u) * 34);height:calc(var(--u) * 34)}
/* hover / keyboard highlight: the gauge fills from the bottom like a full stat and the glyph turns ink */
.os-screen.mk.in-mouse .home .dock .app-icon:hover .ico,.os-screen.mk .home .dock .app-icon.kf .ico{color:${INK};transform:none;box-shadow:none}
.os-screen.mk.in-mouse .home .dock .app-icon:hover .ico::before,.os-screen.mk .home .dock .app-icon.kf .ico::before{background-size:100% 100%,auto}
.os-screen .home .dock .div{width:1px;height:calc(var(--g) * .6);margin:0 calc(var(--u) * 4);background:rgba(255,255,255,.14)}
.os-screen .home .dock .badge{top:calc(var(--u) * -2);left:calc(50% + var(--g) * .32)}
.os-screen .lock-btn{background:var(--pane);backdrop-filter:none;-webkit-backdrop-filter:none;box-shadow:var(--sh)}
.os-screen .lock-btn.on{background:rgba(255,255,255,.93)}
.os-screen .lock-btn.on svg{filter:brightness(0)}
.os-screen .cc{background:var(--scrim);backdrop-filter:none;-webkit-backdrop-filter:none}
.os-screen .cc-tile{background:rgba(255,255,255,.07);box-shadow:var(--lift)}
.os-screen .cc-quad .cc-mini{background:rgba(255,255,255,.08)}
.os-screen .cc-quad .cc-mini.on,.os-screen .cc-tile.on{background:rgba(255,255,255,.93)!important}
.os-screen .cc-quad .cc-mini.on svg,.os-screen .cc-tile.on svg{filter:brightness(0) opacity(.85)}
.os-screen .cc-slider .fill{background:rgba(255,255,255,.93)}
.os-screen .cc-fold{background:var(--accent);color:#fff}
.os-screen .cc-fold svg{stroke:#fff}
.os-screen .toast{background:var(--pane-raised);box-shadow:var(--sh-lg);border:1px solid var(--edge)}
.os-screen .sheet{background:var(--pane-raised);box-shadow:var(--sh-modal);border-top:1px solid var(--edge)}
.os-screen .sheet-bg{background:var(--scrim)}
.os-screen .widget{box-shadow:var(--sh);border:1px solid var(--edge)}
.os-screen .w-weather,.os-screen .w-music{background:var(--pane)}
.os-screen .w-cal{background:var(--pane);color:var(--text)}
.os-screen .w-cal .wc-day{color:var(--accent)}
.os-screen .w-cal .ev span{color:var(--text2)}
.os-screen .wx,.os-screen .wx.night{background:rgba(10,12,18,.9)}
.os-screen .wx-card{background:rgba(255,255,255,.04);backdrop-filter:none;-webkit-backdrop-filter:none;box-shadow:var(--lift)}
.os-screen .days .bar i{background:var(--accent)}
.os-screen .call{background:rgba(10,12,18,.96)}
.os-screen .card{background:rgba(255,255,255,.07);box-shadow:inset 0 0 0 1px rgba(255,255,255,.14),var(--sh)}
.os-screen .card::after{display:none}
.os-screen .qa i{background:rgba(255,255,255,.06);color:var(--accent)}
.os-screen .veh{background:rgba(255,255,255,.04);box-shadow:var(--lift)}
.os-screen .veh .v-art{background:rgba(255,255,255,.03)}
.os-screen .veh .v-p{background:#f4f1e6;color:#1a2b6b}
.os-screen .rd{background:rgba(10,12,18,.92)}
.os-screen .rd-row button{background:rgba(255,255,255,.06)}
.os-screen .members{background:rgba(255,255,255,.04)!important}
.os-screen .fab{background:var(--accent);box-shadow:0 6px 18px rgba(96,165,250,.3)}
.os-screen .map-card{background:var(--pane-raised);backdrop-filter:none;-webkit-backdrop-filter:none;box-shadow:var(--sh-lg);border:1px solid var(--edge)}
.os-screen .nav-banner{background:var(--pane-raised);border:1px solid var(--edge);box-shadow:var(--sh-lg)}
.os-screen .nav-banner svg{color:var(--accent)}
.os-screen .route-line{stroke:var(--accent)}
.os-screen .kp-key{background:rgba(255,255,255,.06)}
.os-screen .kp-key:active{background:rgba(255,255,255,.12)}
.os-screen .cal-g button.today span{color:var(--accent)}
.os-screen .cal-g button.sel span{background:rgba(255,255,255,.93);color:${INK}}
.os-screen .cal-g button.sel.today span{background:var(--accent);color:#fff}
.os-screen .evs .e{background:rgba(255,255,255,.04)}
.os-screen .badge{background:var(--accent);border-radius:6px;font-weight:700;box-shadow:0 2px 8px rgba(0,0,0,.4)}
.os-screen .home-bar{background:rgba(255,255,255,.93)}
.os-screen .ph-view{background:${INK}}
.os-screen .br-home .logo{display:none}
.os-screen .br-logo{display:block;width:150px;margin:24px auto;color:var(--text)}
.os-screen .notes-y .nav .back,.os-screen .notes-y .nav .n-act{color:var(--accent)}
/* lock screen: wordmark above the clock, tabular digits */
.os-screen .lock-logo{position:absolute;left:50%;transform:translateX(-50%);color:rgba(255,255,255,.93);filter:drop-shadow(0 1px 6px rgba(0,0,0,.6))}
.os-screen.phone .lock-logo{top:68px;width:66px}
.os-screen.tablet .lock-logo{top:46px;width:84px}
.os-screen.phone .lock-clock{top:92px}
.os-screen.tablet .lock-clock{top:76px}
.os-screen .lc-time{font-weight:700;letter-spacing:-3px;font-variant-numeric:tabular-nums}
.os-screen .lc-date{font-weight:600;letter-spacing:.2px}
.os-screen .unlock-hint{font-weight:600}
/* boot: the loading-screen wordmark, the I's lights stepping every 450 ms with a .55 s fade */
.os-screen .boot{position:absolute;inset:0;z-index:600;background:#000;display:grid;place-items:center;opacity:0;pointer-events:none;transition:opacity .35s}
.os-screen .boot.on{opacity:1;pointer-events:auto;transition:none}
.os-screen .boot .whip-logo{width:46%;color:#fff}
.os-screen.tablet .boot .whip-logo{width:30%}
.os-screen .ilight{opacity:0}
.os-screen .boot.on .ilight{animation:ilight 1.8s linear infinite}   /* only while the boot screen shows */
@keyframes ilight{0%{opacity:1}30.5%{opacity:0}100%{opacity:0}}
.os-screen .about-logo{display:block;width:120px;margin:6px auto 18px;color:var(--text)}
`;

// ---- the phone's look: night-glass surfaces, solid lifted lists, capsule-gauge app icons
const SOLID = `
.os-screen,.os-screen.light{--r-icon:22%;--r-card:12px;--r-tile:14px}
.os-screen .app-win{background:${INK}}
.os-screen .list,.os-screen .veh,.os-screen .evs .e,.os-screen .wx-card{background:rgb(20,23,32);box-shadow:0 4px 14px rgba(0,0,0,.35),inset 0 1px 0 rgba(255,255,255,.06)}
.os-screen .notif,.os-screen .widget,.os-screen .map-card,.os-screen .lock-btn{background:rgb(16,19,27);border-color:rgba(255,255,255,.06)}
.os-screen .w-weather,.os-screen .w-music,.os-screen .w-cal{background:rgb(16,19,27)}
.os-screen .tabbar,.os-screen .br-bar{background:rgb(14,16,23)}
.os-screen .wx,.os-screen .wx.night,.os-screen .rd,.os-screen .call{background:${INK}}
/* icons (2026-10-07): every app icon is a capsule gauge, as in the dock but without the capsule. White ring with a
   black outline round a black-to-blue disc, white glyph; hover / keyboard / pad highlight fills it white from the bottom
   and the glyph turns ink. Every .ico has font-size = its size, so 1em/67 is the gauge unit at any size. */
.os-screen .ico,.os-screen .ico.cal{border-radius:50%;overflow:visible;background:none;box-shadow:none;color:#fff;transition:color .25s}
.os-screen .ico::before{content:'';position:absolute;inset:calc(6.5em / 67);border-radius:50%;
  background:linear-gradient(#fff,#fff) bottom/100% 0% no-repeat,linear-gradient(160deg,#040508 0%,#070b14 48%,#14294a 100%);
  box-shadow:inset 0 0 0 calc(3em / 67) rgba(0,0,0,.55);transition:background-size .45s cubic-bezier(.16,1,.3,1)}
.os-screen .ico::after{display:block;content:'';position:absolute;inset:calc(4em / 67);border-radius:50%;background:none;
  border:calc(4em / 67) solid rgba(255,255,255,.55);box-shadow:0 0 0 calc(3em / 67) rgba(0,0,0,.9),0 0 calc(6em / 67) rgba(0,0,0,.85)}
.os-screen .ico svg{position:relative;z-index:1;width:calc(34em / 67);height:calc(34em / 67);margin:0}
.os-screen .slot .ico-ghost{border-radius:50%}   /* an empty home slot, shown while arranging: the gauge's round */
.os-screen .ico>span{position:relative;z-index:1}
.os-screen.mk.in-mouse .app-icon:hover .ico,.os-screen.mk .app-icon.kf .ico,.os-screen.console .tile.kf .ico{color:${INK};transform:none;box-shadow:none}
.os-screen.mk.in-mouse .app-icon:hover .ico::before,.os-screen.mk .app-icon.kf .ico::before,.os-screen.console .tile.kf .ico::before{background-size:100% 100%,auto}
.os-screen.mk.in-mouse .app-icon:hover .ico.cal .cal-d,.os-screen.mk .app-icon.kf .ico.cal .cal-d{color:rgba(10,12,18,.6)}
.os-screen.mk.in-mouse .app-icon:hover .ico.cal .cal-n,.os-screen.mk .app-icon.kf .ico.cal .cal-n{color:${INK}}
.os-screen .ico.cal .cal-d{color:rgba(255,255,255,.6)}
.os-screen .ico.cal .cal-n{color:rgba(255,255,255,.93);font-weight:600}
.os-screen .app-icon span{font-weight:600}
/* control centre: solid tiles so the home screen never shows through; an "on" tile is the white pill with ink text */
.os-screen .cc-tile{background:rgb(22,25,34);box-shadow:0 4px 14px rgba(0,0,0,.4),inset 0 1px 0 rgba(255,255,255,.06)}
.os-screen .cc-tile.on{color:${INK}}
.os-screen .cc-tile.cc-fold{background:var(--accent);color:#fff}
`;



// ---- Royal (Royal Phone's design): a flat black screen, Quantico, glossy picture icons, square corners, quiet
// lists. Sizes from Royal's own metrics on a 390 px wide screen (web/src/utils/usePhoneMetrics.js RATIOS): icon 71,
// dock icon 75, side padding 24, column gap 19, row gap 24, label 11.3, status bar 68, bottom chrome 33.
const ROYAL = `
.os-screen,.os-screen.light{
  --font-ui:'Quantico',system-ui,'Segoe UI',sans-serif;--font-display:'Quantico',system-ui,sans-serif;
  --font-head:'Quantico',system-ui,sans-serif;--font-mono:'Quantico',ui-monospace,monospace;
  --r-icon:22%;--r-card:14px;--r-tile:16px;--r-btn:12px;--r-dock:0;--r-sheet:18px;--r-field:12px;
  --bg:#000;--bg2:rgba(255,255,255,.06);--bg3:rgba(255,255,255,.09);--bg4:rgba(255,255,255,.14);
  --fill:rgba(255,255,255,.07);--fill2:rgba(255,255,255,.12);
  --text:#fff;--text2:rgba(255,255,255,.55);--text3:rgba(255,255,255,.3);--sep:rgba(255,255,255,.08);
  --accent:#38bdf8;--green:#10b981;--red:#e11d48;--orange:#f59e0b;--yellow:#facc15;--purple:#a78bfa;--pink:#f472b6;--teal:#2dd4bf;--indigo:#818cf8;
  --bubble-them:rgba(255,255,255,.08);--glass:rgba(16,16,18,.94);--sb-color:#fff;
  --pane:rgba(18,18,20,.94);--pane-raised:rgba(24,24,27,.97);--scrim:rgba(0,0,0,.72);--edge:rgba(255,255,255,.08);
  --lift:none;--sh:0 4px 20px rgba(0,0,0,.5);--sh-lg:0 8px 32px rgba(0,0,0,.6);--sh-modal:0 20px 60px rgba(0,0,0,.7);
  --ease:cubic-bezier(.16,1,.3,1);--bounce:cubic-bezier(.34,1.4,.64,1);
  letter-spacing:-.01em;font-weight:400;
}
.os-screen.phone,.os-screen.tablet{border-radius:0}
.os-screen.phone{--sb-h:68px;--bot:33px}
.os-screen.tablet{--sb-h:46px;--bot:28px}
.os-screen .punch{display:none}
/* status bar: the time on the left in Quantico, nothing heavy */
.os-screen.phone .sb{padding:0 20px;font-size:16px;font-weight:400}
.os-screen.tablet .sb{padding:0 22px;font-size:14px;font-weight:400}
.os-screen .sb-l{font-variant-numeric:tabular-nums;letter-spacing:0}
/* home: Royal's grid of picture icons and a dock with no panel */
.os-screen.phone .grid{left:24px;right:24px;top:75px;grid-template-columns:repeat(4,71px);justify-content:space-between;row-gap:24px}
.os-screen.phone .grid .ico,.os-screen.phone .slot .ico-ghost{width:71px;height:71px;font-size:71px}
.os-screen .app-icon,.os-screen .slot{gap:9px;font-size:11.3px;font-weight:400;text-shadow:none;letter-spacing:-.01em}
.os-screen .app-icon span{font-weight:400}
.os-screen .dock{background:none;backdrop-filter:none;-webkit-backdrop-filter:none;border-radius:0;box-shadow:none}
.os-screen.phone .dock{left:24px;right:24px;bottom:45px;height:75px;padding:0;justify-content:space-between}
.os-screen.phone .dock .ico{width:75px;height:75px;font-size:75px}
.os-screen.phone .dots{bottom:132px;gap:7px}
.os-screen .dots i{width:6px;height:6px;background:rgba(255,255,255,.3)}
.os-screen .dots i.on{background:#fff}
.os-screen.tablet .grid{left:40px;right:40px;top:62px;grid-template-columns:repeat(auto-fill,96px);row-gap:22px}
.os-screen.tablet .grid .ico,.os-screen.tablet .slot .ico-ghost{width:62px;height:62px;font-size:62px}
.os-screen.tablet .dock{bottom:30px;height:70px;gap:22px;padding:0}
.os-screen.tablet .dock .ico{width:66px;height:66px;font-size:66px}
.os-screen.tablet .dock .div{background:rgba(255,255,255,.18)}
/* icons: Royal's glossy pictures where there is one; any other app a glossy tile with its glyph in white */
.os-screen .ico{border-radius:22%;background:linear-gradient(180deg,#4a505a 0%,#22252b 52%,#121418 100%);color:#fff;
  box-shadow:inset 0 1px 0 rgba(255,255,255,.35),inset 0 -2px 5px rgba(0,0,0,.55),0 2px 6px rgba(0,0,0,.55)}
.os-screen .ico::after{box-shadow:inset 0 0 0 1px rgba(255,255,255,.08);background:linear-gradient(180deg,rgba(255,255,255,.18),rgba(255,255,255,0) 48%)}
.os-screen .ico svg{width:56%;height:56%;filter:drop-shadow(0 1px 1px rgba(0,0,0,.5))}
.os-screen .ico[data-app="phone"],.os-screen .ico[data-app="messages"],.os-screen .ico[data-app="bank"],.os-screen .ico[data-app="settings"],.os-screen .ico[data-app="contacts"],.os-screen .ico[data-app="camera"],.os-screen .ico[data-app="gallery"],.os-screen .ico[data-app="documents"],.os-screen .ico[data-app="garage"],.os-screen .ico[data-app="lifeinvader"],.os-screen .ico[data-app="calculator"],.os-screen .ico[data-app="fishing"],.os-screen .ico[data-app="estate"],.os-screen .ico[data-app="homes"]{background:center/100% 100% no-repeat;border-radius:0;box-shadow:none;overflow:visible}
.os-screen .ico[data-app="phone"]::after,.os-screen .ico[data-app="phone"]::before,.os-screen .ico[data-app="messages"]::after,.os-screen .ico[data-app="messages"]::before,.os-screen .ico[data-app="bank"]::after,.os-screen .ico[data-app="bank"]::before,.os-screen .ico[data-app="settings"]::after,.os-screen .ico[data-app="settings"]::before,.os-screen .ico[data-app="contacts"]::after,.os-screen .ico[data-app="contacts"]::before,.os-screen .ico[data-app="camera"]::after,.os-screen .ico[data-app="camera"]::before,.os-screen .ico[data-app="gallery"]::after,.os-screen .ico[data-app="gallery"]::before,.os-screen .ico[data-app="documents"]::after,.os-screen .ico[data-app="documents"]::before,.os-screen .ico[data-app="garage"]::after,.os-screen .ico[data-app="garage"]::before,.os-screen .ico[data-app="lifeinvader"]::after,.os-screen .ico[data-app="lifeinvader"]::before,.os-screen .ico[data-app="calculator"]::after,.os-screen .ico[data-app="calculator"]::before,.os-screen .ico[data-app="fishing"]::after,.os-screen .ico[data-app="fishing"]::before,.os-screen .ico[data-app="estate"]::after,.os-screen .ico[data-app="estate"]::before,.os-screen .ico[data-app="homes"]::after,.os-screen .ico[data-app="homes"]::before{display:none}
.os-screen .ico[data-app="phone"]>*,.os-screen .ico[data-app="messages"]>*,.os-screen .ico[data-app="bank"]>*,.os-screen .ico[data-app="settings"]>*,.os-screen .ico[data-app="contacts"]>*,.os-screen .ico[data-app="camera"]>*,.os-screen .ico[data-app="gallery"]>*,.os-screen .ico[data-app="documents"]>*,.os-screen .ico[data-app="garage"]>*,.os-screen .ico[data-app="lifeinvader"]>*,.os-screen .ico[data-app="calculator"]>*,.os-screen .ico[data-app="fishing"]>*,.os-screen .ico[data-app="estate"]>*,.os-screen .ico[data-app="homes"]>*{visibility:hidden}
.os-screen .ico[data-app="phone"]{background-image:url(royal/icons/phonecall.webp)}
.os-screen .ico[data-app="messages"]{background-image:url(royal/icons/messages.webp)}
.os-screen .ico[data-app="bank"]{background-image:url(royal/icons/bank.webp)}
.os-screen .ico[data-app="settings"]{background-image:url(royal/icons/settings.webp)}
.os-screen .ico[data-app="contacts"]{background-image:url(royal/icons/contacts.webp)}
.os-screen .ico[data-app="camera"]{background-image:url(royal/icons/camera.webp)}
.os-screen .ico[data-app="gallery"]{background-image:url(royal/icons/gallery.webp)}
.os-screen .ico[data-app="documents"]{background-image:url(royal/icons/documents.webp)}
.os-screen .ico[data-app="garage"]{background-image:url(royal/icons/garage.webp)}
.os-screen .ico[data-app="lifeinvader"]{background-image:url(royal/icons/lifeinvader.webp)}
.os-screen .ico[data-app="calculator"]{background-image:url(royal/icons/calculator.webp)}
.os-screen .ico[data-app="fishing"]{background-image:url(royal/icons/fishing.webp)}
.os-screen .ico[data-app="estate"]{background-image:url(royal/icons/estate.webp)}
.os-screen .ico[data-app="homes"]{background-image:url(royal/icons/estate.webp)}
.os-screen.mk.in-mouse .app-icon:hover .ico,.os-screen.mk .app-icon.kf .ico,.os-screen.console .tile.kf .ico{transform:scale(1.06);transition:transform .18s}
.os-screen.mk .app-icon.kf span,.os-screen.console .app-icon.kf span{color:#fff;text-decoration:underline;text-underline-offset:3px}
/* lock screen */
.os-screen .lc-time{font-family:'Quantico',sans-serif;font-weight:700;letter-spacing:-2px}
.os-screen .lc-date{font-weight:400}
.os-screen .lock-clock{text-shadow:none}
.os-screen .lock-btn{background:rgba(255,255,255,.1);backdrop-filter:none;-webkit-backdrop-filter:none}
.os-screen .unlock-hint{text-shadow:none;color:rgba(255,255,255,.6)}
/* notifications and banners: Royal's dark floating card */
.os-screen .notif,.os-screen .banner{background:rgba(18,18,20,.96);backdrop-filter:none;-webkit-backdrop-filter:none;border-radius:16px;
  box-shadow:0 10px 28px rgba(0,0,0,.55),0 0 0 1px rgba(255,255,255,.07)}
.os-screen .notif .n-title,.os-screen .banner .b-t{font-weight:700}
.os-screen .notif .ico,.os-screen .banner .ico{border-radius:22%}
/* control centre */
.os-screen .cc-tile{background:rgba(28,28,31,.97);border-radius:16px;box-shadow:0 0 0 1px rgba(255,255,255,.06)}
.os-screen .cc-tile.on{background:#fff;color:#000}
.os-screen .cc-tile.cc-fold{background:#fff;color:#000}
/* apps: black, a bold Quantico title, quiet dark lists, rounded fields and a pill tab bar */
.os-screen .app-win{background:#000}
.os-screen .big-title{font-size:24px;font-weight:700;letter-spacing:-.01em}
.os-screen .nav .n-title{font-weight:700}
.os-screen .list-h{font-size:10.5px;font-weight:700;letter-spacing:.12em;color:var(--text3)}
.os-screen .list{background:rgba(255,255,255,.04);border-radius:14px;box-shadow:none}
.os-screen .row.sel,.os-screen .thread.sel,.os-screen .mail-row.sel{background:rgba(255,255,255,.1);color:#fff}
.os-screen .row.sel .r-sub,.os-screen .row.sel .r-val{color:var(--text2)}
.os-screen .row .r-ico{border-radius:10px}
.os-screen .av{background:rgba(255,255,255,.1);color:#fff;font-weight:700}
.os-screen .search{background:rgba(255,255,255,.07);border-radius:12px}
.os-screen .field-row,.os-screen .composer .field{background:rgba(255,255,255,.07);border-radius:12px}
.os-screen .btn{border-radius:12px;font-weight:700}
.os-screen .btn.gray{background:rgba(255,255,255,.08);color:#fff}
.os-screen .seg{background:rgba(255,255,255,.06);border-radius:12px}
.os-screen .seg button.on{background:rgba(255,255,255,.14);color:#fff}
.os-screen .tabbar{background:rgba(255,255,255,.05);border-top:0;border-radius:16px;margin:0 10px 8px}
.os-screen .tabbar button.on{background:rgba(255,255,255,.1);border-radius:12px;color:#fff}
.os-screen .sheet{background:rgba(18,18,20,.98);border-radius:18px 18px 0 0}
.os-screen .toast{background:rgba(18,18,20,.96);border-radius:14px;box-shadow:0 0 0 1px rgba(255,255,255,.07)}
.os-screen .sw{background:rgba(255,255,255,.14)}
.os-screen .sw.on{background:var(--green)}
/* the dock: Royal's four fixed slots, filled from the left */
.os-screen.phone .dock{display:grid;grid-template-columns:repeat(4,75px);justify-content:space-between}
/* the highlight (keyboard / controller): a lighter row with an accent edge, never WHIP's white bar */
.os-screen .row.kf,.os-screen .thread.kf,.os-screen .mail-row.kf,.os-screen .place.kf{background:rgba(255,255,255,.12)!important;color:#fff!important;
  box-shadow:inset 3px 0 0 var(--accent)!important;border-radius:10px}
.os-screen .kf .r-sub,.os-screen .kf .r-val,.os-screen .kf .t-time,.os-screen .kf .t-prev,.os-screen .kf .mr-time,.os-screen .kf .mr-p{color:var(--text2)!important}
.os-screen .kf .av{background:rgba(255,255,255,.18)}
.os-screen.mk .kf,.os-screen.console .kf{box-shadow:0 0 0 2px rgba(255,255,255,.85)!important}
.os-screen.mk .app-icon.kf .ico,.os-screen.console .app-icon.kf .ico{box-shadow:none!important;transform:scale(1.08)}
/* calls: Royal's near-black call screen */
.os-screen .call{background:linear-gradient(180deg,#16181c 0%,#050506 100%)}

/* calls: Royal's green and red on the call screen and the call capsule (the phone module's own are WHIP's) */
.os-screen .call .c-ans i{background:var(--green);color:#fff}
.os-screen .call .c-dec i,.os-screen .call .c-end{background:var(--red);color:#fff}
.os-screen .call .c-ans i,.os-screen .call .c-dec i,.os-screen .call .c-end{box-shadow:inset 0 1px 0 rgba(255,255,255,.25),0 8px 22px -8px rgba(0,0,0,.8)}
.os-screen .banner .b-act.t-accept{background:var(--green);color:#fff}
.os-screen .banner .b-act.t-reject{background:var(--red);color:#fff}
.os-screen .kp-call{background:var(--green)}
`;






































// ---- Los Santos ('ls'): the phone as an in-world device a Rockstar game would ship. Royal's structure, with the
// gunstore's type (Barlow, Barlow Condensed ExtraBold Italic), flat colour-coded tiles, a sunset wallpaper
// (html/ls/wallpaper.svg), and a matte body round it (frame.js).
const LS = `
/* ---- 'ls' (Los Santos): whip_phone dressed as an in-world phone a Rockstar game would ship. Laid over the Royal
   theme's structure (ROYAL + LS). The gunstore's type: Barlow for reading, Barlow Condensed ExtraBold Italic for
   headlines, times and labels; flat colour-coded app tiles; a Los Santos sunset; charcoal app screens with a red slash
   under each title. */
.os-screen,.os-screen.light{
  /* FOUR PARTS, THREE+ FACES (Nov 30): labels in the original Barlow Condensed ExtraBold Italic ('LS Display': the
     gunstore's, slanted as it always was), big titles and names in Bebas Neue ('LS Title', the rule "TITLES" at the end),
     reading text in Inter ('LS Text'), the clock in Royal Phone's Quantico (rule at the end). */
  --font-ui:'LS Text','Inter',system-ui,'Segoe UI',sans-serif;--font-display:'LS Display','Barlow Condensed',system-ui,sans-serif;
  --font-head:'LS Display','Barlow Condensed',system-ui,sans-serif;--font-mono:'LS Text',ui-monospace,monospace;
  --bg:#0f1011;--bg2:#17181a;--bg3:#1e1f22;--bg4:#26272b;--fill:rgba(255,255,255,.07);--fill2:rgba(255,255,255,.13);
  --text:#f4f1ea;--text2:rgba(244,241,234,.58);--text3:rgba(244,241,234,.34);--sep:rgba(255,255,255,.07);
  --accent:#3b8fe0;--green:#2fae55;--red:#d33a30;--orange:#f0902b;--yellow:#f2c230;--ink-red:#bd292e;
  --bubble-them:#202124;--pane:#141517;--pane-raised:#1a1b1d;--edge:rgba(255,255,255,.07);
  letter-spacing:0;font-weight:500;
}
.os-screen .disp,.os-screen .big-title,.os-screen .nav .n-title,.os-screen .lc-time,.os-screen .h-clock b{font-family:var(--font-display);font-style:italic;font-weight:800}

/* the wallpaper picture (os.js data-wp) and a shade over the home screen so labels always read */
.os-screen[data-wp="ls"]{background:#0b0a1c url(ls/wallpaper.svg) center bottom/cover no-repeat}
.os-screen[data-wp="ls"]>.wp{visibility:hidden}
.os-screen .home::before{content:'';position:absolute;inset:0;pointer-events:none;
  background:linear-gradient(180deg,rgba(6,4,12,.62) 0%,rgba(6,4,12,.18) 34%,rgba(6,4,12,0) 55%,rgba(6,4,12,.5) 100%)}

/* status bar */
.os-screen.phone .sb,.os-screen.tablet .sb{font-family:var(--font-display);font-style:italic;font-weight:800;letter-spacing:.02em}
.os-screen.phone .sb{font-size:19px;padding:0 26px}
.os-screen.phone{--sb-h:54px}

/* home: a headline clock, then four columns of flat tiles; the dock a dark slab */
.os-screen .h-clock{position:absolute;left:26px;right:26px;top:58px;display:flex;flex-direction:column;color:#fff;text-shadow:0 2px 14px rgba(0,0,0,.45);pointer-events:none}
.os-screen .h-clock b{font-size:84px;line-height:.86;letter-spacing:-.01em}
.os-screen .h-clock span{font-family:var(--font-display);font-style:italic;font-weight:800;font-size:17px;letter-spacing:.06em;text-transform:uppercase;color:#ffcf8f;margin-top:6px}
.os-screen.tablet .h-clock{left:40px;top:52px}
.os-screen.tablet .h-clock b{font-size:64px}
.os-screen.phone .home.has-clock .grid{top:214px}
.os-screen.tablet .home.has-clock .grid{top:168px}
.os-screen.phone .grid{left:20px;right:20px;top:72px;grid-template-columns:repeat(4,76px);row-gap:27px;justify-items:center}   /* five rows (os.js PER_PAGE 20) fill the screen down to the page dots */
.os-screen.phone .grid .ico,.os-screen.phone .slot .ico-ghost{width:64px;height:64px;font-size:64px}
.os-screen .app-icon,.os-screen .slot{gap:8px;font-family:var(--font-display);font-style:italic;font-weight:800;font-size:15px;line-height:1;
  letter-spacing:.03em;text-transform:uppercase;color:#fff;text-shadow:0 1px 3px rgba(0,0,0,.85)}
.os-screen .app-icon span{white-space:nowrap}
.os-screen .app-icon span{font-weight:800}
.os-screen.phone .dock{left:50%;right:auto;transform:translateX(-50%);width:auto;bottom:34px;height:92px;padding:0 18px;border-radius:26px;
  background:rgba(12,10,16,.62);box-shadow:inset 0 0 0 1px rgba(255,255,255,.08);backdrop-filter:blur(14px);-webkit-backdrop-filter:blur(14px)}
.os-screen.phone .dock{display:flex!important;align-items:center;justify-content:center;gap:20px}
.os-screen.phone .dock .ico{width:64px;height:64px;font-size:64px}
.os-screen.tablet .dock{background:rgba(12,10,16,.62);border-radius:24px;padding:0 18px;box-shadow:inset 0 0 0 1px rgba(255,255,255,.08);backdrop-filter:blur(14px)}
.os-screen.phone .dots{bottom:148px}

/* tiles: the theme's own drawn icons (html/ls/icons, make_ls_icons.py), whole tiles; an app without one gets a shaded
   tile in its colour with its own glyph in white */
.os-screen .ico,.os-screen .ico[data-app]{background-image:linear-gradient(180deg,rgba(255,255,255,.14),rgba(0,0,0,.22))!important;
  border-radius:22%!important;overflow:hidden!important;color:#fff;background-color:#3a3d42;
  box-shadow:inset 0 1px 0 rgba(255,255,255,.28),0 4px 10px rgba(0,0,0,.5)!important}
.os-screen .ico[data-app]>*{visibility:visible!important}
.os-screen .ico::after,.os-screen .ico::before{display:none!important}
.os-screen .ico svg{width:56%;height:56%;filter:drop-shadow(0 2px 0 rgba(0,0,0,.25))}
.os-screen .ico[data-app="phone"],.os-screen .ico[data-app="messages"],.os-screen .ico[data-app="bank"],.os-screen .ico[data-app="business"],.os-screen .ico[data-app="settings"],.os-screen .ico[data-app="camera"],.os-screen .ico[data-app="gallery"],.os-screen .ico[data-app="documents"],.os-screen .ico[data-app="garage"],.os-screen .ico[data-app="lifeinvader"],.os-screen .ico[data-app="calculator"],.os-screen .ico[data-app="example3d"],.os-screen .ico[data-app="skilltest"],.os-screen .ico[data-app="underground"],.os-screen .ico[data-app="emergency"]{background:center/100% 100% no-repeat!important}
.os-screen .ico[data-app="phone"]>*,.os-screen .ico[data-app="messages"]>*,.os-screen .ico[data-app="bank"]>*,.os-screen .ico[data-app="business"]>*,.os-screen .ico[data-app="settings"]>*,.os-screen .ico[data-app="camera"]>*,.os-screen .ico[data-app="gallery"]>*,.os-screen .ico[data-app="documents"]>*,.os-screen .ico[data-app="garage"]>*,.os-screen .ico[data-app="lifeinvader"]>*,.os-screen .ico[data-app="calculator"]>*,.os-screen .ico[data-app="example3d"]>*,.os-screen .ico[data-app="skilltest"]>*,.os-screen .ico[data-app="underground"]>*,.os-screen .ico[data-app="emergency"]>*{visibility:hidden!important}
.os-screen .ico[data-app="phone"]{background-image:url(ls/icons/phone.svg)!important}
.os-screen .ico[data-app="messages"]{background-image:url(ls/icons/messages.svg)!important}
.os-screen .ico[data-app="bank"]{background-image:url(ls/icons/bank.svg)!important}
.os-screen .ico[data-app="business"]{background-image:url(ls/icons/business.svg)!important}
.os-screen .ico[data-app="settings"]{background-image:url(ls/icons/settings.svg)!important}
.os-screen .ico[data-app="camera"]{background-image:url(ls/icons/camera.svg)!important}
.os-screen .ico[data-app="gallery"]{background-image:url(ls/icons/gallery.svg)!important}
.os-screen .ico[data-app="documents"]{background-image:url(ls/icons/documents.svg)!important}
.os-screen .ico[data-app="garage"]{background-image:url(ls/icons/garage.svg)!important}
.os-screen .ico[data-app="lifeinvader"]{background-image:url(ls/icons/lifeinvader.svg)!important}
.os-screen .ico[data-app="calculator"]{background-image:url(ls/icons/calculator.svg)!important}
.os-screen .ico[data-app="example3d"]{background-image:url(ls/icons/example3d.svg)!important}
.os-screen .ico[data-app="skilltest"]{background-image:url(ls/icons/skilltest.svg)!important}
.os-screen .ico[data-app="underground"]{background-image:url(ls/icons/underground.svg)!important}
.os-screen .ico[data-app="emergency"]{background-image:url(ls/icons/emergency.svg)!important}

/* lock screen: the headline time over the sunset */
.os-screen .lc-time{letter-spacing:-.01em;text-shadow:0 4px 24px rgba(0,0,0,.4)}
.os-screen.phone .lc-time{font-size:110px}
.os-screen .lc-date{font-family:var(--font-display);font-style:italic;font-weight:800;text-transform:uppercase;letter-spacing:.08em;color:#ffcf8f;font-size:18px}
.os-screen .lock-btn{background:rgba(12,10,16,.55);backdrop-filter:blur(10px)}
.os-screen .unlock-hint{font-family:var(--font-display);font-style:italic;font-weight:800;text-transform:uppercase;letter-spacing:.08em}

/* notifications: a dark feed card with the app's tile, the title as a headline */
.os-screen .notif,.os-screen .banner{background:rgba(16,16,18,.97);border-radius:14px;box-shadow:0 10px 28px rgba(0,0,0,.6),inset 0 0 0 1px rgba(255,255,255,.07)}
.os-screen .notif .n-title,.os-screen .banner .b-t{font-family:var(--font-display);font-style:italic;font-weight:800;text-transform:uppercase;letter-spacing:.03em;font-size:15px}
.os-screen .notif .ico,.os-screen .banner .ico{border-radius:21%!important}

/* control centre */
.os-screen .cc-tile{background:#17181a;border-radius:14px;box-shadow:inset 0 0 0 1px rgba(255,255,255,.06)}
.os-screen .cc-tile span{font-family:var(--font-display);font-style:italic;font-weight:800;text-transform:uppercase;letter-spacing:.03em}
.os-screen .cc-tile.on{background:var(--accent);color:#fff}
.os-screen .cc-tile.cc-fold{background:#f4f1ea;color:#111}

/* apps: charcoal, headline titles with a red slash, firm lists */
.os-screen .app-win{background:#0f1011}
.os-screen .big-title{font-size:34px;line-height:1;text-transform:uppercase;letter-spacing:.01em;padding-bottom:12px}
.os-screen .big-title::after{display:none}   /* no red slash under titles (Nov 30: "these are ugly") */
.os-screen .nav .n-title{font-size:19px;text-transform:uppercase;letter-spacing:.02em}
.os-screen .list-h{font-family:var(--font-display);font-style:italic;font-weight:800;font-size:13px;letter-spacing:.07em;text-transform:uppercase;color:var(--text3)}
.os-screen .list{background:#17181a;border-radius:12px;box-shadow:inset 0 0 0 1px rgba(255,255,255,.04)}
.os-screen .row .r-main{font-weight:600}
.os-screen .row .r-ico{border-radius:9px}
.os-screen .btn{border-radius:10px;font-family:var(--font-display);font-style:italic;font-weight:800;text-transform:uppercase;letter-spacing:.04em;font-size:16px}
.os-screen .btn.gray{background:#232427;color:var(--text)}
.os-screen .btn.red{background:var(--red)}
.os-screen .seg{background:#17181a;border-radius:10px}
.os-screen .seg button{font-family:var(--font-display);font-style:italic;font-weight:800;text-transform:uppercase;letter-spacing:.04em}
.os-screen .seg button.on{background:#2a2b2f;color:#fff}
/* the tab bar: a flat strip along the foot, a hairline above, no box (Nov 30: "these are ugly") */
.os-screen .tabbar{background:var(--bg);border-radius:0;margin:0;box-shadow:none;border-top:1px solid rgba(255,255,255,.06);padding-top:9px}
.os-screen .tabbar button{font-family:var(--font-display);font-style:italic;font-weight:800;text-transform:uppercase;letter-spacing:.04em}
.os-screen .tabbar button,.os-screen .tabbar button.on{background:none}
.os-screen .search,.os-screen .field-row,.os-screen .composer .field{background:#1a1b1d;border-radius:10px}
.os-screen .sheet{background:#141517;border-radius:18px 18px 0 0;box-shadow:0 -10px 40px rgba(0,0,0,.6)}
.os-screen .sheet h3{font-family:var(--font-display);font-style:italic;font-weight:800;text-transform:uppercase;letter-spacing:.02em;font-size:22px}
.os-screen .toast{background:#f4f1ea;color:#141414;border-radius:10px;font-family:var(--font-display);font-style:italic;font-weight:800;text-transform:uppercase;letter-spacing:.03em}
.os-screen .bub{border-radius:18px}
.os-screen .bub.them{background:#202124}
.os-screen .msgs .day,.os-screen .kempty b{font-family:var(--font-display);font-style:italic;font-weight:800;text-transform:uppercase;letter-spacing:.05em}
.os-screen .kempty b{font-size:20px}
.os-screen .av{background:linear-gradient(150deg,#3a3d42,#222428);font-weight:700}
.os-screen .thread .t-name,.os-screen .ch-n{font-weight:700}
.os-screen .row.kf,.os-screen .thread.kf,.os-screen .mail-row.kf,.os-screen .place.kf{box-shadow:none!important}

/* calls: the caller as a headline */
.os-screen .call{background:radial-gradient(120% 60% at 50% 0%,#2a1a2e 0%,#0f1011 60%)}
.os-screen .call .c-name,.os-screen .call h2{font-family:var(--font-display);font-style:italic;font-weight:800;text-transform:uppercase;letter-spacing:.01em}

/* apps' own headlines in the display face */
/* (the Lifeinvader wordmark is the module's own) */
.os-screen .li-title,.os-screen .li-pn,.os-screen .g-name,.os-screen .li-price,.os-screen .dc-paper h2{font-family:var(--font-display);font-style:italic;font-weight:800;letter-spacing:.01em}

/* the way home in an app: a slim line at the foot, no label (the HOME pill went, Nov 30: "i really dont like these"); none
   on the home screen, none in the camera (its keys beside the phone say how to leave). It still goes home (style.js hit area). */
.os-screen .home-bar{display:none}
.os-screen.app-open .home-bar{display:block;width:110px;height:4px;margin-left:-55px;bottom:8px;border-radius:2px;background:rgba(244,241,234,.3)!important;box-shadow:none;transition:background .15s}
.os-screen.app-open .home-bar:hover{background:rgba(244,241,234,.62)!important}
.os-screen.app-camera .home-bar{display:none!important}

/* HOME ICON HOVER / FOCUS (Nov 30: "a very weird hover animation"): the base themes ring the whole button (tile and
   label) in white, pop the tile bigger and underline the label. Here only the tile answers: it lifts 2px and takes a
   light ring round its own corners (a dark gap between, as a GTA menu's highlight); the label just goes full white. */
.os-screen .app-icon .ico{transition:transform .16s ease-out,box-shadow .16s ease-out!important}
.os-screen.mk .app-icon.kf,.os-screen.console .app-icon.kf,.os-screen.console .tile.kf.app-icon{box-shadow:none!important;background:none!important;transform:none!important}
.os-screen.mk.in-mouse .app-icon:hover .ico,.os-screen.mk .app-icon.kf .ico,.os-screen.console .app-icon.kf .ico,
.os-screen.mk.in-mouse .home .dock .app-icon:hover .ico,.os-screen.mk .home .dock .app-icon.kf .ico{
  transform:translateY(-2px)!important;color:#fff!important;
  box-shadow:inset 0 1px 0 rgba(255,255,255,.28),0 0 0 2px rgba(10,10,12,.85),0 0 0 4px #f4f1ea,0 12px 20px -10px rgba(0,0,0,.85)!important}
.os-screen.mk .app-icon.kf span,.os-screen.console .app-icon.kf span,.os-screen.mk.in-mouse .app-icon:hover span{text-decoration:none!important;color:#fff!important}
.os-screen .app-icon:active .ico{transform:translateY(0) scale(.97)!important;transition-duration:.08s!important}
/* CONTROLLER LAYOUT (Nov 30: "fix the controller view as well, this is ugly"): the console home was dark cards that
   turned solid white when picked, in plain type. Here it is the mouse home's look: the icon tiles bare on the
   wallpaper with caps labels, the picked one lifted with the light ring (as the mouse's hover); an APPS headline,
   quiet page chips, the picked app's name on a red rule; and the button bar as GTA's prompts, light keycaps and caps,
   on a fade instead of a slab. */
.os-screen .chome .ch-title{font-family:var(--font-display);font-style:italic;font-weight:800;font-size:30px;letter-spacing:.02em;text-transform:uppercase;text-shadow:0 2px 10px rgba(0,0,0,.6)}
.os-screen .chome .pgs{gap:4px}
.os-screen .chome .pg{height:26px;padding:0 10px;border-radius:5px;background:transparent;box-shadow:none;color:rgba(244,241,234,.4);font:italic 800 15px/1 var(--font-display);letter-spacing:.04em}
.os-screen .chome .pg.on{background:rgba(244,241,234,.12);color:#fff;box-shadow:none}
.os-screen.console .chome .pg.kf{background:#f4f1ea!important;color:#0d0d0e!important;box-shadow:none!important}
.os-screen .chome .tiles{gap:14px 10px}
.os-screen.phone .chome .tiles{grid-auto-rows:96px;top:118px}
.os-screen .tile{background:none!important;box-shadow:none!important;gap:10px;border-radius:0;font-family:var(--font-display);font-style:italic;font-weight:800;
  font-size:14px;letter-spacing:.04em;text-transform:uppercase;color:rgba(244,241,234,.62);text-shadow:0 1px 3px rgba(0,0,0,.85);transition:color .15s}
.os-screen .tile .ico{width:62px;height:62px;font-size:62px;transition:transform .16s ease-out,box-shadow .16s ease-out!important}
.os-screen.console .tile.kf{background:none!important;color:#fff!important;box-shadow:none!important;transform:none!important}
.os-screen.console .tile.kf .ico{transform:translateY(-2px)!important;color:#fff!important;
  box-shadow:inset 0 1px 0 rgba(255,255,255,.28),0 0 0 2px rgba(10,10,12,.85),0 0 0 4px #f4f1ea,0 12px 20px -10px rgba(0,0,0,.85)!important}
.os-screen.console .tile.kf .ico::before{background-size:auto!important}
.os-screen .hints{height:56px;gap:4px;padding:10px 8px 8px;border-top:0;background:linear-gradient(to bottom,rgba(8,8,9,0),rgba(8,8,9,.88) 42%,rgba(8,8,9,.96))}
.os-screen .hint{height:28px;gap:7px;padding:0 7px;border-radius:5px;font-family:var(--font-display);font-style:italic;font-weight:800;font-size:13.5px;
  letter-spacing:.05em;text-transform:uppercase;color:#f4f1ea}
.os-screen .hint:hover{background:rgba(244,241,234,.08)}
.os-screen.in-mouse .hint{background:rgba(244,241,234,.06);box-shadow:none}
.os-screen .kg{min-width:21px;height:21px;background:#f4f1ea;color:#0d0d0e;box-shadow:inset 0 -2px 0 rgba(0,0,0,.18);
  font-family:var(--font-ui);font-style:normal;font-weight:800;font-size:10.5px;letter-spacing:0}
.os-screen .kg.k-keys{border-radius:4px;min-width:24px;box-shadow:inset 0 -2px 0 rgba(0,0,0,.2)}
.os-screen .kg+.kg{margin-left:2px}

/* ---- KIT PASS (Nov 30, "all need to get converted"): one palette for every app: charcoal, cream and the ink-red.
   The blue accent goes: --accent is cream, so anything drawn in it (nav buttons, links, chips, ticks) reads as the
   phone's own ink; where the base puts white text ON the accent, the text turns dark. Modules use the --ls-* tokens. */
.os-screen,.os-screen.light{--accent:#f4f1ea;--on-accent:#111113;--cd:var(--font-display);--cy:var(--yellow);
  --ls-chip:italic 800 11.5px/1 var(--font-display);--ls-head:italic 800 15px/1 var(--font-display);
  --ls-scrim-t:linear-gradient(to bottom,rgba(0,0,0,.72),rgba(0,0,0,0));--ls-scrim-b:linear-gradient(to top,rgba(0,0,0,.78),rgba(0,0,0,0))}
.os-screen .btn{background:#f4f1ea;color:#111113;height:46px}
.os-screen .btn.gray,.os-screen .btn.ghost{background:#232427;color:var(--text)}
.os-screen .btn.red{background:var(--red);color:#fff}
.os-screen .btn.green{background:var(--green);color:#fff}
.os-screen .btn svg{width:18px;height:18px}
.os-screen .row.sel{background:#26272b;color:var(--text);box-shadow:none}   /* picked: a lighter row, no red edge (Nov 30) */
.os-screen .row.sel .r-sub,.os-screen .row.sel .r-val{color:var(--text2)}
.os-screen .row .r-val{font-family:var(--font-display);font-style:italic;font-weight:800;font-size:16px;letter-spacing:.02em}
.os-screen .row .r-sub{font-size:13px}
.os-screen .row .r-ico{background:#26272b;color:var(--text)}
.os-screen .list-f{font-size:12.5px;color:var(--text3)}
.os-screen .sw.on{background:var(--green)}
/* nav: the back as a caps label with a chevron, round glass buttons on the right */
.os-screen .nav .back,.os-screen .chat-h .back{color:var(--text);font-family:var(--font-display);font-style:italic;font-weight:800;font-size:15px;text-transform:uppercase;letter-spacing:.05em}
.os-screen .nav .back svg{color:var(--ink-red)}
.os-screen .chat-h .back svg{color:var(--ink-red)}
.os-screen .nav .n-act{color:var(--text)}
.os-screen .nav .nb{width:36px;height:36px;border-radius:50%;background:rgba(255,255,255,.09);color:var(--text)}
.os-screen .nav .nb svg{width:18px;height:18px}
/* tabs: the picked one a cream label over a red rule */
.os-screen .tabbar button{color:var(--text3)}
.os-screen .tabbar button{gap:5px;font-size:11.5px}
.os-screen .tabbar button svg{width:24px;height:24px}
.os-screen .tabbar button.on{background:none;color:var(--text);box-shadow:none;border-radius:0}
.os-screen .tabbar .t-badge,.os-screen .badge{background:var(--ink-red);border-radius:5px;font-family:var(--font-ui);font-weight:800}
/* chats: my bubbles cream, theirs charcoal; the composer a dark field with a cream send */
.os-screen .bub.me{background:#f4f1ea;color:#141414}
.os-screen .bub.them{background:#202124;color:var(--text)}
.os-screen .composer .send{background:#f4f1ea;color:#111113}
.os-screen .composer .send svg{color:#111113;fill:currentColor}
.os-screen .chat-h{background:#0f1011;border-bottom:1px solid rgba(255,255,255,.06)}
.os-screen .chat-h .ch-n{font-family:var(--font-display);font-style:italic;font-weight:800;font-size:14px;letter-spacing:.04em;text-transform:uppercase}
.os-screen .msgs .day{font-size:12px;color:var(--text3)}
/* empty states as the gallery's: an icon chip, a headline, a quiet line */
.os-screen .kempty i{width:64px;height:64px;padding:16px;border-radius:16px;background:rgba(255,255,255,.07);color:var(--text2)}
.os-screen .kempty b{font-size:22px}
.os-screen .kempty span{max-width:240px;line-height:1.35}
/* avatars: a flat charcoal tile, initials in the display face */
.os-screen .av{background:#2a2b2f;font-family:var(--font-display);font-style:italic;font-weight:800;letter-spacing:.02em;color:var(--text)}
/* fields */
.os-screen .field-row .f-l{font-family:var(--font-display);font-style:italic;font-weight:800;text-transform:uppercase;letter-spacing:.05em;font-size:14px;color:var(--text2)}
.os-screen input,.os-screen textarea{caret-color:var(--ink-red)}
/* keyboard / controller focus: GTA's menu ring, a dark gap then a cream line, instead of the soft white glow */
.os-screen.mk .kf,.os-screen.console .kf{box-shadow:0 0 0 2px rgba(10,10,12,.9),0 0 0 4px #f4f1ea!important}
.os-screen.mk .row.kf,.os-screen.mk .thread.kf,.os-screen.mk .mail-row.kf,.os-screen.mk .place.kf,
.os-screen.console .row.kf,.os-screen.console .thread.kf{background:#f4f1ea!important;color:#111113!important;box-shadow:none!important;border-radius:0}
/* caps labels run wider: the back label and the centred title each keep to their own third of the bar */
.os-screen .nav .back span{max-width:96px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.os-screen .nav .n-title{padding:0 108px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.os-screen .row.kf .av,.os-screen .row.sel .av{background:#111113;color:#f4f1ea}
/* the cream focus bar needs dark small print (Royal's own rule makes it --text2 for its dark bar), and the dark
   selected row needs light small print (Royal makes that dark) */
.os-screen.mk .kf .r-sub,.os-screen.mk .kf .r-val,.os-screen.mk .kf .t-time,.os-screen.mk .kf .t-prev,.os-screen.mk .kf .mr-time,.os-screen.mk .kf .mr-p,.os-screen.mk .kf .chev,
.os-screen.console .kf .r-sub,.os-screen.console .kf .r-val,.os-screen.console .kf .t-time,.os-screen.console .kf .t-prev,.os-screen.console .kf .mr-time,.os-screen.console .kf .mr-p,.os-screen.console .kf .chev{color:rgba(17,17,19,.6)!important}
.os-screen.mk .kf .av,.os-screen.console .kf .av,.os-screen.mk .kf .r-ico,.os-screen.console .kf .r-ico{background:#111113!important;color:#f4f1ea!important}
.os-screen .row.sel .r-sub,.os-screen .row.sel .r-val,.os-screen .thread.sel .t-time,.os-screen .thread.sel .t-prev,.os-screen .mail-row.sel .mr-time,.os-screen .mail-row.sel .mr-p{color:var(--text2)}
/* THE FRONT CAMERA AS A DYNAMIC ISLAND (Nov 30: "make it dynamic island style like the iphone has"), IN GTA'S SHAPE
   (Nov 30: not the glossy Apple pill, then "dont tilt it, just make it simple"): a plain black pill, the camera a plain
   dark lens in it (no outline, no glint, no slant, no slash). os.js tplIsland; Royal's corner
   punch stays hidden. A live activity (a call going on while the phone is out: the phone module's capsule \`island\`)
   widens it round the camera with a spring, its icon left, its text right; a tap goes
   back to it. Over everything on the screen, as the camera itself is. */
.os-screen.phone .punch{display:none}
.os-screen.phone .island{display:flex;position:absolute;z-index:500;left:50%;top:12px;width:128px;height:32px;margin-left:-64px;box-sizing:border-box;
  align-items:center;gap:8px;padding:0 40px 0 15px;pointer-events:none;
  transition:width .5s cubic-bezier(.32,1.35,.55,1),margin-left .5s cubic-bezier(.32,1.35,.55,1)}
.os-screen.phone .island::before{content:'';position:absolute;inset:0;z-index:-1;background:#0b0b0c;border-radius:9px}   /* near-black, a step darker than the screens; softly squared (Nov 30: black "too dark", charcoal "too light", "less rounded") */
.os-screen.phone .island .is-cam{position:absolute;right:12px;top:50%;width:13px;height:13px;margin-top:-6.5px;border-radius:50%;
  background:radial-gradient(circle,#1f2023 0 26%,#08080a 38%,#000 70%);box-shadow:0 0 0 1.5px #0e0f11}
.os-screen.phone .island .is-l,.os-screen.phone .island .is-r{opacity:0;white-space:nowrap;transition:opacity .18s}
.os-screen.phone .island .is-l{display:grid;place-items:center;width:20px;height:20px;flex:none}
.os-screen.phone .island .is-l svg{width:17px;height:17px}
.os-screen.phone .island .is-r{flex:1;text-align:right;font:italic 800 17px/1 var(--font-display);letter-spacing:.04em;color:#f4f1ea}
.os-screen.phone .island.live{width:200px;margin-left:-100px;pointer-events:auto;cursor:pointer}
.os-screen.phone .island.live .is-l,.os-screen.phone .island.live .is-r{opacity:1;transition-delay:.2s}
.os-screen.phone .island.live:active{width:192px;margin-left:-96px}
.os-screen.phone .island.t-green .is-l,.os-screen.phone .island.t-green .is-r{color:#3ad26a}
.os-screen.phone .island.t-red .is-l,.os-screen.phone .island.t-red .is-r{color:#ff6b61}
.os-screen.mk .island.kf,.os-screen.console .island.kf{box-shadow:none!important}
.os-screen.mk .island.kf::before,.os-screen.console .island.kf::before{box-shadow:0 0 0 2px rgba(10,10,12,.9),0 0 0 4px #f4f1ea}

/* Quantico is upright only: no slanted (synthesised) italic anywhere on the phone */
.os-screen,.os-screen *{font-style:normal!important}
/* Quantico is far wider than Barlow Condensed: home labels a size smaller and kept to their tile's column (an ellipsis
   rather than running into the next app's) */
.os-screen .app-icon span,.os-screen .tile span{font-size:14.5px;letter-spacing:.01em;max-width:88px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;display:block}
.os-screen.tablet .app-icon span{font-size:13px;max-width:96px}

/* the clock in Royal Phone's Quantico: the lock screen's, the home's and the status bar's */
.os-screen .lc-time,.os-screen .h-clock b,.os-screen .sb{font-family:'Quantico',system-ui,sans-serif!important}

/* TITLES: big titles and names in Bebas Neue (the labels stay Barlow Condensed) */
.os-screen .big-title,.os-screen .nav .n-title,.os-screen .call .c-name,.os-screen .ct-head b,.os-screen .dc-paper h2,.os-screen .g-name,
.os-screen .g-det h2,.os-screen .li-pn,.os-screen .li-title,.os-screen .sheet h3,.os-screen .ug-mark b,.os-screen .ug-c-t,.os-screen .bk-card b,
.os-screen .bz-head b,.os-screen .kempty b,.os-screen .thread .t-name,.os-screen .chat-h .ch-n{font-family:'LS Title','Bebas Neue',system-ui,sans-serif!important}
/* on the tablet a sheet is a card in the middle: round all its corners, and no room kept for a phone's home bar */
.os-screen.tablet .sheet{border-radius:18px;padding-bottom:20px}
/* a capsule's round buttons (an incoming call's Decline / Answer, AirDrop's): sized here, as the base themes do (Dec 1:
   they were 0 x 0 in this theme, the call capsule's too) */
.os-screen .banner .b-acts{display:flex;align-items:center;gap:10px;margin-left:12px;flex:none}
.os-screen .banner .b-act{width:40px;height:40px;border-radius:50%;display:grid;place-items:center;flex:none;padding:0}
.os-screen .banner .b-act svg{width:46%;height:46%}
/* ---------- TABLET PASS (Dec 1, "the tablet view doesn't look that great") ----------
   home: a centred grid of bigger icons (6 x 4 = os.js PER_PAGE.tablet; portrait 4 wide), the dock centred under it */
.os-screen.tablet .home .grid{left:0;right:0;top:80px;grid-template-columns:repeat(6,136px);justify-content:center;justify-items:center;row-gap:24px}
.os-screen.tablet.portrait .home .grid{top:92px;grid-template-columns:repeat(4,150px);row-gap:36px}
.os-screen.tablet .home .grid .ico,.os-screen.tablet .home .slot .ico-ghost{width:76px;height:76px;font-size:76px}
.os-screen.tablet .home .grid .badge{left:calc(50% + 25px)}
.os-screen.tablet .app-icon span{font-size:14.5px;max-width:124px}
.os-screen.tablet .home .dots{bottom:132px}
.os-screen.tablet .chome .tiles{left:0;right:0;grid-template-columns:repeat(6,116px);justify-content:center}
.os-screen.tablet.portrait .chome .tiles{grid-template-columns:repeat(4,128px)}
/* apps: a one-column screen keeps a 700px column in the middle, its header too (two-pane screens: K.screen has-split) */
.os-screen.tablet .app:not(.has-split)>:is(.big-title,.nav,.scroll,.li-head,.ug-head,.search){width:100%;max-width:700px;align-self:center;box-sizing:border-box}
/* the tab bar's buttons gather in the middle instead of spreading over the whole width */
.os-screen.tablet .app>.tabbar{justify-content:center;gap:40px}
.os-screen.tablet .app>.tabbar button{width:96px}
/* Gallery on the tablet is the phone's wall of photos, wider */
.os-screen.tablet .gl-grid{grid-template-columns:repeat(6,1fr)}
.os-screen.tablet.portrait .gl-grid{grid-template-columns:repeat(4,1fr)}
`;

export const THEMES = {
  solid: {
    name: 'whip', note: 'night glass, solid lists, capsule-gauge icons', osName: 'whip', logo: true, darkOnly: true,
    wallpaper: 'dusk', fontFace: WHIP_FONTS, css: WHIP + SOLID,
  },
  royal: {
    name: 'royal', note: 'Royal Phone: flat black, Quantico, glossy picture icons', osName: 'Royal', logo: false, darkOnly: true,
    wallpaper: 'royal', fontFace: ROYAL_FONTS, css: ROYAL,
  },
  ls: {
    name: 'ls', note: 'Los Santos: an in-world phone, headline type, flat tiles, a sunset', osName: 'Los Santos', logo: false, darkOnly: true,
    wallpaper: 'ls', fontFace: ROYAL_FONTS + LS_FONTS, css: ROYAL + LS, bezel: 15, screenRadius: 18, tabletBezel: 9, tabletScreenRadius: 12, tabletBody: 22,
  },
};
export const DEFAULT_THEME = 'ls';   // the Los Santos look; 'royal' is Royal Phone's, 'solid' WHIP's

/** CSS text for a theme: embedded @font-face rules + overrides. */
export function themeCSS(id) {
  const t = THEMES[id] || THEMES[DEFAULT_THEME];
  return `${t.fontFace || ''}\n${t.css || ''}`;
}
