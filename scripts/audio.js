let audioContext;

function getAudioContext() {
  if (audioContext) {
    return audioContext;
  }

  const AudioContextConstructor =
    window.AudioContext || window.webkitAudioContext;
  if (!AudioContextConstructor) {
    return null;
  }

  audioContext = new AudioContextConstructor();
  return audioContext;
}

function resumeIfSuspended(ctx) {
  if (!ctx || typeof ctx.resume !== "function") {
    return;
  }

  try {
    if (ctx.state === "suspended") {
      const resumeResult = ctx.resume();
      if (resumeResult && typeof resumeResult.catch === "function") {
        resumeResult.catch(() => {});
      }
    }
  } catch (error) {
    // Ignore resume errors; audio playback will be attempted regardless.
  }
}

function playWhoosh(ctx, when = ctx.currentTime) {
  const duration = 0.45;
  const releaseDuration = 0.2;
  const startTime = Math.max(when, ctx.currentTime);
  const buffer = ctx.createBuffer(1, ctx.sampleRate * duration, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < data.length; i += 1) {
    const progress = 1 - i / data.length;
    data[i] = (Math.random() * 2 - 1) * progress * progress;
  }

  const source = ctx.createBufferSource();
  source.buffer = buffer;

  const filter = ctx.createBiquadFilter();
  filter.type = "bandpass";
  filter.frequency.setValueAtTime(900, startTime);

  const gain = ctx.createGain();
  const attackTime = startTime + 0.05;
  const releaseTime = startTime + Math.min(duration, releaseDuration);
  gain.gain.setValueAtTime(0.0001, startTime);
  gain.gain.exponentialRampToValueAtTime(0.5, attackTime);
  gain.gain.exponentialRampToValueAtTime(0.0001, releaseTime);

  source.connect(filter);
  filter.connect(gain);
  gain.connect(ctx.destination);

  source.start(startTime);
  source.stop(startTime + duration);

  return {
    startTime,
    attackTime,
    releaseTime,
  };
}

export function playDrawSound(options = {}) {
  const countCandidate = typeof options === "number" ? options : options?.count;
  const plays = Number.isFinite(countCandidate)
    ? Math.max(0, Math.round(countCandidate))
    : 0;

  window.__deckOfGainsLastSound = "whoosh";
  window.__deckOfGainsLastSoundPlayCount = plays;
  window.__deckOfGainsLastSoundSchedule = [];
  window.__deckOfGainsLastSoundEnvelope = [];

  const ctx = getAudioContext();
  if (!ctx) {
    return;
  }

  resumeIfSuspended(ctx);

  try {
    const baseTime = ctx.currentTime;
    const spacingSeconds = 0.15;
    const scheduledTimes = [];
    const envelopes = [];
    for (let i = 0; i < plays; i += 1) {
      const when = baseTime + i * spacingSeconds;
      const envelope = playWhoosh(ctx, when);
      if (envelope) {
        const startOffset = Number((envelope.startTime - baseTime).toFixed(4));
        scheduledTimes.push(startOffset);
        envelopes.push({
          start: startOffset,
          attack: Number((envelope.attackTime - baseTime).toFixed(4)),
          release: Number((envelope.releaseTime - baseTime).toFixed(4)),
        });
      }
    }
    window.__deckOfGainsLastSoundSchedule = scheduledTimes;
    window.__deckOfGainsLastSoundEnvelope = envelopes;
  } catch (error) {
    // Audio playback errors should not interrupt gameplay.
  }
}

export function playSwitchClick() {
  try {
    const ctx = getAudioContext();
    if (!ctx) {
      return;
    }
    resumeIfSuspended(ctx);

    const duration = 0.04;
    const startTime = ctx.currentTime;
    const buffer = ctx.createBuffer(1, ctx.sampleRate * duration, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < data.length; i += 1) {
      const decay = 1 - i / data.length;
      data[i] = (Math.random() * 2 - 1) * decay * decay;
    }

    const source = ctx.createBufferSource();
    source.buffer = buffer;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.18, startTime);
    gain.gain.exponentialRampToValueAtTime(0.0001, startTime + duration);
    source.connect(gain);
    gain.connect(ctx.destination);
    source.start(startTime);
    source.stop(startTime + duration);
  } catch (error) {
    // The switch must still work when audio is blocked or unavailable.
  }
}
