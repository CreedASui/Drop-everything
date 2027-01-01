// Menu music that loops without a gap. Written and tested by Codex.
// Pass sound.ctx, sound.master and either an AudioBuffer or a loader for one.
// show() on entering menus, hide() on loading a song, dispose() at teardown.
export function menuLoop(ctx, destination, load, { seconds, beats, gain = .32, offset = 0 }, doc = globalThis.document) {
  if (![seconds, beats, gain, offset].every(Number.isFinite) || seconds <= 0 || beats <= 0 ||
      offset < 0 || gain < 0 || gain > 1) throw new RangeError('Invalid menu loop settings');
  let wanted = false, disposed = false, loading = false, buffer, voice;
  const visible = () => wanted && !disposed && !doc?.hidden && ctx.state !== 'closed';

  function start() {
    if (!visible() || voice || !buffer || ctx.state !== 'running') return;
    const src = ctx.createBufferSource(), bus = ctx.createGain(), at = ctx.currentTime;
    src.buffer = buffer;
    src.loop = true;
    src.loopStart = offset;
    src.loopEnd = Math.min(offset + seconds, buffer.duration);
    src.connect(bus).connect(destination);
    bus.gain.setValueAtTime(0, at);
    bus.gain.linearRampToValueAtTime(gain, at + .28);
    voice = { src, bus, at, length: src.loopEnd - offset, closing: false };
    src.onended = () => {
      src.disconnect();
      bus.disconnect();
      if (voice?.src === src) { voice = null; start(); }
    };
    src.start(at, offset);
  }

  function stop(immediate) {
    if (!voice || (voice.closing && !immediate)) return;
    const { src, bus } = voice, t = ctx.currentTime, level = bus.gain;
    voice.closing = true;
    if (immediate || ctx.state !== 'running') {
      voice = null;
      bus.disconnect();
      src.stop();
      return;
    }
    if (level.cancelAndHoldAtTime) level.cancelAndHoldAtTime(t);
    else {
      const held = level.value;
      level.cancelScheduledValues(t);
      level.setValueAtTime(held, t);
    }
    level.linearRampToValueAtTime(0, t + .18);
    src.stop(t + .185);
  }

  async function unlock() {
    if (!visible()) return;
    // A browser may leave resume() pending until a trusted gesture.
    if (ctx.state === 'suspended') ctx.resume().then(start, () => {});
    if (loading || voice) return;
    if (!buffer) {
      loading = true;
      try {
        const b = typeof load === 'function' ? await load() : load;
        if (!(b?.duration + .002 >= offset + seconds && b.duration > offset)) throw new Error('Menu clip too short');
        if (!disposed) buffer = b;
      } catch (e) { console.warn('Menu music unavailable', e); }
      finally { loading = false; }
    }
    start();
  }
  const change = () => doc.hidden ? stop(true) : unlock();
  doc?.addEventListener('visibilitychange', change);
  doc?.addEventListener('pointerdown', unlock);
  doc?.addEventListener('keydown', unlock);
  ctx.addEventListener('statechange', start);
  return {
    show() { wanted = true; return unlock(); },
    hide() { wanted = false; stop(false); },
    unlock,
    bar(time = ctx.currentTime - (ctx.outputLatency || ctx.baseLatency || 0)) {
      if (!voice || voice.closing || !visible() || ctx.state !== 'running') return null;
      return Math.max(0, time - voice.at) * beats / (voice.length * 4);
    },
    dispose() {
      disposed = true;
      stop(true);
      buffer = null;
      doc?.removeEventListener('visibilitychange', change);
      doc?.removeEventListener('pointerdown', unlock);
      doc?.removeEventListener('keydown', unlock);
      ctx.removeEventListener('statechange', start);
    }
  };
}
