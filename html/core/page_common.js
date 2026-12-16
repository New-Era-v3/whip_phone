// What the phone's two pages share: index.html (the screen overlay, core/main.js) and screen.html (the phone in the
// character's hand, core/screen_main.js, plan 015). One copy of the module loader, the key map and the switch over
// Lua's messages, so the two pages cannot drift apart.

// keyboard: in game the keys also reach GTA while the phone is open (SetNuiFocusKeepInput), so only keys the game
// doesn't act on drive the phone there
export const KEYMAP = { ArrowUp: 'up', ArrowDown: 'down', ArrowLeft: 'left', ArrowRight: 'right', Enter: 'a', Escape: 'b', Backspace: 'b', Home: 'home' };
// an app that takes every key (def.keys 'all': a skill check game) also gets these, by where they sit on the keyboard;
// Lua holds walking and jumping off while one is open, so they do nothing in the world meanwhile
export const ALL_KEYS = { KeyW: 'up', KeyS: 'down', KeyA: 'left', KeyD: 'right', Space: 'a', KeyQ: 'lb', KeyE: 'rb' };

export const loadScript = (src) => new Promise((resolve) => {
  const s = document.createElement('script');
  s.src = src; s.async = false;
  s.onload = () => resolve(true); s.onerror = () => resolve(false);
  document.head.appendChild(s);
});

/** The modules Lua lists (init, module): each script is loaded and must call WhipPhone.module({ id, ... }).
 *  expected: module id -> { ns, external, script } while its script loads (the page's WhipPhone.module reads it). */
export function moduleLoader(os, expected) {
  return async function loadModules(list = []) {
    for (const m of list) {
      if (!m || typeof m.id !== 'string' || typeof m.script !== 'string') continue;
      expected.set(m.id, { ns: m.ns || `whip_phone:${m.id}`, external: !!m.external, script: m.script });
      const ok = await loadScript(m.script + (m.external ? (m.script.includes('?') ? '&' : '?') + 't=' + Date.now() : ''));
      if (!ok) console.warn(`[whip_phone] module ${m.id}: could not load ${m.script}`);
      else if (!os.mods.has(m.id)) console.warn(`[whip_phone] module ${m.id}: the script loaded but never called WhipPhone.module({ id: '${m.id}', ... })`);
    }
  };
}

/**
 * One message from Lua (client/screen.lua PhoneScreen.send). The page's own parts are hooks:
 * { applyConfig(cfg), loadModules(list), open(mode, focus), close(fromUi), focus(on), command(cmd, down, info), other(msg)? }
 */
export function handleMessage(os, msg, h) {
  switch (msg.type) {
    case 'init': h.applyConfig(msg.config || {}); h.loadModules(msg.modules || []); break;
    case 'session': os.setSession(msg.session || {}); break;
    // pad: opened with a controller (D-pad up), so it starts in the pad's layout with no mouse cursor
    case 'open': if (msg.pad) os.setInput('pad'); h.open(msg.mode, msg.focus !== false); break;
    case 'close': h.close(false); break;
    case 'focus': h.focus(!!msg.on); break;
    case 'foldKey':
      if (!os._typing && !os.s.forced && !os.wantsAllKeys() &&
          os.mods.get('phone')?.state?.call?.state !== 'incoming' &&
          performance.now() >= (os.foldAfter || 0)) h.command('y', true, { from: 'keys' });
      break;
    case 'push':
      // U also declines a call. Either binding can arrive first.
      if (msg.module === 'phone' && msg.event === 'callKey' && msg.data?.key === 'decline' &&
          os.mods.get('phone')?.state?.call?.state === 'incoming') os.foldAfter = performance.now() + 350;
      os.push(msg.module, msg.event, msg.data);
      break;
    case 'notify': os.notify(msg.notification || {}); break;
    // rep: the D-pad held down, stepping again (whip's padScreen)
    case 'cmd': os.setInput('pad'); h.command(msg.cmd, msg.down !== false, { repeat: (msg.rep || 0) > 0, from: 'pad' }); break;
    // held to one app (client/main.lua RunApp): it opens, the phone unfolds to a tablet; unforce lets go
    case 'force': if (msg.pad) os.setInput('pad'); os.force(msg.app, msg.args || {}); h.open('tablet', true); break;
    case 'unforce': os.unforce(); break;
    case 'time': os.setClock(msg.h, msg.m); break;
    case 'status': os.setStatus(msg); break;
    case 'module': h.loadModules([msg.module]); break;
    case 'unmodule': os.unregister(msg.id); break;
    default: if (h.other) h.other(msg); break;
  }
}
