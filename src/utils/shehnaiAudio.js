// Auto-discover audio files in assets/audio/
const audioFiles = import.meta.glob('../../assets/audio/*.{mp3,wav,ogg,m4a}', {
  eager: true,
  import: 'default',
});

function resolveAudioTracks() {
  const entries = Object.entries(audioFiles).map(([filePath, url]) => ({
    name: filePath.split('/').pop()?.toLowerCase() || '',
    url,
  }));

  const eventTrack =
    entries.find((e) => e.name.includes('event-music') || e.name.includes('event_music'))?.url ||
    null;

  const mainTrack =
    entries.find((e) => e.name.includes('wedding-music') || e.name.includes('wedding_music'))?.url ||
    entries.find((e) => e.url !== eventTrack)?.url ||
    null;

  return { mainTrack, eventTrack };
}

const { mainTrack: customMainAudioUrl, eventTrack: customEventAudioUrl } = resolveAudioTracks();

const TARGET_VOLUME = 0.45;
const CROSSFADE_MS = 450;

// Gentle Raag Bhupali (pentatonic Sa Re Ga Pa Dha) fallback synth if no MP3 is uploaded yet
const BHUPALI_NOTES = [261.63, 293.66, 329.63, 392.0, 440.0, 523.25, 440.0, 392.0, 329.63, 293.66];

function createAudioElement(url) {
  if (!url || typeof Audio === 'undefined') return null;
  const el = new Audio(url);
  el.loop = true;
  el.preload = 'auto';
  el.volume = TARGET_VOLUME;
  return el;
}

