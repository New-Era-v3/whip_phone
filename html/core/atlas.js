// THE DUI ATLAS (plan 015): where each of the prop's screens takes its picture from on screen.html's page, in page px.
// The same numbers are in shared/atlas.lua (Lua maps a click on the prop to these px) and in tools/prop (the prop's
// screen UVs, prop_textures.py); a change goes in all three, and the prop is rebuilt.
//   inner  the open tablet's two inner screens, one wide canvas: the tablet view at 2x (1024 x 722 -> 2048 x 1444)
//   seam   the strip under the hinge, drawn on neither screen (inner_L ends at 1016, inner_R starts at 1032)
//   cover  the cover screen: the phone view at 2x (390 x 578 -> 780 x 1156)
export const ATLAS = Object.freeze({
  w: 2048, h: 2600,
  inner: [0, 0, 2048, 1444],
  seam: [1016, 1032],
  cover: [0, 1444, 780, 1156],
  scale: 2,
});
