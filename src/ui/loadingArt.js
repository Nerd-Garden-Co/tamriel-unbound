// TUO-LOAD-ART 
// validate on images we've already made and are on site and update the background with them for the
// loading screen"): THE NIGHT-SKY FALLBACK'S ART.
//
// loadingScreen.js's ground used to be the retired pixel sky (the retired pixel sky) - the animated pixel-art sky the
// owner rejected everywhere else in the redesign (TUO-FLOAT: "I don't want the start pixel background").
// This is its replacement: eleven gothic establishing shots - three made to match the branding art
// (src/assets/branding/tamriel-unbound-online.png - cool grey-blue stone, warm amber torchlight, no
// text, no people), eight the website's own hero art - each vision-checked against that brief. Each ships as a static .webp,
// the same format the intro's own credit art uses (src/assets/intro/*.webp).
//
// STILL, NEVER DRAWN: this is a <img>, not a canvas - no per-frame cost, no drift to turn off under
// prefers-reduced-motion (loadingScreen.js's own `.ld.still` rule already covers it, since there is
// nothing here to stop). ONE PICK PER SCREEN, ROUND-ROBIN rather than random: two loads in a row show
// different art, the way LOADING_TIPS avoids repeating a line (loadingScreen.js `tipAt`).
//
// NEVER THE DEFAULT OVER A PLAYER'S OWN SHOT: loadingScreen.js only reaches this when the row's mode is
// 'art', or 'shots' found nothing in the gallery's turn - a player's own screenshot always wins when one
// is there to show.

export const LOADING_ART_URLS = Object.freeze([
  new URL('../assets/loading/keep-courtyard.webp', import.meta.url).href,
  new URL('../assets/loading/daggerfall-harbour.webp', import.meta.url).href,
  new URL('../assets/loading/mountain-temple.webp', import.meta.url).href,
  new URL('../assets/loading/port-town.webp', import.meta.url).href,
  new URL('../assets/loading/cliff-city.webp', import.meta.url).href,
  new URL('../assets/loading/mountain-pass-keep.webp', import.meta.url).href,
  new URL('../assets/loading/ruin-entrance.webp', import.meta.url).href,
  new URL('../assets/loading/valley-castle.webp', import.meta.url).href,
  new URL('../assets/loading/blood-moon-castle.webp', import.meta.url).href,
  new URL('../assets/loading/snow-bridge-keep.webp', import.meta.url).href,
  new URL('../assets/loading/frozen-shore.webp', import.meta.url).href,
]);

/** The piece for a screen built at `now` - cycles through every load, not a minute's worth (LOADING_TIPS'
 *  clock would show the same art for many loads in a row; a load is the unit that matters here). */
export function artAt(n = 0) {
  return LOADING_ART_URLS[((n % LOADING_ART_URLS.length) + LOADING_ART_URLS.length) % LOADING_ART_URLS.length];
}
