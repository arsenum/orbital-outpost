// Runs before the game's own scripts, inside the app only.

// Music: play each track from memory, because the app's file loader cannot serve parts of a file.
(() => {
  const Sound = window.Audio;
  window.Audio = function (src) {
    const a = new Sound();
    if (src) fetch(src).then(r => { if (!r.ok) throw new Error(r.status); return r.blob(); })
      .then(b => { a.src = URL.createObjectURL(b); })
      .catch(e => console.warn('music ' + src, e));
    return a;
  };
  window.Audio.prototype = Sound.prototype;
})();
