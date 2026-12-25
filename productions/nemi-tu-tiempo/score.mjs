import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const sampleRate = 48_000;
const seconds = 24;
const tau = 2 * Math.PI;
const samples = Buffer.alloc(sampleRate * seconds * 4);
let seed = 72;
let room = 0;
const noise = () => {
  seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
  return (seed / 4294967295) * 2 - 1;
};
const hz = (midi) => 440 * 2 ** ((midi - 69) / 12);
const notes = [
  [3.16, 62, 0.102, -0.13],
  [4.25, 69, 0.073, 0.16],
  [5.77, 72, 0.049, -0.22],
  [6.64, 60, 0.089, -0.2],
  [7.42, 69, 0.067, 0.16],
  [8.2, 76, 0.048, 0.22],
  [9.73, 67, 0.058, -0.16],
  [10.51, 72, 0.056, 0.14],
  [11.49, 57, 0.084, -0.08],
  [12.31, 65, 0.055, -0.16],
  [13.07, 72, 0.058, 0.18],
  [14.66, 69, 0.049, -0.16],
  [15.91, 55, 0.08, -0.12],
  [16.69, 62, 0.052, 0.08],
  [17.47, 74, 0.056, 0.18],
  [18.99, 67, 0.049, -0.17],
  [20.28, 60, 0.093, -0.12],
  [20.32, 65, 0.055, 0.12],
  [20.39, 69, 0.056, 0.04],
  [21.84, 72, 0.045, 0.17],
].map(([start, midi, gain, pan]) => ({
  start,
  frequency: hz(midi),
  gain,
  pan,
}));
const pads = [
  [2.96, 6.6, [50, 57, 60]],
  [6.6, 11.47, [53, 60, 64]],
  [11.47, 15.87, [45, 53, 60]],
  [15.87, 20.27, [48, 55, 62]],
  [20.27, 24, [53, 60, 65]],
].map(([from, to, pitches]) => ({ from, to, frequencies: pitches.map(hz) }));
const touches = [
  0.18, 1.17, 2.18, 6.6, 8.18, 9.74, 11.47, 13.07, 14.65, 15.87, 17.46, 19.0,
  20.27,
];
const thumps = [6.6, 9.74, 11.47, 15.87, 18.99, 20.27];

for (let index = 0; index < sampleRate * seconds; index++) {
  const time = index / sampleRate;
  const roomSample = noise();
  room = room * 0.89 + roomSample * 0.11;
  let left = room * 0.031 + 0.007 * Math.sin(tau * 95 * time);
  let right = room * 0.026 + 0.006 * Math.sin(tau * 96 * time + 0.3);
  for (const { start, frequency, gain, pan } of notes) {
    const age = time - start;
    if (age < 0 || age > 2.85) continue;
    const phase = tau * frequency * age;
    const attack = Math.min(1, age / 0.021);
    const tone =
      Math.sin(phase) +
      0.23 * Math.exp(-3.6 * age) * Math.sin(2 * phase) +
      0.09 * Math.exp(-7 * age) * Math.sin(3.01 * phase);
    const value = tone * gain * attack * Math.exp(-1.53 * age);
    left += value * (1 - pan);
    right += value * (1 + pan);
  }
  for (const { from, to, frequencies } of pads) {
    if (time < from || time >= to) continue;
    const envelope =
      Math.min(1, (time - from) / 0.6, (to - time) / 0.72) * 0.019;
    for (const frequency of frequencies) {
      const phase = tau * frequency * (time - from);
      left += envelope * Math.sin(phase + 0.18 * Math.sin(time));
      right += envelope * Math.sin(phase + 0.15 + 0.12 * Math.cos(time));
    }
  }
  for (const start of touches) {
    const age = time - start;
    if (age < 0 || age > 0.073) continue;
    const tick =
      0.049 *
      Math.min(1, age / 0.002) *
      Math.exp(-56 * age) *
      (0.55 * roomSample + 0.45 * Math.sin(tau * 680 * age));
    left += tick;
    right += tick * 0.82;
  }
  for (const start of thumps) {
    const age = time - start;
    if (age < 0 || age > 0.28) continue;
    const body =
      0.075 *
      Math.min(1, age / 0.005) *
      Math.exp(-16 * age) *
      Math.sin(tau * (91 * age - 66 * age ** 2));
    left += body;
    right += body;
  }
  const tail = Math.min(1, (seconds - time) / 0.16);
  samples.writeInt16LE(
    Math.round(Math.max(-1, Math.min(1, left * tail)) * 32767),
    index * 4,
  );
  samples.writeInt16LE(
    Math.round(Math.max(-1, Math.min(1, right * tail)) * 32767),
    index * 4 + 2,
  );
}
const output = fileURLToPath(
  new URL(
    "../../public/productions/nemi-tu-tiempo/pulso-score.mp3",
    import.meta.url,
  ),
);
const result = spawnSync(
  "ffmpeg",
  [
    "-hide_banner",
    "-loglevel",
    "error",
    "-f",
    "s16le",
    "-ar",
    String(sampleRate),
    "-ac",
    "2",
    "-i",
    "pipe:0",
    "-af",
    "loudnorm=I=-18:TP=-2.4:LRA=7",
    "-ar",
    String(sampleRate),
    "-c:a",
    "libmp3lame",
    "-b:a",
    "192k",
    "-y",
    output,
  ],
  { input: samples, stdio: ["pipe", "inherit", "inherit"], windowsHide: true },
);
if (result.error) throw result.error;
if (result.status !== 0)
  throw new Error("FFmpeg no pudo convertir la pista local.");
console.log(output);
