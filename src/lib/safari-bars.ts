/** The color behind the middle of a screen edge: the first background there, going up from what's on top */
const colorAt = (y: number) => {
  let element = document.elementFromPoint(innerWidth / 2, y);
  while (element) {
    const { backgroundColor } = getComputedStyle(element);
    // Skips transparent ones and a dialog's see-through backdrop
    if (!/^rgba|\/|transparent/.test(backgroundColor)) return backgroundColor;
    element = element.parentElement;
  }
};

const nextFrame = () => new Promise(requestAnimationFrame);

/**
 * Gives Safari 26+ the current colors for its top and bottom bars, after the theme changed. It takes them from fixed
 * elements at the screen's edges, but while one fills the screen, as an open sheet's does, it keeps the colors it had.
 * It always reads narrower ones, so this puts a strip at each edge for a frame, and Safari keeps the strips' colors after.
 * SOURCE: `preferExistingColor` in https://github.com/WebKit/WebKit/blob/main/Source/WebCore/page/LocalFrameView.cpp
 */
export async function recolorSafariBars() {
  // The new theme is on the page by then
  await nextFrame();
  const strips = [
    { edge: "top", color: colorAt(5) },
    { edge: "bottom", color: colorAt(innerHeight - 5) },
  ].map(({ edge, color }) => {
    const strip = document.createElement("div");
    strip.ariaHidden = "true";
    // Safari skips strips of 10px or less. Clipped to text it doesn't have, the background is never painted
    strip.style.cssText = `position: fixed; inset-inline: 0; ${edge}: 0; height: 12px; z-index: 2147483647; pointer-events: none; background: ${color}; background-clip: text;`;
    return strip;
  });
  document.body.append(...strips);
  // The first is this frame, with the strips in it
  await nextFrame();
  await nextFrame();
  for (const strip of strips) strip.remove();
}
