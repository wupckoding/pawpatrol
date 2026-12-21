/** Sons curtos gerados no navegador (sem arquivos). Só tocam depois do primeiro clique ou tecla na página. */

let ctx: AudioContext | null = null;

/** Chame dentro de um clique ou tecla: o navegador só libera áudio depois de um gesto. */
export function unlockSound() {
  try {
    ctx ??= new AudioContext();
    if (ctx.state === "suspended") void ctx.resume();
  } catch {
    /* navegador sem áudio */
  }
}

export function soundOn() {
  try {
    return localStorage.getItem("pp-sound") !== "off";
  } catch {
    return true;
  }
}

export function setSound(on: boolean) {
  try {
    localStorage.setItem("pp-sound", on ? "on" : "off");
  } catch {
    /* sem armazenamento */
  }
}

// [frequência em Hz, atraso em segundos]
const TUNES = {
  notify: [[880, 0], [1318.5, 0.13], [1760, 0.26]],
  send: [[523.25, 0], [783.99, 0.08], [1046.5, 0.16]],
  ok: [[659.25, 0], [987.77, 0.07]],
  bad: [[329.63, 0], [246.94, 0.09]],
} as const;

export function play(kind: keyof typeof TUNES) {
  if (!ctx || ctx.state !== "running" || !soundOn()) return;
  const t0 = ctx.currentTime + 0.01;
  const loud = kind === "notify" ? 0.16 : 0.08;
  for (const [freq, at] of TUNES[kind]) {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "sine";
    osc.frequency.value = freq;
    gain.gain.setValueAtTime(0.0001, t0 + at);
    gain.gain.exponentialRampToValueAtTime(loud, t0 + at + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + at + 0.4);
    osc.connect(gain).connect(ctx.destination);
    osc.start(t0 + at);
    osc.stop(t0 + at + 0.45);
  }
}
