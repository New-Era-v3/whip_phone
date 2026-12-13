// whip_phone core stylesheet: the shell (status bar, Dynamic Island, lock, home, dock, app window, Control Centre,
// notifications) and the kit pieces modules build with. Kept as a JS string so the fold snapshot (SVG foreignObject)
// can embed it. The look (plan 018): iOS 26 style, system colours, Inter, and one Liquid Glass material.
export const CSS = /* css */`
.os-host{position:absolute;left:0;top:0;transform-origin:0 0}
.os-screen{position:absolute;left:0;top:0;overflow:hidden;transform-origin:0 0;background:#000;color:var(--text);
  font:400 17px/1.29 var(--font-ui);letter-spacing:-.01em;
  --font-ui:"SF Pro Text","SF Pro Display",-apple-system,"Inter",system-ui,sans-serif;
  --font-display:"SF Pro Display","SF Pro Text",-apple-system,"Inter",system-ui,sans-serif;--font-head:var(--font-display);
  --font-rounded:"SF Pro Rounded","SF Pro Display",-apple-system,"Inter",system-ui,sans-serif;--font-mono:"SF Mono",ui-monospace,"Consolas",monospace;
  --r-icon:22.5%;--r-card:26px;--r-tile:24px;--r-btn:999px;--r-dock:34px;--r-sheet:38px;--r-field:999px;--r-alert:34px;
  --ease:cubic-bezier(.32,.72,0,1);--spring:cubic-bezier(.34,1.36,.64,1);
  -webkit-font-smoothing:antialiased;user-select:none;-webkit-user-select:none;cursor:default;text-align:left;touch-action:manipulation;-webkit-tap-highlight-color:transparent;
  /* system colours (dark) */
  --bg:#000;--bg2:#1c1c1e;--bg3:#2c2c2e;--bg4:#3a3a3c;--fill:rgba(118,118,128,.24);--fill2:rgba(118,118,128,.36);
  --text:#fff;--text2:rgba(235,235,245,.6);--text3:rgba(235,235,245,.3);--text4:rgba(235,235,245,.18);--sep:rgba(84,84,88,.65);
  --accent:#0a84ff;--blue:#0a84ff;--green:#30d158;--red:#ff453a;--orange:#ff9f0a;--yellow:#ffd60a;--purple:#bf5af2;--pink:#ff375f;--teal:#64d2ff;--indigo:#5e5ce6;--gray:#8e8e93;
  --bubble-them:#26262a;--sb-color:#fff;
  /* Liquid Glass: --g-bg the standard pane, --g-thin lighter, --g-thick the dark material that keeps text readable over
     anything (banners, sheets, alerts), --g-edge its rim, --g-sh its light and shadow, --g-spec the sheen */
  --blur:blur(24px) saturate(180%);
  --g-bg:rgba(255,255,255,.08);--g-thin:rgba(255,255,255,.05);--g-home:rgba(255,255,255,.26);--g-thick:rgba(36,36,40,.62);--g-press:rgba(255,255,255,.2);
  --g-edge:rgba(255,255,255,.14);--g-spec:linear-gradient(135deg,rgba(255,255,255,.18),rgba(255,255,255,0) 40%);
  --g-sh:inset 0 0 0 1px var(--g-edge),inset 0 1px 0 rgba(255,255,255,.25),inset 0 -1px 0 rgba(255,255,255,.06),0 8px 30px rgba(0,0,0,.35);
  --glass:var(--g-thick);--pane:var(--g-thick);--pane-raised:rgba(44,44,48,.86);--scrim:rgba(0,0,0,.45);--edge:var(--g-edge)}
.os-screen.light{--bg:#f2f2f7;--bg2:#fff;--bg3:#e5e5ea;--bg4:#d1d1d6;--fill:rgba(118,118,128,.12);--fill2:rgba(118,118,128,.2);
  --text:#000;--text2:rgba(60,60,67,.6);--text3:rgba(60,60,67,.3);--text4:rgba(60,60,67,.18);--sep:rgba(60,60,67,.29);
  --accent:#007aff;--blue:#007aff;--green:#34c759;--red:#ff3b30;--orange:#ff9500;--yellow:#ffcc00;--purple:#af52de;--pink:#ff2d55;--teal:#5ac8fa;--indigo:#5856d6;
  --bubble-them:#e9e9eb;--g-bg:rgba(255,255,255,.55);--g-thin:rgba(255,255,255,.4);--g-thick:rgba(250,250,252,.72);--g-edge:rgba(255,255,255,.6);
  --g-sh:inset 0 0 0 1px var(--g-edge),inset 0 1px 0 rgba(255,255,255,.8),0 8px 30px rgba(0,0,0,.12);--pane-raised:rgba(255,255,255,.9)}
/* the fold snapshot (SVG foreignObject) draws no backdrop-filter: glass gets an opaque-ish fill there */
.os-screen.snap{--g-bg:rgba(70,70,78,.78);--g-thin:rgba(70,70,78,.6);--g-home:rgba(150,150,165,.42);--g-thick:rgba(38,38,42,.94)}
.os-screen.light.snap{--g-bg:rgba(245,245,248,.92);--g-thick:rgba(250,250,252,.96)}
.os-screen.phone{--sb-h:62px;--bot:24px;border-radius:28px 46px 46px 28px}
.os-screen.tablet{--sb-h:36px;--bot:20px;border-radius:58px}
/* where an app's own layout must stay clear of: the status bar on top, the home bar (console: the hint bar) below */
.os-screen{--safe-top:var(--sb-h);--safe-bottom:var(--bot)}
.os-screen.console{--safe-bottom:52px}
.os-screen.console.tablet{--safe-bottom:56px}
:where(.os-screen) *,:where(.os-screen) *::before,:where(.os-screen) *::after{box-sizing:border-box;margin:0;padding:0}
:where(.os-screen) :where(button){font:inherit;color:inherit;letter-spacing:inherit;background:none;border:0;cursor:pointer;text-align:inherit;-webkit-tap-highlight-color:transparent}
:where(.os-screen) :where(input,textarea){font:inherit;color:inherit;letter-spacing:inherit;background:none;border:0;outline:0;resize:none;user-select:text;-webkit-user-select:text}
:where(.os-screen) svg{display:block}
.os-screen .wp{position:absolute;left:0;top:0;width:100%;height:100%}
.os-screen .layer{position:absolute;inset:0}
.os-screen [data-scroll]{overflow-y:auto;overflow-x:hidden;scrollbar-width:none}
.os-screen [data-scroll]::-webkit-scrollbar{display:none}
.os-screen.snap *,.os-screen.snap *::before,.os-screen.snap *::after{animation:none!important;transition:none!important}
/* a display nobody is looking at (put away, or the other half of the fold): looping animations stop, so the page
   doesn't repaint every frame for nothing; one-shot ones simply finish */
.os-screen.os-off *,.os-screen.os-off *::before,.os-screen.os-off *::after{animation-duration:0s!important}
.os-screen .tap{transition:transform .12s var(--ease),opacity .12s}
.os-screen .tap:active{transform:scale(.96)}
.num,.tnum{font-variant-numeric:tabular-nums}

/* ---------- Liquid Glass: one material, shared by the shell, the kit and any app (.glass / .glass-thin / .glass-thick) */
.glass,.glass-thin,.glass-thick,.dock,.sbtn,.nav .back,.nav .nb,.nav .n-act>button:not(.nb),.app>.tabbar,.seg,.toast,
.btn.glass,.hints{
  background-color:var(--g-bg);background-image:var(--g-spec);box-shadow:var(--g-sh);
  backdrop-filter:var(--blur);-webkit-backdrop-filter:var(--blur)}
.glass-thin{background-color:var(--g-thin)}
.glass-thick,.notif,.banner,.sheet,.alert,.asheet-g,.toast,.hints{
  background-color:var(--g-thick);background-image:var(--g-spec);box-shadow:var(--g-sh);
  backdrop-filter:var(--blur);-webkit-backdrop-filter:var(--blur)}
.dock,.sbtn{background-color:var(--g-home);box-shadow:inset 0 0 0 1px rgba(255,255,255,.4),inset 0 1px 0 rgba(255,255,255,.55),0 8px 30px rgba(0,0,0,.12)}
.glass:active,.nav .back:active,.nav .nb:active,.nav .n-act>button:not(.nb):active,.btn.glass:active{background-color:var(--g-press)}

/* ---------- status: a column under the camera (home, phone and tablet); a row along the top inside apps ---------- */
.sb{position:absolute;z-index:90;color:var(--sb-color);font-weight:600;pointer-events:none;font-variant-numeric:tabular-nums;transition:color .3s,opacity .25s;
  display:flex;flex-direction:column;align-items:center;gap:9px;font-size:17px;letter-spacing:-.02em;text-shadow:0 1px 6px rgba(0,0,0,.18)}
.phone .sb{right:0;top:65px;width:78px}
.tablet .sb{right:22px;top:40px;width:84px}
.sb-l{display:flex;gap:6px;align-items:center}
.sb-l .sb-date,.sb-l .sb-moon{display:none}
.sb-l .sb-moon svg{width:100%;height:100%;fill:currentColor}
.sb-r{display:flex;gap:6px;align-items:center;pointer-events:auto;cursor:pointer;border-radius:10px}
.sb-r .sbox{width:31px;height:31px}
.sb-r .pct,.sb-r .bat{display:none}
.sb-r .bat svg{height:12px;width:auto}
.sb-r .pct{font-size:13px;font-weight:600}
.locked .sb,.cc-open .sb{opacity:0;pointer-events:none}
.locked .sb-r,.cc-open .sb-r{pointer-events:none}
/* inside an app: one row, the time on the left, the status box by the camera */
.app-open .sb{left:0;right:0;top:0;width:auto;height:var(--sb-h);flex-direction:row;justify-content:space-between;text-shadow:none}
.phone.app-open .sb{padding:8px 72px 0 30px}
.tablet.app-open .sb{padding:4px 28px 0 34px;font-size:14px}
.app-open .sb-r .sbox{width:23px;height:23px}
.tablet.app-open .sb-l .sb-date,.app-open .sb-l .sb-moon{display:inline-block}
.app-open .sb-l .sb-moon{width:14px;height:14px}
.tablet.app-open .sb-r .pct,.tablet.app-open .sb-r .bat{display:block}
.app-open .sb{--sb-color:var(--text)}
.in-call .sb{--sb-color:#fff}
/* the open app picks the ink (def.statusBar): dark on light apps, light on dark ones (Control Centre / calls keep white) */
.app-open.sb-dark:not(.cc-open):not(.in-call) .sb{--sb-color:#000}
.app-open.sb-light .sb{--sb-color:#fff}

/* ---------- lock screen: the date, a tall condensed clock, Notification Center ---------- */
.lock-clock{position:absolute;left:0;right:0;text-align:center;color:rgba(255,255,255,.94);transition:transform .5s var(--ease),opacity .4s;
  text-shadow:0 2px 30px rgba(0,0,0,.12)}
.phone .lock-clock{top:44px;right:30px}
.tablet .lock-clock{top:38px}
.tablet.portrait .lock-clock{top:90px}
.lc-date{font-weight:600;font-size:15px;letter-spacing:-.01em;opacity:.9}
.tablet .lc-date{font-size:18px}
.lc-time{opacity:.92;font-family:"Bebas Neue","SF Pro Display Condensed","Oswald","Arial Narrow",var(--font-display);font-weight:400;line-height:.86;letter-spacing:.005em;
  margin-top:10px;font-variant-numeric:tabular-nums}
.phone .lc-time{font-size:150px}
.tablet .lc-time{font-size:200px}
.lock{position:absolute;inset:0;z-index:30;transition:transform .5s var(--ease),opacity .35s;color:#fff}
.os-screen:not(.locked) .lock{transform:translateY(-40%);opacity:0;pointer-events:none}
.os-screen:not(.locked) .lock-clock{transform:translateY(-60%);opacity:0}
.lock-icon{display:none}
.nc{position:absolute;display:flex;flex-direction:column;gap:8px}
.phone .nc{left:14px;right:14px;top:226px;bottom:60px}
.tablet .nc{left:50%;width:440px;margin-left:-220px;top:262px;bottom:60px}
.tablet.portrait .nc{top:330px}
.nc-h{font-size:17px;font-weight:700;letter-spacing:-.02em;text-shadow:0 1px 8px rgba(0,0,0,.2);padding:0 2px 2px}
.nc-none{text-align:center;font-size:15px;color:rgba(255,255,255,.7);margin-top:38px;text-shadow:0 1px 8px rgba(0,0,0,.2)}
.notifs{display:flex;flex-direction:column;gap:8px}
.notif{display:flex;gap:11px;align-items:center;padding:12px 14px 12px 12px;border-radius:24px;width:100%;color:#fff;animation:pop .5s var(--spring) both;text-align:left}
.notif .ico{width:38px;height:38px;font-size:38px;flex:none}
.notif .n-body{flex:1;min-width:0}
.notif .n-top{display:flex;justify-content:space-between;align-items:baseline;gap:8px;font-size:13px;color:rgba(235,235,245,.6)}
.notif .n-title{font-weight:600;font-size:15px;color:#fff;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.notif .n-text{font-size:15px;line-height:1.25;color:rgba(255,255,255,.92);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.unlock-hint{position:absolute;left:0;right:0;bottom:22px;text-align:center;font-size:13px;font-weight:500;color:rgba(255,255,255,.75);text-shadow:0 1px 8px rgba(0,0,0,.3);letter-spacing:0}
.locked .unlock-hint{animation:breathe 2.8s ease-in-out infinite}   /* only while the lock screen is up */
@keyframes breathe{50%{opacity:.4;transform:translateY(-2px)}}
@keyframes pop{from{transform:scale(.92) translateY(10px);opacity:0}}

/* ---------- home screen: widgets, the app grid, a vertical glass dock on the right, a search button under it ---------- */
.home{position:absolute;inset:0;z-index:10;transition:transform .42s var(--ease),opacity .32s,filter .35s;animation:fade .2s both}
.locked .home{transform:scale(1.1);opacity:0;pointer-events:none}
.app-open .home{transform:scale(.9);opacity:0;transition-duration:.42s,.3s}
.app-icon{position:relative;display:flex;flex-direction:column;align-items:center;gap:5px;color:#fff;font-size:12px;font-weight:500;letter-spacing:0;text-shadow:0 1px 3px rgba(0,0,0,.35)}
.app-icon span{white-space:nowrap;max-width:100%;overflow:hidden;text-overflow:ellipsis}
.ico{position:relative;border-radius:var(--r-icon);overflow:hidden;background:linear-gradient(180deg,var(--c1,#5ac8fa),var(--c2,#007aff));color:var(--fg,#fff);
  box-shadow:0 1px 2px rgba(0,0,0,.14),0 4px 12px rgba(0,0,0,.16);display:grid;place-items:center;flex:none}
.ico>svg{width:calc(var(--gs,.6) * 100%);height:calc(var(--gs,.6) * 100%);filter:drop-shadow(0 1px 1px rgba(0,0,0,.12))}
.ico::after{content:'';position:absolute;inset:0;border-radius:inherit;pointer-events:none;
  background:linear-gradient(180deg,rgba(255,255,255,.26),rgba(255,255,255,0) 50%);box-shadow:inset 0 0 0 .5px rgba(255,255,255,.28),inset 0 1px 0 rgba(255,255,255,.4)}
.ico.cal{background:#fff;color:#111;display:flex;flex-direction:column;align-items:center;justify-content:flex-start}
.ico.cal .cal-d{color:#ff3b30;font-weight:600;font-size:.17em;margin-top:13%;letter-spacing:.5px}
.ico.cal .cal-n{font-weight:400;font-size:.5em;line-height:1;margin-top:-2%}
.grid{position:absolute;display:grid;align-items:start;justify-items:center}
.phone .grid{left:8px;right:80px;top:200px;bottom:52px;grid-template-columns:repeat(4,minmax(0,1fr));grid-template-rows:repeat(4,1fr)}
.phone .grid .ico,.phone .slot .ico-ghost{width:52px;height:52px;font-size:52px}
.tablet .grid{left:486px;right:112px;top:264px;bottom:54px;grid-template-columns:repeat(4,minmax(0,1fr));grid-template-rows:repeat(4,1fr)}
.tablet.portrait .grid{left:22px;right:112px;top:300px;bottom:70px}
.tablet .grid .ico,.tablet .slot .ico-ghost{width:64px;height:64px;font-size:64px}
.tablet .app-icon,.tablet .slot{font-size:13px;gap:6px}
/* widgets: square / wide cards with a small label under each (Weather, Calendar on both; Maps, Batteries, Clock,
   Notifications on the tablet's left half) */
.wgs{position:absolute;display:grid;gap:12px 13px;pointer-events:none}
.phone .wgs{left:18px;right:88px;top:40px;grid-template-columns:1fr 1fr;grid-auto-rows:131px}
.tablet .wgs.w-r{left:500px;right:118px;top:54px;grid-template-columns:1fr 1fr;grid-auto-rows:170px;gap:12px 16px}
.tablet .wgs.w-l{left:60px;width:384px;top:54px;grid-template-columns:1fr 1fr;grid-auto-rows:170px;gap:40px 16px}
.tablet.portrait .wgs.w-l{display:none}
.tablet.portrait .wgs.w-r{left:36px;right:120px;top:60px;grid-auto-rows:190px}
.wg{position:relative;border-radius:24px;padding:14px 15px;overflow:visible;color:#fff}
.wg.wide{grid-column:span 2}
.wg>label{position:absolute;left:0;right:0;bottom:-19px;text-align:center;font-size:12px;font-weight:500;color:rgba(255,255,255,.85);text-shadow:0 1px 3px rgba(0,0,0,.35)}
.wg.white{background:rgba(255,255,255,.92);color:#000;box-shadow:0 6px 24px rgba(0,0,0,.12)}
.snap .wg.white{background:#f4f4f6}
.wg.w-weather{background:linear-gradient(180deg,#4f4d9a 0%,#8a5f9e 45%,#e0906a 100%);box-shadow:0 6px 24px rgba(0,0,0,.14)}
.wg.w-weather.day{background:linear-gradient(180deg,#2f7fd9 0%,#5ea6ec 60%,#8cc6f5 100%)}
.wg.w-weather.night{background:linear-gradient(180deg,#0d1636 0%,#222c5c 70%,#33407a 100%)}
.w-weather .ww-p{font-size:14px;font-weight:600;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.w-weather .ww-t{font-size:42px;font-weight:300;line-height:1.05;letter-spacing:-.02em;font-variant-numeric:tabular-nums}
.w-weather .ww-b{position:absolute;left:15px;right:12px;bottom:12px;font-size:13px;font-weight:600;line-height:1.25}
.w-weather .ww-b svg{width:18px;height:18px;margin-bottom:3px}
.w-weather .ww-g{margin-top:8px}
.w-weather .ww-g svg{width:40px;height:40px}
.grid .app-icon,.grid .slot{width:100%;min-width:0;padding:0 2px}
.w-cal .wc-wd{font-size:13px;font-weight:700;color:#ff3b30;text-transform:uppercase;letter-spacing:.01em}
.w-cal .wc-n{font-size:34px;font-weight:400;line-height:1.05;letter-spacing:-.02em}
.w-cal .wc-e{position:absolute;left:15px;right:12px;bottom:14px;font-size:14px;color:rgba(0,0,0,.55);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.w-clock{display:grid;place-items:center}
.w-clock b{font-size:44px;font-weight:600;letter-spacing:-.02em;font-variant-numeric:tabular-nums}
.w-bat .wb-i{width:34px;height:16px}
.w-bat b{position:absolute;left:16px;bottom:16px;font-size:38px;font-weight:600;letter-spacing:-.02em;font-variant-numeric:tabular-nums}
.w-map{padding:0;overflow:hidden;background:#3a3a3c}
.w-map svg{position:absolute;inset:0;width:100%;height:100%;border-radius:24px}
.w-map .wm-p{position:absolute;left:16px;bottom:14px;font-size:15px;font-weight:600;text-shadow:0 1px 6px rgba(0,0,0,.6)}
.w-map>label{bottom:-19px}
.w-notes{padding:16px 18px}
.w-notes .wn-h{display:flex;justify-content:space-between;font-size:15px;font-weight:600;color:var(--blue)}
.w-notes .wn-h b{color:#000;font-size:22px;font-weight:500}
.w-notes .wn-r{display:flex;align-items:center;gap:10px;font-size:15px;margin-top:8px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.w-notes .wn-r i{width:18px;height:18px;border-radius:50%;border:1.8px solid var(--blue);flex:none}
.w-notes .wn-none{font-size:15px;color:rgba(0,0,0,.5);margin-top:10px}
/* page dots (under the grid) and the vertical dock on the right with the search button under it */
.dots{position:absolute;display:flex;justify-content:center;gap:8px;z-index:2}
.phone .dots{left:8px;right:80px;bottom:32px}
.tablet .dots{left:486px;right:112px;bottom:32px}
.dots i,.dots button{width:7px;height:7px;border-radius:50%;background:rgba(255,255,255,.45);transition:background .2s;box-shadow:0 0 4px rgba(0,0,0,.15)}
.dots i.on,.dots button.on{background:#fff}
.dock{position:absolute;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:12px;border-radius:999px}
.phone .dock{right:6px;top:206px;width:62px;padding:10px 0}
.phone .dock .ico{width:46px;height:46px;font-size:46px}
.tablet .dock{right:24px;top:270px;width:72px;padding:12px 0;gap:14px}
.tablet .dock .ico{width:54px;height:54px;font-size:54px}
.dock .app-icon span{display:none}
.dock .div{display:none}
.sbtn{position:absolute;width:44px;height:44px;border-radius:50%;display:grid;place-items:center;color:#fff;pointer-events:none}
.sbtn svg{width:19px;height:19px}
.phone .sbtn{right:15px;bottom:28px}
.tablet .sbtn{right:36px;bottom:40px;width:48px;height:48px}
/* the home arrangement (7 Oct 2026): every slot is a place, empty ones too; while an app is carried they show,
   the one under it lights, the carried app lifts and the others wiggle */
.slot{display:flex;flex-direction:column;align-items:center;gap:5px;font-size:12px}
.slot .ico-ghost{display:block;border-radius:var(--r-icon);transition:background .15s,box-shadow .15s}
.home.arranging .slot .ico-ghost{box-shadow:inset 0 0 0 1.5px rgba(255,255,255,.4)}
.home.arranging .slot.over .ico-ghost{background:rgba(255,255,255,.22);box-shadow:inset 0 0 0 2px rgba(255,255,255,.95)}
.app-icon.held{z-index:2}
.app-icon.held .ico{transform:scale(1.12)!important;box-shadow:0 10px 24px rgba(0,0,0,.45),0 0 0 2px rgba(255,255,255,.9)}
.app-icon.over .ico{transform:scale(.9)!important;box-shadow:0 0 0 2px rgba(255,255,255,.9)}
.home.arranging .app-icon:not(.held):not(.over) .ico{animation:homeWiggle .3s ease-in-out infinite alternate}
@keyframes homeWiggle{from{transform:rotate(-1.8deg)}to{transform:rotate(1.8deg)}}
.hedge{position:absolute;top:190px;bottom:60px;width:28px;z-index:3}
.hedge.l{left:0}
.hedge.r{right:74px}
.tile.held{transform:scale(1.04);box-shadow:0 0 0 2px rgba(255,255,255,.9),0 10px 24px rgba(0,0,0,.4)}

/* ---------- app window: zooms out of its icon ---------- */
.app-win{position:absolute;inset:0;z-index:40;background:var(--bg);opacity:0;transform:scale(.16);pointer-events:none;overflow:hidden;
  transform-origin:var(--ox,50%) var(--oy,50%);border-radius:inherit;transition:transform .36s var(--ease),opacity .26s .04s}
.app-open .app-win{opacity:1;transform:none;pointer-events:auto;transition:transform .42s var(--ease),opacity .14s}
.app-wrap{position:absolute;inset:0}
.app-wrap>.mount{position:absolute;inset:0}
.app{position:absolute;inset:0;display:flex;flex-direction:column;padding-top:var(--sb-h);background:var(--bg)}
/* nav bar: glass circle buttons, an inline title that shows once the large title has scrolled away */
.nav{display:flex;align-items:center;justify-content:space-between;gap:10px;min-height:54px;padding:2px 16px 4px;flex:none;position:relative;z-index:4}
.nav .back{width:44px;height:44px;border-radius:50%;display:grid;place-items:center;color:var(--text);flex:none;transition:transform .12s var(--ease),background-color .15s}
.nav .back svg{width:11px;height:19px;margin-left:-2px}
.nav .back span{position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0);white-space:nowrap}
.nav .n-title{position:absolute;left:70px;right:70px;text-align:center;font-weight:600;font-size:17px;pointer-events:none;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;transition:opacity .2s}
.nav .n-title[data-t]:empty::after{content:attr(data-t)}
.app .nav .n-title[data-t]{opacity:0}
.app.scrolled .nav .n-title[data-t]{opacity:1}
.nav .n-act{display:flex;align-items:center;gap:8px;color:var(--text);font-size:17px}
.nav .n-act:empty{display:none}
.nav .n-act>button:not(.nb){height:44px;padding:0 16px;border-radius:999px;font-weight:600;color:var(--accent);display:flex;align-items:center;gap:6px}
.nav .n-act svg{width:22px;height:22px}
.nav .nb{width:44px;height:44px;border-radius:50%;display:grid;place-items:center;color:var(--text);transition:transform .12s var(--ease),background-color .15s}
.nav .nb svg{width:21px;height:21px}
.nav .back:active,.nav .nb:active{transform:scale(.94)}
.big-title{font-family:var(--font-head);font-size:34px;font-weight:700;letter-spacing:-.022em;line-height:1.15;padding:2px 20px 10px;flex:none;
  max-height:60px;overflow:hidden;transition:max-height .3s var(--ease),opacity .2s,padding .3s var(--ease)}
.app.scrolled .big-title{max-height:0;opacity:0;padding-top:0;padding-bottom:0}
.tablet .big-title{padding:4px 28px 12px}
.scroll{flex:1;min-height:0}
.pad-b{height:calc(var(--bot) + 92px)}
.search{display:flex;align-items:center;gap:7px;margin:0 16px 14px;height:40px;border-radius:var(--r-field);background:var(--fill);color:var(--text2);padding:0 14px;font-size:17px;flex:none}
.search svg{width:17px;height:17px;flex:none}
.search input{flex:1;min-width:0;color:var(--text);font-size:17px}
/* inset grouped list */
.list{margin:0 16px 26px;background:var(--bg2);border-radius:var(--r-card);overflow:hidden}
.list-h{margin:0 36px 7px;font-size:13px;color:var(--text2);text-transform:uppercase;letter-spacing:.01em}
.list-f{margin:-18px 36px 26px;font-size:13px;color:var(--text2);line-height:1.35}
.row{display:flex;align-items:center;gap:14px;min-height:52px;padding:9px 18px;position:relative;width:100%;text-align:left;font-size:17px;transition:background .15s}
.row+.row::before{content:'';position:absolute;top:0;left:var(--inset,62px);right:0;border-top:.5px solid var(--sep)}
.row.plain+.row.plain::before,.list>.row:not(:has(.r-ico,.av))+.row::before{left:18px}
.row .r-ico{width:30px;height:30px;border-radius:8px;display:grid;place-items:center;flex:none;color:#fff;background:var(--tint,var(--accent))}
.row .r-ico svg{width:19px;height:19px}
.row .r-main{flex:1;min-width:0}
.row .r-sub{font-size:15px;color:var(--text2);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;margin-top:1px}
.row .r-val{color:var(--text2);font-size:17px;white-space:nowrap}
.row .chev{width:8px;height:14px;color:var(--text3);flex:none}
.row.sel{background:var(--accent);color:#fff}
.row.sel .r-sub,.row.sel .r-val{color:rgba(255,255,255,.8)}
.row:active{background:var(--bg3)}
.row .av{margin:-2px 0}
.row.danger,.row.danger .r-main{color:var(--red)}
/* switch */
.sw{width:51px;height:31px;border-radius:16px;background:var(--fill2);position:relative;transition:background .25s;flex:none;cursor:pointer}
.sw::after{content:'';position:absolute;left:2px;top:2px;width:27px;height:27px;border-radius:50%;background:#fff;
  box-shadow:0 3px 8px rgba(0,0,0,.15),0 3px 1px rgba(0,0,0,.06);transition:transform .3s var(--spring)}
.sw.on{background:var(--green)}
.sw.on::after{transform:translateX(20px)}
/* avatar */
.av{border-radius:50%;display:grid;place-items:center;color:#fff;font-weight:600;flex:none;letter-spacing:.01em;position:relative;overflow:hidden;
  background:linear-gradient(180deg,#a3a3a9,#6e6e75)}
.av svg{width:58%;height:58%;margin-top:14%}
.av-pic{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;border-radius:50%}
/* buttons: filled (default), tinted, gray, glass, red, green, ghost */
.btn{display:inline-flex;align-items:center;justify-content:center;gap:7px;min-height:50px;padding:0 24px;border-radius:var(--r-btn);background:var(--accent);color:#fff;font-weight:600;font-size:17px;
  transition:transform .12s var(--ease),filter .12s,background-color .15s}
.btn svg{width:20px;height:20px}
.btn:active{transform:scale(.96);filter:brightness(1.1)}
.btn.tinted{background:color-mix(in srgb,var(--accent) 22%,transparent);color:var(--accent)}
.btn.gray{background:var(--fill);color:var(--accent)}
.btn.glass{color:var(--text)}
.btn.red{background:var(--red);color:#fff}
.btn.green{background:var(--green);color:#fff}
.btn.ghost{background:transparent;color:var(--accent);box-shadow:none}
.btn.small{min-height:34px;padding:0 14px;font-size:15px}
.btn.block{display:flex;width:100%}
.pill{display:inline-flex;align-items:center;height:22px;padding:0 9px;border-radius:11px;font-size:12px;font-weight:600}
.split{display:flex;flex:1;min-height:0}
.split>.side{width:360px;flex:none;display:flex;flex-direction:column;border-right:.5px solid var(--sep);background:var(--bg)}
.split>.main{flex:1;min-width:0;display:flex;flex-direction:column;background:var(--bg)}
.tablet .app{padding-top:var(--sb-h)}
/* segmented control: a capsule with a glass thumb */
.seg{display:flex;border-radius:999px;padding:3px;margin:0 16px 14px;flex:none;background-color:var(--fill);box-shadow:none;backdrop-filter:none;-webkit-backdrop-filter:none;background-image:none}
.seg button{flex:1;height:32px;border-radius:999px;font-size:15px;font-weight:600;text-align:center;color:var(--text);transition:background-color .2s,box-shadow .2s}
.seg button.on{background:rgba(255,255,255,.2);box-shadow:inset 0 1px 0 rgba(255,255,255,.22),0 2px 8px rgba(0,0,0,.25)}
.light .seg button.on{background:#fff;box-shadow:0 2px 8px rgba(0,0,0,.12)}
/* tab bar: a floating glass capsule at the bottom of the app */
.tabbar{display:flex;justify-content:space-around;flex:none}
.app>.tabbar{position:absolute;left:50%;transform:translateX(-50%);bottom:calc(var(--bot) - 6px);z-index:6;border-radius:999px;padding:4px;gap:2px}
.tabbar button{position:relative;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:1px;font-size:10px;font-weight:600;letter-spacing:0;color:var(--text);
  min-width:76px;height:54px;border-radius:999px;transition:background-color .2s,color .2s}
.tabbar button svg{width:24px;height:24px}
.tabbar button.on{color:var(--accent);background:rgba(255,255,255,.12)}
.light .tabbar button.on{background:rgba(0,0,0,.06)}
.tabbar .t-badge{position:absolute;top:3px;left:calc(50% + 6px);min-width:18px;height:18px;border-radius:9px;background:var(--red);color:#fff;font-size:12px;font-weight:600;display:grid;place-items:center;padding:0 5px}
/* toast */
.toast{position:absolute;left:50%;bottom:calc(var(--bot) + 76px);transform:translate(-50%,20px);color:#fff;padding:12px 20px;border-radius:999px;font-size:15px;font-weight:600;
  opacity:0;transition:opacity .3s,transform .4s var(--ease);z-index:150;white-space:nowrap;pointer-events:none}
.toast.show{opacity:1;transform:translate(-50%,0)}
/* no voice system (the sound of calls) running: over everything (but the camera punch), and every click is its own */
.voice-down{position:absolute;inset:0;z-index:300;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:16px;
  padding:48px 36px;background:#000;color:#fff;text-align:center;font-size:17px;font-weight:600;line-height:1.4}
.voice-down .vd-icon{width:56px;height:56px;color:var(--red)}
.voice-down .vd-text{max-width:300px}
/* sheet (bottom; a centred card on the tablet), alert, action sheet */
.sheet-bg{position:absolute;inset:0;background:rgba(0,0,0,.4);z-index:120;animation:fade .3s both}
.sheet{position:absolute;left:6px;right:6px;bottom:6px;z-index:121;border-radius:var(--r-sheet);padding:8px 20px calc(var(--bot) + 10px);color:var(--text);
  animation:up .38s var(--ease) both}
.tablet .sheet{left:50%;width:500px;margin-left:-250px;bottom:auto;top:50%;transform:translateY(-50%);animation:fadeup .38s var(--ease) both}
.sheet .grab{width:36px;height:5px;border-radius:3px;background:var(--text3);margin:0 auto 14px}
.sheet h3{font-size:22px;font-weight:700;letter-spacing:-.02em;margin-bottom:14px}
.sheet .list{margin-left:0;margin-right:0;background:rgba(255,255,255,.07)}
.light .sheet .list{background:rgba(255,255,255,.7)}
.alert-bg{position:absolute;inset:0;background:rgba(0,0,0,.35);z-index:122;animation:fade .25s both}
.alert{position:absolute;left:50%;top:50%;width:300px;margin-left:-150px;transform:translateY(-50%);z-index:123;border-radius:var(--r-alert);padding:22px 18px 16px;text-align:center;color:var(--text);
  animation:alertIn .32s var(--spring) both}
.alert b{display:block;font-size:17px;font-weight:600}
.alert p{font-size:15px;color:var(--text2);margin-top:6px;line-height:1.35}
.alert .al-btns{display:flex;gap:10px;margin-top:18px}
.alert .al-btns.col{flex-direction:column}
.alert .btn{flex:1;min-height:46px;padding:0 12px}
@keyframes alertIn{from{transform:translateY(-50%) scale(1.12);opacity:0}}
.asheet{position:absolute;left:8px;right:8px;bottom:calc(var(--bot) + 4px);z-index:121;display:flex;flex-direction:column;gap:8px;animation:up .38s var(--ease) both}
.tablet .asheet{left:50%;width:400px;margin-left:-200px;bottom:auto;top:50%;transform:translateY(-50%);animation:fadeup .38s var(--ease) both}
.asheet-g{border-radius:28px;overflow:hidden;display:flex;flex-direction:column}
.asheet-t{padding:14px 18px;font-size:13px;color:var(--text2);text-align:center;border-bottom:.5px solid var(--sep)}
.asheet-g button{min-height:56px;font-size:19px;color:var(--accent);text-align:center;display:flex;align-items:center;justify-content:center;gap:10px}
.asheet-g button+button{border-top:.5px solid var(--sep)}
.asheet-g button.danger{color:var(--red)}
.asheet-g button.cancel{font-weight:600}
.asheet-g button:active{background:rgba(255,255,255,.08)}
@keyframes fade{from{opacity:0}}
@keyframes up{from{transform:translateY(105%)}}
@keyframes fadeup{from{opacity:0;margin-top:30px}}
@keyframes slide-in{from{transform:translateX(30%);opacity:0}}
.slide-in{animation:slide-in .38s var(--ease) both}
.empty{display:grid;place-items:center;height:100%;color:var(--text2);font-size:15px}

/* ---------- home indicator, Control Centre, banners, dimmer, punch ---------- */
.home-bar{position:absolute;bottom:8px;left:50%;width:138px;height:5px;margin-left:-69px;border-radius:3px;background:#fff;z-index:95;cursor:pointer;transition:background .3s}
.tablet .home-bar{width:200px;margin-left:-100px;bottom:8px}
.home-bar::before{content:'';position:absolute;left:-20px;right:-20px;top:-14px;bottom:-8px}
.app-open .home-bar{background:var(--text)}
.app-open.sb-dark:not(.cc-open):not(.in-call) .home-bar{background:#000}
.app-open.sb-light .home-bar{background:#fff}
/* Control Centre: black, dark grey rounded tiles, the carrier and battery on top, a column on the right (time, status
   box, the music pill) */
.cc{position:absolute;inset:0;z-index:100;background:#000;opacity:0;pointer-events:none;transition:opacity .28s;color:#fff}
.cc-open .cc{opacity:1;pointer-events:auto}
.cc-in{position:absolute;transition:transform .45s var(--ease);transform:translateY(-24px) scale(.96);transform-origin:50% 0}
.cc-open .cc-in{transform:none}
.phone .cc-in{left:0;right:0;top:0;bottom:0}
.tablet .cc-in{right:0;top:0;bottom:0;width:420px}
.cc-top{position:absolute;display:flex;align-items:center;justify-content:space-between;gap:10px;font-size:15px;font-weight:500;letter-spacing:-.01em}
.phone .cc-top{left:32px;right:94px;top:36px}
.tablet .cc-top{left:44px;right:112px;top:34px}
.cc-top>span{display:flex;align-items:center;gap:7px;white-space:nowrap}
.cc-top svg{height:11px;width:auto}
.cc-top .bat svg{height:12px}
.cc-panel{position:absolute;display:grid;grid-template-columns:repeat(4,var(--cs));grid-template-rows:38px;grid-auto-rows:var(--cs);gap:14px}
/* + (top left) and power (top right): round glass buttons over the tiles, as on iOS */
.cc-acts{grid-column:1/-1;display:flex;justify-content:space-between;align-items:center}
.cc-acts button{width:38px;height:38px;border-radius:50%;display:grid;place-items:center;color:#fff;background:#1c1c1e;box-shadow:inset 0 0 0 1px rgba(255,255,255,.1);transition:transform .15s var(--ease)}
.cc-acts button:active{transform:scale(.92)}
.cc-acts svg{width:18px;height:18px}
.mk.in-mouse .cc-acts button:hover{background:#2c2c2e}
.phone .cc-panel{left:32px;top:68px;--cs:56px}
.tablet .cc-panel{left:44px;top:72px;--cs:60px;gap:16px}
.cc-tile{border-radius:20px;display:grid;place-items:center;position:relative;color:#fff;background:#1c1c1e;box-shadow:inset 0 0 0 1px rgba(255,255,255,.08),0 2px 8px rgba(0,0,0,.5);
  transition:transform .15s var(--ease),background-color .2s}
.cc-tile:active{transform:scale(.95)}
.cc-tile svg{width:24px;height:24px}
.cc-tile.on{background:#fff;color:#000}
.cc-tile.cc-ph{visibility:hidden}
.cc-quad{grid-column:span 2;grid-row:span 2;border-radius:26px;display:grid;grid-template-columns:1fr 1fr;gap:8px;padding:10px;place-items:center}
.cc-mini{width:46px;height:46px;border-radius:15px;background:#3a3a3c;display:grid;place-items:center;color:#fff;transition:background-color .2s,transform .12s var(--ease)}
.cc-mini:active{transform:scale(.92)}
.cc-mini.on{background:var(--c)}
.cc-mini svg{width:22px;height:22px}
.cc-quad .cc-4{display:grid;grid-template-columns:1fr 1fr;gap:4px;width:46px;height:46px}
.cc-4 .cc-mini{width:21px;height:21px;border-radius:7px}
.cc-4 .cc-mini svg{width:12px;height:12px}
.cc-slider{grid-row:span 2;position:relative;overflow:hidden;cursor:ns-resize;place-items:end center;padding-bottom:16px;border-radius:20px;background:#1c1c1e}
.cc-slider .fill{position:absolute;left:0;right:0;bottom:0;background:#e5e5ea;transition:height .12s}
.cc-slider svg{position:relative;width:26px;height:26px;color:#fff}
.cc-slider.b svg{color:#ffd60a}
.cc-slider.v svg{color:#0a84ff}
.cc-wide2{grid-column:span 2;display:flex;align-items:center;justify-content:flex-start;gap:8px;padding:0 10px 0 9px;font-size:14px;white-space:nowrap;font-weight:600;text-align:left;line-height:1.15;border-radius:20px}
.cc-wide2 .cc-dot{width:34px;height:34px;border-radius:12px;background:#3a3a3c;display:grid;place-items:center;flex:none}
.cc-wide2 .cc-dot svg{width:18px;height:18px}
.cc-wide2.on{background:#5e5ce6;color:#fff}
.cc-wide2.on .cc-dot{background:rgba(255,255,255,.25)}
.cc-wide2 small{display:block;font-size:12.5px;font-weight:500;color:rgba(255,255,255,.6)}
.cc-wide2 .cc-sel{margin-left:auto;width:9px;opacity:.6}
.cc-wide2 .cc-sel svg{width:9px;height:14px}
.cc-np{justify-content:space-between;padding:0 14px 0 14px}
.cc-np svg{width:16px;height:16px}
.cc-tile .cc-ico{width:34px;height:34px;font-size:34px;border-radius:9px}
/* the right column */
.cc-col{position:absolute;top:0;bottom:0;display:flex;flex-direction:column;align-items:center}
.phone .cc-col{right:0;width:78px;padding-top:65px}
.tablet .cc-col{right:22px;width:84px;padding-top:40px}
.cc-col .cc-time{font-size:17px;font-weight:600;letter-spacing:-.02em;font-variant-numeric:tabular-nums}
.cc-col .sbox{width:31px;height:31px;margin-top:9px}
.cc-pill{width:46px;border-radius:999px;background:#1c1c1e;box-shadow:inset 0 0 0 1px rgba(255,255,255,.08);display:flex;flex-direction:column;align-items:center;gap:6px;padding:6px 0;margin-top:22px}
.cc-pill i{width:38px;height:38px;border-radius:50%;display:grid;place-items:center;color:#fff}
.cc-pill svg{width:18px;height:18px}
.cc-pill .on{background:#3a3a3c}
.cc-pill.music{margin-top:auto;margin-bottom:34px;pointer-events:none}
.cc-pill.music i{color:rgba(255,255,255,.75)}
.nightshift{position:absolute;inset:0;z-index:399;pointer-events:none;background:rgba(255,150,40,.14);mix-blend-mode:multiply}
.banner{position:absolute;z-index:110;display:flex;gap:11px;align-items:center;padding:12px 14px 12px 12px;border-radius:26px;color:#fff;
  transform:translateY(calc(-100% - 90px));opacity:0;transition:transform .55s var(--ease),opacity .3s,top .45s var(--ease);cursor:pointer}
.phone .banner{left:8px;right:8px;top:calc(62px + var(--i, 0) * 70px)}
.phone.app-open .banner{top:calc(58px + var(--i, 0) * 70px)}
.tablet .banner{left:50%;width:400px;margin-left:-200px;top:calc(42px + var(--i, 0) * 70px)}
.banner.on{transform:none;opacity:1}
.banner.out{opacity:0;pointer-events:none;transform:translateY(-30px) scale(.96)}
/* notification peek: the phone is put away and only rises to show notifications, so just the wallpaper and the
   notification stack show on it */
.os-screen.peek .front>:not(.banner):not(.punch):not(.dimmer),.os-screen.peek .behind{opacity:0!important;pointer-events:none!important}
.banner .ico{width:38px;height:38px;font-size:38px}
.banner .ico.b-pic,.notif .ico.b-pic{border-radius:50%}
.banner .ico.b-pic>svg,.notif .ico.b-pic>svg{display:none}
.banner .b-main{flex:1;min-width:0}
.banner .b-t{font-weight:600;font-size:15px;display:flex;justify-content:space-between;align-items:baseline;gap:8px}
.banner .b-t span{font-weight:400;font-size:13px;color:rgba(235,235,245,.6);flex:none}
.banner .b-x{font-size:15px;opacity:.92;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.banner .b-acts{display:flex;gap:8px;flex:none;margin-left:4px}
.banner .b-act{width:40px;height:40px;border-radius:50%;display:grid;place-items:center;flex:none;background:rgba(255,255,255,.16);color:#fff;transition:transform .12s var(--ease),filter .12s}
.banner .b-act svg{width:20px;height:20px}
.banner .b-act:active{transform:scale(.92)}
.banner .b-act.t-accept{background:var(--green)}
.banner .b-act.t-reject{background:var(--red)}
.banner .b-act.t-on{background:#fff;color:#000}
.dimmer{position:absolute;inset:0;background:#000;pointer-events:none;z-index:400}
.punch{position:absolute;left:337px;top:25.7px;width:27.4px;height:27.4px;border-radius:50%;background:#000;z-index:500;pointer-events:none}
.boot{position:absolute;inset:0;z-index:600;background:#000;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:34px;opacity:0;pointer-events:none;transition:opacity .4s}
.boot.on{opacity:1;pointer-events:auto;transition:none}
.boot .boot-bar{width:120px;height:4px;border-radius:2px;background:rgba(255,255,255,.18);overflow:hidden}
.boot .boot-bar b{display:block;height:100%;width:100%;border-radius:2px;background:#fff;transform-origin:0 50%;transform:scaleX(0)}
.boot.on .boot-bar b{animation:bootbar 1.6s var(--ease) forwards}
@keyframes bootbar{to{transform:scaleX(1)}}

/* ---------- chat pieces (kit: bubbles, chat header, composer) ---------- */
.chat-h{display:flex;flex-direction:column;align-items:center;gap:3px;padding:0 0 8px;flex:none;position:relative;background:var(--bg)}
.chat-h .back{position:absolute;left:16px;top:2px;width:44px;height:44px;border-radius:50%;display:grid;place-items:center;color:var(--text);
  background-color:var(--g-bg);background-image:var(--g-spec);box-shadow:var(--g-sh)}
.chat-h .back svg{width:11px;height:19px}
.chat-h .back span{display:none}
.chat-h .ch-n{font-size:12px;font-weight:500;display:flex;align-items:center;gap:2px}
.msgs{display:flex;flex-direction:column;gap:3px;padding:12px 14px 10px}
.msgs .day{align-self:center;font-size:12px;color:var(--text2);margin:6px 0 8px;font-weight:500}
.bub{max-width:76%;padding:8px 14px;border-radius:20px;font-size:17px;line-height:1.28;word-wrap:break-word}
.bub.fresh{animation:pop .32s var(--spring) both}
.bub.me{align-self:flex-end;background:var(--accent);color:#fff}
.bub.them{align-self:flex-start;background:var(--bubble-them)}
.bub.me+.bub.them,.bub.them+.bub.me{margin-top:8px}
.bub.failed{opacity:.55;box-shadow:inset 0 0 0 1px var(--red)}
.msgs .read{align-self:flex-end;font-size:11px;color:var(--text2);margin:1px 4px 0}
.typing{align-self:flex-start;background:var(--bubble-them);border-radius:20px;padding:12px 14px;display:flex;gap:5px;margin-top:8px}
.typing i{width:8px;height:8px;border-radius:50%;background:var(--text2);animation:blink 1.2s infinite}
.typing i:nth-child(2){animation-delay:.2s}.typing i:nth-child(3){animation-delay:.4s}
@keyframes blink{0%,60%,100%{opacity:.35}30%{opacity:1}}
.composer{display:flex;align-items:center;gap:8px;padding:8px 12px calc(var(--bot) + 4px);flex:none;background:var(--bg)}
.composer .plus{width:38px;height:38px;border-radius:50%;background:var(--fill);display:grid;place-items:center;color:var(--text);flex:none}
.composer .plus svg{width:18px;height:18px}
.composer .field{flex:1;display:flex;align-items:center;border-radius:999px;min-height:40px;padding:0 4px 0 16px;
  background-color:var(--g-bg);background-image:var(--g-spec);box-shadow:var(--g-sh)}
.composer input{flex:1;font-size:17px;height:38px;min-width:0}
.composer .send{width:32px;height:32px;border-radius:50%;background:var(--accent);display:grid;place-items:center;flex:none;transition:transform .2s var(--spring),opacity .2s}
.composer .send svg{width:17px;height:17px}
.composer .send.off{transform:scale(0);opacity:0}

/* ---------- range input ---------- */
.bright{display:flex;align-items:center;gap:12px;padding:12px 18px}
.bright svg{width:18px;height:18px;fill:var(--text2);flex:none}
.os-screen input[type=range]{flex:1;-webkit-appearance:none;appearance:none;height:6px;border-radius:3px;background:var(--fill2);cursor:pointer}
.os-screen input[type=range]::-webkit-slider-thumb{-webkit-appearance:none;width:28px;height:28px;border-radius:50%;background:#fff;box-shadow:0 2px 8px rgba(0,0,0,.25)}

/* ---------- badges, empty states, misc ---------- */
.badge{position:absolute;top:-6px;left:calc(50% + 14px);min-width:22px;height:22px;border-radius:11px;background:#ff3b30;color:#fff;font-size:13px;font-weight:600;font-style:normal;letter-spacing:0;
  display:grid;place-items:center;padding:0 7px;z-index:2;box-shadow:0 1px 3px rgba(0,0,0,.25);font-variant-numeric:tabular-nums;text-shadow:none}
.tablet .badge{left:calc(50% + 20px)}
.dock .badge{left:auto;right:2px}
.dock .badge{top:-5px}
.light .app .list{box-shadow:none}
.field-row{cursor:text;gap:12px}
.field-row .f-l{width:92px;flex:none;font-size:17px;color:var(--text)}
.field-row input{flex:1;min-width:0;font-size:17px;height:32px}
.search input::placeholder,.field-row input::placeholder,.composer input::placeholder{color:var(--text3)}
.kempty{flex:1;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:8px;padding:30px;text-align:center;color:var(--text2);font-size:15px;min-height:220px}
.kempty i{width:48px;height:48px;color:var(--text3);margin-bottom:6px}
.kempty i svg{width:100%;height:100%}
.kempty b{font-size:22px;font-weight:700;letter-spacing:-.02em;color:var(--text)}
.kempty .btn{margin-top:12px}
.overlay{position:absolute;inset:0;z-index:105}
.empty-home{display:flex;flex-direction:column;align-items:center;justify-content:center;gap:6px;color:#fff;text-align:center;padding:0 40px;text-shadow:0 1px 8px rgba(0,0,0,.5)}
.empty-home .eh-logo{width:120px;margin-bottom:14px;color:#fff;opacity:.9}
.empty-home b{font-size:20px;font-weight:700}
.empty-home span{font-size:15px;color:rgba(255,255,255,.75);line-height:1.4;max-width:280px}
.app-err{flex:1;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:8px;padding:30px;text-align:center}
.app-err b{font-size:17px}
.app-err code{font-size:12px;color:var(--text2);white-space:pre-wrap;word-break:break-word}

/* ---------- tablet, rolled upright (portrait screens) ---------- */
.tablet.portrait .split>.side{width:292px}

/* ---------- mouse & keyboard layout: hover feedback; the highlight shows only while using the keyboard ---------- */
.mk.phone .grid .ico,.mk.phone .slot .ico-ghost{width:54px;height:54px;font-size:54px}
.mk.tablet .grid .ico,.mk.tablet .slot .ico-ghost{width:68px;height:68px;font-size:68px}
.mk.phone .grid .badge{left:calc(50% + 15px)}
.mk.tablet .grid .badge{left:calc(50% + 21px)}
.mk .app-icon .ico{transition:transform .2s var(--spring),box-shadow .2s}
.mk.in-mouse .app-icon:hover .ico{transform:scale(1.06)}
.mk.in-mouse .row:hover,.mk.in-mouse .thread:hover,.mk.in-mouse .mail-row:hover,.mk.in-mouse .place:hover{background:rgba(255,255,255,.05)}
.mk.in-mouse .notif:hover,.mk.in-mouse .banner:hover{filter:brightness(1.1)}
.mk.in-mouse .btn:hover,.mk.in-mouse .cc-tile:hover{filter:brightness(1.1)}
.mk.in-mouse .lock-btn:hover,.mk.in-mouse .nav .back:hover,.mk.in-mouse .nav .nb:hover,.mk.in-mouse .nav .n-act>button:hover{background-color:var(--g-press)}
.mk .kf{box-shadow:0 0 0 2.5px var(--accent),0 0 0 6px color-mix(in srgb,var(--accent) 28%,transparent)!important;outline:none}
.mk .row.kf,.mk .thread.kf,.mk .mail-row.kf,.mk .place.kf{background:var(--bg3)!important;box-shadow:inset 0 0 0 2px var(--accent)!important}
.mk .app-icon.kf{box-shadow:none!important}
.mk .app-icon.kf .ico{box-shadow:0 0 0 2.5px #fff,0 0 0 7px rgba(255,255,255,.2);transform:scale(1.04)}
.mk .lock.kf{box-shadow:none!important}

/* ---------- console layout: big targets, D-pad focus, button hints (mouse still works everywhere) ---------- */
.console .home-bar{display:none}
.console .app{padding-bottom:52px}
.console .app>.tabbar{position:static;transform:none;order:-1;margin:0 16px 10px;align-self:center;bottom:auto}
.console .call .c-end{margin-bottom:62px}
.console .sheet{padding-bottom:64px}
.console .asheet{bottom:60px}
.console .nc{bottom:64px}
.console .row{min-height:54px}
.console .sbtn{display:none}
/* hint bar */
.hints{position:absolute;left:8px;right:8px;bottom:6px;height:42px;z-index:107;display:flex;align-items:center;justify-content:center;gap:2px;padding:0 6px;border-radius:999px}
.tablet .hints{left:50%;right:auto;transform:translateX(-50%);height:44px;gap:10px;padding:0 12px}
.hint{display:flex;align-items:center;gap:6px;height:32px;padding:0 9px;border-radius:999px;font-size:12.5px;font-weight:600;color:rgba(235,235,245,.75);white-space:nowrap;letter-spacing:0;transition:background .1s,color .1s}
.tablet .hint{font-size:13.5px;padding:0 11px}
.hint:hover{background:rgba(255,255,255,.08);color:#fff}
.in-mouse .hint{color:#fff;background:rgba(255,255,255,.07)}
.kg{display:inline-grid;place-items:center;min-width:21px;height:21px;padding:0 5px;border-radius:11px;font-style:normal;font-size:10.5px;font-weight:800;letter-spacing:0;
  color:#fff;box-shadow:inset 0 0 0 1.5px rgba(255,255,255,.6);flex:none}
.kg.k-keys{border-radius:6px;min-width:22px;font-size:10px;font-weight:700;box-shadow:inset 0 0 0 1px rgba(255,255,255,.42),inset 0 -2px 0 rgba(255,255,255,.16)}
.kg+.kg{margin-left:-2px}
/* the "this one" highlight: white fill on rows and tiles, a white ring elsewhere */
.console .kf{box-shadow:0 0 0 2.5px rgba(255,255,255,.95),0 0 0 7px rgba(255,255,255,.16)!important;outline:none}
.console .tile.kf,.console .row.kf,.console .kp-key.kf,.console .qr.kf,.console .pg.kf,.console .btn.kf,.console .cc-tile.kf{position:relative;z-index:2}
.console .row.kf,.console .thread.kf,.console .mail-row.kf,.console .place.kf,.console .qr.kf,.console .pg.kf,.console .notif.kf,.console .tile.kf{
  background:rgba(255,255,255,.95)!important;color:#000!important;box-shadow:0 8px 24px rgba(0,0,0,.45)!important;text-shadow:none}
.console .kf .r-sub,.console .kf .r-val,.console .kf .t-time,.console .kf .t-prev,.console .kf .mr-time,.console .kf .mr-p,.console .kf .chev,.console .notif.kf .n-top,.console .notif.kf .n-text,.console .notif.kf .n-title,.console .place.kf span span{color:rgba(0,0,0,.6)!important}
.console .notif.kf .n-title{color:#000!important}
.console .lock.kf{box-shadow:none!important}
/* home: two pages of 3x3 tiles (phone), one big grid (tablet), an info line for the focused tile */
.chome .ch-head{position:absolute;display:flex;align-items:center;gap:8px}
.phone .chome .ch-head{left:18px;right:86px;top:62px}
.tablet .chome .ch-head{left:36px;right:120px;top:44px}
.chome .ch-title{font-family:var(--font-head);font-size:28px;font-weight:700;letter-spacing:-.022em;margin-right:auto;color:#fff;text-shadow:0 1px 8px rgba(0,0,0,.4)}
.chome .pgs{display:flex;align-items:center;gap:6px}
.chome .pg{height:32px;min-width:32px;padding:0 12px;border-radius:999px;font-size:13px;font-weight:600;color:rgba(255,255,255,.7);
  background-color:var(--g-home);box-shadow:var(--g-sh);backdrop-filter:var(--blur);-webkit-backdrop-filter:var(--blur)}
.chome .pg.on{color:#000;background:#fff}
.chome .tiles{position:absolute;display:grid;gap:12px}
.phone .chome .tiles{left:14px;right:84px;top:110px;grid-template-columns:repeat(3,1fr);grid-auto-rows:96px}
.tablet .chome .tiles{left:36px;right:120px;top:96px;grid-template-columns:repeat(auto-fill,112px);grid-auto-rows:118px;gap:14px}
.tablet.portrait .chome .tiles{left:28px;right:28px;top:96px;grid-template-columns:repeat(4,1fr);grid-auto-rows:118px}
.tile{position:relative;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:8px;border-radius:26px;color:#fff;font-size:13px;font-weight:600;letter-spacing:0;
  background-color:var(--g-home);background-image:var(--g-spec);box-shadow:var(--g-sh);backdrop-filter:var(--blur);-webkit-backdrop-filter:var(--blur);
  transition:transform .2s var(--spring),background .1s,color .1s}
.tablet .tile{font-size:13.5px}
.tile .ico{width:52px;height:52px;font-size:52px}
.tablet .tile .ico{width:60px;height:60px;font-size:60px}
.tile .badge{top:8px;left:auto;right:10px}
.console .tile.kf{transform:scale(1.05)}
.chome .ch-info{position:absolute;color:#fff;text-shadow:0 1px 8px rgba(0,0,0,.5);pointer-events:none}
.phone .chome .ch-info{left:20px;right:86px;top:434px}
.tablet .chome .ch-info{left:40px;width:420px;top:370px}
.tablet.portrait .chome .ch-info{left:32px;right:32px;width:auto;top:500px}
.ch-info b{display:block;font-size:17px;font-weight:700}
.ch-info span{display:block;font-size:13px;color:rgba(255,255,255,.7);margin-top:2px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
/* messages: quick replies for controller players */
.quick{display:flex;gap:6px;padding:4px 12px 2px;flex:none;overflow:hidden}
.qr{height:34px;padding:0 14px;border-radius:999px;font-size:14px;font-weight:600;background:var(--fill);white-space:nowrap}
`;

/** mount-mode apps: a box the app owns, the whole display (content stays inside --safe-top / --safe-bottom). It starts
 *  from browser defaults: nothing inherits from the phone except CSS variables (--accent, --safe-top ...). Added as
 *  is, after the phone's CSS is shielded (see scope.js). */
export const MOUNT_CSS = /* css */`
:where(.mount-root){all:initial;display:block;position:absolute;inset:0;overflow:hidden}   /* zero specificity: an app's :host wins */
.sb-dark .mount-root .kf{box-shadow:0 0 0 2px rgba(0,0,0,.85),0 0 0 6px rgba(0,0,0,.14)!important}
`;
