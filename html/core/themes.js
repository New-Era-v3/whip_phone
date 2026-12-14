// The phone's look: CSS layered over the base stylesheet (style.js), the faces it needs, a default wallpaper, the
// OS name and the mark the boot screen shows. The default, Glass, is an iOS-style Liquid Glass look (plan 018).
import { INTER_FONT, CLOCK_FONT } from './fonts.js';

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

// ---- New Era: the server's mark, white (boot screen and an empty home). Quantico comes from nerp_theme; with it
// stopped the mark falls back to a narrow system face.
const NE_FONTS = "@font-face{font-family:'Nerp Display';src:url(https://cfx-nui-nerp_theme/fonts/Quantico-Bold.ttf) format('truetype');font-weight:400 900;font-display:block}";
/** The NEW ERA wordmark in white, ROLEPLAY under it between two hairlines. Same signature as whipLogo. */
export function newEraMark(cls = 'ne-logo') {
  const word = `<text x="300" y="118" text-anchor="middle" textLength="560" lengthAdjust="spacingAndGlyphs" ` +
    `font-family="'Nerp Display','Quantico','Arial Narrow',sans-serif" font-weight="700" font-size="128" fill="currentColor">NEW ERA</text>`;
  return `<svg class="${cls} ne-mark" viewBox="0 0 600 200" role="img" aria-label="New Era">${word}` +
    `<rect x="40" y="163" width="150" height="1.5" fill="currentColor" fill-opacity=".45"/><rect x="410" y="163" width="150" height="1.5" fill="currentColor" fill-opacity=".45"/>` +
    `<text x="300" y="175" text-anchor="middle" textLength="190" lengthAdjust="spacing" font-family="'Inter',system-ui,sans-serif" ` +
    `font-weight="600" font-size="26" fill="currentColor" fill-opacity=".8">ROLEPLAY</text></svg>`;
}

// ---- Glass: the whole look lives in style.js (system colours, Liquid Glass material, Inter). The theme adds the
// faces and the boot screen's mark; a future theme can layer variables / overrides here.
const GLASS = `
.os-screen .boot .ne-logo{width:58%;color:#fff}
.os-screen.tablet .boot .ne-logo{width:34%}
.os-screen .empty-home .eh-logo{width:190px}
`;
export const THEMES = {
  glass: {
    name: 'Glass', note: 'iOS-style Liquid Glass: system colours, Inter, translucent chrome', osName: 'New Era', logo: true,
    mark: newEraMark, wallpaper: 'newera', fontFace: INTER_FONT + CLOCK_FONT + NE_FONTS, css: GLASS,
  },
};
export const DEFAULT_THEME = 'glass';   // the phone has one look (the theme plumbing stays so it can change in one place)

/** CSS text for a theme: @font-face rules + overrides. */
export function themeCSS(id) {
  const t = THEMES[id] || THEMES[DEFAULT_THEME];
  return `${t.fontFace || ''}\n${t.css || ''}`;
}