export function createWeddingAudioController() {
  let mainEl = createAudioElement(customMainAudioUrl);
  let eventEl = createAudioElement(customEventAudioUrl);
  let mainPrimed = false;
  let eventPrimed = false;
  let activeTrack = 'main'; // 'main' | 'event'
  let isPlaying = false;
  let fadeRafId = 0;
  let fadeSeq = 0;

  let audioCtx = null;
  let droneGain = null;
  let noteTimer = null;
  let step = 0;

  const cancelFade = () => {
    if (fadeRafId) {
      cancelAnimationFrame(fadeRafId);
      fadeRafId = 0;
    }
  };

  const primeElement = (el, alreadyPrimedFlag) => {
    if (!el || alreadyPrimedFlag || !el.paused) return true;
    const prevMuted = el.muted;
    el.muted = true;
    const p = el.play();
    if (p && typeof p.then === 'function') {
      p.then(() => {
        // Only reset if the element wasn't actively started while priming
        if (!isPlaying || el !== getTargetElement()) {
          el.pause();
          el.currentTime = 0;
        }
        el.muted = prevMuted;
      }).catch(() => {
        el.muted = prevMuted;
      });
    } else {
      el.muted = prevMuted;
    }
    return true;
  };

  const getTargetElement = (track = activeTrack) => {
    if (track === 'event' && eventEl) return eventEl;
    return mainEl;
  };

  const startSynth = async () => {
    const Ctx = window.AudioContext || window.webkitAudioContext;
    if (!Ctx) return false;
    if (!audioCtx) {
      audioCtx = new Ctx();
    }
    if (audioCtx.state === 'suspended') {
      try {
        await audioCtx.resume();
      } catch {
        return false;
      }
    }
    if (audioCtx.state !== 'running') {
      return false;
    }

    if (!droneGain) {
      droneGain = audioCtx.createGain();
      droneGain.gain.setValueAtTime(0.001, audioCtx.currentTime);
      droneGain.gain.exponentialRampToValueAtTime(0.055, audioCtx.currentTime + 1.2);
      droneGain.connect(audioCtx.destination);

      // Soft warm Sa-Pa tanpura drone
      [130.81, 196.0, 261.63].forEach((freq, i) => {
        const osc = audioCtx.createOscillator();
        const filter = audioCtx.createBiquadFilter();
        osc.type = i === 0 ? 'triangle' : 'sine';
        osc.frequency.value = freq;
        filter.type = 'lowpass';
        filter.frequency.value = 520;
        const g = audioCtx.createGain();
        g.gain.value = i === 0 ? 0.5 : 0.25;
        osc.connect(filter);
        filter.connect(g);
        g.connect(droneGain);
        osc.start();
      });
    } else {
      droneGain.gain.cancelScheduledValues(audioCtx.currentTime);
      droneGain.gain.setTargetAtTime(0.055, audioCtx.currentTime, 0.3);
    }

    if (!noteTimer) {
      noteTimer = setInterval(() => {
        if (!audioCtx || audioCtx.state !== 'running') return;
        const freq = BHUPALI_NOTES[step % BHUPALI_NOTES.length];
        step += 1;

        const now = audioCtx.currentTime;
        const osc = audioCtx.createOscillator();
        const env = audioCtx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(freq, now);
        env.gain.setValueAtTime(0.0001, now);
        env.gain.exponentialRampToValueAtTime(0.035, now + 0.35);
        env.gain.exponentialRampToValueAtTime(0.0001, now + 2.2);
        osc.connect(env);
        env.connect(audioCtx.destination);
        osc.start(now);
        osc.stop(now + 2.3);
      }, 2100);
    }
    return true;
  };

  const stopSynth = () => {
    if (noteTimer) {
      clearInterval(noteTimer);
      noteTimer = null;
    }
    if (audioCtx && droneGain) {
      droneGain.gain.setTargetAtTime(0.0001, audioCtx.currentTime, 0.2);
    }
  };

  const crossfadeTo = async (nextTrack) => {
    const incoming = getTargetElement(nextTrack);
    const outgoing = nextTrack === 'event' ? mainEl : eventEl;

    if (!incoming || incoming === outgoing) return;

    cancelFade();
    const seq = ++fadeSeq;

    // Always restart the itinerary event music from 0:00 whenever entering the section
    if (nextTrack === 'event') {
      try {
        incoming.currentTime = 0;
      } catch {
        // ignore if metadata not yet loaded
      }
    }

    const fromOutVol = outgoing && !outgoing.paused ? outgoing.volume : 0;
    const startInVol = incoming.paused ? 0 : incoming.volume;
    incoming.volume = startInVol;
    incoming.muted = false;

    try {
      await incoming.play();
    } catch {
      return;
    }

    if (seq !== fadeSeq || !isPlaying || activeTrack !== nextTrack) {
      return;
    }

    const startTime = performance.now();
    const tick = (now) => {
      if (seq !== fadeSeq || !isPlaying) return;
      const progress = Math.min(1, (now - startTime) / CROSSFADE_MS);
      incoming.volume = startInVol + (TARGET_VOLUME - startInVol) * progress;
      if (outgoing && !outgoing.paused) {
        outgoing.volume = Math.max(0, fromOutVol * (1 - progress));
      }
      if (progress < 1) {
        fadeRafId = requestAnimationFrame(tick);
      } else {
        fadeRafId = 0;
        incoming.volume = TARGET_VOLUME;
        if (outgoing && !outgoing.paused) {
          outgoing.pause();
          outgoing.volume = TARGET_VOLUME;
        }
      }
    };

    fadeRafId = requestAnimationFrame(tick);
  };

  return {
    prime() {
      if (mainEl || eventEl) {
        mainPrimed = primeElement(mainEl, mainPrimed);
        eventPrimed = primeElement(eventEl, eventPrimed);
        return;
      }
      const Ctx = window.AudioContext || window.webkitAudioContext;
      if (!Ctx) return;
      if (!audioCtx) {
        audioCtx = new Ctx();
      }
      if (audioCtx.state === 'suspended') {
        audioCtx.resume().catch(() => {});
      }
    },
    setTrack(nextTrack) {
      const normalized = nextTrack === 'event' && eventEl ? 'event' : 'main';
      if (normalized === activeTrack) return;
      activeTrack = normalized;

      if (!isPlaying) {
        // Even while muted/paused, reset event track to 0:00 on entry so unmuting inside itinerary starts fresh
        if (normalized === 'event' && eventEl) {
          try {
            eventEl.currentTime = 0;
          } catch {
            // ignore
          }
        }
        return;
      }

      crossfadeTo(normalized);
    },
    async play() {
      if (mainEl || eventEl) {
        const target = getTargetElement();
        if (!target) return false;
        const other = target === eventEl ? mainEl : eventEl;
        if (other && !other.paused) {
          other.pause();
          other.volume = TARGET_VOLUME;
        }
        // Prime the companion track during the user gesture so scroll-triggered switching works on mobile
        if (target === mainEl) {
          eventPrimed = primeElement(eventEl, eventPrimed);
        } else {
          mainPrimed = primeElement(mainEl, mainPrimed);
        }
        target.muted = false;
        target.volume = TARGET_VOLUME;
        try {
          await target.play();
          isPlaying = true;
          return true;
        } catch {
          return false;
        }
      }
      const ok = await startSynth();
      if (ok) isPlaying = true;
      return ok;
    },
    pause() {
      isPlaying = false;
      cancelFade();
      if (mainEl) {
        mainEl.pause();
        mainEl.volume = TARGET_VOLUME;
      }
      if (eventEl) {
        eventEl.pause();
        eventEl.volume = TARGET_VOLUME;
      }
      stopSynth();
    },
    destroy() {
      isPlaying = false;
      cancelFade();
      if (mainEl) {
        mainEl.pause();
        mainEl = null;
      }
      if (eventEl) {
        eventEl.pause();
        eventEl = null;
      }
      stopSynth();
      if (audioCtx) {
        audioCtx.close().catch(() => {});
        audioCtx = null;
        droneGain = null;
      }
    },
  };
}
