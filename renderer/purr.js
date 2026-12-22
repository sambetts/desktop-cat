// The purr, off unless it is turned on in settings. It is worked out here rather than recorded: a train of soft, low
// thuds, about 25 a second, swelling and fading as the cat breathes out and in. Nothing is made until it is needed.
const purr = (() => {
  const RATE = 22050, BREATHS = [{ at: 0.05, long: 1.5, beat: 25, loud: 1, pitch: 1 }, { at: 1.68, long: 1.15, beat: 27.5, loud: 0.62, pitch: 1.12 }], LOOP = 2.95; // out, then in
  const TONES = [[62, 0.9, 0.022], [124, 0.8, 0.016], [205, 0.55, 0.011], [330, 0.34, 0.008], [510, 0.16, 0.005]]; // Hz, how loud, how long it rings (s)
  const VOLUME = 0.32;
  function samples() {
    const out = new Float32Array(Math.round(RATE * LOOP)), { hash } = catMotion;
    let n = 0, loudest = 0;
    for (const breath of BREATHS) for (let t = 0; t < breath.long; t += (1 + (hash(n) - 0.5) * 0.07) / breath.beat) {
      const swell = Math.sin(t / breath.long * Math.PI) ** 0.6 * breath.loud * (0.85 + 0.3 * hash(n + 500)), start = Math.round((breath.at + t) * RATE);
      n++;
      for (let i = 0; i < RATE * 0.06; i++) {
        const s = i / RATE, soft = Math.min(1, s / 0.0025);
        let v = (hash(n * 977 + i) - 0.5) * 0.22 * Math.exp(-s / 0.007); // breath
        for (const [f, loud, ring] of TONES) v += Math.sin(s * f * breath.pitch * Math.PI * 2) * loud * Math.exp(-s / ring);
        out[(start + i) % out.length] += v * soft * swell;
      }
    }
    for (const v of out) loudest = Math.max(loudest, Math.abs(v));
    return out.map((v) => v / loudest);
  }
  let audio = null, volume = null, quiet = 0;
  // Called all the time with how loud the purr should be, from 0 to 1.
  function hum(loud, dt) {
    if (!audio && loud <= 0) return;
    if (!audio) {
      audio = new AudioContext();
      const data = samples(), buffer = audio.createBuffer(1, data.length, RATE), source = audio.createBufferSource();
      buffer.copyToChannel(data, 0); source.buffer = buffer; source.loop = true;
      volume = audio.createGain(); volume.gain.value = 0;
      source.connect(volume).connect(audio.destination); source.start();
    }
    volume.gain.setTargetAtTime(loud * VOLUME, audio.currentTime, loud ? 0.5 : 0.25);
    quiet = loud ? 0 : quiet + dt;
    if (quiet > 2 && audio.state === 'running') audio.suspend(); else if (loud && audio.state === 'suspended') audio.resume();
  }
  // Turned off in settings: lets go of the sound device altogether.
  function off() { audio?.close(); audio = volume = null; quiet = 0; }
  return { hum, off, samples, RATE, get playing() { return !!audio && quiet < 2; } };
})();
