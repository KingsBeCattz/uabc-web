let context: AudioContext | null = null;
let unlocked = false;

function audioContext() {
  if (typeof window === "undefined") return null;
  const AudioCtx = window.AudioContext || (window as typeof window & { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!AudioCtx) return null;
  if (!context) context = new AudioCtx();
  return context;
}

export function unlockMessageTone() {
  const audio = audioContext();
  if (!audio) return;
  if (audio.state === "suspended") void audio.resume();
  unlocked = true;
}

export function playMessageTone() {
  const audio = audioContext();
  if (!audio) return;
  if (audio.state === "suspended") {
    void audio.resume().then(() => { unlocked = true; chime(audio); }).catch(() => {});
    return;
  }
  unlocked = true;
  chime(audio);
}

function chime(audio: AudioContext) {
  if (!unlocked && audio.state !== "running") return;
  const now = audio.currentTime;
  const master = audio.createGain();
  master.gain.setValueAtTime(0.0001, now);
  master.gain.exponentialRampToValueAtTime(0.08, now + 0.02);
  master.gain.exponentialRampToValueAtTime(0.0001, now + 0.55);
  master.connect(audio.destination);

  for (const [index, frequency] of [784, 1046.5].entries()) {
    const osc = audio.createOscillator();
    const gain = audio.createGain();
    const start = now + index * 0.08;
    osc.type = "sine";
    osc.frequency.setValueAtTime(frequency, start);
    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.exponentialRampToValueAtTime(0.22, start + 0.03);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.32);
    osc.connect(gain);
    gain.connect(master);
    osc.start(start);
    osc.stop(start + 0.34);
  }
}
