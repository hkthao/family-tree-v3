/** Âm thanh ngắn tạo bằng WebAudio (không cần tệp). Tắt được, nhớ trên máy. */
const KEY = "quiz:mute";
let ctx: AudioContext | null = null;

export const isMuted = () => localStorage.getItem(KEY) === "1";
export const setMuted = (m: boolean) => localStorage.setItem(KEY, m ? "1" : "0");

function tone(freq: number, at: number, dur: number, type: OscillatorType = "triangle", gain = 0.12) {
  if (!ctx) return;
  const t = ctx.currentTime + at;
  const osc = ctx.createOscillator();
  const vol = ctx.createGain();
  osc.type = type;
  osc.frequency.value = freq;
  vol.gain.setValueAtTime(gain, t);
  vol.gain.exponentialRampToValueAtTime(0.001, t + dur);
  osc.connect(vol).connect(ctx.destination);
  osc.start(t);
  osc.stop(t + dur);
}

export function play(name: "go" | "right" | "wrong" | "tick" | "win") {
  if (isMuted() || typeof AudioContext === "undefined") return;
  ctx ??= new AudioContext();
  void ctx.resume();
  if (name === "go") [392, 523].forEach((f, i) => tone(f, i * 0.09, 0.14));
  else if (name === "right") [523, 659, 784].forEach((f, i) => tone(f, i * 0.07, 0.18));
  else if (name === "wrong") [220, 165].forEach((f, i) => tone(f, i * 0.12, 0.22, "sawtooth", 0.08));
  else if (name === "tick") tone(880, 0, 0.05, "square", 0.04);
  else [523, 659, 784, 1047, 784, 1047].forEach((f, i) => tone(f, i * 0.11, 0.22));
}
