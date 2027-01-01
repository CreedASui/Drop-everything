// Full screen, always first. The Windows app and the double-click starter open that way.
// A plain browser only allows it right after a key press or a click, so there the first one does it.
const app = window.chrome?.webview, stay = new URLSearchParams(location.hash.slice(1)).has('window');     // #window stays in a window, for testing

export const isFull = () => stay || !!app || !!document.fullscreenElement || (innerWidth >= screen.width - 1 && innerHeight >= screen.height - 1);
export async function goFull() {
  if (isFull()) return;
  try { await document.documentElement.requestFullscreen({ navigationUI: 'hide' }); await navigator.keyboard?.lock?.(['Escape']); } catch { }      // with the lock, Escape pauses the game instead of leaving full screen
}
export const toggleFull = () => app ? app.postMessage({ type: 'fullscreen' }) : document.fullscreenElement ? document.exitFullscreen() : goFull();
