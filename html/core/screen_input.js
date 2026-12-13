// Input on the phone in the hand (screen.html, plan 015 phase 2). A DUI gets no keyboard and draws no mouse cursor:
// Lua forwards the mouse as DUI mouse events (client/prop_input.lua), and the keys arrive as 'key' messages from the
// NUI page, by way of Lua. Here they are typed into the focused text field by hand, and the cursor is drawn.

const TYPED = 'input:not([type=range]), textarea';

/** Is a text field focused (the keys are text, not phone navigation)? */
export function isTyping() {
  const a = document.activeElement;
  return !!(a && a.matches && a.matches(TYPED));
}

/** Put `text` in place of the field's selection, as typing does: the field's own 'input' listeners hear it. */
function put(el, text, from, to) {
  try {
    el.setRangeText(text, from, to, 'end');
  } catch {
    // a field with no selection (type=email, number): its value is edited as a whole, at the end
    const v = String(el.value || '');
    el.value = text === '' ? v.slice(0, -1) : v + text;
  }
  el.dispatchEvent(new Event('input', { bubbles: true }));
}

/**
 * One key typed into the focused field. k: { key, code, shift, ctrl, alt }. The key goes to the field first as a
 * keydown the page's own handlers see (Enter on a data-enter field sends, Escape leaves the field); what they leave
 * alone is typed. IME and dead keys are not supported: each key is one character.
 */
export function typeKey(k) {
  const el = document.activeElement;
  if (!el || !el.matches || !el.matches(TYPED) || typeof k.key !== 'string') return;
  const ev = new KeyboardEvent('keydown', { key: k.key, code: k.code || '', shiftKey: !!k.shift, ctrlKey: !!k.ctrl, altKey: !!k.alt, bubbles: true, cancelable: true });
  if (!el.dispatchEvent(ev) || document.activeElement !== el) return;
  const v = String(el.value || '');
  const a = el.selectionStart ?? v.length, b = el.selectionEnd ?? v.length;
  const caret = (p) => { try { el.setSelectionRange(p, p); } catch { /* no caret in this field */ } };
  if (k.ctrl) {
    if (k.key === 'a' || k.key === 'A') { try { el.select(); } catch { /* nothing to select */ } }
    return;
  }
  switch (k.key) {
    case 'Backspace': if (a !== b) put(el, '', a, b); else if (a > 0) put(el, '', a - 1, a); return;
    case 'Delete': if (a !== b) put(el, '', a, b); else if (b < v.length) put(el, '', a, a + 1); return;
    case 'ArrowLeft': caret(a !== b ? a : Math.max(0, a - 1)); return;
    case 'ArrowRight': caret(a !== b ? b : Math.min(v.length, b + 1)); return;
    case 'Home': case 'ArrowUp': caret(0); return;
    case 'End': case 'ArrowDown': caret(v.length); return;
    case 'Enter': if (el.tagName === 'TEXTAREA') put(el, '\n', a, b); return;
    default: if (k.key.length === 1) put(el, k.key, a, b);
  }
}

/** The cursor drawn on the screen where the mouse's ray meets it (a DUI shows no system cursor). */
export function makeCursor(parent) {
  const el = document.createElement('div');
  el.className = 'prop-cursor';
  parent.appendChild(el);
  let on = false;
  return {
    /** x, y: page px (the atlas); on false hides it */
    set(x, y, show) {
      if (show && Number.isFinite(x) && Number.isFinite(y)) el.style.transform = `translate(${x}px, ${y}px)`;
      if (!!show !== on) { on = !!show; el.classList.toggle('on', on); }
    },
  };
}

export const CURSOR_CSS = `
.prop-cursor{position:fixed;left:-14px;top:-14px;width:28px;height:28px;border-radius:50%;pointer-events:none;z-index:2147483647;
  background:radial-gradient(circle at 35% 30%,rgba(255,255,255,.75),rgba(255,255,255,.28) 55%,rgba(255,255,255,.18));
  box-shadow:0 0 0 1.5px rgba(255,255,255,.55),0 2px 10px rgba(0,0,0,.45),inset 0 0 6px rgba(255,255,255,.35);
  backdrop-filter:blur(6px) saturate(1.6);-webkit-backdrop-filter:blur(6px) saturate(1.6);opacity:0;transition:opacity .12s}
.prop-cursor.on{opacity:1}
`;
